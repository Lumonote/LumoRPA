# 自动化测试覆盖审计（2026-12-04）

本文件是当前主工作目录的源码、测试入口及环境审计，不将静态检查或历史记录作为本次测试通过证据。本次各套件的执行结果见同目录主报告和原始日志。没有创建 worktree、切换分支或修改业务源码。

## 需要显式启用的覆盖

| 范围 | 入口 | 证据及解释 |
| --- | --- | --- |
| Rust 全工作区 | `cargo test --workspace --locked --all-targets --no-fail-fast` | `Cargo.toml:17` 的 `default-members` 只有 `lumo-cli`；裸 `cargo test` 不能代表所有 12 个 workspace 成员。 |
| 文档示例 | `cargo test --workspace --locked --doc --no-fail-fast` | 单独运行 doctests，避免只运行 `--all-targets` 后遗漏文档示例。 |
| 可选 native 边界 | `cargo test --workspace --locked --all-features --all-targets --no-fail-fast`，或按 crate 定向执行 | `crates/lumo-actions/Cargo.toml:153` 定义 `ocr-native`、`desktop`；`crates/lumo-voice/Cargo.toml:8` 定义 `capture`、`sherpa-native`。桌面壳依赖只显式打开 actions/desktop 和 voice/capture（`apps/desktop/src-tauri/Cargo.toml:20`、`:30`），没有打开另外两项。 |
| 语音采集数据处理 | `cargo test -p lumo-voice --locked --features capture --test cpal_capture` | `crates/lumo-voice/tests/cpal_capture.rs:7` 整文件受 feature 控制。3 个用例测试重采样、元数据拒绝、预取消，不实际录音。 |
| Sherpa 动态库边界 | `cargo test -p lumo-voice --locked --features sherpa-native --test sherpa_native` | release gate 单独执行该项（`.github/workflows/release.yml:108`）。其中 native 动态库拒绝用例有 feature gate（`crates/lumo-voice/tests/sherpa_native.rs:152`）。会话事件测试使用 `FakeEngine`（`:204`），通过不等同于真实模型识别准确率。 |
| CLI smoke | 使用临时 `--home`；validate `hello-world`、`control-flow`、`excel-loop`、`skill-driver`，run `hello-world` 和 `skill-driver`，run 使用 `--no-store` | CI 的准确入口见 `.github/workflows/ci.yml:89`。不应使用用户正常数据目录作验收库。 |
| 前端 | 在 `apps/desktop/frontend` 执行 `npm test`、`npm run lint` | `apps/desktop/frontend/package.json:5` 明确为静态原生 ESM；没有前端 build script，不应报告一个不存在的独立前端构建已通过。`apps/desktop/README.md:50` 说明前端套件使用模拟 IPC，真实后端由 Rust 测试覆盖。 |

## 本地真实集成和 E2E 入口

