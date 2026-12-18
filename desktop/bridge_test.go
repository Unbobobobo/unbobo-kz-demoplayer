package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"testing"
	"testing/fstest"
	"time"
)

// The native file picker is the only part of the in-process bridge replaced
// here. Requests take the same JSON path as WebView2, including binary tickets.
type testPicker struct {
	files                []string
	dir, dest, suggested string
}

func (p *testPicker) choose(kind string) ([]string, error) { return p.files, nil }
func (p *testPicker) folder(old string) (string, error)    { return p.dir, nil }
func (p *testPicker) export(kind, name string) (string, error) {
	p.suggested = name
	return p.dest, nil
}

func newFixture(t *testing.T) (*Desktop, *testPicker, string) {
	t.Helper()
	// macOS temp paths typically start with /var -> /private/var.
	root, e := filepath.EvalSymlinks(t.TempDir())
	if e != nil {
		t.Fatal(e)
	}
	ui := &testPicker{}
	d := &Desktop{version: "0.7", user: filepath.Join(root, "设置"), ui: ui}
	t.Cleanup(func() { d.out.cancel() })
	return d, ui, root
}

func putFile(t *testing.T, root, name string, payload []byte) string {
	t.Helper()
	path := filepath.Join(root, filepath.FromSlash(name))
	if e := os.MkdirAll(filepath.Dir(path), 0700); e != nil {
		t.Fatal(e)
	}
	if e := os.WriteFile(path, payload, 0600); e != nil {
		t.Fatal(e)
	}
	return path
}

func invoke(t *testing.T, d *Desktop, op string, args any) any {
	t.Helper()
	raw, e := json.Marshal(args)
	if e != nil {
		t.Fatal(e)
	}
	v, e := d.Call(op, string(raw))
	if e != nil {
		t.Fatalf("%s: %v", op, e)
	}
	return v
}

func reject(t *testing.T, d *Desktop, op string, args any) {
	t.Helper()
	raw, e := json.Marshal(args)
	if e != nil {
		t.Fatal(e)
	}
	if _, e = d.Call(op, string(raw)); e == nil {
		t.Fatalf("%s unexpectedly succeeded", op)
	}
}

func requestChunk(t *testing.T, d *Desktop, key string, off int, method string, status int) []byte {
	t.Helper()
	w := httptest.NewRecorder()
	r := httptest.NewRequest(method, "/_ukd/"+key+"?at="+strconv.Itoa(off), nil)
	d.chunks.ServeHTTP(w, r)
	if w.Code != status {
		t.Fatalf("%s @%d: status %d, expected %d", method, off, w.Code, status)
	}
	if status == 200 && (w.Header().Get("Cache-Control") != "no-store" || w.Header().Get("Content-Type") != "application/octet-stream" || w.Header().Get("Content-Length") != strconv.Itoa(w.Body.Len())) {
		t.Fatalf("bad chunk headers: %#v", w.Header())
	}
	return w.Body.Bytes()
}

func expectBytes(t *testing.T, d *Desktop, ref any, want []byte) {
	t.Helper()
	link := ref.(map[string]any)
	key := link["key"].(string)
	if len(key) != 36 || link["length"] != len(want) {
		t.Fatalf("bad reference: %v", link)
	}
	for at := 0; at < len(want); at += 4 * mib {
		part := requestChunk(t, d, key, at, "GET", 200)
		if !bytes.Equal(part, want[at:min(at+4*mib, len(want))]) {
			t.Fatalf("chunk mismatch at %d", at)
		}
		requestChunk(t, d, key, at, "GET", 404)
	}
}

func expectFiles(t *testing.T, d *Desktop, rows any, want ...string) {
	t.Helper()
	items := rows.([]map[string]any)
	if len(items) != len(want) {
		t.Fatalf("got %d entries, expected %d", len(items), len(want))
	}
	for i, text := range want {
		expectBytes(t, d, items[i]["bytes"], []byte(text))
	}
}

