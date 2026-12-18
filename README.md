<div align="center">
<img src="src/ukd.png" width="88" alt="UKD 图标">

# Unbobo KZ Demoplayer

**UKD · V0.7 · Windows x64**

在独立窗口里观看 CS 1.6 个人视角 Demo，复盘跳跃，把路线带回 UKS。可同时加载两份 Demo，进行同地图路线对比。

</div>

![UKD 内置模拟路线与单跳复盘](docs/images/replay.png)

## 使用

1. 从本仓库的 **Releases** 下载 `UKD-0.7-Windows-x64.zip`，完整解压后打开 `UKD.exe`。
2. 先用内置的“潮汐栈道”模拟路线体验播放、视角和复盘。
3. 把自己的 `.dem` 与配套 `.bsp` 或地图 ZIP 拖进窗口。缺失资源时，点击地图状态补充文件，或在设置里选择自己的 Half-Life / cstrike 目录。

建议使用 Windows 10 / 11 x64。UKD 使用 Microsoft Edge WebView2 Evergreen Runtime，启动时若提示缺少运行时，可按提示前往微软安装。程序目前未签名。

[微软 WebView2 下载页](https://developer.microsoft.com/microsoft-edge/webview2/) · [完整使用说明](README.txt) · [更新记录](CHANGELOG.md)

## 已有功能

- **回放** — 播放、暂停、逐帧、倍速、A/B 循环与缩放时间轴。
- **视角** — 第一人称、第三人称环绕、WASD 自由飞行，灵敏度与速度可调。
- **输入显示** — WASD 与 J、DD、C 分区显示。缺乏滚轮键码时，可在设置中开启 DD 推测。
- **复盘** — 起跳与落地定位、空中横移、转向曲线、逆向定位、水平路长和直线率。
- **对比** — 可同时加载两份 Demo，进行同地图路线对比，支持首跳与同点对齐、路线分段及 CSV 导出。
- **地图** — BSP v30、WAD3、六面 TGA 天空盒、部分场景 MDL、光照及常见机关位置估算。
- **人物与声音** — 内置 UKD 跑者和备用音效，可载入本地 GoldSrc 人物、USP 手部及配套音效。
- **UKS 联动** — 将全程或单跳轨迹、三视图底图和相机书签写入 UKS 工程副本。
- **设置** — 深色、浅色、跟随系统与红黄绿蓝皮肤，自动保存本机偏好。

![UKD 同图路线分段与对比](docs/images/comparison.png)

![UKD 设置页](docs/images/settings.png)

## 版本下载

[下载当前版本 UKD V0.7](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7)

| 版本 | 内容 |
|---|---|
| [V0.7](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7) | 当前主线，Go 与系统 WebView2 |
| [V0.4](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.4) | 天空盒、场景模型、透明贴图与轨迹显示改进 |
| [V0.3](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.3) | 单跳复盘、时间轴、DD 与单跳 UKS 联动 |
| [V0.2](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.2) | 人物、声音、按键显示与设置 |
| [V0.1](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.1) | 初版历史快照，原归档内部编号为 0.1.0 |

每个版本都提供 Windows x64 成品、源码和 SHA-256 校验文件。历史版本保留当时的 Electron 运行时，详细功能以对应版本说明为准。

## 当前范围

主要支持 CS 1.6 的 GoldSrc DEM 协议 5、网络协议 48，以及 POV 个人视角录像。录像应配合同版本地图。HLTV、多玩家视角和其他游戏协议的支持有限。

人物姿态、机关触发、部分声音和跳跃统计根据录像采样估算。服务器插件、其他玩家触发和缺失的事件可能造成与游戏内回放不同的结果。复盘数据用于观看与制图参考，正式成绩请以对应社区的认证流程为准。

V0.7 已完成解析、渲染、桌面文件桥与真实录像回归。Windows 原生窗口、WebView2、拖放和音频设备仍需要更多玩家实测。欢迎带上版本、复现步骤与缺失资源路径反馈。

## 构建

需要 Node.js 22.2+、Go 1.24.4+ 和 Python 3.10+。推荐使用 Node.js 24。首次构建需要下载 `go.mod` 与 `go.sum` 固定的 Go 依赖。

```shell
node build.cjs --public
python verify.py
```

程序生成在 `build/UKD.exe`，两个发布 ZIP 与 SHA-256 校验文件生成在 `dist/V0.7/`。使用 Windows、macOS 或 Linux 构建时，目标都为 Windows x64。

`--public` 使构建使用内置模拟路线、UKD 跑者和备用音效。用户自己的地图、录像、模型和游戏音效通过播放器设置加载。

[详细构建说明](BUILD.md) · [贡献与反馈](CONTRIBUTING.md) · [第三方来源](THIRD_PARTY_NOTICES.md)

## 作者

大家好，我是Unbobo，aka波宝。

每次看 Demo 还要打开 CS？不，直接把 Demo 拖进 UKD 就能看了。

看大神的 Demo，我总想把进度条往回拖两秒。他从哪儿起跳的？空中怎么转的？怎么落地还比我快？

UKD，堂堂登场！

希望你在这里看懂别人的一跳，也能找到自己的跳法。想自己做张地图？还可以体验 UKS 联动，把录像轨迹带进三视图，对照落点调整跳台。

你还可以同时加载两份 Demo，进行同地图路线对比，更直观地观察不同的跳法。

如果遇到播不了的录像，或者有更顺手的点子，欢迎写信告诉我。

联系邮箱　eezzcsgo@gmail.com

## 许可证

Copyright (C) 2026 Unbobo（波宝）。UKD 原创代码采用 [GNU GPL v3.0](LICENSE)，SPDX 标识为 `GPL-3.0-only`。发布基于 UKD 的修改版时，应遵守 GPL 并提供对应源码。第三方组件和备用音效适用各自许可，具体见 [第三方来源](THIRD_PARTY_NOTICES.md)。

## English

### Unbobo KZ Demoplayer

**UKD · V0.7 · Windows x64**

Watch CS 1.6 POV demos in a standalone window, review your jumps, and bring routes back into UKS. Load two demos at the same time to compare routes on the same map.

![UKD built-in sample route and jump review](docs/images/replay.png)

### Getting started

1. Download `UKD-0.7-Windows-x64.zip` from this repository's **Releases**, extract the entire archive, and open `UKD.exe`.
2. Try playback, camera modes, and jump review with the built-in “Tideway” sample route.
3. Drag your `.dem` and its matching `.bsp` or map ZIP into the window. If resources are missing, click the map status to add files, or select your own Half-Life / cstrike directory in Settings.

Windows 10 / 11 x64 is recommended. UKD uses the Microsoft Edge WebView2 Evergreen Runtime. If startup reports a missing runtime, follow the prompt to install it from Microsoft. The application is currently unsigned.

[Microsoft WebView2 download](https://developer.microsoft.com/microsoft-edge/webview2/) · [Full user guide](README.txt) · [Changelog](CHANGELOG.md)

### Features

- **Playback** — Play, pause, step through frames, adjust playback speed, use A/B loops, and zoom the timeline.
- **Cameras** — First-person, third-person orbit, and WASD free flight, with adjustable sensitivity and movement speed.
- **Input display** — Separate WASD and J, DD, C displays. When scroll-wheel key codes are missing, inferred DD can be enabled in Settings.
- **Jump review** — Locate takeoff and landing, inspect air strafes and turn curves, find intervals where input and turning oppose each other, and view horizontal path length and straightness.
- **Comparison** — Load two demos at the same time to compare routes on the same map, with first-jump alignment, same-position alignment, route splits, and CSV export.
- **Maps** — BSP v30, WAD3, six-face TGA skyboxes, supported scenery MDLs, lighting, and estimated positions for common moving map objects.
- **Characters and audio** — A built-in UKD runner and fallback sounds, plus support for local GoldSrc character models, the USP viewmodel, and matching sounds.
- **UKS integration** — Write a full route or a single jump, orthographic reference images, and camera bookmarks into a copy of a UKS project.
- **Settings** — Dark, light, system, red, yellow, green, and blue themes, with preferences saved locally.

![UKD same-map route splits and comparison](docs/images/comparison.png)

![UKD settings](docs/images/settings.png)

### Version downloads

[Download the current UKD V0.7 release](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7)

| Version | Contents |
|---|---|
| [V0.7](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7) | Current mainline, using Go and system WebView2 |
| [V0.4](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.4) | Skybox, scenery model, masked texture and route-rendering improvements |
| [V0.3](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.3) | Single-jump review, timeline, DD and single-jump UKS integration |
| [V0.2](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.2) | Characters, sounds, key display and settings |
| [V0.1](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.1) | Initial historical snapshot, originally archived with internal version 0.1.0 |

Each release provides a Windows x64 application, source code and SHA-256 checksums. Historical versions retain their original Electron runtime. Refer to the corresponding release notes for their feature scope.

### Current scope

The main supported format is CS 1.6 GoldSrc DEM protocol 5, network protocol 48, with POV recordings. Use the same map version as the demo. Support for HLTV, switching between players, and other game protocols is limited.

Character poses, map triggers, some sounds, and jump statistics are estimated from recorded samples. Server plugins, triggers activated by other players, and missing events can produce results that differ from in-game playback. Review data is intended for watching and mapmaking reference. Official records should follow the relevant community's verification process.

V0.7 has passed parser, rendering, desktop file bridge, and real-demo regression tests. The Windows native window, WebView2, drag and drop, and audio devices still need more testing by players. Reports with the version, reproduction steps, and missing resource paths are welcome.

### Building

You need Node.js 22.2+, Go 1.24.4+, and Python 3.10+. Node.js 24 is recommended. The first build downloads the Go dependencies pinned by `go.mod` and `go.sum`.

```shell
node build.cjs --public
python verify.py
```

The executable is written to `build/UKD.exe`. The two release ZIPs and SHA-256 checksums are written to `dist/V0.7/`. Builds run on Windows, macOS, or Linux all target Windows x64.

`--public` uses the built-in sample route, UKD runner, and fallback sounds. Users load their own maps, demos, models, and game sounds through the player's settings.

[Detailed build guide](BUILD.md) · [Contributing and feedback](CONTRIBUTING.md) · [Third-party sources](THIRD_PARTY_NOTICES.md)

### About the author

Hi everyone, I'm Unbobo, also known as Bobao（波宝）.

Do I have to launch CS every time I want to watch a demo? With UKD, I can just drag the demo into the app and watch.

When I watch a great player's demo, I always want to rewind a couple of seconds. Where did they jump from? How did they turn in the air? How did they land faster than me?

Here comes UKD!

I hope UKD helps you understand someone else's jump and find your own way through a map. Want to make a KZ map yourself? Try the UKS integration to bring demo routes into orthographic views, then adjust platforms and landing spots against them.

You can also load two demos at the same time to compare routes on the same map and see different approaches more clearly.

If a demo will not play, or you have an idea that would make the app easier to use, please email me.

Contact email　eezzcsgo@gmail.com

### License

Copyright (C) 2026 Unbobo（波宝）. Original UKD code is licensed under [GNU GPL v3.0](LICENSE), with the SPDX identifier `GPL-3.0-only`. When distributing a modified version based on UKD, comply with the GPL and provide the corresponding source code. Third-party components and fallback sounds retain their own licenses. See [Third-party sources](THIRD_PARTY_NOTICES.md).
