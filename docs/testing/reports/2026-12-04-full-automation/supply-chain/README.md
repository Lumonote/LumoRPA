# 供应链门禁补充记录 — 2026-12-04

使用已安装的 cargo-deny 0.19.8 和项目原有 deny.toml。没有更新依赖、修改源码或配置、安装工具。

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| macOS aarch64、全特性 bans / licenses / sources | 退出 0；bans 0 错误、54 警告；licenses 0 错误、0 警告、640 notes；sources 无诊断 | policy-macos.log / policy-macos.json |
| 全平台、全特性离线检查 | 退出 1，在规则检查前因 xcb 1.7.0 / alsa 0.9.1 缓存缺失而受阻 | policy.log / policy.json |
| RustSec advisories | 未执行有效检查；没有数据库缓存，公开数据库下载受 DNS 限制 | advisory-fetch-sandbox.log / advisory-clone-attempt.log |

macOS 子集命令：

```sh
/Users/palmer/.cargo/bin/cargo-deny --locked --offline --target aarch64-apple-darwin --color never check --show-stats bans licenses sources
```

通过结果仅适用于指定 macOS 目标的 bans/licenses/sources，不代表跨平台 CI 的 `cargo deny check all` 通过，也不代表截至当前没有已知安全公告。deny.toml 自带公告忽略项；本次没有重新评估这些忽略项的有效性。

按主任务最新指令，后续工作聚焦真实网页/桌面 GUI 自动化，停止供应链范围扩展和缓存下载。临时 RustSec 数据库目录只包含配置副本和锁文件，已清理；保留所有现有检查证据。
