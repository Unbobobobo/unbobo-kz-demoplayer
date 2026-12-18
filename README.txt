Unbobo KZ Demoplayer V0.7
UKD  ·  Windows x64

用 UKD 在本机查看 CS 1.6 个人视角录像，复盘跳跃，或把路线带回 UKS 制图。
可同时加载两份 Demo，进行同地图路线对比。
观看时无需启动游戏、UKS 或外部浏览器，也不需要登录或连接 API。

快速开始

1. 把下载的 ZIP 完整解压到本机目录，双击 UKD.exe。建议使用 Windows 10 / 11 x64。
   UKD 使用系统的 Microsoft Edge WebView2 运行时。缺少时按提示前往微软下载页，
   安装 Evergreen Runtime 后重新打开。程序未签名。
   https://developer.microsoft.com/microsoft-edge/webview2/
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
  第一人称读取 v_usp.mdl 的网格、贴图和骨骼。能够确认模型和动作时，按录像时间
  播放对应序列。其余情况使用待机动作和视点起伏。USP 是固定外观，不会自动换枪。
  录像信息可查看匹配的动作记录。动作切换、步态和身体转向为近似还原。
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
  查看当前来源。部分地图支持环境声，切换时间时会重新定位。语音及完整游戏混音可能无法重现。

地图与纹理

· 点击“地图资源”中的“设置目录”，可选择 Half-Life、cstrike 或 maps 文件夹。
  UKD 会记住该目录，之后会从录像附近及所设目录查找同名 BSP 和配套 WAD。
  选择 Half-Life 时也会查找 cstrike_downloads、cstrike_addon 和 valve。
· 缺地图时仍可看网格、人物轨迹、按键和速度。点左下角状态提示补充资源。
  点击“选择地图资源”可补入对应的 BSP、WAD3、MDL、TGA 或 ZIP。
· 建议一起拖入录像和完整地图 ZIP，保留 maps、models、gfx/env 的相对路径。
  使用解压后的地图时，可把目录设为 Half-Life、cstrike 或 maps。部分地图需要原游戏的
  通用模型，遇到缺件时先选择包含 cstrike 和 valve 的 Half-Life 文件夹。
· 地图资源会列出原天空盒的名称、已找到的面数、场景模型数量及缺件路径。
  天空盒从 gfx/env 中匹配 rt、bk、lf、ft、up、dn 六面 TGA。缺面或损坏时使用备用背景，
  不混用不同来源的天空名称。场景 MDL 按实体坐标、朝向、皮肤和子模型摆放，
  支持部分循环动作与附近表面的光照。
  可补齐缺件后再选一次目录，或拖入缺少的文件。多处引用同一模型只需要补一次。
· 从左下角打开“地图资源”，可查看机关、场景动画、环境声音源及缺件。
  运动按地图和主录像的接触、触发时刻估算。拖动时间轴、倒回或循环时同步重算位置。
  如果与印象里的游戏表现不符，点“关闭机关估算”可将机关放回初始位置。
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
· 点“录像对比”加入同图录像，可同时加载两份 Demo，进行同地图路线对比。
  青色为主路线，橙色为对比路线。
  “首跳对齐”对齐两次首次识别到的完整起跳。若录制前有热身跳，请核对位置。
  用 − / + 每次微调 0.1 秒，点时间差归零，点 × 移除对比。不会修改任何原录像。
· 用“同点对齐”在副录像里找当前路线附近、朝向相近的位置。建议先暂停在经过路标、
  转角或平台的过程中。停留、重复经过、方向不同或数据中断时，可能无法可靠匹配。
  此时保留原偏移，换个位置再试。按键和声音仍以主录像为准。
· “路线分段”按主线这次起跳到下次起跳划分，最后一段到落地为止。点行定位，
  可导出 CSV。主线差值为主线用时减去对比用时，负数代表主线更快。均距是采样点间
  的平均空间偏差。未匹配的区间会保留原因，对比用时与差值留空。

