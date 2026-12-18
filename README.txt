Unbobo KZ Demoplayer V0.2
UKD  ·  Windows x64

用 UKD 在本机查看 CS 1.6 个人视角录像，复盘跳跃，或把路线带回 UKS 制图。
可同时加载两份 Demo，进行同地图路线对比。
本文件对应 V0.2 历史版本，当前主线为 V0.7。
https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7
观看录像不需要安装游戏、UKS、浏览器或编译器，也不需要登录或连接 API。

快速开始

1. 把下载的 ZIP 完整解压到本机目录，双击 UKD.exe。首次启动会将桌面组件展开到
   %LOCALAPPDATA%\UnboboKZDemoplayer，请为系统盘预留足够空间。程序未签名。
2. 先按空格播放“潮汐栈道”。这是内置的模拟路线，可直接试用切换视角、录像对比、
   循环、导出和 UKS 联动。点击左上角地图名，选择“返回示例”即可重新体验。
3. 把自己的 .dem 和对应版本的 .bsp 拖进窗口，或点右上角“打开录像”多选。
   .wad 贴图库和普通 .zip 压缩包也可一起拖入。包内有多份录像时，可选一份播放。
   也可以将单个 .dem 或 .zip 拖到 UKD.exe 图标上启动。

设置

点击顶部“设置”或按 Ctrl + , 打开。设置窗口会暂停播放，关闭后按空格继续。
· 可选深色、浅色、跟随系统、红色、黄色、绿色和蓝色。首次使用沿用深色。
  跟随系统会自动响应深浅模式变化。地图、人物和两条路线的标识色保持原样。
· 鼠标灵敏度为 25%–300%，默认 100%，影响第三人称环绕和自由视角转向。
  第一人称保留录制时的视角。自由飞行速度为 60–1920 u/s，默认 480 u/s，
  按住 Shift 可临时提速到三倍。“恢复默认”只重置这两项视角控制。
· “显示推测的 MJ”默认关闭。开启后，缺少键码的录像也可用连续短蹲和离地动作推测小跳。
· 皮肤、视角参数和 MJ 选项会自动保存到当前用户的本机配置，地图目录单独保存。
· 点击“作者介绍”可查看波宝的留言和反馈邮箱。在设置或作者介绍里点击“体验 UKS 联动”，可将路线
  作为静态参考图和相机书签写入 UKS 工程副本。UKS 编辑器需单独使用。

人物与声音

· 打开“设置 → 人物与声音”切换角色。载入配套素材后默认使用 urban，
  可选 9 套 CS 1.6 人物和 UKD 跑者。按 2 从第三人称看动作，按 1 看第一人称。
  USP 是固定的回放外观，不随录像切换。取消“显示第一人称手部”可获得干净的视野。
· 内置示例的地面速度为 250 u/s，空中会加速。真实 DEM 使用录像中的速度数据。
  第三人称根据录像位置、视角和速度选择骨骼动作，姿态与原游戏可能有差异。
· 右下角拖动音量滑块，按 M 静音或恢复。对比时只播放主录像的声音。
  UKD 会记住音量、静音、手部显示和从列表选择的人物。单独导入的文件仅临时使用。
· 需要其他人物或声音时，点击“选择游戏目录”，选含 cstrike 和 valve 的 Half-Life
  文件夹或含 models 和 sound 的本地资源目录。该目录也用于匹配地图和纹理。
  人物通常位于 models/player/角色名/角色名.mdl，音效位于 sound/player。
  也可以点击“导入文件”或拖入人物 MDL、与当前录像匹配的 PCM WAV 或资源 ZIP。
  带独立贴图的人物请保留同目录下的同名 T.mdl。部分自定义骨骼和外置动作不受支持。
· UKD 优先按录像记录的时间播放对应 WAV。若没有录到移动声，程序会根据步伐、
  起跳和落地估算时机。缺少动作采样时会用内置或合成音效补足。可点击左上角地图名
  查看当前来源。语音、环境声及游戏的完整混音可能无法重现。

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
M                 切换静音
F                 专注模式                  F11               全屏

