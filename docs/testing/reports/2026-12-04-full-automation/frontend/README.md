# 前端自动化验证 — 2026-12-04

环境：Node v22.22.2、npm 10.9.7。使用当前主工作目录及已有 node_modules，没有更新依赖、修改业务源码或创建 worktree。

## 本次结果

| 验证 | 结果 | 证据 |
| --- | --- | --- |
| `npm test` | 396/396 通过；0 失败、取消、跳过；52 个测试文件 | `test.log`、`test.json` |
| `npm run lint` | 退出 0，无 ESLint 诊断 | `lint.log`、`lint.json` |
| `npm ls --depth=0` | 退出 0；依赖完整 | `dependencies.log` |
| Node 原生覆盖率，筛选 `src/js/**/*.js` | 396/396 通过；行 69.75%、分支 78.29%、函数 73.60% | `coverage-source.log` |
| 静态资源引用检查 | 297 条本地 HTML/CSS/JS 引用均存在 | `static-assets.json` |
| 图状态基准 | 退出 0；1000 节点冷索引中位 2.582 ms；1 万增量循环 16.772 ms | `benchmark-graph.log` |
| 运行摘要基准 | 退出 0；1 万及 10 万记录断言均通过 | `benchmark-summaries.log` |

全部命令在 `apps/desktop/frontend` 执行，精确命令、退出码和耗时见 `summary.json`。覆盖率执行命令：

```sh
node --test --experimental-test-coverage '--test-coverage-include=src/js/**/*.js'
node benchmarks/graph-performance.mjs
node --expose-gc benchmarks/run-summaries.mjs
```

## 覆盖范围与限制

前端是直接交付给 Tauri 的静态 ESM，`package.json` 没有构建或打包脚本，因此不能把缺失的前端构建命令当作失败。原生桌面构建和真实 IPC 由其他验证部分负责。

单元和回归测试覆盖流程编辑→保存→运行/单步/调试、异步保存冲突、取消、结果隔离、分页、图结构和布局、Mission Control、获客筛选、能力/MCP、安全/语音/快捷键等。`flow-execution.test.js` 使用真实前端模块，但使用自建 DOM 表面及模拟 IPC 宿主，不能证明真实 WebView 交互通过。

Node 的源码覆盖率只统计本次加载的 69/75 个 JS 源文件，不会自动把未加载文件计为 0%，因此 **69.75% 不代表整个前端的行覆盖率**。没有进入覆盖率报表的文件：

- `src/js/actions.js`
- `src/js/magic-prompt.js`
- `src/js/theme.js`
- `src/js/flow-history.js`
- `src/js/main.js`
- `src/js/human-prompt.js`

已加载模块中，`editor/steps.js`（11.47% 行）、`editor/tree.js`（14.52%）、`editor/ai-drawer.js`（15.12%）、`elements.js`（15.49%）等交互路径覆盖较低，需要真实浏览器/桌面交互补足。完整逐文件数据和未覆盖行位于 `coverage-source.log`。

静态资源检查扫描 HTML 的 `src`/`href`、JS 的静态或字面量相对模块导入、CSS 的 `url`/`@import`，忽略网络 URL、片段和动态构造；仅证明引用文件存在，不证明渲染正确。此检查没有新增项目测试用例。

性能脚本自带结果一致性断言，无性能阈值；测量仅为 Node/V8 逻辑，不包含 DOM、WebView、IPC、Rust/SQLite。并行测试/编译可能影响耗时，不用这些数值作跨机器性能保证。10 万记录：完成态投影中位 88.824 ms，冷图索引 101.269 ms，冷实例索引 45.906 ms，已索引 200 条分页 0.047 ms；解析摘要约占 33.494 MiB。

浏览器探针入口为 `test/graph-studio.probe.html`、`test/feature-overflow.probe.html` 和 `test/capability-hub-i18n.probe.html`。真实桌面验收入口为仓库根目录的 `scripts/desktop-e2e.py`（CI 在 Linux 使用 WebKit/tauri-driver）。本前端子任务没有启动浏览器或操作用户桌面。