单跳复盘

1. 单击右侧跳跃列表可暂停并定位。双击一行，或按 R 复盘离当前时间最近的一跳。
   主录像只显示本跳的轨迹，时间轴标出起跳和落地。按 [ 或 ] 切换上一跳、下一跳。
2. 点击起跳、落地或峰速可跳到对应时刻。横条中 A、D 表示单按该键，AD 表示双按，
   — 表示都没有按。点击色块中的任意位置精确定位，点击表格中的一行回到这段开头。
   段内增速是末速减初速。净增速是落地速度减起跳速度。转角按水平视角的变化估算。
   转向曲线上方是向左，下方是向右。橙色标出转向与单按的横移键相反的时段。
   点击“逆向”可定位最长的一段。水平路长按相邻采样位移累加，直线率为首尾水平
   直线距离除以水平路长。绕障碍时直线率较低很正常。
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
· 支持部分落板、平移门、旋转门、旋转物件、升降台和沿路径移动的平台。
  其他玩家的触发、复杂联动、服务器插件、部分声音和完整 HUD 无法从个人录像中可靠还原。
  掉帧、读点、传送、斜坡和连跳可能影响动作检测。
  跳跃次数、起落位置、速度统计只供复盘参考，请勿用作正式计时或比赛判定。
· DEM 单文件上限 256 MiB，最多 60 万个视角样本。BSP、UKS 工程各 128 MiB。
  WAD 单文件 64 MiB，合计 192 MiB。MDL 单文件 32 MiB，场景文件合计 96 MiB。
  普通动作 WAV 最多 4 MiB、12 秒，环境 WAV 最多 16 MiB、600 秒，同时最多 4 个
  环境声源。单批音频合计最多 24 MiB。
  TGA 支持 24 / 32 位真彩色和 RLE 压缩，单面最大 2048 × 2048，六面合计不超过 16 兆像素。
  一次最多选择 32 个本地文件，合计 384 MiB。单个 ZIP 上限 300 MB，支持普通
  Store / Deflate 压缩。加密、嵌套、分卷和 ZIP64 文件请先在本机解压。
· 录像、地图及工程均在本机处理。程序不会执行 DEM 内的控制台命令。
  本包不附带真实录像或游戏地图。此发布包使用内置 UKD 跑者与备用音效。
  可在设置中选择本机已有的游戏模型、贴图与音效，补充人物、场景和声音。
  素材权利以各自来源和许可为准。组件及 Kenney 备用音效的许可见 licenses 文件夹。

更新记录

V0.7
本次合并了三个阶段的工作，统一交付 V0.7。

· V0.5 阶段优化人物跑跳、收腿和转身的过渡，按可识别的 USP 记录播放手部动作。
  第三人称镜头避开可见的场景模型和移动机关，遮罩透明处可透过。
· V0.6 阶段加入常见地图机关的位置估算、场景模型动画与局部光照、环境音定位和缺件提示。
· V0.7 阶段加入同点对齐、路线分段与 CSV、单跳转向曲线、逆向定位和直线率。
· Windows 成品改用 Go 和系统 WebView2，移除随包分发的 Electron 和 Chromium。
  支持系统文件选择、拖放、分块读取、本机设置以及另存 CSV 和 UKS 副本。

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

开源许可

Copyright (C) 2026 Unbobo（波宝）。
UKD 原创代码采用 GNU General Public License v3.0，SPDX 标识为 GPL-3.0-only。
你可以遵照该许可运行、修改和再分发。分发修改版时，应按 GPL 提供对应源码并保留必要声明。
软件按现状提供，不提供适销性或特定用途适用性的担保，详细条款见同目录 LICENSE。
第三方组件与素材来源见 THIRD_PARTY_NOTICES.md 和 licenses 文件夹。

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

Unbobo KZ Demoplayer V0.7
UKD · Windows x64

