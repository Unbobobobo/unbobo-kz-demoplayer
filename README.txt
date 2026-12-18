Unbobo KZ Demoplayer V0.4
UKD  ·  Windows x64

用 UKD 在本机查看 CS 1.6 个人视角录像，复盘跳跃，或把路线带回 UKS 制图。
可同时加载两份 Demo，进行同地图路线对比。
观看录像不需要安装游戏、UKS、浏览器或编译器，也不需要登录或连接 API。

历史归档说明

本包为 V0.4 的公开历史构建，保留该版的功能范围。当前主线版本为 V0.7。
https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7
本公开包使用内置 UKD 跑者和 Kenney CC0 备用音效，需要游戏素材时请选择自己的本机资源。

快速开始

1. 把下载的 ZIP 完整解压到本机目录，双击 UKD.exe。首次启动会将桌面组件展开到
   %LOCALAPPDATA%\UnboboKZDemoplayer，请为系统盘预留足够空间。程序未签名。
2. 先按空格播放“潮汐栈道”。这是内置的模拟路线，可直接试用切换视角、录像对比、
   循环、导出和 UKS 联动。双击右侧第 3 跳，按 L 就能循环看这一跳。
   点击左上角地图名，选择“返回示例”即可重新体验。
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
· “显示推测的 DD”默认关闭。开启后，缺少键码的录像也可用连续短蹲和离地动作推测小跳。
· 皮肤、视角参数和 DD 选项会自动保存到当前用户的本机配置，地图目录单独保存。
· 点击“作者介绍”可查看波宝的留言和反馈邮箱。在设置或作者介绍里点击“体验 UKS 联动”，可将路线
  作为静态参考图和相机书签写入 UKS 工程副本。UKS 编辑器需单独使用。

人物与声音

· 打开“设置 → 人物与声音”切换角色。载入配套素材后默认使用 urban，
  可选 9 套 CS 1.6 人物和 UKD 跑者。按 2 从第三人称看动作，按 1 看第一人称。
  第一人称读取 v_usp.mdl 的网格、贴图、骨骼和待机动作。手部起伏根据录像中的视点
  变化估算，暂停和回看时跟随录像时间。USP 为固定外观，未逐帧还原录制时的所有动作。
  在设置中取消“显示第一人称手部”可获得干净的视野。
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
  点击“选择地图资源”可补入对应的 BSP、WAD3、MDL、TGA 或 ZIP。
· 建议一起拖入录像和完整地图 ZIP，保留 maps、models、gfx/env 的相对路径。
  使用解压后的地图时，可把目录设为 Half-Life、cstrike 或 maps。部分地图需要原游戏的
  通用模型，遇到缺件时先选择包含 cstrike 和 valve 的 Half-Life 文件夹。
· 地图资源会列出原天空盒的名称、已找到的面数、场景模型数量及缺件路径。
  天空盒从 gfx/env 中匹配 rt、bk、lf、ft、up、dn 六面 TGA。缺面或损坏时使用备用背景，
  不混用不同来源的天空名称。场景 MDL 依照实体坐标、朝向、皮肤和子模型静态摆放。
  可补齐缺件后再选一次目录，或拖入缺少的文件。多处引用同一模型只需要补一次。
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

· 拖动下方速度曲线定位，滚轮围绕鼠标所在时间缩放。按住 Shift 拖动或用鼠标中键
  拖动可以平移。双击时间轴或点“全程”还原视野。时间轴获得焦点后可按 +、− 和 0。
· A 和 B 都设好后自动循环，点击旁边的 × 清除区间。
· 第三人称拖动鼠标环绕，滚轮调远近。自由视角下拖动转向，WASD 移动，
  Q 下降，E 上升，按住 Shift 加速。画面上的按键反映录像中的输入。
· 右下角左侧的 WASD 显示主录像的移动方向，右侧依次是 J 跳、DD（Drop Jump，小跳）和 C 蹲。
  DD 专指滚轮上滑绑定蹲。默认仅在录像明确记录滚轮上滑蹲并且按键状态吻合时显示。
  许多 DEM 只记录了蹲动作，无法确认滚轮方向。这时普通点蹲和长蹲都显示 C。
  若开启推测，连续出现同帧按下、松开蹲的记录，并且有符合小跳的离地动作时，
  DD 会以橙色亮起并标注“推测”。缺乏这些依据时仍显示 C。
  回放时短促的 J 和 DD 会短暂留有余光，暂停或逐帧查看时只显示当前帧的输入。