· 拖动下方速度曲线定位时间。A 和 B 都设好后自动循环，点击旁边的 × 清除区间。
· 第三人称拖动鼠标环绕，滚轮调远近。自由视角下拖动转向，WASD 移动，
  Q 下降，E 上升，按住 Shift 加速。画面上的按键反映录像中的输入。
· 右下角左侧的 WASD 显示主录像的移动方向，右侧依次是 J 跳、MJ 小跳和 C 蹲。
  MJ 专指滚轮上滑绑定蹲。默认仅在录像明确记录滚轮上滑蹲并且按键状态吻合时显示。
  许多 DEM 只记录了蹲动作，无法确认滚轮方向。这时普通点蹲和长蹲都显示 C。
  若开启推测，连续出现同帧按下、松开蹲的记录，并且有符合小跳的离地动作时，
  MJ 会以橙色亮起并标注“推测”。缺乏这些依据时仍显示 C。
  回放时短促的 J 和 MJ 会短暂留有余光，暂停或逐帧查看时只显示当前帧的输入。
· 点右侧任意一跳回到起跳位置。“导出”会另存带中文表头的 UTF-8 CSV。
  位移是估算起跳点与落地点之间的水平直线距离，不等同于两块跳台的边缘间距。
  u 为地图单位，u/s 为每秒地图单位。速度曲线上的橙色短标记表示轨迹断点。
· 点“录像对比”加入同图录像，可同时加载两份 Demo 进行同地图路线对比。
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
· 地图按静态场景展示，尚未还原动态机关、原天空盒和完整 HUD。
  掉帧、读点、传送、斜坡和连跳可能影响动作检测。
  跳跃次数、起落位置、速度统计只供复盘参考，请勿用作正式计时或比赛判定。
· DEM、BSP、UKS 工程单文件上限均为 128 MiB，WAD 单文件 64 MiB，合计 192 MiB。
  MDL 单文件 32 MiB，WAV 单文件 4 MiB，时长不超过 12 秒。
  一次最多选择 32 个本地文件，合计 384 MiB。单个 ZIP 上限 300 MB，支持普通
  Store / Deflate 压缩。加密、嵌套、分卷和 ZIP64 文件请先在本机解压。
· 录像、地图及工程均在本机处理。程序不会执行 DEM 内的控制台命令。
  本包不附带真实录像或游戏地图。本次公开历史包使用 UKD 跑者和 CC0 备用音效。
  可在设置中选择自己的本机游戏目录，载入已有的人物、USP 模型、贴图与游戏音效。
  素材权利以各自来源和许可为准。组件及 Kenney 备用音效的许可见 licenses 文件夹。

更新记录

V0.2
· 右下角分区显示 WASD 和 J、MJ、C。新增小跳识别，可在设置中开启 MJ 推测。
· 可切换 9 套 CS 1.6 人物，支持第一人称手部显示、第三人称骨骼动作和本地 MDL 导入。
· 支持回放录像中的声音事件、导入 WAV、调节音量和按 M 静音。
· 内置示例的地速改为 250 u/s，真实录像保留原始速度。优化了第一人称近处的轨迹显示。
· 更新作者介绍，统一窗口、设置和交付目录中的版本号。

V0.1
· 支持拖入 DEM、BSP、WAD 和 ZIP，提供三种视角、逐帧回看、倍速与 A/B 循环。
· 加入跳跃分析、同图录像对比、CSV 导出和 UKS 三视图联动。
· 增加设置页、七种皮肤、鼠标灵敏度、自由飞行速度和作者介绍，自动保存偏好。

作者介绍

大家好，我是Unbobo，aka波宝。

每次看 Demo 还要打开 CS？不，直接把 Demo 拖进 UKD 就能看了。

看大神的 Demo，我总想把进度条往回拖两秒。他从哪儿起跳的？空中怎么转的？怎么落地还比我快？

