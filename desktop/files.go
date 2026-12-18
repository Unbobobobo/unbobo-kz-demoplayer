// Local files are selected by the system picker, startup arguments or a native
// file drop. Map and demo strings can only address validated game-relative assets.
package main

import (
	"encoding/binary"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"unicode"
)

const mib = 1 << 20

var limits = map[string]int64{"dem": 256 * mib, "zip": 300000000, "bsp": 128 * mib, "wad": 64 * mib, "json": 128 * mib, "wav": 16 * mib, "mdl": 32 * mib, "tga": 17 * mib}
var formats = map[string]string{"demo": "dem zip bsp wad mdl wav tga", "map": "bsp wad mdl tga zip", "compare": "dem zip", "project": "json", "media": "mdl wav zip"}

func extension(s string) string { return strings.ToLower(strings.TrimPrefix(filepath.Ext(s), ".")) }
func hasWord(words, s string) bool {
	for _, word := range strings.Fields(words) {
		if word == s {
			return true
		}
	}
	return false
}
func leaf(s string) bool {
	if s == "" || len([]rune(s)) > 255 || strings.HasSuffix(s, ".") || strings.HasSuffix(s, " ") || strings.ContainsAny(s, "\\/:*?\"<>|") {
		return false
	}
	for _, r := range s {
		if unicode.IsControl(r) || r >= 0x202a && r <= 0x202e || r >= 0x2066 && r <= 0x2069 {
			return false
		}
	}
	v, _, _ := strings.Cut(strings.ToUpper(s), ".")
	return !hasWord("CON PRN AUX NUL CONIN$ CONOUT$ COM1 COM2 COM3 COM4 COM5 COM6 COM7 COM8 COM9 LPT1 LPT2 LPT3 LPT4 LPT5 LPT6 LPT7 LPT8 LPT9 COM¹ COM² COM³ LPT¹ LPT² LPT³", v)
}
func directory(path string) bool {
	if !filepath.IsAbs(path) || strings.HasPrefix(path, "\\\\") || strings.HasPrefix(path, "//") || filepath.Clean(path) != path {
		return false
	}
	for {
		st, e := os.Lstat(path)
		if e != nil || !st.IsDir() || st.Mode()&os.ModeSymlink != 0 {
			return false
		}
		up := filepath.Dir(path)
		if up == path {
			return true
		}
		if !leaf(filepath.Base(path)) {
			return false
		}
		path = up
	}
}
func regular(file string, limit int64) ([]byte, error) {
	if limit <= 0 || !leaf(filepath.Base(file)) || !directory(filepath.Dir(file)) {
		return nil, errors.New("请选择本机普通文件，不能使用链接目录。")
	}
	info, e := os.Lstat(file)
	if e != nil || !info.Mode().IsRegular() || info.Size() < 1 {
		return nil, errors.New("文件为空、已移动或不可读取。")
	}
	if info.Size() > limit {
		return nil, errors.New("文件超出大小限制，请分批选择或精简资源。")
	}
	f, e := os.Open(file)
	if e != nil {
		return nil, errors.New("无法打开选中的本地文件。")
	}
	defer f.Close()
	current, e := f.Stat()
	if e != nil || !os.SameFile(info, current) || current.Size() != info.Size() {
		return nil, errors.New("文件正在变化，请重新选择。")
	}
	data := make([]byte, info.Size())
	if _, e = io.ReadFull(f, data); e != nil {
		return nil, errors.New("文件读取不完整。")
	}
	return data, nil
}
func unique(list []string, dirs ...string) []string {
	for _, d := range dirs {
		if d == "" {
			continue
		}
		found := false
		for _, a := range list {
			if strings.EqualFold(a, d) {
				found = true
				break
			}
		}
		if !found {
			list = append(list, d)
		}
	}
	return list
}

type library struct {
	folder                       string
	mainDirs, mapDirs, installed []string
	game                         fs.FS
	actors                       map[string]string
}
type mediaFile struct {
	Name          string
	Data, Texture []byte
}
type actor struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

