# 2026-12-04 自动化测试记录

**后续修复：两项 UI 缺陷均已解决。** 新增 15 项回归；前端 411/411、ESLint、桌面构建通过，直接桌面操作复验 12/12 通过。见 [修复验收报告](desktop-ui/fix-verification.md)。以下为初次测试时的记录，保留原始失败与未完成项。

按用户后续要求，本轮以**直接操作桌面软件**为主要验收。当前源码构建成功；原生桌面18个检查点中16个通过、2个发现显示刷新问题。详细步骤和证据见 [桌面验收报告](desktop-ui/README.md)，问题定位见 [findings.md](desktop-ui/findings.md)。

工作目录：`/Users/palmer/IdeaProjects/projectSync/AI/project/LumoRPA`。分支 `dev`，提交 `f5bc26d4e37b9d81de1267ad9e697d228bf5b32a`。未创建worktree、未修改业务源码或依赖，未提交或推送。开始前已有两个未跟踪 `__pycache__` 目录，均保留。

| 检查 | 本次结果 | 证据 |
|---|---|---|
| 原生Tauri桌面UI | 16通过、2问题；包含真实执行、历史、画布、定时任务、获客草稿、文字助手和重启持久化 | [desktop-ui](desktop-ui/README.md) |
| 前端测试 | 396/396通过 | [frontend](frontend/README.md) |
| 前端ESLint、资源引用、依赖、Node性能基准 | 通过；基准不包含DOM或IPC性能 | [frontend](frontend/README.md) |
| Python脚本测试 | 59/59通过；首轮沙箱禁ps导致的失败经允许进程查询后复测通过 | [python](python/README.md) |
| Python/Shell语法、actionlint | 通过 | [python](python/README.md) |
| ShellCheck扩展检查 | 13条warning/info；CI指定发布脚本检查通过 | [python](python/README.md) |
| Rust格式 | 通过 | `rust/fmt.json` |
| 当前源码桌面构建 | 通过 | `rust/desktop-build.json` |
| 独立数据目录测试实例构建 | 通过 | `rust/desktop-ui-build.json` |
| Rust workspace全量测试 | **未完成**：首次编译链接阶段磁盘不足，退出101，尚未开始执行测试 | `rust/workspace-tests.log` |
| cargo-deny macOS bans/licenses/sources | 通过，54条warning；不含安全公告结论 | [supply-chain](supply-chain/README.md) |
| 跨平台依赖/当前安全公告 | 未完成：缺缓存与DNS限制 | [supply-chain](supply-chain/README.md) |

Rust首次编译开始时磁盘仅约6.3GiB可用，链接测试程序耗尽空间。只清理了本轮生成的104个测试可执行缓存，释放约3.1GiB，随后完成桌面构建与UI测试；清理清单为 `build-cache-cleanup.json`。未清理用户文件。由于用户转向实际界面验收，没有继续执行全量Rust测试、Clippy、Rust覆盖率、MSRV或其他平台构建。

前端源码覆盖率的已加载文件分母为69/75，行覆盖69.75%；不能当成整个前端覆盖率。覆盖审查还发现12个空ignored占位测试，以及7个缺环境变量时返回的数据库/IMAP测试，见 [coverage-audit.md](coverage-audit.md)。未将其视为真实外部功能验证。

本次不能得出“项目全部功能测试通过”的结论。已确认的两项P2问题是：保存名称后界面不即时更新；源码变化后旧时间线仍保留“源码一致”的显示。详见桌面报告。