Use UKD to watch CS 1.6 first-person demos locally, review jumps, and bring routes into UKS for mapping.
Load two demos at the same time to compare routes on the same map.
Playback runs in UKD's own window. It requires no game session, UKS session, external browser, login, or API connection.

Quick start

1. Extract the entire downloaded ZIP into a local folder and double-click UKD.exe.
   Windows 10 / 11 x64 is recommended. UKD uses the system Microsoft Edge WebView2 runtime.
   If it is missing, follow the startup prompt to Microsoft's download page, install the
   Evergreen Runtime, and reopen UKD. The application is currently unsigned.
   https://developer.microsoft.com/microsoft-edge/webview2/
2. Press Space to play Tideway, the built-in simulated route. Use it to try the camera modes,
   demo comparison, looping, export, and UKS integration. Double-click jump 3 in the list on
   the right and press L to loop that jump. To return to it later, click the map name in the
   upper-left corner and choose “返回示例” (Return to sample).
3. Drag your .dem and the matching version of its .bsp into the window, or click
   “打开录像” (Open demo) in the upper-right corner to select multiple files.
   You can include .wad texture libraries and ordinary .zip archives. If an archive contains
   several demos, choose one to play. You can also start UKD by dragging a single .dem
   or .zip onto the UKD.exe icon.

Settings

Click “设置” (Settings) at the top, or press Ctrl + , to open settings. Opening this window
pauses playback. Press Space to resume after closing it.
· Choose Dark, Light, Follow system, Red, Yellow, Green, or Blue. The initial theme is Dark.
  Follow system responds automatically to changes in the system's light or dark mode.
  Map, character, and route identification colors retain their existing appearance.
· Mouse sensitivity ranges from 25% to 300%, with a default of 100%. It affects third-person
  orbiting and free-camera turning. First-person playback keeps the recorded view angles.
  Free-flight speed ranges from 60 to 1920 u/s, with a default of 480 u/s. Hold Shift to
  temporarily move three times faster. “恢复默认” (Restore defaults) resets these two
  camera controls only.
· “显示推测的 DD” (Show inferred DD) is off by default. When enabled, repeated short crouches
  and airborne motion can be used to infer a small jump in demos without wheel keycodes.
· The theme, camera parameters, and DD option are saved automatically in the current user's
  local preferences. The map directory is saved separately.
· Click “作者介绍” (About the author) to read Bobao's introduction and feedback email.
  “体验 UKS 联动” (Try UKS integration), available in settings and the author introduction,
  can write a route as static reference images and camera bookmarks into a copy of a UKS
  project. Open that project with the UKS editor separately.

Characters and audio

· Open “设置 → 人物与声音” (Settings → Characters and audio) to change the character.
  With the corresponding local assets loaded, urban is the default. The available choices
  include nine CS 1.6 characters and the built-in UKD runner. Press 2 for third-person
  animation or 1 for first-person playback.
  The first-person view reads the mesh, textures, and bones from v_usp.mdl. When the model
  and animation can be identified, the corresponding sequence follows the demo clock.
  Other cases use the idle sequence and recorded eye movement. The USP appearance is fixed,
  so weapons do not switch automatically. Demo information shows matched animation records.
  Animation transitions, gait, and body turning are approximate. Clear
  “显示第一人称手部” (Show first-person hands) in settings for an unobstructed view.
· The built-in sample has a ground speed of 250 u/s and gains speed in the air. Real DEMs
  use their recorded velocity data. Third-person skeletal animations are selected from the
  recorded position, angles, and speed, so poses may differ from the original game.
· Adjust the volume slider in the lower-right corner. Press M to mute or restore audio.
  Comparisons play audio from the main demo only. UKD remembers volume, mute, hand visibility,
  and characters chosen from the list. Individually imported files are temporary.
