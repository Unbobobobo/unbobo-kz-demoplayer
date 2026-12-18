# Unbobo KZ Demoplayer V0.1

UKD 的初版历史快照，用于在独立桌面窗口中观看 CS 1.6 个人视角 Demo、复盘跳跃，并把录像路线带回 UKS 制图。可同时加载两份 Demo，进行同地图路线对比。

本历史版本依据原始 `UKD-0.1.0-Source.zip` 整理，公开编号采用两段式 V0.1。原始归档保留为开发历史来源。

## 下载与试用

普通使用下载本版本 Release 中的 `UKD-0.1-Windows-x64.zip`，完整解压后双击 `UKD.exe`。源码附件为 `UKD-0.1-Source.zip`。本历史版本使用随包提供的 Electron 运行库，首次启动会将桌面组件展开到 Windows 用户缓存目录。程序尚未签名，Windows 实机运行仍待验证。

内置“潮汐栈道”是程序生成的模拟路线，可直接试用播放、视角、路线对比和 UKS 联动。真实录像与地图需由使用者提供，建议将 `.dem` 与同版本 `.bsp`、配套 `.wad` 或地图 ZIP 一起拖入窗口。

需要当前版本时，可前往 [UKD V0.7](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7)。

## 初版功能

- 支持主要测试范围内的 GoldSrc POV Demo、BSP v30、WAD3 和普通 ZIP。
- 提供播放、暂停、逐帧、倍速和 A/B 循环。
- 提供第一人称、第三人称环绕和自由飞行三种视角。
- 显示录像轨迹、速度曲线、按键与估算跳跃列表，支持跳跃汇总 CSV 导出。
- 可同时加载两份 Demo，进行同地图路线对比。主路线为青色，第二份录像为橙色，支持首跳对齐和每次 0.1 秒的手动偏移。
- 将路线三视图底图和相机书签写入 UKS 工程副本，保留原工程。
- 提供地图资源目录选择、BSP 校验和缺失地图的轨迹预览。

## 历史范围

主要支持 CS 1.6 DEM 协议 5、网络协议 48 的个人视角录像。此初版使用示意跑者和静态地图场景，尚未还原原版游戏人物、原天空盒、音效、动态机关及完整 HUD。专门的皮肤、灵敏度、作者介绍设置页与详细单跳横移复盘在后续版本中加入。

跳跃数量、位移、速度和第三人称动作均从录像采样分析，读点、传送、斜坡、连跳或掉帧可能影响结果。数据用于观看与制图参考，正式成绩请以相关社区的认证流程为准。

公开附件使用程序生成的示例场景与示意跑者，真实地图、录像和游戏资源由使用者自行准备。

## 构建与许可

构建需要 Node.js 22.2 或更新版本、Go 1.24 或更新版本，以及初版固定的 Electron 45.7.0 Windows x64 运行库。构建方法见 [BUILD.md](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.1/BUILD.md)，完整操作说明见 [README.txt](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.1/README.txt)。

UKD 原创代码采用 GNU GPL v3.0，SPDX 标识为 `GPL-3.0-only`。发布修改版时，应遵守许可并提供对应源码。完整条款见根目录 `LICENSE`，第三方许可见 `licenses/`。

---



## 发布附件

Windows 成品为 `UKD-0.1-Windows-x64.zip`，源码为 `UKD-0.1-Source.zip`，校验值见 `SHA256SUMS.txt`。这是重新整理的历史版本，使用当时的 Electron 运行时，附件由 Windows 构建流程生成。

# Unbobo KZ Demoplayer V0.1 — English

An initial-release historical snapshot of UKD for watching CS 1.6 POV demos in a standalone desktop window, reviewing jumps, and bringing recorded routes into UKS for mapmaking. Load two demos at the same time to compare routes on the same map.

This historical release was prepared from the original `UKD-0.1.0-Source.zip` archive. Its public version uses the two-component number V0.1. The original archive is retained as the development-history source.

## Download and try it

For normal use, download `UKD-0.1-Windows-x64.zip` from this release, extract the whole archive, and open `UKD.exe`. Source code is provided as `UKD-0.1-Source.zip`. This historical version includes an Electron runtime. The first launch extracts the desktop components into the Windows user cache directory. The application is unsigned and still needs validation on Windows hardware.

“Tideway” is a generated sample route for trying playback, camera modes, route comparison, and UKS integration. Supply your own real recordings and maps. Drag a `.dem` into the window together with the matching version of its `.bsp`, required `.wad` files, or a map ZIP.

For the current version, see [UKD V0.7](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7).

## Initial-release features

- Reads GoldSrc POV demos in the main tested protocol range, BSP v30, WAD3, and ordinary ZIP archives.
- Provides play, pause, frame stepping, playback speeds, and A/B loops.
- Provides first-person, third-person orbit, and free-flight camera modes.
- Shows recorded routes, speed curves, inputs, and an estimated jump list, with summary CSV export.
- Loads two demos simultaneously for same-map route comparison. The main route is cyan and the second route is orange, with first-jump alignment and manual offset adjustments in 0.1-second steps.
- Writes orthographic route reference images and camera bookmarks into a copy of a UKS project, preserving the original project.
- Provides game-resource directory selection, BSP checksums, and route-only previews when maps are missing.

## Historical scope

The main supported recording format is CS 1.6 POV DEM protocol 5, network protocol 48. This initial version uses a schematic runner and static map scenes. Original game characters, original skyboxes, audio, moving map objects, and the full HUD are not reconstructed. The dedicated theme, sensitivity, and author settings page and detailed single-jump strafe review were added in later versions.

Jump counts, displacement, speed, and third-person movement are analyzed from recorded samples. Saved-position loads, teleports, slopes, chained jumps, and dropped frames may affect the results. Data is intended for watching and mapmaking reference. Official records should follow the relevant community's verification process.

Public attachments use a generated sample scene and schematic runner. Users supply their own real maps, demos, and game resources.

## Build and license

Building requires Node.js 22.2 or newer, Go 1.24 or newer, and the Electron 45.7.0 Windows x64 runtime pinned by the original release. See [BUILD.md](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.1/BUILD.md) for the build process and [README.txt](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.1/README.txt) for the complete user guide.

Original UKD code is licensed under GNU GPL v3.0, with SPDX identifier `GPL-3.0-only`. When distributing modified versions, comply with the license and provide the corresponding source code. The complete terms are in the root `LICENSE`, and third-party licenses are in `licenses/`.


## Release assets

The Windows application is `UKD-0.1-Windows-x64.zip`, with source in `UKD-0.1-Source.zip` and hashes in `SHA256SUMS.txt`. This is a repackaged historical release using its original Electron runtime. Its attachments are generated by the Windows build workflow.
