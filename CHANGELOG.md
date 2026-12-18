# 更新记录

## V0.7
本次合并了三个阶段的工作，统一交付 V0.7。

- V0.5 阶段优化人物跑跳、收腿和转身的过渡，按可识别的 USP 记录播放手部动作。
  第三人称镜头避开可见的场景模型和移动机关，遮罩透明处可透过。
- V0.6 阶段加入常见地图机关的位置估算、场景模型动画与局部光照、环境音定位和缺件提示。
- V0.7 阶段加入同点对齐、路线分段与 CSV、单跳转向曲线、逆向定位和直线率。
- Windows 成品改用 Go 和系统 WebView2，移除随包分发的 Electron 和 Chromium。
  支持系统文件选择、拖放、分块读取、本机设置以及另存 CSV 和 UKS 副本。

## V0.4
- 修正铁丝网、栏杆和模型透明贴图在缩放时出现的蓝边，保留贴图中本来的蓝色。
- 第一人称手部去掉固定频率的摆动，改用录像视点数据，视场角跟随主画面。
- 自动匹配地图中的静态 MDL 和 gfx/env 天空盒，可直接读取地图 ZIP 或选择游戏目录。
- 地图资源页显示天空盒、模型载入情况和缺少的文件，单个资源损坏时仍可继续回放。
- 主副轨迹的细线和高亮带共用固定采样点，近镜头渐隐，缓解双轨重叠和贴墙时的闪烁。

## V0.3
- 右下角小跳键改为 DD（Drop Jump），保留原来的滚轮蹲识别规则和推测开关。
- 新增单跳复盘，可定位起跳、峰速和落地，逐段查看空中横移、转角、增速与同向率。
- 时间轴支持缩放、平移和跟随播放，单跳模式可按 L 循环，退出后恢复原有 A、B 标记。
- 支持导出整份录像的横移分段 CSV，或只将选中一跳的轨迹和相机书签带进 UKS。
- 内置示例加入 A、D 交替输入，便于直接体验复盘功能。

## V0.2
- 右下角分区显示 WASD 和 J、MJ、C。新增小跳识别，可在设置中开启 MJ 推测。
- 可切换 9 套 CS 1.6 人物，支持第一人称手部显示、第三人称骨骼动作和本地 MDL 导入。
- 支持回放录像中的声音事件、导入 WAV、调节音量和按 M 静音。
- 内置示例的地速改为 250 u/s，真实录像保留原始速度。优化了第一人称近处的轨迹显示。
- 更新作者介绍，统一窗口、设置和交付目录中的版本号。

## V0.1
- 支持拖入 DEM、BSP、WAD 和 ZIP，提供三种视角、逐帧回看、倍速与 A/B 循环。
- 加入跳跃分析、同图录像对比、CSV 导出和 UKS 三视图联动。
- 增加设置页、七种皮肤、鼠标灵敏度、自由飞行速度和作者介绍，自动保存偏好。

# Changelog — English

## V0.7

This release combines three development stages into a single V0.7 delivery.

- The V0.5 stage improved transitions for running, jumping, leg tucking, and turning, and plays first-person animations from identifiable USP records. The third-person camera avoids visible scene models and moving map objects, while transparent mask areas remain passable for camera visibility checks.
- The V0.6 stage added position estimates for common map mechanisms, scene-model animation, local lighting, ambient-audio positioning, and missing-resource information.
- The V0.7 stage added alignment at the current position, route splits and CSV, single-jump turn curves, opposite-direction-turning navigation, and straightness.
- The Windows application moved to Go and the system WebView2 runtime, removing the bundled Electron and Chromium runtime. It supports system file selection, drag and drop, chunked reads, local settings, and saving CSV files and UKS project copies.

## V0.4

- Fixed blue fringes on masked fence, railing, and model textures during scaling while preserving blue pixels that are part of the original opaque texture.
- First-person hand movement now uses recorded eye data in place of fixed-frequency sway, and its field of view follows the main camera.
- Automatically matches static MDLs and gfx/env skyboxes referenced by a map. Resources can be read directly from a map ZIP or a selected game directory.
- The map-resource panel shows skybox and model loading status and missing files. A damaged resource no longer prevents the rest of the demo from playing.
- Main and comparison route lines and highlight ribbons share fixed sample positions and fade near the camera, reducing flicker where routes overlap or approach walls.

## V0.3

- Renamed the small-jump key to DD (Drop Jump), retaining the existing wheel-crouch recognition rules and inference option.
- Added single-jump review with takeoff, peak-speed, and landing navigation, plus section-by-section air-strafe inputs, turn angles, speed gain, and matching-direction rate.
- Added timeline zooming, panning, and playback following. Press L to loop a single jump. Leaving review restores the previous A/B markers.
- Added strafe-section CSV export for the entire demo, and export of one selected jump's route and camera bookmarks to UKS.
- Added alternating A/D inputs to the built-in sample for trying the review tools.

## V0.2

- Split the key overlay into WASD and J/MJ/C sections. Added small-jump recognition and an MJ inference option in settings.
- Added nine selectable CS 1.6 characters, first-person hands, third-person skeletal animation, and local MDL import.
- Added playback of recorded sound events, WAV import, volume control, and the M mute key.
- Set the built-in sample's ground speed to 250 u/s while preserving real demos' recorded speeds. Improved nearby route rendering in first person.
- Updated the author introduction and unified the version displayed in the window, settings, and delivery directories.

## V0.1

- Added DEM, BSP, WAD, and ZIP drag and drop, three camera modes, frame stepping, playback speeds, and A/B looping.
- Added jump analysis, same-map demo comparison, CSV export, and UKS three-view integration.
- Added settings, seven themes, mouse sensitivity, free-flight speed, an author introduction, and automatic preference saving.