· 点右侧任意一跳回到起跳位置。“导出”会另存带中文表头的 UTF-8 CSV。
  位移是估算起跳点与落地点之间的水平直线距离，不等同于两块跳台的边缘间距。
  u 为地图单位，u/s 为每秒地图单位。速度曲线上的橙色短标记表示轨迹断点。
· 点“录像对比”加入同图录像。青色为主路线，橙色为对比路线。
  “首跳对齐”对齐两次首次识别到的完整起跳。若录制前有热身跳，请核对位置。
  用 − / + 每次微调 0.1 秒，点时间差归零，点 × 移除对比。不会修改任何原录像。

单跳复盘

1. 单击右侧跳跃列表可暂停并定位。双击一行，或按 R 复盘离当前时间最近的一跳。
   主录像只显示本跳的轨迹，时间轴标出起跳和落地。按 [ 或 ] 切换上一跳、下一跳。
2. 点击起跳、落地或峰速可跳到对应时刻。横条中 A、D 表示单按该键，AD 表示双按，
   — 表示都没有按。点击色块中的任意位置精确定位，点击表格中的一行回到这段开头。
   段内增速是末速减初速。净增速是落地速度减起跳速度。转角按水平视角的变化估算。
3. 横移次数从第一次单按 A 或 D 算起，每次换边加一。中途松开或双按后回到同一侧
   不另计。同向率只看单按 A 或 D 且水平转向明确的时段，按时长计算 A 向左转和
   D 向右转所占的比例。没有可判断的时段时显示 —。这项估算不能替代插件成绩。
4. 按 L 从起跳前开始循环，最多保留起跳前 0.30 秒和落地后 0.25 秒，遇到录像断点
   自动缩短。按空格暂停，按 ← 或 → 逐帧查看。不开循环时，播放到本跳预览末尾会暂停。
   按 R 或 Esc 返回列表并恢复原有的 A、B 标记和循环设置。可在时间轴缩小后点选
   本跳预览范围外的时刻，回到完整录像。
5. 复盘面板的“分段 CSV”按钮会导出全程每一跳的横移明细。CSV 内转角左正右负，
   缺少判定依据的同向率留空。原列表的“导出”仍然每跳一行，只含跳跃汇总。

UKS 联动

1. 顶部“UKS 联动”带入全程轨迹。复盘面板的“本跳到 UKS”只带入起跳到落地
   之间的轨迹，省略前后预览时间。白色表示峰速，重合的书签只保留一个。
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
· 地图按静态场景展示，支持常见的 cycler、cycler_sprite 等实体引用的场景 MDL。
  尚未还原动态机关、场景动画、服务器插件生成的物件和完整 HUD。
  掉帧、读点、传送、斜坡和连跳可能影响动作检测。
  跳跃次数、起落位置、速度统计只供复盘参考，请勿用作正式计时或比赛判定。
· DEM、BSP、UKS 工程单文件上限均为 128 MiB，WAD 单文件 64 MiB，合计 192 MiB。
  MDL 单文件 32 MiB，WAV 单文件 4 MiB，时长不超过 12 秒。场景文件合计 96 MiB。
  TGA 支持 24 / 32 位真彩色和 RLE 压缩，单面最大 2048 × 2048，六面合计不超过 16 兆像素。
  一次最多选择 32 个本地文件，合计 384 MiB。单个 ZIP 上限 300 MB，支持普通
  Store / Deflate 压缩。加密、嵌套、分卷和 ZIP64 文件请先在本机解压。
· 录像、地图及工程均在本机处理。程序不会执行 DEM 内的控制台命令。
  本包不附带真实录像或游戏地图。本公开包使用内置 UKD 跑者和 Kenney CC0 备用音效。
  需要模型、贴图或原游戏音效时，请在设置中选择自己的本机资源。
  组件及 Kenney 备用音效的许可见 licenses 文件夹。