UKD，堂堂登场！

希望你在这里看懂别人的一跳，也能找到自己的跳法。想自己做张地图？还可以体验 UKS 联动，把录像轨迹带进三视图，对照落点调整跳台。

你还可以同时加载两份 Demo，进行同地图路线对比，更直观地观察不同的跳法。

如果遇到播不了的录像，或者有更顺手的点子，欢迎写信告诉我。

联系邮箱　eezzcsgo@gmail.com

English
=======

Unbobo KZ Demoplayer V0.2
UKD · Windows x64

Use UKD to watch CS 1.6 first-person demos locally, review jumps, and bring routes into UKS for mapping.
Load two demos at the same time to compare routes on the same map.
This guide describes the historical V0.2 release. The current mainline release is V0.7.
https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7
Watching a demo does not require installing the game, UKS, an external browser, or a compiler,
and does not require logging in or connecting an API.

Quick start

1. Extract the entire downloaded ZIP into a local folder and double-click UKD.exe.
   On first launch, desktop components are extracted into
   %LOCALAPPDATA%\UnboboKZDemoplayer. Keep enough free space on the system drive.
   The application is currently unsigned.
2. Press Space to play Tideway, the built-in simulated route. Use it to try the camera modes,
   demo comparison, looping, export, and UKS integration. Click the map name in the upper-left
   corner and choose “返回示例” (Return to sample) to open it again later.
3. Drag your .dem and the matching version of its .bsp into the window, or use “打开录像”
   (Open demo) in the upper-right corner to select multiple files. You can include .wad
   texture libraries and ordinary .zip archives. If an archive contains several demos,
   choose one to play. You can also start UKD by dragging one .dem or .zip onto UKD.exe.

Settings

Click “设置” (Settings) at the top, or press Ctrl + , to open settings. The settings window
pauses playback. Press Space to resume after closing it.
· Choose Dark, Light, Follow system, Red, Yellow, Green, or Blue. The initial theme is Dark.
  Follow system responds automatically when the system changes between light and dark mode.
  Map, character, and route identification colors keep their existing appearance.
· Mouse sensitivity ranges from 25% to 300%, with a default of 100%. It affects third-person
  orbiting and free-camera turning. First-person playback keeps the recorded view angles.
  Free-flight speed ranges from 60 to 1920 u/s, with a default of 480 u/s. Hold Shift to
  temporarily move three times faster. “恢复默认” (Restore defaults) resets these two
  camera controls only.
· “显示推测的 MJ” (Show inferred MJ) is off by default. When enabled, repeated short crouches
  and airborne motion can be used to infer small jumps in recordings without wheel keycodes.
· The theme, camera controls, and MJ option are saved automatically in the current user's
  local configuration. The map directory is saved separately.
· Click “作者介绍” (About the author) to read Bobao's introduction and feedback email.
  “体验 UKS 联动” (Try UKS integration) in Settings or the author page can write a route as
  static reference images and camera bookmarks into a copy of a UKS project. Open that
  project with the UKS editor separately.

Characters and audio

· Open “设置 → 人物与声音” (Settings → Characters and audio) to change characters.
  With the matching local assets loaded, urban is the default. There are nine CS 1.6
  characters and the UKD runner to choose from. Press 2 to watch third-person animation,
  or 1 for first person. The USP is a fixed replay appearance and does not switch weapons
  with the recording. Clear “显示第一人称手部” (Show first-person hands) for a clean view.
· The built-in sample has a ground speed of 250 u/s and accelerates in the air. Real demos
  use their recorded velocity data. Third-person skeletal animations are selected from
  recorded position, view angles, and velocity. Poses can differ from the original game.
· Drag the volume slider at the bottom right and press M to mute or unmute. Comparison
  playback uses only the main demo's sound. UKD remembers the volume, mute state, hand
  visibility, and characters selected from the list. Individually imported files apply
  only to the current session.
