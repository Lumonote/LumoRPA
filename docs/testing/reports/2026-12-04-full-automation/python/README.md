# Python、验收工具与脚本检查（2026-12-04）

本次在主工作目录、当前分支运行。未修改业务源码、依赖或已有 Python 缓存；所有 Python 调用使用 `-B` / `PYTHONDONTWRITEBYTECODE=1`。本报告不把历史设备验收结果计作本次结果。

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| Python 全套 `unittest discover -s scripts -p 'test_*.py' -v` | **59 / 59 通过，0 跳过** | `unittest-unsandboxed.log`、`unittest-unsandboxed-result.json` |
| Python 语法 | 12 / 12 文件通过 | `python-syntax.json` |
| Shell 语法 | 对 6 个脚本分别运行 `bash -n`，全部通过 | `shell-syntax.log`、`shell-syntax-results.json` |
| 发布文档指定 ShellCheck | 2 个脚本通过 | `shellcheck-delivery.log` |
| 扩展 ShellCheck：全部 6 个 shell 脚本 | 退出 1，共 13 条 warning/info | `shellcheck.log` |
| GitHub Actions `actionlint -color` | 退出 0 | `actionlint.log` |
| `check-runner-labels.sh --list` | 退出 0；6 个文件；退役标签 0，浮动标签 3 | `runner-labels.log` |
| Python 验收/发布脚本 CLI | 6 个 `--help` 全部退出 0 | `cli-help-results.json` 和 `*.help.log` |

Python 测试分布：验收错误注解 3 项；Linux recorder helper 边界 9 项；OCR 验收工具契约 12 项；发布交付 35 项。真实 Minisign 测试执行了临时密钥生成、签名验证和篡改拒绝，未跳过。发布测试使用模拟 GitHub CLI，没有发布、修改远端 tag 或上传制品。

初次沙箱运行得到 54 通过、4 failure、1 error。5 个未通过项目都由沙箱拒绝 `ps` 引发，阻止 OCR 子进程树 RSS 采样。允许该本地测试运行后，同一套 59 项全部通过，且 OCR 超时终止后代进程、保留错误测量、拒绝远程来源和阈值评分均得到验证。初次日志 `unittest.log` 保留用于解释该环境差异。

全量 ShellCheck 的问题定位：

| 文件/行 | 规则 | 说明 |
| --- | --- | --- |
| `scripts/build-desktop.sh:334` | SC2254 | case 模式中的未引号变量；应先确认这里是否刻意接受 glob |
| `scripts/build-desktop.sh:390` | SC2034 | `dmg_digest` 未使用 |
| `scripts/build-desktop.sh:407` | SC2046 | `set -- $(...)` 可能拆分带空格的制品路径 |
| `scripts/check-runner-labels.sh:91,92` | SC1007 | `CDPATH= cd` 空赋值写法提示 |
| `scripts/check-runner-labels.sh:194` | SC1083 | awk 字符串内注释的引号触发 shell 分析提示 |
| `scripts/package-cli.sh:133,134,144,154` | SC2086 | `CLI_CARGO_FEATURES` 未加引号，存在刻意拆分多个参数的可能 |
| `scripts/package-release.sh:158` | SC2034 | `complete_declared` 未使用 |
| `scripts/package-release.sh:421` | SC2012、SC2140 | `ls` 管道与混合引号写法提示 |

这些是本次实际静态检查发现，尚未全部证实为运行缺陷；没有为使检查变绿而修改或禁用规则。发布文档指定的 `package-ci-release.sh` 和 `macos-release-signing.sh` 单独检查通过。

当前主机为 macOS arm64，Python 3.13.12、ShellCheck 0.11.0、actionlint 1.7.12。适用条件记录在 `environment.json`：

- Linux 原生 recorder 验收需要 Linux/Xvfb、D-Bus、AT-SPI、xinput、xdotool。本机缺少该平台及这些工具；helper 单测通过不等于原生录制验收通过。
- 原生 Tauri WebDriver 验收需要 Linux 与 tauri-driver/WebKitWebDriver。本机缺少运行条件；`desktop-e2e.py --help`/语法通过不等于原生 UI 验收通过。
- 本次未完成真实 OCR 推理。CLI/Tauri 默认模型目录和历史验收临时模型目录均不存在，当前 Python 也没有 torch/torchvision/transformers/Pillow/accelerate；没有下载模型或借用历史成功记录。
- 本次未执行签名安装包的安装、自动更新、重启或 Apple 公证；这些需要真实制品与相应平台设备。临时 Minisign 正向/篡改验证不能替代它们。

真实 SFTP/FTPS 本地验收本次未执行：等待 Rust 测试二进制期间，用户明确转向直接网页/桌面软件自动化测试，按新的优先级结束脚本测试。脚本支持 `--test-binary`，以后可使用新构建的测试二进制运行而无需重复 Cargo 构建。
