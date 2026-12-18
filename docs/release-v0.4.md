# Unbobo KZ Demoplayer V0.4

**UKD · Windows x64 · 历史版本**

在独立窗口中观看 CS 1.6 个人视角 Demo。可同时加载两份 Demo，进行同地图路线对比，并把路线带回 UKS 制图。

本页对应 V0.4 的公开历史构建。当前主线版本可在 [UKD V0.7](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7) 获取。

## 本版功能

- **播放与视角** — 播放、暂停、逐帧、倍速和 A/B 循环，支持第一人称、第三人称环绕及自由视角。
- **双 Demo 同图对比** — 同时显示主路线与对比路线，支持首跳对齐及 0.1 秒偏移微调。
- **遮罩纹理** — 修正铁丝网、栏杆和模型透明贴图缩放时的蓝边。
- **第一人称手部** — 使用录像视点数据估算起伏，FOV 跟随主画面。
- **地图资源** — 从本地目录或保留路径的地图 ZIP 匹配静态场景 MDL 与六面 TGA 天空盒。
- **资源状态** — 显示天空盒、模型加载数量和缺件路径，单个资源损坏时可继续回放。
- **轨迹显示** — 主副路线细线与高亮带共用固定采样，近镜头渐隐。
- **复盘与 UKS** — 保留 V0.3 的单跳复盘、时间轴、横移分段 CSV 和 UKS 单跳导出。
- **设置** — 七种皮肤、鼠标灵敏度、自由飞行速度和本机偏好保存。

## 使用

1. 下载 `UKD-0.4-Windows-x64.zip`，完整解压后双击 `UKD.exe`。首次启动会把桌面组件展开到 `%LOCALAPPDATA%\UnboboKZDemoplayer`。
2. 先播放内置“潮汐栈道”模拟路线，或拖入自己的 `.dem` 和同版本 `.bsp`、配套 WAD 或 ZIP。
3. 点击“录像对比”载入同地图第二份 Demo。主路线为青色，对比路线为橙色，声音以主录像为准。
4. 需要原游戏人物或声音时，在设置中选择自己的 Half-Life / cstrike 目录。公开包使用内置 UKD 跑者与 Kenney CC0 备用音效。

[完整中英操作说明](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.4/README.txt) · [构建说明](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.4/BUILD.md)

## 范围与历史状态

主要支持 CS 1.6 的 DEM 协议 5、网络协议 48、BSP v30 和 WAD3。本版可读取静态场景模型和原天空盒，机关运动与场景动画仍有显示限制。人物姿态、跳跃统计和部分声音含估算，正式成绩请以社区认证为准。

这份历史构建保留原版功能，运行时使用 Electron。程序尚未签名，Windows 原生窗口、文件选择、拖放和音频设备仍需实际操作验证。

## 许可与作者

UKD 原创代码采用 [GPL-3.0-only](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.4/LICENSE)。第三方运行库、渲染库与备用音效按各自许可使用，文本见 `licenses/`。

作者为 Unbobo，aka 波宝。欢迎反馈体验和建议。

你还可以同时加载两份 Demo，进行同地图路线对比，更直观地观察不同的跳法。

联系邮箱　eezzcsgo@gmail.com

---



## 发布附件

Windows 成品为 `UKD-0.4-Windows-x64.zip`，源码为 `UKD-0.4-Source.zip`，校验值见 `SHA256SUMS.txt`。这是重新整理的历史版本，使用当时的 Electron 运行时，附件由 Windows 构建流程生成。

# Unbobo KZ Demoplayer V0.4 — English

**UKD · Windows x64 · Historical version**

Watch CS 1.6 POV demos in a standalone window. Load two demos at the same time to compare routes on the same map and bring routes into UKS for mapmaking.

This page accompanies the public historical build of V0.4. The current mainline release is available at [UKD V0.7](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7).

## Features in this version

- **Playback and cameras** — Play, pause, frame stepping, speed adjustment, and A/B loops, with first-person, third-person orbit, and free-camera modes.
- **Two-demo same-map comparison** — Display the main and comparison routes simultaneously, align first jumps, and adjust the time offset in 0.1-second increments.
- **Masked textures** — Fixes blue fringes on scaled fence, railing, and model transparency.
- **First-person hands** — Estimates hand motion from recorded eye data and follows the main camera's field of view.
- **Map resources** — Matches static scenery MDLs and six-face TGA skyboxes from local folders or map ZIPs with preserved paths.
- **Resource status** — Reports skybox and model loading status and missing paths. Individual damaged resources can be skipped.
- **Routes** — Main and comparison lines and highlight ribbons share fixed samples and fade near the camera.
- **Review and UKS** — Retains V0.3's single-jump review, timeline, strafe-section CSV, and single-jump UKS export.
- **Settings** — Seven themes, mouse sensitivity, free-flight speed, and locally saved preferences.

## Getting started

1. Download `UKD-0.4-Windows-x64.zip`, extract the entire archive, and open `UKD.exe`. First launch extracts the desktop components under `%LOCALAPPDATA%\UnboboKZDemoplayer`.
2. Try the built-in Tideway simulated route, or drag in your `.dem`, its matching map-version `.bsp`, and any required WAD or ZIP resources.
3. Click “录像对比” (Demo comparison) to load a second demo on the same map. The main route is cyan and the comparison route is orange. Audio follows the main recording.
4. For original game characters or sounds, select your own Half-Life / cstrike directory in Settings. The public package uses the built-in UKD runner and Kenney CC0 fallback sounds.

[Full bilingual user guide](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.4/README.txt) · [Build guide](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.4/BUILD.md)

## Scope and historical status

The main supported formats are CS 1.6 DEM protocol 5, network protocol 48, BSP v30, and WAD3. This version reads static scenery models and original skyboxes. Moving map objects and scenery animation remain limited. Character poses, jump statistics, and some audio are estimated. Follow the community's verification process for official records.

This historical build preserves its original features and uses Electron at runtime. The application is unsigned. The native Windows window, file selection, drag and drop, and audio devices still require manual testing.

## License and author

Original UKD code is licensed under [GPL-3.0-only](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.4/LICENSE). Third-party runtime, rendering-library, and fallback-audio licenses apply to their respective components. Their notices are in `licenses/`.

The author is Unbobo, aka Bobao（波宝）. Feedback and suggestions are welcome.

You can also load two demos at the same time to compare routes on the same map and see different approaches more clearly.

Contact email　eezzcsgo@gmail.com


## Release assets

The Windows application is `UKD-0.4-Windows-x64.zip`, with source in `UKD-0.4-Source.zip` and hashes in `SHA256SUMS.txt`. This is a repackaged historical release using its original Electron runtime. Its attachments are generated by the Windows build workflow.
