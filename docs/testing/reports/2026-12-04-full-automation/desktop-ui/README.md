# 原生桌面自动化验收

日期：2026-12-04（Asia/Shanghai）。源码：`dev` / `f5bc26d4e37b9d81de1267ad9e697d228bf5b32a`。

**18 个界面检查点：16 个通过，2 个发现问题。** 通过项包括页面加载冒烟检查，不代表全部产品功能覆盖。此次用 Codex Computer Use 操作当前源码构建的原生 Tauri 应用，实际点击、键盘输入、保存、执行和查看结果；没有注入模拟 IPC，也没有用单元测试代替这些界面步骤。

## 环境与证据

- 应用：`target/ui-test/LumoRPA UI Test.app`，macOS arm64。
- 编译参数：`TAURI_CONFIG={"identifier":"io.lumorpa.automationtest","productName":"LumoRPA UI Test"}`。只为测试合并配置，未修改仓库配置或业务源码。
- 数据目录：`/Users/palmer/Library/Application Support/io.lumorpa.automationtest`。设置页已确认此路径；原应用数据未用于测试。
- 原始构建命令、退出码和日志：`../rust/desktop-build.*`、`../rust/desktop-ui-build.*`，均退出 0。
- 测试产生的数据库记录经只读查询导出：`persisted-evidence.json`。它包含 4 条 Flow 运行、4 条步骤运行、1 条 Agent 运行、7 条 Agent 事件、1 条已取消任务及1个获客草稿。
- 操作过程、可访问性状态及成功运行/重启后历史截图见本次聊天的 Computer Use 工具记录。截图未另存为仓库文件。

## 界面检查矩阵

| # | 检查点 | 结果 | 实际观察 |
|---|---|---|---|
| 1 | 新建流程 | 通过 | 通过左侧“＋”创建独立用户流程 |
| 2 | 编辑、保存、校验 | 通过 | YAML 可保存；显示 `desktop-ui-acceptance · 1 步` 校验通过 |
| 3 | 输入参数与真实执行 | 通过 | 输入 `{"who":"desktop"}`；输出 `ui-success desktop`；1/1 成功 |
| 4 | 未手动保存直接运行 | 通过 | 改为 `ui-autosaved` 后直接运行；输出 `ui-autosaved desktop` |
| 5 | 运行历史与节点回看 | 通过 | 历史记录可选择，节点 echo 输出与执行一致 |
| 6 | 故意失败与错误呈现 | 通过 | `control.fail` 显示 `ui-expected-error desktop`、failed、0/1成功1失败；运行按钮恢复 |
| 7 | 画布搜索、添加、撤销 | 通过 | 搜索 control.log，添加后2/2节点，撤销回1/1节点 |
| 8 | 保存名称后的即时显示 | **问题 UI-01** | 保存新名称后仍显示旧名；刷新列表、重新选择才分别更新 |
| 9 | 创建并取消定时任务 | 通过 | cron任务进入QUEUED，取消后显示cancelled；数据库 attempts=0 |
| 10 | 获客草稿与审批门禁 | 通过 | 保存“UI验收-本地草稿”；三平台0线索；自动联系禁用、待批准 |
| 11 | 模型页空状态 | 通过 | 未配置模型源，网络未开启，页面正常显示 |
| 12 | 能力地图导航 | 通过 | 能力矩阵正常加载；未验证矩阵列出的所有功能 |
| 13 | Mission Control空状态 | 通过 | IDLE、0/0、历史选择器正常显示 |
| 14 | 设置与数据目录 | 通过 | 独立应用数据目录可见，自启关闭、未配置更新时检查按钮禁用 |
| 15 | 任务助手文字执行 | 通过 | 输入 `desktop-ui-acceptance`，DONE/TEXT/100%，完成1个步骤 |
| 16 | 助手跳转与Agent详情 | 通过 | Mission Control COMPLETED 1/1、seq7；节点结果 `ui-success fixture` |
| 17 | 退出重启后持久化 | 通过 | 菜单退出后进程查询确认退出；重启后流程仍在，历史4条：3成功、1预期失败 |
| 18 | 源码变化后的历史提示 | **问题 UI-02** | 恢复成功源码后，旧失败详情仍显示“运行源码与当前编辑器一致” |

## 已确认问题

两项均为 P2，完整复现和源码位置见 [findings.md](findings.md)。

1. UI-01：保存 `metadata.name` 后未更新名称缓存和当前标题。
2. UI-02：编辑、保存和重载后未刷新已有时间线详情，旧的“源码一致”提示滞留。源码比较逻辑本身正确，已确认的问题是显示未刷新。

## 运行证据

| 路径 | 运行 ID | 结果 |
|---|---|---|
| 手动保存后运行 | `01M90CKT0QH583TF94RW4P99DR` | ok，`ui-success desktop` |
| 直接运行触发自动保存 | `01M90CSC453C58A4J3GM9RDJJJ` | ok，`ui-autosaved desktop` |
| 故意失败 | `01M90CVJRM2DJ03XXH9NA12DGG` | failed，`ui-expected-error desktop`，为预期结果 |
| 任务助手Agent | `01M90DGZ4Y8XCHH9YS3WQ8HZRJ` | completed，7个事件，输出 `ui-success fixture` |
| 定时任务 | `01M90D20X63GGHF0FG7Y4P9SJW` | 已取消，attempts=0，未执行 |

## 限制和测试状态

- 未配置真实模型、语音识别模型及第三方平台登录；没有验证云模型、真实获客发送、OCR模型准确率、麦克风识别、实际桌面录制和更新安装。
- Linux原生WebKit/AT-SPI及Windows环境未运行。本次原生macOS界面操作不能替代跨平台验收。
- 首次临时应用包漏合并项目已有的 `Info.plist` 麦克风用途声明，被macOS终止；补齐测试包后启动成功。这是本次测试装配问题，未计为项目缺陷。精简诊断见 `launch-diagnostic.json`。
- 启动时语音胶囊显示 `no speech recognition provider is available`；已点击停止并收起。文字助手执行已单独验证成功。
- 最终保留测试实例在运行历史页面供查看，测试流程为成功版本。所有数据均在上述独立目录；获客任务停留草稿且未批准，定时任务已取消。
- 本次仅测试和记录问题，未修复业务源码，未提交或推送。
