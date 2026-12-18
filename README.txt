Unbobo KZ Demoplayer V0.1
UKD  ·  Windows x64  ·  初版历史快照

用 UKD 在本机查看 CS 1.6 个人视角录像，复盘跳跃，或把路线带回 UKS 制图。
可同时加载两份 Demo，进行同地图路线对比。
观看录像不需要安装游戏、UKS、浏览器或编译器，也不需要登录或连接 API。

历史来源

本历史版本依据原始 UKD-0.1.0-Source.zip 整理，公开编号为 V0.1。
需要当前版本时，请访问 https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7 。

快速开始

1. 把下载的 ZIP 完整解压到本机目录，双击 UKD.exe。首次启动会将桌面组件展开到
   %LOCALAPPDATA%\UnboboKZDemoplayer，请为系统盘预留足够空间。此测试版未签名。
2. 先按空格播放“潮汐栈道”。这是内置的模拟路线，可直接试用切换视角、录像对比、
   循环、导出和 UKS 联动。点击左上角地图名，选择“返回示例”即可重新体验。
3. 把自己的 .dem 和对应版本的 .bsp 拖进窗口，或点右上角“打开录像”多选。
   .wad 贴图库和普通 .zip 压缩包也可一起拖入。包内有多份录像时，可选一份播放。
   也可以将单个 .dem 或 .zip 拖到 UKD.exe 图标上启动。

地图与纹理

· 点击“地图资源”中的“设置目录”，可选择 Half-Life、cstrike 或 maps 文件夹。
  UKD 会记住该目录，之后会从录像附近及所设目录查找同名 BSP 和配套 WAD。
· 缺地图时仍可看网格、人物轨迹、按键和速度。点左下角状态提示补充资源。
  缺贴图时可选“选择 BSP / WAD”补入对应的 WAD3 文件。
· 录像提供地图校验值时，UKD 会核对 BSP。自动匹配到不同版本时只显示轨迹。
  手动选择后可以确认预览，跳台有可能错位。核对地图版本后再进行制图参考。
· 请使用普通的本地文件夹。网络共享、目录联接和符号链接暂不支持。

回放与复盘

空格              播放或暂停                Ctrl + O          打开录像
← / →             上一帧或下一帧            Shift + ← / →     前后 5 秒
↑ / ↓             调整播放倍速              Home / End        开始或末尾
[ / ]             上一跳或下一跳            I / O             设置循环起点 A 和终点 B
L                 开关循环                  T                 开关轨迹
1 / 2 / 3         第一人称、第三人称、自由视角
F                 专注模式                  F11               全屏

· 拖动下方速度曲线定位时间。A 和 B 都设好后自动循环，点击旁边的 × 清除区间。
· 第三人称拖动鼠标环绕，滚轮调远近。自由视角下拖动转向，WASD 移动，
  Q 下降，E 上升，按住 Shift 加速。画面上的按键反映录像中的输入。
· 点右侧任意一跳回到起跳位置。“导出”会另存带中文表头的 UTF-8 CSV。
  位移是估算起跳点与落地点之间的水平直线距离，不等同于两块跳台的边缘间距。
  u 为地图单位，u/s 为每秒地图单位。速度曲线上的橙色短标记表示轨迹断点。
· 点“录像对比”加入第二份同图录像，可同时加载两份 Demo，进行同地图路线对比。
  青色为主路线，橙色为对比路线。
  “首跳对齐”对齐两次首次识别到的完整起跳。若录制前有热身跳，请核对位置。
  用 − / + 每次微调 0.1 秒，点时间差归零，点 × 移除对比。不会修改任何原录像。

UKS 联动

1. 将播放头停在想检查的位置，点击“UKS 联动”。
2. 对于真实录像，选择与地图匹配的 .uks.json 三视图工程（工程格式第 2 版），
   用新文件名另存副本。UKD 不会覆盖原文件，也不会从 BSP 反编译出可编辑地图。
