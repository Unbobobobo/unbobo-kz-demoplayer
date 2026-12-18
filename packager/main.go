// Build-time packager. The runtime archive is verified before any entry is
// copied. Reuse upstream compressed streams for fast and reproducible builds.
package main

import (
	"archive/zip"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const (
	version  = "45.7.0"
	fileName = "electron-v" + version + "-win32-x64.zip"
	digest   = "911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82"
)

func check(e error) {
	if e != nil {
		panic(e)
	}
}
func hash(r io.Reader) string {
	h := sha256.New()
	_, e := io.Copy(h, r)
	check(e)
	return hex.EncodeToString(h.Sum(nil))
}
func verified(p string) bool {
	f, e := os.Open(p)
	if e != nil {
		return false
	}
	defer f.Close()
	return hash(f) == digest
}
func runtimeFile() string {
	dst := filepath.Join("distcache", fileName)
	if verified(dst) {
		return dst
	}
	check(os.MkdirAll("distcache", 0755))
	client := &http.Client{Timeout: 15 * time.Minute}
	for _, base := range []string{"https://github.com/electron/electron/releases/download/v" + version + "/", "https://cdn.npmmirror.com/binaries/electron/" + version + "/"} {
		fmt.Println("Getting Electron", version, base)
		res, e := client.Get(base + fileName)
		if e != nil {
			continue
		}
		if res.StatusCode != 200 {
			res.Body.Close()
			continue
		}
		tmp, e := os.CreateTemp("distcache", "electron-*.part")
		check(e)
		_, e = io.Copy(tmp, io.LimitReader(res.Body, 200<<20))
		tmp.Close()
		res.Body.Close()
		if e == nil && verified(tmp.Name()) {
			check(os.Rename(tmp.Name(), dst))
			return dst
		}
		os.Remove(tmp.Name())
	}
	panic("Download " + fileName + " into distcache and verify SHA-256 " + digest)
}

func main() {
	root := "."
	z, e := zip.OpenReader(runtimeFile())
	check(e)
	defer z.Close()
	out, e := os.Create(filepath.Join(root, "launcher", "runtime.zip"))
	check(e)
	w := zip.NewWriter(out)
	sums := map[string]string{}
	for _, f := range z.File {
		if f.FileInfo().IsDir() || f.Name == "resources/default_app.asar" || strings.HasPrefix(f.Name, "locales/") && f.Name != "locales/zh-CN.pak" && f.Name != "locales/en-US.pak" && f.Name != "locales/zh-TW.pak" {
			continue
		}
		if !filepath.IsLocal(f.Name) || strings.Contains(f.Name, "\\") {
			panic("invalid runtime entry")
		}
		stream, e := f.Open()
		check(e)
		name := f.Name
		if name == "electron.exe" {
			name = "UKD-Desktop.exe"
		}
		sums[name] = hash(stream)
		check(stream.Close())
		header := f.FileHeader
		header.Name = name
		dst, e := w.CreateRaw(&header)
		check(e)
		raw, e := f.OpenRaw()
		check(e)
		_, e = io.Copy(dst, raw)
		check(e)
	}
	addData := func(data []byte, name string) {
		if len(data) == 0 {
			panic(name)
		}
		checkname := sha256.Sum256(data)
		sums[name] = hex.EncodeToString(checkname[:])
		dest, e := w.Create(name)
		check(e)
		_, e = dest.Write(data)
		check(e)
	}
	add := func(src, name string) {
		data, e := os.ReadFile(src)
		check(e)
		addData(data, name)
	}
	entries, err := os.ReadDir("src")
	check(err)
	for _, entry := range entries {
		name := entry.Name()
		if strings.HasPrefix(name, ".") {
			continue
		}
		if !entry.Type().IsRegular() || strings.ContainsAny(name, "\\:/") {
			panic("Unexpected file in src: " + name)
		}
		switch filepath.Ext(name) {
		case ".html", ".json", ".cjs", ".js", ".css", ".svg", ".png":
			add(filepath.Join("src", name), "resources/app/"+name)
		default:
			panic("Unexpected application asset: " + name)
		}
	}
	var assets []string
	list, e := os.ReadFile(filepath.Join("build", "game-files.json"))
	check(e)
	check(json.Unmarshal(list, &assets))
	for _, name := range assets {
		if !filepath.IsLocal(name) || strings.Contains(name, "\\") ||
			!(strings.HasSuffix(name, ".mdl") || strings.HasSuffix(name, ".wav")) {
			panic("Invalid local game resource")
		}
		add(filepath.Join("game", name), "resources/game/"+name)
	}
	add("LICENSE", "licenses/UKD-GPL-3.0.txt")
	add("THIRD_PARTY_NOTICES.md", "licenses/UKD-THIRD-PARTY.txt")
	for _, f := range []string{"UKD-Desktop.exe", "resources/app/index.html", "resources/app/main.cjs", "resources/app/preload.cjs", "resources/app/package.json"} {
		if _, ok := sums[f]; !ok {
			panic("Missing required runtime file: " + f)
		}
	}
	check(w.Close())
	check(out.Close())
	raw, e := json.Marshal(sums)
	check(e)
	check(os.WriteFile(filepath.Join(root, "launcher", "manifest.json"), raw, 0644))
	fmt.Println(len(sums), "runtime files packed")
}