func TestStartupDropAndChunkOrder(t *testing.T) {
	d, ui, root := newFixture(t)
	data := make([]byte, 8*mib+137)
	for i := range data {
		data[i] = byte(i % 251)
	}
	demo := putFile(t, root, "测试录像.DEM", data)
	d.pending = []string{demo}
	state := invoke(t, d, "start", request{}).(map[string]any)
	if state["version"] != d.version || state["warning"] != "" || state["preferences"] != defaults() {
		t.Fatal("bad startup state")
	}
	rows := state["files"].([]map[string]any)
	if len(rows) != 1 || rows[0]["name"] != filepath.Base(demo) {
		t.Fatal("startup file missing or leaked a path")
	}
	ref := rows[0]["bytes"].(map[string]any)
	key := ref["key"].(string)
	requestChunk(t, d, key, 4*mib, "GET", 404)
	requestChunk(t, d, key, -1, "GET", 404)
	requestChunk(t, d, key, 0, "POST", 404)
	expectBytes(t, d, ref, data)
	if d.chunks.total != 0 || len(d.chunks.items) != 0 {
		t.Fatal("consumed transfer not released")
	}
	if s := invoke(t, d, "start", request{}).(map[string]any); s["files"] != nil {
		t.Fatal("startup file delivered twice")
	}
	d.pending = []string{filepath.Join(root, "missing.dem")}
	if s := invoke(t, d, "start", request{}).(map[string]any); s["warning"] == "" || s["files"] != nil {
		t.Fatal("missing startup file did not yield a warning")
	}

	ui.files = []string{putFile(t, root, "路线.dem", []byte("route"))}
	expectFiles(t, d, invoke(t, d, "pick", request{Kind: "demo"}), "route")
	id := d.queueDrop(ui.files)
	ui.files[0] = "changed"
	reject(t, d, "drop", request{Key: "unknown"})
	expectFiles(t, d, invoke(t, d, "drop", request{Key: id}), "route")
	reject(t, d, "drop", request{Key: id})
	ui.files = nil
	if invoke(t, d, "pick", request{Kind: "map"}) != nil {
		t.Fatal("cancelled picker returned files")
	}

	packed, e := d.chunks.pack([]mediaFile{{Name: "expire", Data: []byte("a")}})
	if e != nil {
		t.Fatal(e)
	}
	key = packed[0]["bytes"].(map[string]any)["key"].(string)
	d.chunks.items[key].expire = time.Now().Add(-time.Minute)
	requestChunk(t, d, key, 0, "GET", 404)
	if d.chunks.total != 0 {
		t.Fatal("expired transfer still counted")
	}
}

func TestSearchAndPreferences(t *testing.T) {
	d, ui, root := newFixture(t)
	ui.dir = filepath.Join(root, "游戏", "cstrike", "maps")
	putFile(t, root, "游戏/cstrike/maps/kz_a.bsp", []byte("bsp"))
	putFile(t, root, "游戏/cstrike/test.wad", []byte("wad"))
	putFile(t, root, "游戏/valve/half.wad", []byte("valve"))
	putFile(t, root, "游戏/cstrike/sound/player/step.wav", []byte("local sound"))
	putFile(t, root, "游戏/valve/gfx/env/dawnup.tga", []byte("sky"))
	putFile(t, root, "游戏/cstrike/models/pallet.mdl", []byte("scene"))
	model := make([]byte, 244)
	copy(model, "IDST")
	putFile(t, root, "游戏/cstrike/models/player/urban/urban.mdl", model)
	putFile(t, root, "游戏/cstrike/models/player/urban/urbanT.mdl", []byte("skin"))
	if invoke(t, d, "chooseDir", request{}) != ui.dir {
		t.Fatal("selection lost")
	}
	settings := defaults()
	settings.Theme = "green"
	settings.Model = ":runner"
	settings.Volume = 83
	invoke(t, d, "savePreferences", map[string]any{"data": settings})
	settings.Volume = 87
	invoke(t, d, "savePreferences", map[string]any{"data": settings})
	invalid := settings
	invalid.Theme = "dark light"
	reject(t, d, "savePreferences", map[string]any{"data": invalid})
	next := &Desktop{user: d.user, ui: ui}
	state := invoke(t, next, "start", request{}).(map[string]any)
	if state["folder"] != ui.dir || state["preferences"] != settings {
		t.Fatal("settings did not survive relaunch")
	}
	d = next
	d.lib.game = fstest.MapFS{
		"models/player/leet/leet.mdl": {Data: []byte("included")},
		"models/p_usp.mdl":            {Data: []byte("prop")},
		"models/v_usp.mdl":            {Data: []byte("view")},
		"sound/player/step.wav":       {Data: []byte("fallback")},
		"sound/player/step2.wav":      {Data: []byte("embedded sound")},
	}
	expectFiles(t, d, invoke(t, d, "lookup", request{Name: "kz_a"}), "bsp")
	expectFiles(t, d, invoke(t, d, "lookup", request{Name: "kz_a", Names: []string{"test.wad", "TEST.wad", "../test.wad", "half.wad"}}), "wad", "valve")
	expectFiles(t, d, invoke(t, d, "sceneFiles", request{Names: []string{"models/pallet.mdl", "gfx/env/dawnup.tga", "models/../models/pallet.mdl", "gfx/env/../../file.tga"}}), "scene", "sky")
	expectFiles(t, d, invoke(t, d, "sounds", request{Names: []string{"player/step.wav", "player/step2.wav", "../hidden.wav"}}), "local sound", "embedded sound")
	expectFiles(t, d, invoke(t, d, "appearance", request{}), "prop", "view")
	actors := invoke(t, d, "models", request{}).([]actor)
	if len(actors) != 2 || actors[0].ID != "urban" || actors[1].ID != "leet" {
		t.Fatalf("unexpected actors: %v", actors)
	}
	p := invoke(t, d, "player", request{Name: "urban"}).([]map[string]any)[0]
	expectBytes(t, d, p["bytes"], model)
	expectBytes(t, d, p["textureBytes"], []byte("skin"))
	expectFiles(t, d, invoke(t, d, "player", request{Name: "leet"}), "included")
	reject(t, d, "player", request{Name: "../urban"})
	putFile(t, d.user, "ukd-preferences.json", []byte("{"))
	if s := invoke(t, d, "start", request{}).(map[string]any); s["preferences"] != defaults() {
		t.Fatal("bad settings did not fall back to defaults")
	}
}

