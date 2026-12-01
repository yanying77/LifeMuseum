# LifeMuseum｜人生博物馆工程仓库

此目录是实际工程 Monorepo。产品文档和 [Phase 0 启动包](../LifeMuseum_Phase0_工程启动包_V1.0/README.md) 保留在父目录，不作为 app 的运行时依赖。

## 运行环境

- Node 24.21.0 LTS（`.node-version`）；pnpm 10.17.1（`packageManager`）。
- 本机若使用其他 Node，请使用版本管理器切换或使用忽略目录 `.toolchain/` 的项目本地 Node。
- `pnpm install --frozen-lockfile`；安装完成后 `pnpm verify`。
- `pnpm dev:web`、`pnpm dev:api`、`pnpm dev:mobile` 分别启动三个 app。

## 模块

`apps/mobile`：Expo SDK 57 / Development Build，原生 config 插件启用 SQLCipher。

`apps/web`：Next.js 16；Web 本地库单独 Spike，不与原生 SQLite 共用。

`apps/api`：Fastify 最小模块化单体骨架；本地记录断网也能工作。

`packages/domain`：纯业务实体和规则。

`packages/contracts`：LocalStore / Repository / Catalog Provider 端口。

`packages/application`：编排本地创建用例。
`packages/design-tokens`：DTCG Token 源；构建 Web CSS 与 Native Semantic Tokens。

`packages/db-schema`：审查后的 SQLite Schema V0、文件 SHA-256 校验与幂等迁移执行器；Web PostgreSQL 方言迁移仍待实现。

## 原生 Development Build

`apps/mobile/eas.json` 已提供 Android APK 和 iOS 真机 development profiles；`app.config.ts` 配置 `expo-dev-client` 和 `expo-sqlite.useSQLCipher: true`。`pnpm check:native` 会解析 Expo 配置。GitHub Actions 手动工作流包含 Android APK 与无签名 iOS 模拟器 Development Build 构建；首次运行仍需验证。

本仓库尚不能凭配置文件宣称 SQLCipher Gate PASS。真实二进制、安装、`PRAGMA cipher_version`、密钥生命周期、迁移、备份和恢复仍需 EAS/本地构建与真机测试。详细状态见 [Development Build 证据](./docs/test-evidence/development-build/README.md)。

开发诊断页：Web `/storage-spike` 验证独立的 PGlite IndexedDB 测试库；Mobile 开发模式首页的“本地加密”入口验证独立 SQLCipher 测试库。它们不保存正式 Museum 内容；当前实测范围见 [Web Spike](./docs/test-evidence/storage-spike/2026-12-01-web-chromium.md) 与 [Mobile 准备状态](./docs/test-evidence/storage-spike/2026-12-01-mobile-probe-prep.md)。

`.github/workflows/android-emulator-smoke.yml` 和 `ios-simulator-smoke.yml` 可复用已成功构建的 artifact 做虚拟设备安装与启动检查；手动运行时填入含产物的 Phase 0 CI run ID。模拟器检查不能替代 [真机连接与诊断](./docs/device-setup.md)。

## 安全边界

不在 `.env` 或源代码中保存 SQLCipher key。Mobile 真机验证需使用 Keychain/Keystore 生成并保管随机 key。Web 浏览器 LocalStore 安全性不等同原生设备。Phase 0 禁用云同步、社交和 AI。