更新记录

V0.4
· 修正铁丝网、栏杆和模型透明贴图在缩放时出现的蓝边，保留贴图中本来的蓝色。
· 第一人称手部去掉固定频率的摆动，改用录像视点数据，视场角跟随主画面。
· 自动匹配地图中的静态 MDL 和 gfx/env 天空盒，可直接读取地图 ZIP 或选择游戏目录。
· 地图资源页显示天空盒、模型载入情况和缺少的文件，单个资源损坏时仍可继续回放。
· 主副轨迹的细线和高亮带共用固定采样点，近镜头渐隐，缓解双轨重叠和贴墙时的闪烁。

V0.3
· 右下角小跳键改为 DD（Drop Jump），保留原来的滚轮蹲识别规则和推测开关。
· 新增单跳复盘，可定位起跳、峰速和落地，逐段查看空中横移、转角、增速与同向率。
· 时间轴支持缩放、平移和跟随播放，单跳模式可按 L 循环，退出后恢复原有 A、B 标记。
· 支持导出整份录像的横移分段 CSV，或只将选中一跳的轨迹和相机书签带进 UKS。
· 内置示例加入 A、D 交替输入，便于直接体验复盘功能。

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

Unbobo KZ Demoplayer V0.4
UKD · Windows x64

Use UKD to watch CS 1.6 POV demos locally, review jumps, or bring routes into UKS for mapmaking.
Load two demos at the same time to compare routes on the same map.
Watching a recording requires no installed game, UKS editor, external browser, compiler, login, or API connection.

Historical archive

This is a public historical build of V0.4, preserving that version's feature set. The current mainline release is V0.7.
https://github.com/Unbobobobo/unbobo-kz-demoplayer/releases/tag/v0.7
The public package uses the built-in UKD runner and Kenney CC0 fallback sounds. Select your own local game resources in Settings when needed.

Quick start

1. Extract the entire ZIP into a local folder and double-click UKD.exe. On first launch, the desktop components are extracted under
   %LOCALAPPDATA%\UnboboKZDemoplayer. Leave enough free space on the system drive. The application is unsigned.
2. Press Space to play Tideway, the built-in simulated route. Use it to try camera switching, demo comparison, looping, export,
   and UKS integration. Double-click jump 3 in the list on the right and press L to loop it.
   To return to the sample, click the map name in the upper-left corner and select “返回示例” (Return to sample).
3. Drag your .dem and the matching version of its .bsp into the window, or click “打开录像” (Open demo) to select several files.
   Include .wad texture libraries and ordinary .zip archives as needed. If an archive contains multiple demos, choose one to play.
   A single .dem or .zip can also be dropped onto the UKD.exe icon to launch the player.

Settings

Click “设置” (Settings) at the top, or press Ctrl + , to open the settings window. Opening it pauses playback. Press Space to resume after closing it.
· Choose Dark, Light, Follow system, Red, Yellow, Green, or Blue. The initial theme is Dark. Follow system responds to system theme changes.
  Map, character, and route identification colors retain their existing appearance.
· Mouse sensitivity ranges from 25% to 300%, with a default of 100%. It affects third-person orbiting and free-camera turning.
  First-person playback retains the recorded view angles. Free-flight speed ranges from 60 to 1920 u/s, with a default of 480 u/s.
  Hold Shift to temporarily move three times faster. “恢复默认” (Restore defaults) resets only these two camera controls.
· “显示推测的 DD” (Show inferred DD) is off by default. When enabled, repeated short crouches and airborne motion can be used to infer
  a small jump in recordings without wheel keycodes.
· Theme, camera parameters, and the DD option are saved in the current user's local settings. The map directory is saved separately.
· “作者介绍” (About the author) contains Bobao's introduction and feedback email. In settings or the introduction, “体验 UKS 联动”
  (Try UKS integration) writes routes as static reference images and camera bookmarks into a copy of a UKS project. Use the UKS editor separately.

Characters and audio