| 范围 | 可执行命令 | 前提和覆盖边界 |
| --- | --- | --- |
| Chrome 流程 | `cargo test -p lumo-actions --locked --test browser_workflow_e2e -- --ignored --nocapture` | 2 个真实流程用例，localhost 页面、生产 VM/browser actions、可信输入、文件上传、cookies、嵌套跨站 iframe；缺 Chrome 或 localhost 失败会真实失败。见 `docs/testing/desktop-e2e.md:36`、`crates/lumo-actions/tests/browser_workflow_e2e.rs:15`、`:104`。 |
| Chrome 动作/产物 | `cargo test -p lumo-actions --locked --test browser_actions -- --ignored --nocapture` | 13 个 ignored 中仅 5 个有实现：拖拽、打印 PDF、点击触发响应、iframe 可信输入、截图/表格归档。其余 8 个仅占位，必须从实际 E2E 计数中分开。实现从 `crates/lumo-actions/tests/browser_actions.rs:463`、`:542`、`:610`、`:667`、`:806` 开始。 |
| Chrome 回收 | `cargo test -p lumo-actions --locked --test browser_teardown -- --ignored --nocapture` | 1 个真实浏览器会话结束回收测试，见 `crates/lumo-actions/tests/browser_teardown.rs:25`。 |
| 获客浏览器适配及工作台 | `cargo test -p lumorpa-desktop --locked --lib acquisition_chromium_ -- --ignored --nocapture` | 2 个真实 Chromium 测试，临时 profile、本地拦截页面、host resolver 阻止真实网络解析；没有真实收件人、凭据或外发。见 `apps/desktop/src-tauri/src/acquisition_computer.rs:366`、`:464` 及 `docs/testing/desktop-e2e.md:24`。 |
| 浏览器录制生命周期 | `cargo test -p lumo-recorder --locked --test recorder_lifecycle -- --ignored` | 2 个用例启动有界面 Chrome；第 3 个连接 `LUMO_TEST_CHROME_WS`，应使用专门启动的临时实例，不能依赖用户浏览器会话。见 `crates/lumo-recorder/tests/recorder_lifecycle.rs:47`、`:62`、`:77`。 |
| 真实 SFTP / FTPS | `python3 scripts/secure-transfer-e2e.py --test-binary <本次构建的 secure_transfer 测试二进制>` | 使用临时 SSH keys/config 与 loopback 高端口；不修改 SSH 配置或系统服务。需要 sshd、ssh-keygen、sftp、openssl。`--test-binary` 避免重复 cargo 编译和构建锁争用，见 `scripts/secure-transfer-e2e.py:135`、`:192`。 |
| Linux 原生 Tauri | `dbus-run-session -- xvfb-run -a python3 scripts/desktop-e2e.py --artifacts <目录>` | 只在具备 WebKitWebDriver、tauri-driver、Xvfb 的 Linux 环境执行。覆盖真实 IPC、保存/执行、画布、历史、调度、L3 确认及伴随窗口。macOS 的原生 WebDriver 不支持，见 `docs/testing/desktop-e2e.md:55`。 |
| Linux 原生录制 | `dbus-run-session -- xvfb-run -a /usr/bin/python3 scripts/linux-recorder-e2e.py --capture-binary <desktop_capture>` | 需隔离 Linux Xvfb、AT-SPI、GTK、xinput、xdotool，见 `.github/workflows/linux-recorder-e2e.yml:26`、`:34`。不能用 macOS Python 单测代替。 |
| 真实 OCR | `python3 scripts/ocr-acceptance.py <manifest> --home <已装模型目录> --lumo <本次 CLI> --python <模型 Python> --output <目录>` | 需要真实权重、相应 Python 依赖和参考文档；不会下载模型，使用离线模式及 `--no-store`。`test_ocr_acceptance.py` 使用替代 CLI，仅验证验收脚本契约，不等同于 OCR 准确率，见 `docs/testing/local-ocr.md:50`、`:95`、`:103`。 |

## 不能直接把 Rust “passed” 视为真实覆盖的用例

### 7 个按环境变量提前返回的集成测试

缺依赖时函数直接 `return`，Rust 测试汇总会计为 passed，而不是 ignored。这是现有测试报告语义的空白；应在本次汇总单列软跳过。

| 文件位置 | 数量 | 触发条件 / 行为 |
| --- | --- | --- |
| `crates/lumo-actions/tests/db_remote.rs:36`、`:71`、`:102`、`:186` | 4 | 未提供 `LUMO_PG_TEST_DSN` / `LUMO_MYSQL_TEST_DSN` 时提前返回。有连接时 batch 用例会 `DROP TABLE IF EXISTS`、建表和写入固定测试表（`:107`）；应只使用隔离数据库。 |
| `crates/lumo-actions/tests/email_remote.rs:83`、`:129`、`:155` | 3 | 未提供 `LUMO_IMAP_TEST_HOST` 时提前返回；move 另需 `LUMO_IMAP_TEST_MOVE_TO`。有服务时会读邮件、修改 seen 标记、移动邮件；应使用专门测试信箱。 |

### 12 个空的 ignored 占位用例

下列函数体只有注释，没有可执行断言。即使显式运行 `--ignored` 显示通过，也不能增加真实验证覆盖。部分行为已由其他完整 E2E 覆盖，不能据这些占位判断整个功能未测；但占位自身没有验证价值。

