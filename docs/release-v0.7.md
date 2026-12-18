# UKD V0.7

Unbobo KZ Demoplayer 的 Windows x64 预览版，可在独立桌面窗口中观看 CS 1.6 个人视角 Demo。可同时加载两份 Demo，进行同地图路线对比。

## 这次更新

- 优化人物跑跳、收腿、转身和可识别的 USP 手部动作。
- 加入常见地图机关估算、部分场景模型动画、局部光照和环境音定位。
- 新增同点对齐、路线分段、CSV、转向曲线、逆向定位和直线率。
- Windows 成品使用 Go 和系统 WebView2，支持本地拖放、分块读取、设置保存及 UKS 副本导出。

## 下载

普通使用请选择 `UKD-0.7-Windows-x64.zip`，解压后打开 `UKD.exe`。源码为 `UKD-0.7-Source.zip`，附件校验值见 `SHA256SUMS.txt`。

运行建议使用 Windows 10 / 11 x64。缺少 WebView2 时按启动提示安装 [Microsoft Edge WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。程序目前未签名。

内置模拟路线、UKD 跑者和备用音效可直接试用。载入真实地图和游戏人物时，在设置中选择自己的 Half-Life / cstrike 目录，或拖入配套文件。

## 许可证

UKD 原创代码采用 GNU GPL v3.0（`GPL-3.0-only`）。发布修改版时，应遵守 GPL 并提供对应源码。源码和成品包均附完整 `LICENSE`，第三方组件许可见 `licenses/`。

## 测试状态

已通过 JavaScript、Go 文件桥和已有真实录像回归。Windows 真机的原生窗口、WebView2、文件选择、拖放和音频设备还需进一步实测。

回放中的人物姿态、地图机关、部分声音和跳跃统计包含采样估算。欢迎在 Issue 中说明版本、复现步骤、地图和录像来源，以及发生问题的大致时刻。

# UKD V0.7 — English

A Windows x64 preview release of Unbobo KZ Demoplayer for watching CS 1.6 POV demos in a standalone desktop window. Load two demos at the same time to compare routes on the same map.

## What's new

- Improved transitions for character running, jumping, crouching, turning, and recognized USP viewmodel actions.
- Added estimates for common moving map objects, supported scenery model animations, local lighting, and ambient audio positioning.
- Added same-position alignment, route splits, CSV export, turn curves, location of intervals where input and turning oppose each other, and straightness statistics.
- The Windows application uses Go and system WebView2, with local drag and drop, chunked file reads, saved settings, and UKS project-copy export.

## Download

For normal use, choose `UKD-0.7-Windows-x64.zip`, extract it, and open `UKD.exe`. Source code is provided in `UKD-0.7-Source.zip`. Check attachment hashes against `SHA256SUMS.txt`.

Windows 10 / 11 x64 is recommended. If WebView2 is missing, follow the startup prompt to install the [Microsoft Edge WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). The application is currently unsigned.

The built-in sample route, UKD runner, and fallback sounds are ready to try. To load real maps and game characters, select your own Half-Life / cstrike directory in Settings or drag in the matching files.

## License

Original UKD code is licensed under GNU GPL v3.0 (`GPL-3.0-only`). When distributing modified versions, comply with the GPL and provide the corresponding source code. Both source and application packages include the complete `LICENSE`. Third-party component licenses are in `licenses/`.

## Testing status

JavaScript tests, Go file bridge tests, and existing real-demo regression tests have passed. The native window, WebView2, file selection, drag and drop, and audio devices still need further testing on Windows hardware.

Character poses, moving map objects, some audio, and jump statistics include estimates from recorded samples. When reporting an Issue, please include the version, reproduction steps, map and demo sources, and the approximate time at which the problem occurs.