· Open “设置 → 人物与声音” (Settings → Characters and audio) to change the character. With the corresponding local resources loaded,
  urban is selected by default. Nine CS 1.6 characters and the UKD runner are available. Press 2 for third-person animation or 1 for first-person playback.
  First-person playback reads the mesh, textures, bones, and idle animation from v_usp.mdl. Hand motion is estimated from recorded eye changes and follows
  demo time while paused or seeking. The USP is a fixed appearance, and not all original actions are reproduced frame by frame.
  Clear “显示第一人称手部” (Show first-person hands) for a clear view.
· The sample's ground speed is 250 u/s and increases while airborne. Real DEMs use recorded speed data. Third-person playback selects skeletal
  animations from recorded positions, view angles, and speeds. Poses may differ from the original game.
· Drag the volume slider near the lower-right corner, or press M to mute or unmute. Comparison playback uses audio from the main demo only.
  UKD remembers volume, mute, hand visibility, and characters selected from the list. Individually imported files are temporary.
· To use other characters or sounds, click “选择游戏目录” (Choose game directory) and select a Half-Life folder containing cstrike and valve,
  or a local resource directory containing models and sound. This directory is also used for map and texture lookup.
  Characters usually reside at models/player/character/character.mdl and sounds under sound/player.
  You may also use “导入文件” (Import files), or drop in a character MDL, a matching PCM WAV, or a resource ZIP.
  For a character with a separate texture file, keep the matching T.mdl in the same folder. Some custom skeletons and external animation groups are unsupported.
· UKD first tries to play matching WAVs at their recorded event times. If movement sounds were not recorded, it estimates timing from footsteps,
  takeoff, and landing. Built-in or synthesized sounds fill missing movement samples. Click the map name to see the current source.
  Voice, ambient audio, and the game's complete audio mix may not be reproduced.

Maps and textures

· In “地图资源” (Map resources), click “设置目录” (Set directory) and select Half-Life, cstrike, or maps. UKD remembers the directory and searches
  near the demo and in that directory for a same-named BSP and the matching WADs.
· Without a map, you can still inspect the grid, routes, keys, and speeds. Click the lower-left status to add resources.
  “选择地图资源” (Choose map resources) accepts the matching BSP, WAD3, MDL, TGA, or ZIP.
· Dragging in both a demo and its complete map ZIP is recommended. Preserve the relative maps, models, and gfx/env paths.
  For extracted maps, select Half-Life, cstrike, or maps. Some maps require common original-game models. If they are missing, select a Half-Life folder
  containing both cstrike and valve.
· The map-resource panel reports the original skybox name, available faces, scenery model instances, and missing paths. It looks in gfx/env for
  rt, bk, lf, ft, up, and dn TGA faces. A missing or damaged face causes a fallback background, and names from different skyboxes are not mixed.
  Scenery MDLs are placed statically using entity positions, angles, skins, and bodygroups. After adding missing resources, select the directory again
  or drag in the files. Multiple instances that reference one file need that resource only once.
· When a demo provides a map checksum, UKD compares it against the BSP. If automatic lookup finds a different map version, it shows the route only.
  A manually selected map can be previewed after confirmation, but platforms may be misaligned. Verify the map version before using routes for mapmaking.
· Use ordinary local folders. Network shares, directory junctions, and symbolic links are currently unsupported.

Playback and review

Space              Play or pause                    Ctrl + O          Open a demo
Left / Right       Previous or next frame           Shift + arrows    Move backward or forward 5 seconds
Up / Down          Change playback speed            Home / End        Beginning or end
[ / ]              Previous or next jump            I / O             Set loop start A and loop end B
L                  Toggle looping                   T                 Toggle routes
1 / 2 / 3          First-person, third-person, free camera
M                  Toggle mute
F                  Focus mode                       F11               Fullscreen

· Drag the speed curve to seek. Scroll to zoom around the time under the pointer. Shift-drag or middle-drag pans the timeline.
  Double-click the timeline or click “全程” (Full recording) to reset the view. With the timeline focused, +, −, and 0 are also available.
· Setting both A and B starts looping automatically. Click the adjacent × to clear the range.
· Drag to orbit in third person and scroll to change distance. In free camera, drag to turn, use WASD to move, Q to descend, E to ascend,
  and Shift to move faster. The on-screen keys show the recording's input.