func (l *library) selected(paths []string, kind string) ([]mediaFile, error) {
	if len(paths) < 1 || len(paths) > 32 || (kind == "compare" || kind == "project") && len(paths) != 1 {
		return nil, errors.New("请选择正确数量的文件，每次至多 32 个。")
	}
	var main, maps, archives []string
	result := []mediaFile{}
	remain := int64(384 * mib)
	for _, path := range paths {
		if !filepath.IsAbs(path) || path != filepath.Clean(path) {
			return nil, errors.New("文件路径无效。")
		}
		name, ext, dir := filepath.Base(path), extension(path), filepath.Dir(path)
		if !hasWord(formats[kind], ext) || kind == "project" && !strings.HasSuffix(strings.ToLower(name), ".uks.json") {
			return nil, errors.New("文件类型不符合当前操作。")
		}
		data, err := regular(path, min(limits[ext], remain))
		if err != nil {
			return nil, err
		}
		remain -= int64(len(data))
		item := mediaFile{Name: name, Data: data}
		if len(paths) == 1 && ext == "mdl" && externalSkin(data) {
			item.Texture, _ = regular(strings.TrimSuffix(path, filepath.Ext(path))+"T.mdl", min(remain, limits["mdl"]))
		}
		result = append(result, item)
		if ext == "dem" || ext == "zip" {
			main = unique(main, dir)
		}
		if ext == "bsp" {
			maps = unique(maps, dir)
		}
		if ext == "zip" {
			archives = unique(archives, dir)
		}
	}
	if kind == "demo" && len(main) > 0 {
		l.mainDirs = main
		l.mapDirs = maps
	} else if (kind == "demo" || kind == "map") && (len(maps) > 0 || len(archives) > 0) {
		l.mapDirs = unique(maps, archives...)
	}
	return result, nil
}
func externalSkin(data []byte) bool {
	return len(data) >= 244 && string(data[:4]) == "IDST" && binary.LittleEndian.Uint32(data[180:]) == 0
}
func gameRoots(dirs []string) []string {
	var out []string
	for _, d := range dirs {
		if d == "" {
			continue
		}
		if strings.EqualFold(filepath.Base(d), "maps") {
			d = filepath.Dir(d)
		}
		out = unique(out, d)
		if hasWord("cstrike cstrike_downloads cstrike_addon valve", strings.ToLower(filepath.Base(d))) {
			d = filepath.Dir(d)
		}
		for _, mod := range []string{"cstrike", "cstrike_downloads", "cstrike_addon", "valve"} {
			out = unique(out, filepath.Join(d, mod))
		}
	}
	return out
}
func (l *library) roots(scenery bool) []string {
	dirs := []string{}
	if scenery {
		dirs = unique(dirs, l.mapDirs...)
		dirs = unique(dirs, l.mainDirs...)
	}
	dirs = unique(dirs, l.folder)
	dirs = unique(dirs, l.mainDirs...)
	dirs = unique(dirs, l.installed...)
	return gameRoots(dirs)
}
func (l *library) lookup(mapName string, names []string, wad bool) ([]mediaFile, error) {
	if !leaf(mapName) || len(names) > 32 {
		return nil, errors.New("地图或贴图库名称无效。")
	}
	if !wad {
		if extension(mapName) != "bsp" {
			mapName += ".bsp"
		}
		names = []string{mapName}
	}
	dirs := []string{}
	if wad {
		dirs = unique(dirs, l.mapDirs...)
	}
	dirs = unique(dirs, l.mainDirs...)
	dirs = unique(dirs, l.mapDirs...)
	dirs = unique(dirs, l.folder)
	dirs = unique(dirs, l.installed...)
	search := []string{}
	for _, d := range dirs {
		search = unique(search, d)
		for _, root := range gameRoots([]string{d}) {
			if wad {
				search = unique(search, root)
			}
			search = unique(search, filepath.Join(root, "maps"))
		}
	}
	out := []mediaFile{}
	remain := int64(192 * mib)
	found := map[string]bool{}
	for _, n := range names {
		key := strings.ToLower(n)
		if !leaf(n) || found[key] || wad && extension(n) != "wad" {
			continue
		}
		for _, dir := range search {
			if data, e := regular(filepath.Join(dir, n), min(remain, limits[extension(n)])); e == nil {
				out = append(out, mediaFile{Name: n, Data: data})
				found[key] = true
				remain -= int64(len(data))
				if !wad {
					l.mapDirs = []string{dir}
				}
				break
			}
		}
	}
	return out, nil
}
func validAsset(name string, sound bool) bool {
	parts := strings.Split(name, "/")
	if len(name) > 240 || len(parts) > 9 {
		return false
	}
	for _, part := range parts {
		if !leaf(part) {
			return false
		}
	}
	if sound {
		return len(parts) <= 9 && extension(name) == "wav"
	}
	key := strings.ToLower(name)
	return strings.HasPrefix(key, "models/") && extension(name) == "mdl" || len(parts) == 3 && strings.HasPrefix(key, "gfx/env/") && extension(name) == "tga"
}
func (l *library) asset(roots []string, name string, limit int64) []byte {
	if limit <= 0 {
		return nil
	}
	for _, dir := range roots {
		file := filepath.Join(dir, filepath.FromSlash(name))
		if data, e := regular(file, limit); e == nil {
			return data
		}
	}
	if l.game != nil {
		name = strings.ToLower(name)
		if st, e := fs.Stat(l.game, name); e == nil && st.Mode().IsRegular() && st.Size() <= limit && st.Size() > 0 {
			data, _ := fs.ReadFile(l.game, name)
			return data
		}
	}
	return nil
}
func (l *library) assets(names []string, sound bool) ([]mediaFile, error) {
	count, remain := 256, int64(96*mib)
	if sound {
		count = 96
		remain = 24 * mib
	}
	if len(names) > count {
		return nil, errors.New("一次匹配的资源过多。")
	}
	out := []mediaFile{}
	seen := map[string]bool{}
	roots := l.roots(true)
	for _, name := range names {
		key := strings.ToLower(name)
		if !validAsset(name, sound) || seen[key] {
			continue
		}
		seen[key] = true
		rel := name
		if sound {
			rel = "sound/" + name
		}
		b := l.asset(roots, rel, min(limits[extension(name)], remain))
		if len(b) > 0 {
			out = append(out, mediaFile{Name: name, Data: b})
			remain -= int64(len(b))
		}
	}
	return out, nil
}
func (l *library) models() []actor {
	l.actors = map[string]string{}
	result := []actor{}
	add := func(name, dir string) {
		id := strings.ToLower(name)
		if !leaf(name) || !leaf(name+".mdl") || len(l.actors) >= 128 {
			return
		}
		if _, ok := l.actors[id]; ok {
			return
		}
		l.actors[id] = dir
		result = append(result, actor{id, name})
	}
	for _, root := range l.roots(false) {
		if strings.EqualFold(filepath.Base(root), "valve") {
			continue
		}
		base := filepath.Join(root, "models", "player")
		if !directory(base) {
			continue
		}
		f, e := os.Open(base)
		if e != nil {
			continue
		}
		items, _ := f.ReadDir(1024)
		f.Close()
		for _, it := range items {
			n := it.Name()
			if !it.IsDir() || !leaf(n) {
				continue
			}
			p := filepath.Join(base, n, n+".mdl")
			st, e := os.Lstat(p)
			if e == nil && st.Mode().IsRegular() && st.Size() > 0 && st.Size() <= limits["mdl"] && directory(filepath.Dir(p)) {
				add(n, p)
			}
		}
	}
	if l.game != nil {
		entries, _ := fs.ReadDir(l.game, "models/player")
		for _, item := range entries {
			if item.IsDir() {
				add(item.Name(), "")
			}
		}
	}
	rank := func(id string) int {
		for i, v := range strings.Fields("urban gign gsg9 sas leet arctic guerilla terror vip") {
			if id == v {
				return i
			}
		}
		return 99
	}
	sort.Slice(result, func(i, j int) bool {
		a, b := result[i].ID, result[j].ID
		if rank(a) == rank(b) {
			return a < b
		}
		return rank(a) < rank(b)
	})
	return result
}
func (l *library) player(id string) (mediaFile, error) {
	var item mediaFile
	path, ok := l.actors[id]
	if !ok {
		return item, errors.New("未找到人物，请重新选择游戏目录。")
	}
	item.Name = id + ".mdl"
	if path != "" {
		item.Data, _ = regular(path, limits["mdl"])
		if externalSkin(item.Data) {
			item.Texture, _ = regular(strings.TrimSuffix(path, filepath.Ext(path))+"T.mdl", limits["mdl"])
		}
	} else {
		item.Data = l.asset(nil, "models/player/"+id+"/"+item.Name, limits["mdl"])
	}
	if len(item.Data) == 0 {
		return item, errors.New("无法读取该人物文件。")
	}
	return item, nil
}