· To load other characters or sounds, click “选择游戏目录” (Choose game directory).
  Select a Half-Life folder containing cstrike and valve, or a local resource folder with
  models and sound. This directory is also used to match maps and textures.
  Player models are usually in models/player/character/character.mdl, and movement sounds
  are in sound/player. You can also click “导入文件” (Import files) or drag in a character
  MDL, a PCM WAV matching the current demo, or a resource ZIP. For characters with separate
  texture files, keep the corresponding T.mdl in the same directory. Some custom skeletons
  and external animation sequences are unsupported.
· UKD prioritizes matching WAV playback to recorded sound-event times. If movement sounds
  were not recorded, it estimates timing from footsteps, takeoff, and landing. Built-in or
  synthesized sounds fill gaps when action samples are missing. Click the map name in the
  upper-left corner to inspect the current audio source. Some maps support ambient sounds,
  which are repositioned when seeking. Voice and the complete game audio mix may be unavailable.

Maps and textures

· In “地图资源” (Map resources), click “设置目录” (Set directory) to choose a Half-Life,
  cstrike, or maps folder. UKD remembers it and searches near the demo and in that directory
  for the matching BSP and WAD files. Choosing Half-Life also searches cstrike_downloads,
  cstrike_addon, and valve.
· With a map missing, you can still view a grid, character routes, inputs, and speed.
  Click the status message in the lower-left corner to add resources.
  “选择地图资源” (Choose map resources) accepts the corresponding BSP, WAD3, MDL, TGA, or ZIP.
· Dragging in the demo together with its complete map ZIP is recommended. Preserve relative
  paths such as maps, models, and gfx/env. For extracted maps, set the directory to Half-Life,
  cstrike, or maps. Some maps depend on common game models. If resources are missing, first
  choose a Half-Life folder containing both cstrike and valve.
· Map resources lists the original skybox name, the number of loaded faces, scene-model
  counts, and missing paths. Skyboxes use six TGA faces from gfx/env with the suffixes rt, bk,
  lf, ft, up, and dn. Missing or damaged faces produce the fallback background. Faces from
  different skybox names are not mixed. Scene MDLs are placed using entity position, angles,
  skin, and bodygroup information. Some looping animations and lighting sampled from nearby
  surfaces are supported. After adding missing files, select the directory again or drag in
  the missing files. A model referenced in several places needs to be supplied only once.
· Open “地图资源” (Map resources) from the lower-left corner to inspect moving objects,
  scene animations, ambient sound sources, and missing files. Movement is estimated from map
  parameters and contact or trigger times in the main demo. Seeking, rewinding, and looping
  recalculate positions consistently. If the result differs from the game behavior you expect,
  click “关闭机关估算” (Disable moving-object estimation) to restore initial positions.
· When the demo provides a map checksum, UKD checks the BSP. An automatically located map
  with a different version leaves playback in route-only mode. A manually selected map can
  be previewed after confirmation, although platforms may be misaligned. Check the map
  version before using a route as a mapping reference.
· Use ordinary local folders. Network shares, directory junctions, and symbolic links are
  currently unsupported.

Playback and review

Space             Play or pause                 Ctrl + O           Open a demo
← / →             Previous or next frame        Shift + ← / →      Seek backward or forward 5 seconds
↑ / ↓             Change playback speed         Home / End         Start or end
[ / ]             Previous or next jump         I / O              Set loop markers A and B
L                 Toggle looping                T                  Toggle the route
1 / 2 / 3         First-person, third-person, free camera
M                 Toggle mute
F                 Focus mode                    F11                Full screen

· Drag the speed graph at the bottom to seek. Use the mouse wheel to zoom around the time
  under the pointer. Shift-drag or middle-drag to pan. Double-click the timeline or click
  “全程” (Full route) to restore the full range. With the timeline focused, use +, −, and 0.
· Setting both A and B enables looping automatically. Click the adjacent × to clear the range.
· Drag to orbit in third person, and use the wheel to change the distance. In free-camera
  mode, drag to turn, use WASD to move, Q to descend, E to ascend, and hold Shift to accelerate.
  The on-screen key display reflects recorded inputs.