· At the lower right, WASD shows the main demo's movement input. J is jump, DD is Drop Jump, and C is crouch.
  DD specifically refers to crouch bound to wheel-up. By default it lights only when the recording explicitly identifies wheel-up crouching
  and its button state agrees. Many DEMs record the crouch action without wheel direction. Ordinary taps and held crouches then appear as C.
  With inference enabled, repeated same-frame crouch-press and release records plus matching airborne motion can light DD in orange with an
  inferred label. Without that evidence, the display remains C. Brief J and DD presses leave a short afterglow during playback. Pausing or stepping
  through frames shows only the current frame's input.
· Click a jump in the list to return to its takeoff. “导出” (Export) saves a UTF-8 CSV with Chinese headers.
  Displacement is the estimated horizontal straight-line distance between takeoff and landing. It differs from the edge-to-edge gap between platforms.
  u denotes map units and u/s denotes map units per second. Short orange marks on the speed curve identify route discontinuities.
· Click “录像对比” (Demo comparison) to load a second demo and compare two routes on the same map. The main route is cyan and the comparison route is orange.
  “首跳对齐” (Align first jump) aligns the first detected complete takeoff in each recording. Check the position if a recording begins with warm-up jumps.
  Use − / + to adjust the offset by 0.1 seconds, click the time offset to reset it, and click × to remove the comparison. Original demos remain unchanged.

Single-jump review

1. Single-click a jump to pause and locate it. Double-click a row, or press R, to review the jump nearest the current time.
   The main route then shows only that jump, with takeoff and landing marked on the timeline. Use [ / ] to select adjacent jumps.
2. Click takeoff, landing, or peak speed to seek to that instant. In the input bar, A or D means the single key is held, AD means both are held,
   and — means neither is held. Click inside a colored segment to seek precisely, or click a table row to return to that section's start.
   Section gain is ending speed minus starting speed. Net gain is landing speed minus takeoff speed. Turn angles are estimated from horizontal view changes.
3. Strafe counting starts with the first single A or D input. Changing to the other side adds one. Releasing both keys or pressing both and then returning
   to the same side does not add a new strafe. The matching-direction rate considers only periods with one of A or D held and a clear horizontal turn.
   It measures the time spent turning left with A or right with D. If there is no classifiable period, the result is —. This estimate cannot replace plugin results.
4. Press L to loop from before takeoff, keeping up to 0.30 seconds before takeoff and 0.25 seconds after landing. Recording breaks shorten that padding.
   Space pauses and Left / Right steps through frames. Without looping, playback pauses at the end of the jump preview.
   R or Esc returns to the list and restores the previous A/B markers and loop setting. After zooming out, seeking outside the preview returns to the full demo.
5. “分段 CSV” (Section CSV) exports air-strafe details for every jump in the recording. Positive turn angles mean left and negative mean right.
   The rate is left blank when the input or turning evidence is insufficient. The main list's Export remains one summary row per jump.

UKS integration

1. The top “UKS 联动” button exports the full route. “本跳到 UKS” (This jump to UKS) exports only takeoff through landing, leaving out preview padding.
   White marks peak speed. Coincident bookmarks are deduplicated.
2. For a real recording, select the matching .uks.json orthographic project, using project format version 2, and save a copy with a new name.
   UKD leaves the original unchanged and does not decompile a BSP into an editable map.
3. Open the copy in UKS and use “相机与底图” (Cameras and reference images) to inspect XY, XZ, and YZ routes and camera bookmarks.
   Cyan shows the recorded-view route, green the start, pink the end, and yellow the selected frame. This is a static reference layer. It does not play
   inside UKS or participate in BSP compilation. If all reference-image slots are occupied, UKD asks for confirmation before replacing them in the copy.
   Verify project coordinates and map versions.
4. The built-in sample can be saved directly as a UKS practice project with 17 platforms, routes, and cameras. It omits decoration, the outer map shell,
   and game entities and is not a complete level ready for release.

Current scope

· The main tested formats are CS 1.6 GoldSrc DEM protocol 5, network protocol 48, BSP v30, and WAD3. Older protocols, damaged recordings,
  and HLTV demos without a POV may not play. Player switching, CS:GO demos, CS2 demos, and MP4 export are unsupported.
