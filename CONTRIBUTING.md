# 参与 UKD

欢迎反馈观看体验、补充可复现的问题，或提交小范围的改进。当前重点是 Demo 兼容性、地图显示、播放操作和稳定性。

## 反馈问题

在 Issues 选择“错误报告”，说明使用的 UKD 版本、Windows 版本、WebView2 版本，以及复现步骤。涉及录像、地图或缺件时，提供文件名、来源链接和大致播放时刻。

共享资料前请确认可以公开分享。请勿贴出个人配置、密钥、支付信息或私人录像。对于无法公开的样本，可先描述问题，再通过作者邮箱沟通。

人物、机关和音效的回放含估算。请说明实际看到的表现和期望表现。截图或短视频有助于理解问题。

## 提交代码

1. 先查看相关 Issue，较大的功能改动可先开 Issue 讨论。
2. Fork 仓库，在独立分支修改。
3. 运行 `node build.cjs --public`。构建会执行 JavaScript 和 Go 测试。
4. 在 Pull Request 中写明改动、验证结果与已知限制。与真实样本有关的改动请注明样本来源和匹配的地图版本。

源码按功能放在 `src/` 和 `desktop/`，`qa/` 包含回归用例。人物与地图文件应通过本地资源目录加载，提交内容以代码、说明和可以公开使用的素材为主。

## 中英文介绍

项目简介、功能介绍、安装说明、更新说明与作者介绍均先写完整中文正文，再附对应英文翻译。两种语言应表达相同的功能范围、使用限制和测试状态，更新时一并维护。

## 许可与署名

UKD 原创代码采用 `GPL-3.0-only`，完整条款见根目录 [LICENSE](LICENSE)。提交的改进应与该许可兼容。第三方代码和素材应记录来源并保留相应许可信息。

联系邮箱　eezzcsgo@gmail.com

# Contributing to UKD — English

Feedback on the viewing experience, reproducible bug reports, and focused improvements are welcome. Current priorities are demo compatibility, map rendering, playback controls, and stability.

## Reporting issues

Choose “错误报告 / Bug report” in Issues and include the UKD version, Windows version, WebView2 version, and steps to reproduce the problem. For recordings, maps, or missing resources, include filenames, source links, and the approximate playback time.

Before sharing material, make sure it can be shared publicly. Keep personal configuration, keys, payment information, and private recordings out of public reports. If a sample cannot be shared publicly, describe the issue first and contact the author by email.

Character, map object, and audio playback include estimates. Describe what you actually saw and what you expected. Screenshots or short videos can help explain the issue.

## Submitting code

1. Check related Issues first. For a large feature change, consider opening an Issue for discussion.
2. Fork the repository and make changes on a separate branch.
3. Run `node build.cjs --public`. The build runs JavaScript and Go tests.
4. Describe the changes, validation results, and known limitations in the Pull Request. For changes involving real samples, include their sources and the matching map version.

Source code is organized by function in `src/` and `desktop/`. Regression tests are in `qa/`. Character and map files should be loaded from local resource directories. Contributions should focus on code, documentation, and resources that can be used publicly.

## Chinese and English introductions

Project summaries, feature descriptions, installation instructions, release notes, and author introductions should present the complete Chinese text first, followed by the corresponding English translation. Both languages should describe the same functionality, limitations, and testing status, and should be maintained together.

## Licensing and attribution

Original UKD code is licensed under `GPL-3.0-only`. The full terms are in the root [LICENSE](LICENSE) file. Contributions must be compatible with that license. Record the sources of third-party code and resources, and retain the relevant license information.

Contact email　eezzcsgo@gmail.com