· In the lower-right overlay, WASD on the left shows the main demo's movement inputs.
  On the right are J for jump, DD (Drop Jump, a small jump), and C for crouch.
  DD specifically refers to crouch bound to scrolling the mouse wheel upward. By default,
  it appears only when the demo explicitly records this wheel-up crouch input and its button
  state matches. Many DEMs record crouching without the wheel direction. Ordinary crouch
  taps and held crouches then appear as C. If inference is enabled, repeated press-and-release
  crouch records within the same frame, combined with suitable airborne motion, light DD
  in orange with the label “推测” (Inferred). Without that evidence, the overlay shows C.
  Brief J and DD inputs leave a short afterglow during playback. Paused and frame-stepped
  playback shows inputs for the current frame only.
· Click a jump on the right to return to its takeoff. “导出” (Export) saves a UTF-8 CSV with
  Chinese column headings. Displacement is the estimated horizontal straight-line distance
  from takeoff to landing. It differs from the edge-to-edge gap between two platforms.
  u means map units, and u/s means map units per second. Short orange marks on the speed
  graph identify route discontinuities.
· Click “录像对比” (Demo comparison) to load two demos at the same time and compare routes
  on the same map. The main route is cyan, and the comparison route is orange. “首跳对齐” (Align first jump) aligns the first complete
  detected takeoff in each recording. Check the positions if warm-up jumps were recorded.
  Use − / + to adjust the offset by 0.1 seconds at a time. Click the offset to reset it to zero,
  or × to remove the comparison. Original recordings remain unmodified.
· “同点对齐” (Align at current position) searches the comparison demo for a nearby position
  with a similar travel direction. Try pausing while passing a landmark, corner, or platform.
  Stationary sections, repeated passages, opposite directions, and gaps may prevent a reliable
  match. UKD then keeps the existing offset, and you can try another position. Inputs and
  audio continue to come from the main demo.
· “路线分段” (Route splits) divides the main route from one takeoff to the next, with the
  final segment ending at landing. Click a row to seek, or export the table as CSV.
  The main-route difference is the main duration minus the comparison duration. A negative
  value means the main route is faster. Mean distance is the average spatial deviation between
  matched sample points. Unmatched segments retain an explanation, with comparison duration
  and time difference left blank.

Single-jump review

1. Click the jump list on the right to pause and seek. Double-click a row, or press R to review
   the jump nearest the current time. The main demo then shows this jump's route, and the
   timeline marks takeoff and landing. Press [ or ] to select the previous or next jump.
2. Click takeoff, landing, or peak speed to seek to that time. In the horizontal input bar,
   A and D mean that key alone is held, AD means both are held, and — means neither is held.
   Click anywhere within a colored section to seek precisely, or click a table row to go to
   that section's start. Section speed gain is end speed minus start speed. Net speed gain
   is landing speed minus takeoff speed. Turn angle is estimated from horizontal view-angle
   changes. The turn curve shows left turns above the baseline and right turns below it.
   Orange marks periods when turning is opposite to the direction of the single strafe key.
   Click “逆向” (Opposite-direction turning) to find the longest continuous such period.
   Horizontal path length sums movement between neighboring samples. Straightness is the
   horizontal straight-line distance between the endpoints divided by path length. Lower
   straightness is normal when a route goes around obstacles.
3. Strafe counting starts with the first A-only or D-only input, then increases for each
   change of side. Releasing the keys or holding both before returning to the same side
   does not add another strafe. The matching-direction rate considers periods with a single
   A or D input and a clear horizontal turn. It measures, by duration, the share of A-left
   and D-right turning. If there are no eligible periods, the value is —. This estimate cannot
   replace a plugin's result.
4. Press L to loop from shortly before takeoff. The preview includes up to 0.30 seconds before
   takeoff and 0.25 seconds after landing, shortened automatically at recording discontinuities.
   Press Space to pause and ← or → to step frames. With looping off, playback pauses at the
   end of the jump preview. Press R or Esc to return to the list and restore the previous A/B
   markers and loop setting. You can also zoom out and select a time outside the jump preview
   to return to the full recording.