type preferences struct {
	Theme  string `json:"theme"`
	Look   int    `json:"lookSensitivity"`
	Flight int    `json:"flightSpeed"`
	DD     bool   `json:"inferMJ"`
	Volume int    `json:"volume"`
	Muted  bool   `json:"muted"`
	Model  string `json:"model"`
	Hands  bool   `json:"showHands"`
}

func defaults() preferences { return preferences{"dark", 100, 480, false, 70, false, "", true} }
func (p preferences) valid() bool {
	return hasWord("dark light system red yellow green blue", p.Theme) && !strings.Contains(p.Theme, " ") && p.Look >= 25 && p.Look <= 300 && p.Look%5 == 0 && p.Flight >= 60 && p.Flight <= 1920 && p.Flight%30 == 0 && p.Volume >= 0 && p.Volume <= 100 && (p.Model == "" || p.Model == ":runner" || leaf(p.Model))
}
func readSetting(root, name string, out any) bool {
	b, e := regular(filepath.Join(root, name), 64*1024)
	return e == nil && json.Unmarshal(b, out) == nil
}
func writeSetting(root, name string, v any) error {
	data, e := json.Marshal(v)
	if e != nil {
		return e
	}
	if e = os.MkdirAll(root, 0700); e != nil || !directory(root) {
		return errors.New("无法创建设置目录。")
	}
	tmp, e := os.CreateTemp(root, "ukd-*.tmp")
	if e != nil {
		return e
	}
	defer os.Remove(tmp.Name())
	_, e = tmp.Write(data)
	if e == nil {
		e = tmp.Sync()
	}
	if closeErr := tmp.Close(); e == nil {
		e = closeErr
	}
	if e == nil {
		e = os.Rename(tmp.Name(), filepath.Join(root, name))
	}
	return e
}