3. 在 UKS 中打开副本，到“相机与底图”查看 XY、XZ、YZ 三视图轨迹与相机书签。
   青色为录制视角轨迹，绿色为起点，粉色为终点，黄色为选定帧。
   这是静态参考图层，不会在 UKS 中播放。轨迹不参加 BSP 编译。
   若原有底图占满位置，会先征求确认，仅在副本里替换。请核对工程的坐标和版本。
4. 内置示例可直接另存 UKS 练习工程，含 17 个跳台、轨迹和相机。
   练习工程省略了装饰、地图外壳与游戏实体，不能直接作为完整关卡发布。

当前范围

· 主要测试 CS 1.6 的 GoldSrc DEM 协议 5、网络协议 48、BSP v30 和 WAD3。
  旧版协议、损坏录像和缺少个人视角的 HLTV 可能无法播放。不支持多人视角切换、
  CS:GO 或 CS2 录像。没有 MP4 导出功能。
· 地图按静态场景展示，未复原动态机关、原游戏模型、原天空盒、音效和完整 HUD。
  第三人称动作由采样数据推算。掉帧、读点、传送、斜坡和连跳可能影响检测。
  跳跃次数、起落位置、速度统计只供复盘参考，请勿用作正式计时或比赛判定。
· DEM、BSP、UKS 工程单文件上限均为 128 MiB，WAD 单文件 64 MiB，合计 192 MiB。
  一次最多选择 32 个本地文件，合计 384 MiB。单个 ZIP 上限 300 MB，支持普通
  Store / Deflate 压缩。加密、嵌套、分卷和 ZIP64 文件请先在本机解压。
· 录像、地图及工程均在本机处理。程序不会执行 DEM 内的控制台命令。
  本包不附带第三方游戏录像、地图或纹理。组件许可见 licenses 文件夹。

English
=======

Unbobo KZ Demoplayer V0.1
UKD · Windows x64 · Initial-release historical snapshot

Use UKD to watch CS 1.6 POV demos locally, review jumps, and bring routes into UKS for mapmaking.
Load two demos at the same time to compare routes on the same map.
Watching recordings requires no installed game, UKS, browser, compiler, login, or API connection.

Historical source

This historical release was prepared from the original UKD-0.1.0-Source.zip archive.
The public release number is V0.1. For the current version, visit
https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7 .

Quick start

1. Extract the entire downloaded ZIP into a local folder and double-click UKD.exe.
   On first launch, the desktop components are extracted into
   %LOCALAPPDATA%\UnboboKZDemoplayer. Leave sufficient free space on the system drive.
   This test release is unsigned.
2. Press Space to play Tideway, the built-in simulated route. Use it to try camera switching,
   demo comparison, looping, export, and UKS integration. Click the map name at the upper left
   and choose “返回示例” (Return to sample) to try it again.
3. Drag your .dem and the matching version of its .bsp into the window, or click
   “打开录像” (Open demo) at the upper right to select multiple files. Include .wad texture
   libraries and ordinary .zip archives if needed. When an archive contains multiple demos,
   select one to play. You may also start the application by dragging one .dem or .zip onto
   the UKD.exe icon.

Maps and textures

· Open “地图资源” (Map resources), then “设置目录” (Set directory), and choose a Half-Life,
  cstrike, or maps folder. UKD remembers this directory and searches near the demo and in
  the selected directory for a BSP with the same name and its required WAD files.
· When a map is missing, the grid, character route, inputs, and speed remain available.
  Click the status hint at the lower left to add resources. For missing textures, choose
  “选择 BSP / WAD” (Select BSP / WAD) to load the matching WAD3 files.
· When a demo supplies a map checksum, UKD checks the BSP. An automatically matched map
  with a different checksum falls back to route-only playback. A manually selected map can
  be previewed after confirmation, but the platforms may not line up. Confirm map versions
  before using the route as a mapping reference.
