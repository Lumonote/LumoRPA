# 原生桌面 UI 验收发现（2026-12-04）

**后续状态：UI-01、UI-02 均已修复。** 新增 15 项回归，前端 411/411、原生桌面 12/12 验收通过，详见 [修复验收](fix-verification.md)。以下保留初次发现时的复现、源码行号和结论。

范围：主代理在本次构建的隔离 Tauri 实例 `io.lumorpa.automationtest` 上完成真实界面操作；本文件对其观察进行只读源码核对。没有修改业务源码，也没有另行注入模拟 IPC 或运行测试来替代这些 UI 操作。数据库证据见同目录 `persisted-evidence.json`。

## UI-01：保存 metadata.name 后，流程标题和列表继续显示旧名称

**状态：已确认。优先级：P2。**

复现：新建流程；在代码编辑器把 `metadata.name` 改为 `桌面自动化验收`；保存并运行。当前流程标题和左侧列表仍显示 `新流程`。点击“刷新流程库”后列表更新为新名称，但当前标题仍旧；重新选择该流程后标题才更新。

预期：成功保存后，当前流程标题、文件配置卡片和流程列表立即反映已保存的名称，且不丢失编辑选择和执行结果。

源码证据：

- `apps/desktop/frontend/src/js/main.js:409` 的代码输入处理仅更新 `state.source` 和 `state.ast`，不更新名称摘要。
- `apps/desktop/frontend/src/js/flows.js:407` 写入源码；`:409` 起对正常用户流程只更新 `flowPath`、`savedSource` 并重绘配置卡片。`:414` 仅在复制内置示例时更新 `state.flow` 的路径字段；没有从保存源码更新 `name`、`id` 或 `state.examples`。
- `apps/desktop/frontend/src/js/flows.js:345` 的 `saveFlowSource` 保存后只重绘活动编辑视图、属性和配置卡片（`:358`），不更新 `#flowTitle` 或流程列表摘要。`:356` 的注释说明保留编辑状态是有意行为，但无需因此保留旧名称。
- 列表从缓存的 `state.examples` 取 `f.name`（`apps/desktop/frontend/src/js/flows.js:162`、`:178`）；“刷新流程库”只重新读取这个列表并重绘（`:14`），所以仅列表名称恢复。
- 当前标题在 `loadFlow` 重新 `inspect_flow` 后才赋值（`apps/desktop/frontend/src/js/flows.js:233`、`:266`、`:274`）。配置卡片还优先使用 `state.flow` 而不是已刷新的列表摘要（`:316`），解释了重新选择前仍显示旧名。

影响：已保存的流程和界面名称不一致，用户需要刷新并重选才能确认改名。实测和持久化证据表明保存/运行实际完成；本发现不表示 YAML 写入失败。

## UI-02：恢复源码后，旧运行详情仍显示“运行源码与当前编辑器一致”

**状态：已确认界面刷新缺陷。优先级：P2。**

复现：将流程的 `echo` 动作改成 `control.fail`，运行并观察失败时间线；随后把源码恢复为 `control.log` 成功版本，保存，切换到画布并重新载入流程。时间线保留旧的失败运行，详情提示仍为“运行源码与当前编辑器一致”。

预期：保留最近运行作为历史参考可以接受，但源码变化后，详情必须及时改为“运行后源码已变更或切换流程”，或显示等效的过期标记。不能继续宣称旧失败结果对应当前源码。

实测关联证据：`persisted-evidence.json` 中运行 `01M90CVJRM2DJ03XXH9NA12DGG` 的 `echo` 为 `failed`，错误为 `user fail: ui-expected-error desktop`；随后保存的成功源码在 Agent 计划的 `sourceSnapshots` 中为 `control.log`，并成功产出 `ui-success fixture`。该文件证明旧失败运行和后续成功源码确实存在；提示文字本身由主代理的真实 UI 观察确认。

源码证据：

- 运行结果关联使用 `runResultIdentity` 对 `flowPath` 和 `source` 作值快照（`apps/desktop/frontend/src/js/run-instances.js:4`）。`applyRunResponse` 在收到运行结果时保存它（`apps/desktop/frontend/src/js/runs.js:253`）。
- “一致/已变更”判断本身是正确的严格字符串及路径比较，但只在 `showStepDetail` 构建 HTML 时计算（`apps/desktop/frontend/src/js/runs.js:443`、`:472`），之后把文字直接写入 `timelineDetail` / `graphResultDetail`（`:483`）。它不是随状态自动更新的组件。
- 代码编辑只更新源码、AST、状态栏和行号（`apps/desktop/frontend/src/js/main.js:409`）；保存只重绘活动编辑视图、属性和配置卡片（`apps/desktop/frontend/src/js/flows.js:358`）；重新载入流程也只更新这些编辑器区域（`:264`、`:279`）。这些路径都没有重新计算已有时间线详情的源码关联提示。
- `renderActiveView` 只分发步骤、画布、树或代码视图（`apps/desktop/frontend/src/js/editor/render.js:9`），切换画布同样只调用 `renderGraph`（`apps/desktop/frontend/src/js/views.js:54`）。因此旧详情 DOM 可以跨编辑、保存、切换画布和重新载入继续存在。
- 画布节点执行着色有独立的严格来源门禁：当 `context.source !== editorState.source` 时返回空索引（`apps/desktop/frontend/src/js/editor/graph-run-state.js:118`）。该证据不支持把问题扩大为“新源码被错误匹配到旧运行”或“快照比较算法错误”；已确认的是时间线详情的旧提示没有重新渲染。

影响：用户查看修复后的流程时，可能把旧运行失败误认为当前版本仍失败。重新点击时间线节点会进入 `showStepDetail` 并再次计算来源提示，源码表明这可能刷新提示，但本次没有把该操作另记为实测通过。

## 处理范围

本文件仅记录上述两项已观察且可由源码解释的问题。未修复、未提交、未推送；不据此推断其他页面或执行引擎存在同类缺陷。