· For other characters or sounds, choose “选择游戏目录” (Choose game directory) and select
  a Half-Life folder containing cstrike and valve, or a local resource folder containing
  models and sound. The same directory is used to find maps and textures.
  Characters normally live at models/player/name/name.mdl, and movement sounds in sound/player.
  You can also use “导入文件” (Import files), or drag in a character MDL, a matching PCM WAV,
  or a resource ZIP. Keep a separate same-name T.mdl texture file beside the main model.
  Some custom skeletons and external animation groups are unsupported.
· UKD prioritizes WAV events at the times recorded in the demo. When movement sounds are
  missing, footstep, takeoff, and landing timing is estimated. Missing samples use built-in
  or synthesized fallback audio. Click the map name in the upper-left corner to inspect
  the current source. Voice, ambient audio, and the complete game mix may not be reproduced.

Maps and textures

· Open “地图资源” (Map resources), then “设置目录” (Set directory), and choose a Half-Life,
  cstrike, or maps folder. UKD remembers the directory and searches near the demo and the
  selected directory for the matching BSP and WAD files.
· Without a map you can still view the grid, player route, inputs, and speed. Click the
  status message at the lower left to add resources. For missing textures, use “选择 BSP / WAD”
  (Choose BSP / WAD) and add the corresponding WAD3 files.
· When the demo supplies a map checksum, UKD checks the BSP against it. An automatically
  located map with a different version falls back to route-only viewing. You can confirm
  a manually selected map for preview, but platforms may be misaligned. Check the map
  version before using the recording as a mapmaking reference.
· Use ordinary local folders. Network shares, directory junctions, and symbolic links
  are currently unsupported.

Playback and review

Space             Play or pause                 Ctrl + O         Open demo
Left / Right      Previous or next frame         Shift + arrows   Back or forward 5 seconds
Up / Down         Change playback speed          Home / End       Beginning or end
[ / ]             Previous or next jump          I / O            Set loop points A and B
L                 Toggle looping                T                Toggle the route
1 / 2 / 3         First person, third person, free camera
M                 Mute or unmute
F                 Focus mode                    F11              Fullscreen

· Drag the speed graph at the bottom to seek. Setting both A and B automatically enables
  looping. Click the × beside the controls to clear the interval.
· In third person, drag to orbit and scroll to change distance. In free flight, drag to look,
  use WASD to move, Q to descend, E to ascend, and hold Shift to accelerate. The key overlay
  shows the recorded player's inputs.
· The lower-right overlay groups WASD on the left and J for jump, MJ for the small jump,
  and C for crouch on the right. MJ specifically refers to crouch bound to wheel-up.
  By default it is displayed only when the demo explicitly records wheel-up crouching
  and the button state agrees. Many demos record crouching without the wheel direction.
  In those cases, both short taps and held crouches appear as C.
  With inference enabled, repeated same-frame crouch press/release records accompanied
  by matching airborne movement can light MJ in orange and mark it as inferred.
  Without sufficient evidence, C is used. Short J and MJ inputs retain a brief afterglow
  during playback. Paused and frame-stepped views show only the current frame's input.
· Click a jump in the list to return to takeoff. “导出” (Export) saves a UTF-8 CSV with
  Chinese column headings. Displacement is the estimated horizontal straight-line distance
  from takeoff to landing, rather than the edge-to-edge gap between platforms.
  u means map units and u/s means map units per second. Orange marks on the speed graph
  indicate route discontinuities.
· Click “录像对比” (Demo comparison) to load two demos at the same time and compare routes
  on the same map. The main route is cyan and the comparison route is orange.
  “首跳对齐” (Align first jump) aligns each demo's first detected complete takeoff.
  Check the positions if the recording starts with warm-up jumps. Use − / + to adjust
  by 0.1 seconds, click the time offset to reset it, and click × to remove the comparison.
  Original recordings are preserved.

UKS integration