· Use ordinary local directories. Network shares, junctions, and symbolic links are unsupported.

Playback and review

Space             Play or pause             Ctrl + O          Open demo
Left / Right      Previous or next frame    Shift + Left/Right  Back or forward 5 seconds
Up / Down         Change playback speed     Home / End        Start or end
[ / ]             Previous or next jump     I / O             Set loop start A and end B
L                 Toggle looping            T                 Toggle routes
1 / 2 / 3         First-person, third-person, or free-flight camera
F                 Focus mode                F11               Fullscreen

· Drag the speed graph below the scene to seek. A loop starts automatically when both A and B
  are set. Click the nearby × to clear the interval.
· Drag to orbit in third person and scroll to change camera distance. In free flight, drag
  to look, use WASD to move, Q to descend, E to ascend, and hold Shift to move faster.
  The key display reflects the recorded player's inputs.
· Click a jump on the right to return to its takeoff. “导出” (Export) saves a UTF-8 CSV with
  Chinese column headers. Displacement is the estimated horizontal straight-line distance
  between takeoff and landing, which differs from platform edge-to-edge distance.
  u means map units, and u/s means map units per second. Orange marks on the speed graph
  indicate recording discontinuities.
· Click “录像对比” (Demo comparison) to add a second demo from the same map and load two
  demos at the same time for same-map route comparison. The main route is cyan, and the
  comparison route is orange. “首跳对齐” (Align first jump) aligns the first detected complete
  takeoff in each recording. Check the positions if a player made warm-up jumps before the run.
  Use − / + to adjust the offset by 0.1 seconds, click the offset to reset it, and click × to
  remove the comparison. Original recordings are preserved.

UKS integration

1. Move the playhead to the position you want to inspect and click “UKS 联动” (UKS integration).
2. For a real recording, select the matching .uks.json orthographic project using project
   format version 2, then save with a new filename. UKD preserves the original project.
   It does not decompile the BSP into an editable map.
3. Open the saved copy in UKS. In “相机与底图” (Cameras and reference images), view the
   XY, XZ, and YZ route references and camera bookmarks. Cyan shows the recorded eye route,
   green the start, pink the end, and yellow the selected frame. This is a static reference
   layer and does not play the recording inside UKS. The route is excluded from BSP compilation.
   If existing reference images fill the available slots, confirmation is required before
   replacing them in the copy. Check the project's coordinates and map version.
4. The built-in sample can be saved directly as a UKS practice project containing 17 platforms,
   the route, and cameras. It omits decoration, the map shell, and game entities, so it cannot
   be published directly as a complete level.

Current scope

· The main tested formats are CS 1.6 GoldSrc DEM protocol 5, network protocol 48, BSP v30,
  and WAD3. Older protocols, damaged recordings, and HLTV recordings lacking a personal view
  may not play. Player switching and CS:GO or CS2 demos are unsupported. MP4 export is absent.
· Maps are shown as static scenes. Moving map objects, original game models, original skyboxes,
  audio, and the full HUD are not reconstructed. Third-person motion is estimated from samples.
  Dropped frames, saved-position loads, teleports, slopes, and chained jumps may affect detection.
  Jump counts, takeoff and landing positions, and speed statistics are for review reference.
  Official timing and competition results should follow the relevant community's process.
· The single-file limit is 128 MiB for DEM, BSP, and UKS projects. WAD files are limited to
  64 MiB each and 192 MiB in total. Select at most 32 local files at once, totaling 384 MiB.
  Each ZIP is limited to 300 MB and supports ordinary Store or Deflate compression.
  Extract encrypted, nested, multipart, or ZIP64 archives locally before opening them.
· Demos, maps, and projects are processed locally. The application does not execute console
  commands from demos. This package includes no third-party game recordings, maps, or textures.
  Component licenses are in the licenses folder.
