# Unbobo KZ Demoplayer V0.2

UKD 的 V0.2 历史源码快照，发布目标为 Windows x64。可以在独立窗口中观看 CS 1.6 个人视角 Demo，**同时加载两份 Demo 进行同地图路线对比**，或将路线带回 UKS 制图。

[当前主线 V0.7](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7) · [本版操作说明](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.2/README.txt) · [历史构建说明](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.2/BUILD.md)

## 使用

从本版本的 Release 下载 `UKD-0.2-Windows-x64.zip`，完整解压后打开 `UKD.exe`。首次启动会在 `%LOCALAPPDATA%\UnboboKZDemoplayer` 展开 Electron 桌面组件。程序尚未签名。

先用内置“潮汐栈道”模拟路线试用。观看自己的录像时，拖入 `.dem`、匹配版本的 `.bsp` 和所需 `.wad`，也可一起拖入普通地图 ZIP。在设置中选择自己的 Half-Life / cstrike 目录，可查找本机的地图、人物和音效。

本次公开历史包使用 UKD 跑者与有来源记录的 CC0 备用音效。CS 人物、USP 模型和原游戏音效由使用者从自己的本机资源加载。

## 本版功能

- 播放、暂停、逐帧、倍速、A/B 循环和速度时间轴。
- 第一人称、第三人称环绕和 WASD 自由飞行，支持灵敏度、飞行速度与 Shift 加速。
- 同时加载两份同地图 Demo，显示青色主路线与橙色对比路线，可首跳对齐并按 0.1 秒微调偏移。
- 跳跃次数、起落位置、速度和水平位移汇总，支持 CSV 导出。
- WASD 与 J、MJ、C 分区按键显示，支持滚轮蹲识别、可选 MJ 推测和短促输入余辉。V0.2 历史界面保留当时的 MJ 名称。
- 从本机加载 GoldSrc Studio v10 人物、USP 手部和 PCM WAV，支持第三人称骨骼动作、声音事件、音量和静音。
- 七种皮肤、偏好保存、作者介绍，以及将全程轨迹、三视图参考图与相机书签写入 UKS 工程副本。

## 历史范围

主要测试 GoldSrc DEM 协议 5、网络协议 48、BSP v30 与 WAD3。使用与录像一致的地图版本。模型姿态、音效时机和跳跃数据包含估算，适合观看和制图参考。

V0.2 使用 Electron 桌面运行库。此版本地图按静态场景显示，没有后续版本的原天空盒、场景模型修复、单跳横移复盘或动态机关估算。需要这些功能时，可使用当前主线版本。

本版源码来自既有 V0.2 归档。本次公开整理补充了双语文档与发布所需许可，历史播放功能保持对应版本的范围。Windows 真机行为仍需实际操作验证。

## 构建

需要 Node.js 22.2+ 和 Go 1.24+。历史构建使用 Node.js 24.24.0、Go 1.24.4 与固定的 Electron 45.7.0 Windows x64 运行库。

```shell
node build.cjs
```

成功后使用 `build/UKD.exe`、`build/README.txt` 和 `build/licenses/`。程序构建可使用经过 SHA-256 校验的既有 Electron 缓存。完整流程与源码重建说明见 [BUILD.md](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.2/BUILD.md)。

## 作者

大家好，我是Unbobo，aka波宝。

每次看 Demo 还要打开 CS？不，直接把 Demo 拖进 UKD 就能看了。

希望你在这里看懂别人的一跳，也能找到自己的跳法。可以体验 UKS 联动，把轨迹带进三视图，对照落点调整跳台。

你还可以同时加载两份 Demo，进行同地图路线对比，更直观地观察不同的跳法。

联系邮箱　eezzcsgo@gmail.com

## 许可

UKD 原创代码采用 [GNU GPL v3.0](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.2/LICENSE)，SPDX 标识为 `GPL-3.0-only`。发布修改版时，应遵守 GPL 并提供对应源码。第三方组件和 CC0 备用音效按各自许可使用，许可与来源记录见 `licenses/`。

---



## 发布附件

Windows 成品为 `UKD-0.2-Windows-x64.zip`，源码为 `UKD-0.2-Source.zip`，校验值见 `SHA256SUMS.txt`。这是重新整理的历史版本，使用当时的 Electron 运行时，附件由 Windows 构建流程生成。