func TestPickerBoundaries(t *testing.T) {
	d, ui, root := newFixture(t)
	demo := putFile(t, root, "route.dem", []byte("ok"))
	for _, path := range []string{"../route.dem", "//server/example.dem", "\\\\?\\C:\\route.dem", "\\\\server\\share\\route.dem", demo + ":data.dem", filepath.Join(root, "NUL.dem"), filepath.Join(root, "wrong.exe"), putFile(t, root, "empty.dem", nil)} {
		ui.files = []string{path}
		reject(t, d, "pick", request{Kind: "demo"})
	}
	for _, path := range []string{"../kz_a", "bad\\name", "..", "//server/test", "COM1", "a:b"} {
		reject(t, d, "lookup", request{Name: path})
	}
	for _, path := range []string{"models/../models/a.mdl", "models/NUL.mdl", "models/test.mdl:other.mdl", "gfx/env/../test.tga", "gfx/env/dir/test.tga", "models/a.exe", "models//a.mdl"} {
		if validAsset(path, false) {
			t.Fatalf("invalid resource accepted: %s", path)
		}
	}
	ui.files = []string{demo, demo}
	reject(t, d, "pick", request{Kind: "compare"})
	ui.files = []string{demo}
	reject(t, d, "pick", request{Kind: "map"})
	reject(t, d, "pick", request{Kind: "unknown"})
	reject(t, d, "sceneFiles", request{Names: make([]string, 257)})
	reject(t, d, "sounds", request{Names: make([]string, 97)})
	if _, e := d.Call("pick", "{"); e == nil {
		t.Fatal("malformed json accepted")
	}
	if _, e := d.Call("start", strings.Repeat(" ", 4*mib+1)+"{}"); e == nil {
		t.Fatal("oversized json accepted")
	}
	if runtime.GOOS != "windows" {
		link := filepath.Join(root, "link.dem")
		if e := os.Symlink(demo, link); e != nil {
			t.Fatal(e)
		}
		ui.files = []string{link}
		reject(t, d, "pick", request{Kind: "demo"})
		alias := filepath.Join(root, "alias")
		if e := os.Symlink(root, alias); e != nil {
			t.Fatal(e)
		}
		ui.files = []string{filepath.Join(alias, "route.dem")}
		reject(t, d, "pick", request{Kind: "demo"})
	}
}

func TestSaveAsAndCancellation(t *testing.T) {
	d, ui, root := newFixture(t)
	reject(t, d, "save", request{Kind: "csv", Name: "../bad.csv"})
	reject(t, d, "save", request{Kind: "exe", Name: "bad.exe"})
	req := request{Kind: "csv", Name: "report"}
	if invoke(t, d, "save", req) != "" {
		t.Fatal("cancelled save opened a file")
	}
	ui.dest = filepath.Join(root, "分段")
	key := invoke(t, d, "save", req).(string)
	if ui.suggested != "report.csv" {
		t.Fatal(ui.suggested)
	}
	reject(t, d, "write", request{Key: "other", Text: "wrong", Last: true})
	reject(t, d, "save", req)
	invoke(t, d, "write", request{Key: key, Text: "\ufeff分段,时间\r\n"})
	if invoke(t, d, "write", request{Key: key, Text: "一,1.2\r\n", Last: true}) != "分段.csv" {
		t.Fatal("name not returned")
	}
	reject(t, d, "write", request{Key: key, Text: "extra", Last: true})
	reject(t, d, "save", req)
	if b, e := os.ReadFile(ui.dest + ".csv"); e != nil || string(b) != "\ufeff分段,时间\r\n一,1.2\r\n" {
		t.Fatalf("CSV changed %q %v", b, e)
	}
	ui.dest = filepath.Join(root, "副本.json")
	key = invoke(t, d, "save", request{Kind: "project", Name: "路线.uks.json"}).(string)
	if invoke(t, d, "write", request{Key: key, Text: "{}", Last: true}) != "副本.uks.json" {
		t.Fatal("bad project suffix")
	}
	for i, mode := range []string{"cancel", "empty", "oversize"} {
		ui.dest = filepath.Join(root, fmt.Sprintf("discard-%d.csv", i))
		key = invoke(t, d, "save", req).(string)
		switch mode {
		case "cancel":
			invoke(t, d, "write", request{Key: key, Text: "partial"})
			invoke(t, d, "cancel", request{Key: key})
		case "empty":
			reject(t, d, "write", request{Key: key, Last: true})
		case "oversize":
			reject(t, d, "write", request{Key: key, Text: strings.Repeat("a", 2*mib+1), Last: true})
		}
		if _, e := os.Stat(ui.dest); !os.IsNotExist(e) {
			t.Fatalf("%s left an incomplete export", mode)
		}
	}
}
