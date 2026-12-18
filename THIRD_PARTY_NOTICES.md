# 第三方组件与素材

UKD 原创代码采用 [GPL-3.0-only](LICENSE)，Copyright (C) 2026 Unbobo（波宝）。本文件记录已经随源码或构建使用的第三方组件，各自的许可文本继续适用。

| 组件 | 用途 | 许可与来源 |
|---|---|---|
| Three.js | 地图、人物与轨迹渲染 | [MIT](licenses/Three-LICENSE.txt)，[上游](https://github.com/mrdoob/three.js) |
| Go | Windows 宿主与标准库 | [Go 许可](licenses/Go-LICENSE.txt)、[专利说明](licenses/Go-PATENTS.txt) |
| Wails v2.12.0 与构建所需 Go 模块 | 原生窗口、WebView2 及桌面文件交互 | [固定版本的依赖许可](licenses/ThirdParty-Go.txt)，准确版本见 [go.mod](desktop/go.mod) 与 [go.sum](desktop/go.sum) |
| Kenney Impact Sounds | 内置备用移动音效 | [CC0 来源与处理记录](licenses/Kenney-Impact-Sounds.txt)，[原素材页面](https://kenney.nl/assets/impact-sounds) |
| Electron | 可选的跨平台图形回归测试 | [测试工具许可](licenses/Electron-LICENSE.txt)。测试运行时由开发者另行准备，Windows 成品使用系统 WebView2 |
| Microsoft Edge WebView2 Runtime | Windows 本地界面的显示组件 | 由用户从微软安装，适用安装时的微软条款。[下载页](https://developer.microsoft.com/microsoft-edge/webview2/) |

`src/footsteps.js` 内嵌音效经过转码、调整增益与混音，来源记录保存在 Kenney 说明中。`src/three.min.js` 是第三方库文件，应连同其许可保留。

模型读取器参考了 GoldSrc Studio v10 的二进制字段与坐标格式，相关资料见 [Valve studio.h](https://github.com/ValveSoftware/halflife/blob/master/engine/studio.h)。项目支持用户选择自己的游戏资源。发布构建采用内置 UKD 跑者与备用音效。

构建脚本会依据实际链接的 Go 模块重新生成 `build/licenses/ThirdParty-Go.txt`。发布包应保留整个 `licenses/` 目录。

# Third-party components and resources — English

Original UKD code is licensed under [GPL-3.0-only](LICENSE), Copyright (C) 2026 Unbobo（波宝）. This document records third-party components included in the source or used during builds. Their own license terms continue to apply.

| Component | Purpose | License and source |
|---|---|---|
| Three.js | Map, character, and route rendering | [MIT](licenses/Three-LICENSE.txt), [upstream](https://github.com/mrdoob/three.js) |
| Go | Windows host and standard library | [Go license](licenses/Go-LICENSE.txt), [patent grant](licenses/Go-PATENTS.txt) |
| Wails v2.12.0 and required Go modules | Native window, WebView2, and desktop file interactions | [Licenses for pinned dependencies](licenses/ThirdParty-Go.txt). Exact versions are in [go.mod](desktop/go.mod) and [go.sum](desktop/go.sum) |
| Kenney Impact Sounds | Built-in fallback movement sounds | [CC0 source and processing records](licenses/Kenney-Impact-Sounds.txt), [original resource page](https://kenney.nl/assets/impact-sounds) |
| Electron | Optional cross-platform graphical regression tests | [Test tool license](licenses/Electron-LICENSE.txt). Developers provide the test runtime separately. The Windows application uses system WebView2 |
| Microsoft Edge WebView2 Runtime | Display component for the Windows local interface | Installed by the user from Microsoft and subject to the Microsoft terms presented during installation. [Download page](https://developer.microsoft.com/microsoft-edge/webview2/) |

The sounds embedded in `src/footsteps.js` have been transcoded, gain-adjusted, and mixed. Source records are retained in the Kenney notice. `src/three.min.js` is a third-party library file and should be retained together with its license.

The model reader references the binary fields and coordinate conventions of GoldSrc Studio v10. See [Valve studio.h](https://github.com/ValveSoftware/halflife/blob/master/engine/studio.h). Users can select their own game resources. Release builds use the built-in UKD runner and fallback sounds.

The build script regenerates `build/licenses/ThirdParty-Go.txt` from the Go modules actually linked into the application. Keep the entire `licenses/` directory with release packages.
