//go:build windows

package main

import (
	"context"
	"embed"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"time"
	"unsafe"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	rt "github.com/wailsapp/wails/v2/pkg/runtime"
)

//go:embed all:assets
var assets embed.FS
var version = "0.7"

type dialogs struct{ ctx context.Context }

func (ui *dialogs) choose(kind string) ([]string, error) {
	title := map[string]string{"demo": "打开录像与游戏资源", "map": "选择地图资源", "media": "选择人物与音效", "compare": "选择同地图对比录像", "project": "选择 UKS 工程"}[kind]
	pattern := "*." + strings.ReplaceAll(formats[kind], " ", ";*.")
	if kind == "project" {
		pattern = "*.uks.json"
	}
	opts := rt.OpenDialogOptions{Title: title, Filters: []rt.FileFilter{{DisplayName: title, Pattern: pattern}}}
	if kind == "project" || kind == "compare" {
		file, e := rt.OpenFileDialog(ui.ctx, opts)
		if file == "" || e != nil {
			return nil, e
		}
		return []string{file}, nil
	}
	return rt.OpenMultipleFilesDialog(ui.ctx, opts)
}
func (ui *dialogs) folder(old string) (string, error) {
	return rt.OpenDirectoryDialog(ui.ctx, rt.OpenDialogOptions{Title: "选择 Half-Life、cstrike 或 maps 文件夹", DefaultDirectory: old})
}
func (ui *dialogs) export(kind, name string) (string, error) {
	title, pattern := "另存 CSV 数据", "*.csv"
	if kind == "project" {
		title = "另存 UKS 轨迹副本"
		pattern = "*.json"
	}
	return rt.SaveFileDialog(ui.ctx, rt.SaveDialogOptions{Title: title, DefaultFilename: name, Filters: []rt.FileFilter{{DisplayName: title, Pattern: pattern}}})
}
func alert(title, msg string) {
	p, _ := syscall.UTF16PtrFromString(msg)
	caption, _ := syscall.UTF16PtrFromString(title)
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(p)), uintptr(unsafe.Pointer(caption)), 0x10)
}
func main() {
	title := "Unbobo KZ Demoplayer V" + version
	base, err := os.UserConfigDir()
	if err != nil {
		alert(title, "无法打开 Windows 用户设置目录。")
		return
	}
	local, err := os.UserCacheDir()
	if err != nil {
		local = base
	}
	site, _ := fs.Sub(assets, "assets/web")
	game, _ := fs.Sub(assets, "assets/game")
	ui := &dialogs{}
	d := &Desktop{version: version, user: filepath.Join(base, "Unbobo KZ Demoplayer"), ui: ui, lib: library{game: game}}
	for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles"} {
		if root := os.Getenv(env); root != "" {
			d.lib.installed = unique(d.lib.installed, filepath.Join(root, "Steam", "steamapps", "common", "Half-Life"))
		}
	}
	if len(os.Args) > 1 && len(os.Args) <= 33 {
		for _, arg := range os.Args[1:] {
			if file, e := filepath.Abs(arg); e == nil && hasWord(formats["demo"], extension(file)) {
				d.pending = append(d.pending, file)
			}
		}
	}
	messages := windows.DefaultMessages()
	messages.MissingRequirements = "UKD · 需要 WebView2"
	messages.DownloadPage = "请安装或更新 Microsoft Edge WebView2 运行时。点确定前往微软下载页，安装完成后再打开 UKD。建议使用最新稳定版。最低版本为 "
	messages.FailedToInstall = "请在安装 WebView2 后重新打开 UKD。"
	messages.WebView2ProcessCrash = "播放器的 WebView2 进程意外退出，请重启 UKD。"
	stopGC := make(chan struct{})
	err = wails.Run(&options.App{
		Title: title, Width: 1440, Height: 900, MinWidth: 1000, MinHeight: 660,
		BackgroundColour: options.NewRGB(16, 20, 22),
		AssetServer:      &assetserver.Options{Assets: site, Handler: &d.chunks},
		Bind:             []interface{}{d},
		DragAndDrop:      &options.DragAndDrop{EnableFileDrop: true},
		OnStartup: func(ctx context.Context) {
			ui.ctx = ctx
			go func() {
				ticker := time.NewTicker(20 * time.Second)
				defer ticker.Stop()
				for {
					select {
					case <-ticker.C:
						d.chunks.mu.Lock()
						d.chunks.expire()
						d.chunks.mu.Unlock()
					case <-stopGC:
						return
					}
				}
			}()
			rt.OnFileDrop(ctx, func(x, y int, paths []string) {
				if len(paths) == 0 {
					return
				}
				rt.EventsEmit(ctx, "ukd:drop-ready", d.queueDrop(paths))
			})
		},
		OnShutdown: func(ctx context.Context) { close(stopGC); d.mu.Lock(); defer d.mu.Unlock(); d.out.cancel() },
		Windows:    &windows.Options{Messages: messages, DisablePinchZoom: true, WebviewUserDataPath: filepath.Join(local, "UnboboKZDemoplayer", "WebView2")},
	})
	if err != nil && err.Error() != messages.FailedToInstall {
		alert(title, "无法打开 UKD。请检查 WebView2 运行时和用户目录。\n"+err.Error())
	}
}