5. The review panel's “分段 CSV” (Strafe sections CSV) exports strafe details for every jump
   in the demo. CSV turn angles are positive to the left and negative to the right. A matching-
   direction rate is left blank when there is insufficient evidence. “导出” (Export) in the
   original list still produces one summary row per jump.

UKS integration

1. “UKS 联动” (UKS integration) at the top brings in the full route. “本跳到 UKS” (This jump
   to UKS) in the review panel includes only takeoff through landing, leaving out the preview
   time before and after. White marks peak speed. Coincident bookmarks are deduplicated.
2. For a real demo, choose the matching .uks.json three-view project, using project format
   version 2, and save a copy under a new name. UKD preserves the original project and does
   not decompile a BSP into an editable map.
3. Open the copy in UKS and go to “相机与底图” (Cameras and reference images) to view the XY,
   XZ, and YZ routes and camera bookmarks. Cyan indicates the recorded camera route, green the
   start, pink the finish, and yellow the selected frame. These are static reference layers.
   They do not play back in UKS or participate in BSP compilation. If existing reference
   images fill the available slots, UKD asks before replacing them in the copy. Check the
   project's coordinates and version.
4. The built-in sample can be saved directly as a UKS practice project containing 17 platforms,
   a route, and cameras. It omits decorations, the map shell, and game entities, so it needs
   additional mapping work before it can be published as a complete level.

Current scope

· Testing primarily covers CS 1.6 GoldSrc DEM protocol 5, network protocol 48, BSP v30, and WAD3.
  Older protocols, damaged recordings, and HLTV recordings without a personal view may fail
  to play. Switching between multiple players, CS:GO and CS2 demos, and MP4 export are
  currently unsupported.
· Some falling blocks, sliding and rotating doors, rotating objects, lifts, and path-based
  platforms are supported. Other players' triggers, complex mechanisms, server plugins, some
  sounds, and the full HUD cannot be reliably reconstructed from a POV demo. Dropped samples,
  checkpoint loads, teleports, slopes, and chained jumps may affect action detection.
  Jump counts, takeoff and landing positions, and speed statistics are review estimates.
  Please use the relevant community's official process for timing and competition results.
· The DEM limit is 256 MiB per file and 600,000 view samples. BSP and UKS project files are
  limited to 128 MiB each. Each WAD is limited to 64 MiB, with a 192 MiB total WAD budget.
  Each MDL is limited to 32 MiB, and scene resources have a 96 MiB total budget.
  Ordinary action WAVs allow up to 4 MiB and 12 seconds. Ambient WAVs allow up to 16 MiB and
  600 seconds, with at most four concurrent ambient sources. A batch of audio is limited to
  24 MiB. TGA supports 24-bit and 32-bit true color and RLE compression. Each face is limited
  to 2048 × 2048, with a combined limit of 16 megapixels for six faces. Select up to 32 local
  files at once, totaling at most 384 MiB. A single ZIP is limited to 300 MB and supports
  ordinary Store and Deflate compression. Extract encrypted, nested, split, or ZIP64 archives
  locally before opening their files.
· Demos, maps, and projects are processed locally. The application does not execute console
  commands from a DEM. This package includes no real demos or game maps. It uses the built-in
  UKD runner and fallback audio. Select your existing local game models, textures, and sounds
  in settings to add characters, scenery, and audio. Asset rights follow their respective
  sources and licenses. Component and Kenney fallback-audio licenses are in the licenses folder.

Changelog

V0.7
This release combines three development stages into a single V0.7 delivery.

· The V0.5 stage improved transitions for running, jumping, leg tucking, and turning, and
  plays first-person animations from identifiable USP records. The third-person camera
  avoids visible scene models and moving map objects, while transparent mask areas remain
  passable for camera visibility checks.
