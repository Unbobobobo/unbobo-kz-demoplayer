# 构建 UKD V0.7

发布目标为 Windows x64。源码中的界面用 Three.js 渲染，Go 与 Wails 承担本地窗口和文件交互。运行时使用系统 WebView2。

## 环境

- Node.js 22.2 或更高，推荐 Node.js 24。
- Go 1.24.4 或兼容更新版本，命令行能执行 `go version`。
- Python 3.10 或更高，用于打包。

首次构建需要下载 `desktop/go.mod` 与 `desktop/go.sum` 固定的 Go 依赖。依赖已缓存时可离线构建。构建脚本使用 `-mod=readonly`，依赖不符会报告错误。

## 构建与打包

在仓库根目录运行以下命令。

```shell
node build.cjs --public
python verify.py
```

构建产物位于 `build/UKD.exe`。打包后，`dist/V0.7/` 中包含 Windows 成品 ZIP、源码 ZIP 和 `SHA256SUMS.txt`。重复打包会替换同名 ZIP 和校验文件，其他文件保留。

Windows 可双击 `build.cmd`。在 macOS 或 Linux 构建时使用相同命令，输出仍为 Windows x64。运行程序建议使用 Windows 10 / 11 x64 和 [Microsoft Edge WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。

可用 `python verify.py --output 目标目录` 指定 ZIP 的输出位置。

## 本地资源

`--public` 构建只嵌入界面、UKD 跑者和有来源记录的备用音效。用户在播放器设置中选择自己的游戏目录，或导入地图、模型与音效。

若需在本机自用的 EXE 中加入已有游戏素材，可运行 `node import-game.cjs "含 models 和 sound 的文件夹"`，再运行 `node build.cjs`。`game/` 已列入忽略规则，普通发布打包会检查并拒绝嵌入了这些素材的构建。供自己使用的打包可明确加 `--allow-game-resources`。

## 检查

`build.cjs` 执行 `qa/*.test.cjs` 和 Go 单元测试，再生成图标、窗口清单、嵌入资源清单和实际 Go 依赖的许可文本。Go 编译在临时目录内完成，使用生产标签 `desktop,production,wv2runtime.browser`。

可按需要额外检验自己的样本。

```shell
node qa/dynamics.test.cjs 地图和同名录像所在目录
node qa/compare.test.cjs 主录像.dem 对比录像.dem
node qa/studio-model.test.cjs game/models
```

`.github/workflows/build.yml` 准备了 Windows x64 构建与 ZIP 校验，会保存构建产物供人工检查。发布 Release 时由作者选择附件并确认发布。

## 可选图形回归

`qa/main.cjs`、`preload.cjs`、`desktop-io.cjs` 和 `preferences.cjs` 支持已有跨平台图形回归。开发者已有 Electron 时，可运行 `electron qa/settings.cjs`，或运行 `electron qa/review.cjs 录像.dem`。这些测试脚本由源码包保留，成品运行使用 Go 宿主。

`electron qa/screenshots.cjs` 可从内置示例生成 `docs/images/` 下的三张界面截图。截图显示实际前端功能，Windows 标题栏和原生文件对话框需要在 Windows 上另外验证。

## 版本与素材来源

产品版本取自 `src/package.json`，使用两段式编号。更改源码或说明后应重新构建，打包时会核对嵌入清单及 README。第三方来源见 `THIRD_PARTY_NOTICES.md`，发布成品保留 `licenses/`。

# Building UKD V0.7 — English

The release target is Windows x64. Three.js renders the interface, while Go and Wails handle the native window and local file interactions. The application uses the system WebView2 runtime.

## Requirements

- Node.js 22.2 or newer. Node.js 24 is recommended.
- Go 1.24.4 or a compatible newer version, with `go version` available in your terminal.
- Python 3.10 or newer for packaging.

The first build downloads the Go dependencies pinned by `desktop/go.mod` and `desktop/go.sum`. Once dependencies are cached, you can build offline. The build script uses `-mod=readonly` and reports an error if dependencies do not match.

## Build and package

Run these commands from the repository root.

```shell
node build.cjs --public
python verify.py
```

The executable is written to `build/UKD.exe`. Packaging creates the Windows application ZIP, source ZIP, and `SHA256SUMS.txt` in `dist/V0.7/`. Running packaging again replaces ZIPs and the checksum file with the same names, while preserving other files.

On Windows, you can double-click `build.cmd`. The same commands on macOS or Linux also produce Windows x64 output. Windows 10 / 11 x64 and the [Microsoft Edge WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) are recommended for running the application.

Use `python verify.py --output target-directory` to specify the ZIP output directory.

## Local resources

A `--public` build embeds the interface, UKD runner, and fallback sounds with documented sources. Users can select their own game directory in the player's settings or import maps, models, and sounds.

To include existing game resources in an executable for your own local use, run `node import-game.cjs "folder containing models and sound"`, followed by `node build.cjs`. The `game/` directory is ignored by Git. Regular release packaging checks for these embedded resources and rejects such builds. For personal-use packaging, explicitly pass `--allow-game-resources`.

## Checks

`build.cjs` runs `qa/*.test.cjs` and Go unit tests, then generates icons, the Windows application manifest, an embedded resource manifest, and license notices for the Go dependencies actually used. Go compilation runs in a temporary directory with the production tags `desktop,production,wv2runtime.browser`.

You can also test your own samples as needed.

```shell
node qa/dynamics.test.cjs directory-containing-maps-and-matching-demos
node qa/compare.test.cjs main.dem comparison.dem
node qa/studio-model.test.cjs game/models
```

`.github/workflows/build.yml` is configured to build for Windows x64 and validate ZIPs. It saves build artifacts for manual inspection. The author selects attachments and confirms publication when creating a Release.

## Optional graphical regression tests

`qa/main.cjs`, `preload.cjs`, `desktop-io.cjs`, and `preferences.cjs` support the existing cross-platform graphical regression tests. Developers with Electron available can run `electron qa/settings.cjs` or `electron qa/review.cjs recording.dem`. The source archive retains these test scripts. The packaged application runs through the Go host.

`electron qa/screenshots.cjs` generates three interface screenshots in `docs/images/` using the built-in sample. These show the actual frontend. The Windows title bar and native file dialogs need separate validation on Windows.

## Version and resource sources

The product version comes from `src/package.json` and uses two numeric components. Rebuild after changing source code or documentation. Packaging checks the embedded manifest and README. See `THIRD_PARTY_NOTICES.md` for third-party sources, and keep the `licenses/` directory with the application release.
