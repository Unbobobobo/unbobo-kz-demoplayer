// The renderer never receives a general filesystem API. Large byte arrays stay
// out of JSON. Short-lived handles are consumed in sequential 4 MiB slices by
// WebView2's in-process resource handler (there is no TCP listener).
package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

type picker interface {
	choose(string) ([]string, error)
	folder(string) (string, error)
	export(string, string) (string, error)
}
type transfer struct {
	data   []byte
	at     int
	expire time.Time
}
type transferBox struct {
	mu    sync.Mutex
	items map[string]*transfer
	total int
}

func token() string {
	var b [18]byte
	if _, err := rand.Read(b[:]); err != nil {
		panic(err)
	}
	return hex.EncodeToString(b[:])
}
func (box *transferBox) expire() {
	for id, v := range box.items {
		if time.Now().After(v.expire) {
			box.total -= len(v.data)
			delete(box.items, id)
		}
	}
}
func (box *transferBox) pack(files []mediaFile) ([]map[string]any, error) {
	box.mu.Lock()
	defer box.mu.Unlock()
	if box.items == nil {
		box.items = make(map[string]*transfer)
	}
	box.expire()
	n := box.total
	for _, f := range files {
		n += len(f.Data) + len(f.Texture)
	}
	if n > 512*mib || len(box.items)+len(files)*2 > 1536 {
		return nil, errors.New("正在读取的资源过多，请稍后重试。")
	}
	put := func(b []byte) map[string]any {
		id := token()
		box.items[id] = &transfer{b, 0, time.Now().Add(2 * time.Minute)}
		box.total += len(b)
		return map[string]any{"key": id, "length": len(b)}
	}
	out := make([]map[string]any, 0, len(files))
	for _, f := range files {
		if len(f.Data) == 0 {
			continue
		}
		entry := map[string]any{"name": f.Name, "bytes": put(f.Data)}
		if len(f.Texture) > 0 {
			entry["textureBytes"] = put(f.Texture)
		}
		out = append(out, entry)
	}
	return out, nil
}
func (box *transferBox) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	const prefix = "/_ukd/"
	if r.Method != "GET" || !strings.HasPrefix(r.URL.Path, prefix) {
		http.NotFound(w, r)
		return
	}
	id := strings.TrimPrefix(r.URL.Path, prefix)
	offset, err := strconv.Atoi(r.URL.Query().Get("at"))
	box.mu.Lock()
	box.expire()
	v := box.items[id]
	if v == nil || err != nil || offset != v.at {
		box.mu.Unlock()
		http.NotFound(w, r)
		return
	}
	end := min(v.at+4*mib, len(v.data))
	data := v.data[v.at:end]
	v.at = end
	v.expire = time.Now().Add(2 * time.Minute)
	if end == len(v.data) {
		box.total -= end
		delete(box.items, id)
	}
	box.mu.Unlock()
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Length", strconv.Itoa(len(data)))
	w.Write(data)
}

type output struct {
	file  *os.File
	key   string
	bytes int
}

