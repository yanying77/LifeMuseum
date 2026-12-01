# Web IndexedDB / PGlite Spike｜首轮证据

- 日期：2026-12-01；执行环境：Windows，Playwright HeadlessChrome 157.0.0.0，`http://localhost:3000/storage-spike`。
- 提交基线：`c29e219`；本轮 PGlite 代码尚在本地修改中，最终提交 SHA 见 Git 历史。
- PGlite：`0.6.1`；测试库：`idb://lifemuseum-phase0-storage-spike`，与正式数据隔离。
- 测试内容：自造字符串 `测试记录 🎞️`；未使用真实用户内容。

| ID | 操作 | 实际结果 | 结论 |
|---|---|---|---|
| W-001 子集 | 写入一条记录，再重新导航同一页面 | 重开后仍显示 1 条，文字一致 | PASS（同一浏览器 profile；尚未做浏览器进程/设备重启） |
| W-002 | 调用 `navigator.storage.estimate()` | `usage=6733824`、`quota=10744152064` bytes | PASS（此浏览器环境） |
| W-003 | 调用 `persisted()`，再请求 `persist()` | 初始 `false`；请求未获授予，页面明确提示不保证永久保存 | CONDITIONAL |
| 事务故障注入 | 事务内写入后注入异常 | 回滚探针返回通过，原有记录仍为 1 条 | PASS（不等于 W-012 强杀迁移测试） |

Node 内存 PGlite 单测也验证了 Unicode round-trip、事务回滚和空记录校验。该页为开发实验页，不是正式 Web LocalStore。尚未完成 Firefox 完整矩阵、Safari、多标签、配额填满、导出、恢复、强杀、跨端迁移等矩阵，因此 **Web Storage Gate 仍为 NOT TESTED**。PGlite IndexedDB VFS 为当前候选；不以单项重开成功宣布跨浏览器可靠。

## Firefox 补充实验

同日使用 Playwright Firefox 159.0（Windows）在独立浏览器 profile 重复写入/重开：写入前 0 条，写入 `测试记录 🎞️` 后重新导航，重开仍为 1 条；`navigator.storage.estimate()` 返回 `usage=11376970`、`quota=10737418240` bytes，`persisted=false`。这只覆盖 W-001/W-002 的同 profile 子集，尚未执行浏览器进程重启、设备重启或申请持久存储。WebKit 当前 CLI 所需运行时未安装，下载命令没有开始传输；Windows WebKit 和 macOS/iOS Safari 均未测试。

官方选择依据：[PGlite Filesystems](https://pglite.dev/docs/filesystems) 推荐浏览器使用 IndexedDB VFS，并说明 `idb://` 的持久化语义。