· The V0.6 stage added position estimates for common map mechanisms, scene-model animation,
  local lighting, ambient-audio positioning, and missing-resource information.
· The V0.7 stage added alignment at the current position, route splits and CSV, single-jump
  turn curves, opposite-direction-turning navigation, and straightness.
· The Windows application moved to Go and the system WebView2 runtime, removing the bundled
  Electron and Chromium runtime. It supports system file selection, drag and drop, chunked
  reads, local settings, and saving CSV files and UKS project copies.

V0.4
· Fixed blue fringes on masked fence, railing, and model textures during scaling while
  preserving blue pixels that are part of the original opaque texture.
· First-person hand movement now uses recorded eye data in place of fixed-frequency sway,
  and its field of view follows the main camera.
· Automatically matches static MDLs and gfx/env skyboxes referenced by a map. Resources can
  be read directly from a map ZIP or a selected game directory.
· The map-resource panel shows skybox and model loading status and missing files. A damaged
  resource no longer prevents the rest of the demo from playing.
· Main and comparison route lines and highlight ribbons share fixed sample positions and
  fade near the camera, reducing flicker where routes overlap or approach walls.

V0.3
· Renamed the small-jump key to DD (Drop Jump), retaining the existing wheel-crouch recognition
  rules and inference option.
· Added single-jump review with takeoff, peak-speed, and landing navigation, plus section-by-
  section air-strafe inputs, turn angles, speed gain, and matching-direction rate.
· Added timeline zooming, panning, and playback following. Press L to loop a single jump.
  Leaving review restores the previous A/B markers.
· Added strafe-section CSV export for the entire demo, and export of one selected jump's
  route and camera bookmarks to UKS.
· Added alternating A/D inputs to the built-in sample for trying the review tools.

V0.2
· Split the key overlay into WASD and J/MJ/C sections. Added small-jump recognition and an
  MJ inference option in settings.
· Added nine selectable CS 1.6 characters, first-person hands, third-person skeletal animation,
  and local MDL import.
· Added playback of recorded sound events, WAV import, volume control, and the M mute key.
· Set the built-in sample's ground speed to 250 u/s while preserving real demos' recorded
  speeds. Improved nearby route rendering in first person.
· Updated the author introduction and unified the version displayed in the window, settings,
  and delivery directories.

V0.1
· Added DEM, BSP, WAD, and ZIP drag and drop, three camera modes, frame stepping, playback
  speeds, and A/B looping.
· Added jump analysis, same-map demo comparison, CSV export, and UKS three-view integration.
· Added settings, seven themes, mouse sensitivity, free-flight speed, an author introduction,
  and automatic preference saving.

Open-source license

Copyright (C) 2026 Unbobo (Bobao).
Original UKD code is licensed under GNU General Public License v3.0, with SPDX identifier
GPL-3.0-only. You may run, modify, and redistribute it under that license. When distributing
modified versions, provide the corresponding source code under the GPL and retain the required
notices. The software is provided as is, without warranties of merchantability or fitness for
a particular purpose. See LICENSE in the same directory for the full terms. Third-party component
and asset sources are recorded in THIRD_PARTY_NOTICES.md and the licenses folder.

About the author

Hi everyone, I'm Unbobo, aka Bobao.

Opening CS every time you want to watch a demo? Drag it into UKD and start watching.

When I watch a skilled player's demo, I often want to move the playhead back a couple of seconds.
Where did they take off? How did they turn in the air? How did they land with more speed than me?

Introducing UKD!

I hope UKD helps you understand someone else's jump and find your own way through a map.
Want to make your own map? Try the UKS integration to bring demo routes into the three-view
editor, then adjust platforms and landing points against the recorded route.

You can also load two demos at the same time to compare routes on the same map and see different approaches more clearly.

If you find a demo that will not play, or have an idea that would make UKD easier to use,
please send me a message.

Contact email  eezzcsgo@gmail.com
