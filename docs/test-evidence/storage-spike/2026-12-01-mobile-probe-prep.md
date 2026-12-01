# Mobile SQLCipher 真机 Spike｜诊断入口准备

- 诊断页：`apps/mobile/app/storage-spike.tsx`。Development Build 的首页在开发模式下提供入口。
- 独立数据库：`lifemuseum_phase0_sqlcipher_probe.db`；独立安全存储键名：`lifemuseum_phase0_sqlcipher_probe_key_v1`。不操作正式 Museum 数据。
- 过程：先查询 `PRAGMA cipher_version`；未链接 SQLCipher 即停止。首次使用原生安全随机数生成 32 字节原始密钥，并写入 SecureStore；以 SQLCipher raw-key 语法加密，写入固定诊断行，关闭后重开并校验内容与外键设置。
- 诊断页不显示密钥、数据库路径或正文；错误只返回通用提示。
- 单测：无 SQLCipher 时不执行 `PRAGMA key`/写入；损坏键在打开前拒绝；模拟安全密钥生成、两次打开和重开读取通过。

以上是代码和模拟依赖验证，**不是 M-001 至 M-013 的真机 PASS**。首批基线构建基于 `9e74cbf`，不含诊断页；包含新入口与 `expo-crypto` 的 [手动构建运行](https://github.com/yanying77/LifeMuseum/actions/runs/46604722928) 基于 `ae0465c`。设备测试须记录构建 SHA、设备/OS、`cipher_version`、文件头、错误密钥、迁移与备份恢复结果。iOS 模拟器只作补充，不能替代 iPhone 真机。

Android 模拟器检查使用 `.github/workflows/android-emulator-smoke.yml`，由成功的 Phase 0 CI 运行 ID 取得 APK，并启动 Metro 执行诊断。首次运行已验证 SecureStore/SQLCipher 的模拟器写入重开，发现外键连接配置缺陷；详见 [Android 实测证据](2026-12-01-android-emulator.md)。这仍不等于真机恢复验证。真机连接方法见 [设备准备说明](../../device-setup.md)。

实现参考：[Expo SDK 57 SQLite SQLCipher](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/)、[Expo SDK 57 Crypto](https://docs.expo.dev/versions/v57.0.0/sdk/crypto/)、[SQLCipher raw key](https://www.zetetic.net/sqlcipher/sqlcipher-api/)。