func (o *output) cancel() {
	if o.file != nil {
		name := o.file.Name()
		o.file.Close()
		os.Remove(name)
	}
	*o = output{}
}
func exportName(kind, name string) (string, error) {
	if !leaf(name) || (kind != "project" && kind != "csv") {
		return "", errors.New("请选择有效的导出名称。")
	}
	suffix := ".csv"
	if kind == "project" {
		suffix = ".uks.json"
	}
	if !strings.HasSuffix(strings.ToLower(name), suffix) {
		if kind == "project" && extension(name) == "json" {
			name = strings.TrimSuffix(name, filepath.Ext(name))
		}
		name += suffix
	}
	if !leaf(name) {
		return "", errors.New("导出文件名过长。")
	}
	return name, nil
}
func (o *output) begin(file string, kind string) (string, error) {
	if o.file != nil {
		return "", errors.New("已有正在保存的文件。")
	}
	if !filepath.IsAbs(file) || filepath.Clean(file) != file || !directory(filepath.Dir(file)) {
		return "", errors.New("请选择本机普通目录。")
	}
	name, e := exportName(kind, filepath.Base(file))
	if e != nil {
		return "", e
	}
	f, e := os.OpenFile(filepath.Join(filepath.Dir(file), name), os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if e != nil {
		return "", errors.New("文件已存在或无法写入，请另选名称。")
	}
	o.file = f
	o.key = token()
	return o.key, nil
}
func (o *output) write(key, text string, last bool) (string, error) {
	if o.file == nil || o.key != key {
		return "", errors.New("导出会话已结束。")
	}
	if len(text) > 2*mib || o.bytes+len(text) > 128*mib || last && o.bytes+len(text) == 0 {
		o.cancel()
		return "", errors.New("导出内容为空或超出 128 MiB。")
	}
	n, e := io.WriteString(o.file, text)
	o.bytes += n
	if e == nil && last {
		e = o.file.Sync()
		if e == nil {
			e = o.file.Close()
		}
	}
	if e != nil || n != len(text) {
		o.cancel()
		return "", errors.New("未能保存完整文件，请检查磁盘空间。")
	}
	if !last {
		return "", nil
	}
	name := filepath.Base(o.file.Name())
	*o = output{}
	return name, nil
}

type Desktop struct {
	mu            sync.Mutex
	lib           library
	chunks        transferBox
	pending       []string
	dropQueue     map[string][]string
	ui            picker
	user, version string
	out           output
}

func (d *Desktop) queueDrop(paths []string) string {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.dropQueue == nil || len(d.dropQueue) >= 8 {
		d.dropQueue = map[string][]string{}
	}
	id := token()
	d.dropQueue[id] = append([]string{}, paths...)
	return id
}
func (d *Desktop) open(paths []string, kind string) (any, error) {
	if len(paths) == 0 {
		return nil, nil
	}
	files, e := d.lib.selected(paths, kind)
	if e != nil {
		return nil, e
	}
	return d.chunks.pack(files)
}

type request struct {
	Kind, Name, Key, Text string
	Names                 []string
	Data                  json.RawMessage
	Last                  bool
}

// Call is the only method exposed through Wails bindings.
func (d *Desktop) Call(op, raw string) (any, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	var q request
	if len(raw) > 4*mib || json.Unmarshal([]byte(raw), &q) != nil {
		return nil, errors.New("桌面请求无效。")
	}
	switch op {
	case "start":
		p := defaults()
		if !readSetting(d.user, "ukd-preferences.json", &p) || !p.valid() {
			p = defaults()
		}
		var dirs struct{ MapDirectory string }
		if readSetting(d.user, "ukd-folders.json", &dirs) && directory(dirs.MapDirectory) {
			d.lib.folder = dirs.MapDirectory
		}
		paths := d.pending
		d.pending = nil
		files, err := d.open(paths, "demo")
		warning := ""
		if err != nil {
			warning = err.Error()
		}
		return map[string]any{"version": d.version, "folder": d.lib.folder, "preferences": p, "files": files, "warning": warning}, nil
	case "savePreferences":
		var p preferences
		if json.Unmarshal(q.Data, &p) != nil || !p.valid() {
			return nil, errors.New("播放器设置无效。")
		}
		if writeSetting(d.user, "ukd-preferences.json", p) != nil {
			return nil, errors.New("未能保存偏好。")
		}
		return p, nil
	case "pick":
		if formats[q.Kind] == "" {
			return nil, errors.New("未知的文件类型。")
		}
		paths, e := d.ui.choose(q.Kind)
		if e != nil {
			return nil, errors.New("无法打开文件选择窗口。")
		}
		return d.open(paths, q.Kind)
	case "drop":
		values, ok := d.dropQueue[q.Key]
		if !ok {
			return nil, errors.New("请重新拖入文件。")
		}
		delete(d.dropQueue, q.Key)
		return d.open(values, "demo")
	case "chooseDir":
		old := d.lib.folder
		if !directory(old) {
			old = ""
		}
		dir, e := d.ui.folder(old)
		if e != nil {
			return nil, errors.New("无法打开目录选择窗口。")
		}
		if dir == "" {
			return "", nil
		}
		if !directory(dir) {
			return nil, errors.New("请选择普通的本地游戏目录。")
		}
		if writeSetting(d.user, "ukd-folders.json", map[string]string{"mapDirectory": dir}) != nil {
			return nil, errors.New("无法记住游戏目录。")
		}
		d.lib.folder = dir
		return dir, nil
	case "lookup":
		files, e := d.lib.lookup(q.Name, q.Names, q.Names != nil)
		if e != nil {
			return nil, e
		}
		return d.chunks.pack(files)
	case "models":
		return d.lib.models(), nil
	case "player":
		f, e := d.lib.player(q.Name)
		if e != nil {
			return nil, e
		}
		return d.chunks.pack([]mediaFile{f})
	case "appearance":
		roots := d.lib.roots(false)
		return d.chunks.pack([]mediaFile{{Name: "propBytes", Data: d.lib.asset(roots, "models/p_usp.mdl", 32*mib)}, {Name: "viewBytes", Data: d.lib.asset(roots, "models/v_usp.mdl", 32*mib)}})
	case "sceneFiles", "sounds":
		files, e := d.lib.assets(q.Names, op == "sounds")
		if e != nil {
			return nil, e
		}
		return d.chunks.pack(files)
	case "save":
		name, e := exportName(q.Kind, q.Name)
		if e != nil {
			return nil, e
		}
		file, e := d.ui.export(q.Kind, name)
		if e != nil {
			return nil, errors.New("无法打开保存窗口。")
		}
		if file == "" {
			return "", nil
		}
		return d.out.begin(file, q.Kind)
	case "write":
		return d.out.write(q.Key, q.Text, q.Last)
	case "cancel":
		if q.Key == d.out.key {
			d.out.cancel()
		}
		return nil, nil
	}
	return nil, fmt.Errorf("不支持该桌面操作。")
}