# Unbobo KZ Demoplayer V0.2 — English

A historical V0.2 source snapshot of UKD targeting Windows x64. Watch CS 1.6 POV demos in a standalone window, **load two demos at the same time to compare routes on the same map**, or bring routes into UKS for mapmaking.

[Current V0.7 release](https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7) · [V0.2 user guide](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.2/README.txt) · [Historical build guide](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.2/BUILD.md)

## Getting started

Download `UKD-0.2-Windows-x64.zip` from this version's Release, extract the complete archive, and open `UKD.exe`. On first launch, the application extracts its Electron desktop components into `%LOCALAPPDATA%\UnboboKZDemoplayer`. The application is currently unsigned.

Try the built-in Tideway simulated route first. To watch your own recording, drag in the `.dem`, the matching version of its `.bsp`, and any required `.wad` files. Ordinary map ZIPs can be loaded together with the demo. Select your own Half-Life / cstrike directory in Settings to find locally installed maps, characters, and sounds.

This public historical package uses the UKD runner and documented CC0 fallback sounds. Users can load CS characters, USP models, and original game sounds from their own local resources.

## Features in this version

- Play, pause, frame stepping, playback speeds, A/B looping, and a speed timeline.
- First-person, third-person orbit, and WASD free flight, with adjustable sensitivity and flight speed and temporary Shift acceleration.
- Load two demos of the same map at once. The main route is cyan and the comparison route is orange. Align the first detected jumps and fine-tune the offset in 0.1-second steps.
- Summaries of jump counts, takeoff and landing positions, speeds, and horizontal displacement, with CSV export.
- Separate WASD and J, MJ, C key displays, wheel-crouch recognition, optional inferred MJ, and a brief afterglow for short inputs. This historical V0.2 interface retains its original MJ label.
- Local GoldSrc Studio v10 characters, USP hands, and PCM WAV loading, with third-person skeletal animation, recorded sound events, volume control, and mute.
- Seven themes, saved preferences, an author introduction, and export of full routes, orthographic reference images, and camera bookmarks into a copy of a UKS project.

## Historical scope

The main tested formats are GoldSrc DEM protocol 5, network protocol 48, BSP v30, and WAD3. Use the same map version as the recording. Model poses, sound timing, and jump data include estimates intended for watching and mapmaking reference.

V0.2 uses an Electron desktop runtime. Its maps are displayed as static scenes. The original skyboxes, scenery model fixes, single-jump strafe review, and dynamic map-object estimates introduced later are outside this version's scope. Use the current mainline release for those features.

The source comes from the existing V0.2 archive. This publication preparation adds bilingual documentation and the required release licensing while retaining the corresponding historical playback features. Behavior on Windows hardware still requires manual validation.

## Building

You need Node.js 22.2+ and Go 1.24+. The historical build used Node.js 24.24.0, Go 1.24.4, and the pinned Electron 45.7.0 Windows x64 runtime.

```shell
node build.cjs
```

Use `build/UKD.exe`, `build/README.txt`, and `build/licenses/` after a successful build. The build can reuse the existing Electron cache after SHA-256 validation. See [BUILD.md](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.2/BUILD.md) for the complete workflow and clean-source rebuild details.

## About the author

Hi everyone, I'm Unbobo, also known as Bobao（波宝）.

Opening CS every time you want to watch a demo? Just drag the demo into UKD and start watching.

I hope UKD helps you understand someone else's jump and find your own approach. Try UKS integration to bring routes into orthographic views and adjust platforms against the recorded landing positions.

You can also load two demos at the same time to compare routes on the same map and see different approaches more clearly.

Contact email　eezzcsgo@gmail.com

## License

Original UKD code is licensed under [GNU GPL v3.0](https://github.com/Unbobobobo/unbobo-kz-demoplayer/blob/v0.2/LICENSE), with the SPDX identifier `GPL-3.0-only`. When distributing modified versions, comply with the GPL and provide the corresponding source code. Third-party components and CC0 fallback sounds retain their own licenses. Their license texts and source records are in `licenses/`.


## Release assets

The Windows application is `UKD-0.2-Windows-x64.zip`, with source in `UKD-0.2-Source.zip` and hashes in `SHA256SUMS.txt`. This is a repackaged historical release using its original Electron runtime. Its attachments are generated by the Windows build workflow.
