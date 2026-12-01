# Android 模拟器 SQLCipher Spike｜运行证据

- 运行：[Android 模拟器流程 46656440569](https://github.com/yanying77/LifeMuseum/actions/runs/46656440569)，GitHub Ubuntu runner，Android API 35 / Pixel 7 x86_64 模拟器。
- 原生 Development APK：构建运行 `46604722928`，源码 `ae0465c`，artifact `15467200468`；Metro JS：`a24aac1`。两者只相差 JS、文档和 CI 脚本，没有改动原生依赖或 Expo 插件配置。
- 证据 artifact：`lifemuseum-android-emulator-smoke`，ID `15493205371`，artifact 包 SHA-256 `b56923705bf0db7f30758e7bab9af9c46ce888bf4704c46be9aeec0b05c3fb8a`；含首页、诊断前后截图、UI hierarchy 和日志。artifact 保留 7 天。

| 检查 | 实测结果 | 判定 |
|---|---|
| APK 安装、Development Client 连 Metro、JS 首页 | 成功；截图可见“人生博物馆” | 模拟器 PASS |
| `PRAGMA cipher_version` | `4.7.0 community` | 模拟器 PASS |
| 32 字节随机密钥写入 SecureStore，SQLCipher 数据库写入、关闭、重开、读取 | 固定诊断记录 1 条；“重开读取：通过” | 模拟器 PASS |
| 重开连接后的 `PRAGMA foreign_keys` | 返回关闭 | **发现缺陷** |

外键设置只在当前 SQLite 连接生效。已在 `756220e` 修复为每次加密连接打开后重新启用并读取确认；回归测试要求两次打开都执行 `PRAGMA foreign_keys = ON`。

## 修复后复测

- [Android 模拟器流程 46657644499](https://github.com/yanying77/LifeMuseum/actions/runs/46657644499) 成功；同一原生 Development APK 加载 `756220e` 的 Metro JS。
- 证据 artifact ID `15493975707`，包 SHA-256 `ba87a18c489472c51a701dc065493e4841aaaf17123f900d579fddc94d8a16c5`；诊断后截图和 UI hierarchy 同时显示：`SQLCipher runtime: 4.7.0 community`、`重开读取: 通过`、`记录数: 1`、`外键: 启用`。
- 本地 `pnpm verify` 与 [该提交的常规 CI](https://github.com/yanying77/LifeMuseum/actions/runs/46657621087) 均通过。**模拟器 SQLCipher 打开/写入/重开/外键子集 PASS**。

本实验只覆盖模拟器上的隔离诊断数据库。尚未测文件头、错误密钥、Schema V0 真机迁移、备份恢复、卸载重装或 iOS/Android 真机安全存储，因此 **Sprint 00 真机 Gate 仍未通过**。