| 文件及函数起始行 | 用例 |
| --- | --- |
| `crates/lumo-actions/tests/browser_actions.rs:221` | `eval_and_cookies_roundtrip` |
| `crates/lumo-actions/tests/browser_actions.rs:229` | `tabs_open_activate_close` |
| `crates/lumo-actions/tests/browser_actions.rs:238` | `upload_sets_file_input` |
| `crates/lumo-actions/tests/browser_actions.rs:246` | `eval_inside_iframe` |
| `crates/lumo-actions/tests/browser_actions.rs:766` | `download_wait_captures_a_triggered_download` |
| `crates/lumo-actions/tests/browser_actions.rs:774` | `dialog_accepts_a_confirm` |
| `crates/lumo-actions/tests/browser_actions.rs:782` | `frame_eval_runs_in_child_frame` |
| `crates/lumo-actions/tests/browser_actions.rs:790` | `extract_table_maps_rows_to_headers` |
| `crates/lumo-actions/tests/browser_wait.rs:31` | `wait_visible_resolves_after_open` |
| `crates/lumo-actions/tests/email.rs:433` | `e2e_smtp_send_round_trip` |
| `crates/lumo-actions/tests/email.rs:450` | `e2e_imap_fetch_round_trip` |
| `crates/lumo-actions/tests/notify_ops.rs:354` | `e2e_dingtalk_live_send` |

## 宿主能力与外部服务边界

- 不适合直接泛跑 `cargo test --workspace -- --ignored`：`crates/lumo-actions/tests/desktop.rs:143`、`:155` 会移动真实鼠标并向当前焦点键入；`:335`、`:351`、`:369` 捕获真实屏幕/窗口。需要隔离桌面目标和 OS 权限。
- `clipboard_ops.rs:19`、`clipboard_parity.rs:102` 会覆盖或清空真实剪贴板；另外 `clipboard_parity.rs:43`、`:78` 的默认 clear / 文件路径 copy 用例也会尝试写剪贴板。不能把默认套件等同于完全无宿主交互。
- `transfer.rs:206`、`:241` 的 FTP / S3 用例会真实上传固定 remote key，需要隔离服务器；不应套用用户现有真实业务配置。
- `crates/lumo-actions/src/ocr/native.rs:70` 明确 legacy ONNX backend 未实现，`is_available()` 为 false；`ocr-native` feature 全通过也不能证明它具备推理能力。ModelScope 本地 OCR 是另一路径，应运行上表真实 OCR 验收。
- 单台 macOS 不能验证 Linux/Windows 原生后端、Linux aarch64/loongarch64 交叉构建、签名/公证及最终安装包。CI 对应入口为 `.github/workflows/ci.yml:44`、`:183`、`:206`、`:317`，完整发布 gate 在 `.github/workflows/release.yml:79`。
- 行覆盖门槛为 50%，但显式排除了桌面壳及 browser/vision/selectors/recorder（`.github/workflows/ci.yml:162`）。即使 coverage job 绿，也不能外推这些边界覆盖率。

## 本次只读环境预检

- 主机：macOS 27.2.1、arm64（由 Python `platform.platform()` 返回）。
- Chrome 标准安装路径存在；sshd、ssh-keygen、sftp、OpenSSL、minisign 可找到。
- `cargo-llvm-cov` 与 `cargo-deny` 不在当前 PATH，但存在于 `/Users/palmer/.cargo/bin/`，可用绝对路径调用。
- 当前 PATH 和 `/Users/palmer/.cargo/bin/` 未发现 rustup；tauri-driver、WebKitWebDriver、Xvfb 不在 PATH。
- `docker info --format '{{.ServerVersion}}'` 返回 1，错误是访问 `/Users/palmer/.docker/run/docker.sock` 被拒绝。此结果只说明当前沙箱访问受限，不能据此认定 Docker daemon 未运行。
- 本审计未运行 cargo/npm/Python 全套测试；为避免构建锁和重复工作，交由主代理及对应测试代理执行。上述入口的最终执行状态以本次日志为准。
