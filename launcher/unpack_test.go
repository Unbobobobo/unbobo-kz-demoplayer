package main

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPortableCache(t *testing.T) {
	var b bytes.Buffer
	z := zip.NewWriter(&b)
	m := map[string]string{"resources/app/shell.cjs": "desktop", "UKD-Desktop.exe": "test"}
	for k, v := range m {
		f, e := z.Create(k)
		if e != nil {
			t.Fatal(e)
		}
		f.Write([]byte(v))
		m[k] = checksum(strings.NewReader(v))
	}
	z.Close()
	data, _ := json.Marshal(m)
	dst := t.TempDir()
	root, tmp, e := prepare(dst, b.String(), string(data))
	if e != nil || tmp || !checkTree(root, m) {
		t.Fatal("first", e)
	}
	path, _, e := prepare(dst, b.String(), string(data))
	if e != nil || root != path {
		t.Fatal("cache", e)
	}
	os.WriteFile(filepath.Join(root, "other.dll"), []byte("unexpected"), 0600)
	path, _, e = prepare(dst, b.String(), string(data))
	if e != nil || root == path || !checkTree(path, m) {
		t.Fatal("repair", e)
	}
	if _, _, e := prepare(dst, b.String(), "{\"../bad\":\"bad\"}"); e == nil {
		t.Fatal("unsafe manifest")
	}
}
func TestFullPayload(t *testing.T) {
	a, e := os.ReadFile("runtime.zip")
	if os.IsNotExist(e) {
		t.Skip("create runtime.zip first")
	}
	if e != nil {
		t.Fatal(e)
	}
	m, e := os.ReadFile("manifest.json")
	if e != nil {
		t.Fatal(e)
	}
	cache := t.TempDir()
	r, tmp, e := prepare(cache, string(a), string(m))
	if e != nil || tmp {
		t.Fatal(e)
	}
	for _, file := range []string{"UKD-Desktop.exe", "resources/app/index.html", "resources/app/main.cjs", "resources/app/preload.cjs", "resources/app/ukd.png", "resources/app/dem.js", "resources/app/link.js", "resources/app/bsp.js", "resources/app/motion.js"} {
		if _, e := os.Stat(filepath.Join(r, file)); e != nil {
			t.Fatal(e)
		}
	}
	var manifest map[string]string
	if err := json.Unmarshal(m, &manifest); err != nil {
		t.Fatal(err)
	}
	for name := range manifest {
		if strings.HasPrefix(name, "resources/app/") {
			file := strings.TrimPrefix(name, "resources/app/")
			if strings.Contains(file, "/") || !filepath.IsLocal(file) {
				t.Fatal("unexpected resource", name)
			}
			contents, err := os.ReadFile(filepath.Join("..", "src", file))
			if err != nil || checksum(bytes.NewReader(contents)) != manifest[name] {
				t.Fatal("application resource mismatch", name)
			}
		}
	}
	r2, tmp, e := prepare(cache, string(a), string(m))
	if e != nil || tmp || r2 != r {
		t.Fatal("cached runtime", e)
	}
}