1. Pause the playhead at the position you want to inspect and click “UKS 联动” (UKS integration).
2. For a real recording, choose the matching .uks.json three-view project, using project
   format version 2, and save a copy under a new filename. UKD preserves the original file
   and does not decompile the BSP into an editable map.
3. Open the copy in UKS. Under cameras and reference images, view the route and camera
   bookmarks in XY, XZ, and YZ orthographic views. Cyan shows the recorded camera path,
   green the start, pink the finish, and yellow the selected frame.
   This is a static reference layer and does not play the demo in UKS or enter BSP compilation.
   If all reference-image positions are already occupied, the application asks before
   replacing them in the copy. Check the project's coordinates and map version.
4. The built-in sample can be saved directly as a UKS practice project with 17 platforms,
   route images, and cameras. It omits decorative geometry, the map shell, and game entities,
   so it is a practice project rather than a complete publishable level.

Current scope

· Main testing covers CS 1.6 GoldSrc DEM protocol 5, network protocol 48, BSP v30, and WAD3.
  Old protocols, damaged recordings, and HLTV demos without a personal view may not play.
  Multiple-player viewpoint switching, CS:GO demos, CS2 demos, and MP4 export are unsupported.
· Maps are shown as static scenes. Dynamic mechanisms, the original map skybox, and the
  complete HUD are not reconstructed in this version. Missing frames, saved-position
  restores, teleports, slopes, and chained jumps can affect action detection.
  Jump counts, takeoff and landing positions, and speeds are review estimates and should
  not be used for official timing or competition decisions.
· DEM, BSP, and UKS project files have a 128 MiB per-file limit. WAD files have a 64 MiB
  per-file limit and a 192 MiB combined limit. MDL files have a 32 MiB limit. WAV files
  have a 4 MiB limit and a maximum duration of 12 seconds.
  Select at most 32 local files and 384 MiB at once. A ZIP may be up to 300 MB and use
  ordinary Store or Deflate compression. Extract encrypted, nested, multipart, and ZIP64
  archives locally before opening the individual files.
· Demos, maps, and projects are processed locally. Console commands stored in a demo are
  not executed. The package includes no real recordings or game maps. This public historical
  package uses the UKD runner and CC0 fallback sounds. Select your own local game directory
  in Settings to load existing characters, USP models, textures, and game audio.
  Resource rights depend on their sources and licenses. Component licenses and the Kenney
  fallback-audio notice are in the licenses folder.

Changelog

V0.2
· Split the key overlay into WASD and J, MJ, C groups. Added small-jump recognition and
  an optional MJ inference setting.
· Added nine selectable CS 1.6 characters, first-person hands, third-person skeletal
  animation, and local MDL import.
· Added recorded sound-event playback, WAV import, volume control, and the M mute key.
· Set the built-in sample's ground speed to 250 u/s while preserving recorded speeds
  in real demos. Improved nearby route rendering in first person.
· Updated the author introduction and unified the version in the window, settings,
  and delivery-directory names.

V0.1
· Added DEM, BSP, WAD, and ZIP drag and drop, three camera modes, frame stepping,
  playback speeds, and A/B looping.
· Added jump analysis, same-map demo comparison, CSV export, and UKS three-view integration.
· Added settings, seven themes, mouse sensitivity, free-flight speed, an author introduction,
  and automatic preference saving.

About the author

Hi everyone, I'm Unbobo, also known as Bobao（波宝）.

Opening CS every time you want to watch a demo? Just drag it into UKD and start watching.

When I watch a great player's demo, I always want to rewind a couple of seconds.
Where did they take off? How did they turn in the air? How did they land faster than me?

Here comes UKD!

I hope UKD helps you understand someone else's jump and find your own way through a map.
Want to make a map yourself? Try UKS integration to bring demo routes into orthographic
views and adjust platforms and landing positions against the recording.

You can also load two demos at the same time to compare routes on the same map and see different approaches more clearly.

If a demo will not play, or you have an idea that would make the app easier to use,
please email me.

Contact email  eezzcsgo@gmail.com
