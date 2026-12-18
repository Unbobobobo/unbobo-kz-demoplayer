# 构建历史版本 UKD V0.1

本目录保留 V0.1 的功能代码。Windows x64 成品使用当时的 Electron 45.7.0 与 Go 启动器。源码已加入 GPL 许可、双语说明、公开资源检查和安全打包入口。

需要 Node.js 22.2 或更高、Go 1.24.4 或兼容更新版、Python 3.10 或更高。初次构建会从上游下载 Electron Windows x64 缓存到 distcache，并核对脚本中的固定 SHA-256。已有缓存可直接复用。

```shell
node build.cjs --public
python verify.py
```

成品位于 build/UKD.exe，两个 ZIP 与校验文件位于 dist/V0.1/。--public 使支持本地素材的版本以空素材清单构建。运行时会展开到本机缓存目录，首次启动需要足够空间。公开包保留 licenses 文件夹和完整 LICENSE。

构建会执行本版 JavaScript 与 Go 回归。Windows 原生窗口、设备和实际观看体验仍需人工检验。CI 会先在归档分支构建，标签通过后可发布对应历史附件。主线与当前版本见 https://github.com/Unbobobobo/unbobo-kz-demoplayer 。

# Building historical UKD V0.1 — English

This directory retains the feature code of V0.1. Its Windows x64 application uses the historical Electron 45.7.0 runtime and Go launcher. GPL licensing, bilingual documentation, public-resource checks and safe packaging have been added.

Use Node.js 22.2 or newer, Go 1.24.4 or a compatible newer release, and Python 3.10 or newer. The first build downloads the upstream Electron Windows x64 cache into distcache and checks the pinned SHA-256 in the packager. An existing verified cache can be reused.

```shell
node build.cjs --public
python verify.py
```

The executable is build/UKD.exe. Both ZIPs and checksums are written to dist/V0.1/. The --public option gives resource-enabled versions an empty personal-asset list. The runtime expands into a local cache, so the first launch needs sufficient free space. Keep the licenses folder and full LICENSE with the application.

Building runs this version's JavaScript and Go regressions. Native Windows windows, devices and the viewing experience still require manual testing. CI first builds archive branches, and validated tags can publish their historical assets. The current mainline is at https://github.com/Unbobobobo/unbobo-kz-demoplayer .