· Maps are displayed as static scenes, with scenery MDLs referenced by common cycler and cycler_sprite entities. Moving mechanisms, scenery animation,
  server-plugin objects, and the complete HUD are not reproduced. Dropped frames, checkpoint loading, teleports, slopes, and consecutive jumps can affect
  movement detection. Jump counts, takeoff and landing positions, and speed statistics are for review only. Use the community's official verification
  process for records or competitions.
· DEM, BSP, and UKS project files are each limited to 128 MiB. A WAD is limited to 64 MiB, with up to 192 MiB of WADs in total.
  An MDL may be up to 32 MiB. A WAV may be up to 4 MiB and 12 seconds long. Scenery resources total at most 96 MiB.
  TGA supports 24-bit and 32-bit truecolor and RLE compression, up to 2048 × 2048 per face and 16 million pixels across all six faces.
  Select at most 32 local files totaling 384 MiB at once. A ZIP may be up to 300 MB and use ordinary Store or Deflate compression.
  Extract encrypted, nested, multipart, and ZIP64 archives locally before opening their contents.
· Demos, maps, and projects are processed locally. UKD does not execute console commands embedded in DEMs. This package contains no real demo or game map.
  The public package uses the built-in UKD runner and Kenney CC0 fallback sounds. Select local game models, textures, and sounds in Settings as needed.
  Component and fallback-audio licenses are in the licenses folder.

Changelog

V0.4
· Fixed blue fringes on scaled masked fence, railing, and model textures while retaining opaque blue pixels in the original texture.
· Replaced fixed-frequency hand sway with recorded eye data and synchronized the viewmodel's field of view with the main camera.
· Added automatic matching of static scenery MDLs and gfx/env skyboxes, from map ZIPs or a selected game directory.
· Added skybox and model loading status and missing-resource paths. A damaged individual resource does not prevent other content from playing.
· Main and comparison route lines and highlight ribbons now share fixed samples and fade near the camera to reduce overlap and wall-adjacent flicker.

V0.3
· Renamed the small-jump key to DD (Drop Jump), preserving the wheel-crouch recognition rules and inference option.
· Added single-jump review with takeoff, peak-speed, and landing navigation, plus air-strafe sections, turning angles, speed gain, and matching-direction rate.
· Added timeline zooming, panning, and playback following. L loops a reviewed jump, and leaving review restores the previous A/B markers.
· Added strafe-section CSV for all jumps and export of one selected jump's route and camera bookmarks into UKS.
· Added alternating A/D input to the built-in sample for trying review tools.

V0.2
· Split the key overlay into WASD and J/MJ/C. Added small-jump recognition and an MJ inference option in settings.
· Added nine selectable CS 1.6 characters, first-person hands, third-person skeletal animation, and local MDL import.
· Added recorded sound-event playback, WAV import, volume control, and the M mute key.
· Set sample ground speed to 250 u/s while retaining real recordings' speed data. Improved nearby first-person route rendering.
· Updated the author introduction and unified version numbers across the window, settings, and delivery directories.

V0.1
· Added DEM, BSP, WAD, and ZIP drag and drop, three camera modes, frame stepping, playback speeds, and A/B loops.
· Added jump analysis, same-map demo comparison, CSV export, and UKS orthographic-view integration.
· Added settings, seven themes, mouse sensitivity, free-flight speed, an author introduction, and automatic preference saving.

About the author

Hi everyone, I'm Unbobo, aka Bobao（波宝）.

Opening CS every time you want to watch a demo? Just drag the demo into UKD and watch.

When I watch a great player's demo, I always want to rewind a couple of seconds. Where did they take off? How did they turn in the air?
How did they land faster than me?

Introducing UKD!

I hope UKD helps you understand someone else's jump and find your own route. Want to make a map yourself? Try UKS integration to bring demo routes
into orthographic views, then adjust platforms and landing spots against them.

You can also load two demos at the same time to compare routes on the same map and see different approaches more clearly.

If you find a demo that will not play, or have an idea that would make UKD easier to use, please email me.

Contact email　eezzcsgo@gmail.com
