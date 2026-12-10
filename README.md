# LifeMuseum｜人生博物馆工程仓库

此目录是实际工程 Monorepo。产品文档和 [Phase 0 启动包](../LifeMuseum_Phase0_工程启动包_V1.0/README.md) 保留在父目录，不作为 app 的运行时依赖。

## 运行环境

- Node 24.21.0 LTS（`.node-version`）；pnpm 10.17.1（`packageManager`）。
- 本机若使用其他 Node，请使用版本管理器切换或使用忽略目录 `.toolchain/` 的项目本地 Node。
- `pnpm install --frozen-lockfile`；安装完成后 `pnpm verify`。
- `pnpm dev:web`、`pnpm dev:api`、`pnpm dev:mobile` 分别启动三个 app。

## 模块

`apps/mobile`：Expo SDK 57 / Development Build，原生 config 插件启用 SQLCipher。

`apps/web`：Next.js 16；PGlite + IndexedDB 本地库，与未来服务端共用 PostgreSQL 方言。

`apps/api`：Fastify 最小模块化单体骨架；本地记录断网也能工作。

`packages/domain`：纯业务实体和规则。

`packages/contracts`：LocalStore / Repository / Catalog Provider 端口。

`packages/application`：本地建馆、媒体导入等用例编排。
`packages/design-tokens`：DTCG Token 源；构建 Web CSS 与 Native Semantic Tokens。

`packages/db-schema`：审查后的 SQLite 与 PostgreSQL Schema V0、SHA-256 校验和内联 SQL 生成脚本。

`packages/hall-registry`：冻结的 22 个一级展厅注册表；新增展厅从这里扩展。

`packages/local-store`：两端共用的 `SqlLocalStore`、迁移运行器、Repository 实现和 UUIDv7 生成器。

`packages/test-kit`：两端共享的存储契约测试与 node:sqlite 测试驱动。

`packages/catalog-fixture`：影视馆合成目录；只用于本地纵向切片，不含真实海报或商业数据。

`packages/backup`：`.lifemuseum` V1 加密备份格式、Argon2id + AES-256-GCM 归档、逻辑数据库快照与原子恢复。

`packages/geo-fixture`：旅游馆 Spike 使用的人工整理地理展示目录；不是测绘成果或权威边界数据。

## 原生 Development Build

`apps/mobile/eas.json` 已提供 Android APK 和 iOS 真机 development profiles；`app.config.ts` 配置 `expo-dev-client`、`expo-sqlite.useSQLCipher: true`、`expo-image-picker`（影视馆截图导入）与 `expo-sharing`（备份文件导出）。`pnpm check:native` 会解析 Expo 配置。GitHub Actions 手动工作流包含 Android APK 与无签名 iOS 模拟器 Development Build 构建；加入 image picker 和 sharing 后仍需重建 Development Build。

本仓库尚不能凭配置文件宣称 SQLCipher Gate PASS。真实二进制、安装、`PRAGMA cipher_version`、密钥生命周期、迁移、备份和恢复仍需 EAS/本地构建与真机测试。详细状态见 [Development Build 证据](./docs/test-evidence/development-build/README.md)。

开发诊断页：Web `/storage-spike` 验证独立的 PGlite IndexedDB 测试库；Mobile 开发模式首页的“本地加密”入口验证独立 SQLCipher 测试库。它们不保存正式 Museum 内容；当前实测范围见 [Web Spike](./docs/test-evidence/storage-spike/2026-12-01-web-chromium.md) 与 [Mobile 准备状态](./docs/test-evidence/storage-spike/2026-12-01-mobile-probe-prep.md)。

`.github/workflows/android-emulator-smoke.yml` 和 `ios-simulator-smoke.yml` 可复用已成功构建的 artifact 做虚拟设备安装与启动检查；手动运行时填入含产物的 Phase 0 CI run ID。模拟器检查不能替代 [真机连接与诊断](./docs/device-setup.md)。

## Step 1：本地持久化底座

首次打开 Web 或 Mobile 会进入离线建馆流程：输入博物馆名字（默认“我的人生博物馆”）→ 同一事务内创建本地档案、Museum、22 馆 registry 和影视入口 → 首页从数据库读取入口展厅。无账号、无网络请求。

Web 使用 `idb://lifemuseum-v0`；Mobile 使用 SQLCipher 数据库，key 保存在 SecureStore。两端通过 `packages/test-kit` 的同一套契约测试；SQLite 方言由 node:sqlite 代表，Postgres 方言由真实 PGlite 执行。详细结果与未验证边界见 [Step 1 证据](./docs/test-evidence/step1/2026-12-10-local-foundation.md)。

## Step 2：影视馆纵向切片

影视馆已经在 Web 与 Mobile 两端建成可用闭环：合成目录搜索、自建作品、关系标记、观看记录、截图导入、人生时间线投影、垃圾箱与恢复。公共目录只提供作品名称与测试数据；影评、截图、观看时间等都写在本地博物馆自己的数据库里。

Web 媒体文件保存在独立 IndexedDB object store；Mobile 通过 `expo-image-picker` 选择图片、`expo-file-system` 写入应用文档目录，数据库只保存相对路径与 SHA-256。两端与共享仓储/用例一起通过契约测试；Web 端另做了真实浏览器点击验证。真机运行与新增插件后的 Development Build 仍未做，详见 [VS-01 证据](./docs/test-evidence/vs-01/2026-12-10-cinema-vertical-slice.md)。

## Step 3：`.lifemuseum` 加密备份与原子恢复

Web 和 Mobile 的“备份与恢复”页都会导出一个版本化 `.lifemuseum` 容器：Argon2id 从用户口令派生密钥，每个内部帧使用独立的随机 nonce 做 AES-256-GCM 加密，容器包含 manifest、数据库逻辑快照、媒体帧和完整性标记。口令只存在于内存，不保存、不上传、没有找回后门。

恢复时先校验 AEAD、manifest、哈希、条目数量和大小上限，再检查当前库完整性；媒体文件带补偿写入，数据库快照在单个事务内替换，恢复后再次做完整性检查。错误口令、被篡改文件和结构非法容器都会 generic-fail，不向当前数据库写入任何数据。

Web 通过系统下载导出、通过本地文件选择导入；Mobile 通过 `expo-sharing` 导出到系统分享目标、通过 `expo-document-picker` 导入。两端共用 `packages/backup` 与 `packages/test-kit` 的备份契约测试。验证结果见 [Step 3 证据](./docs/test-evidence/step3/2026-12-10-encrypted-backup.md)。

## Step 5：旅游馆 3D/2D 地图 Spike

旅游馆以 `GeoUnit → UserGeoRelation → 区域地图标记 → 本地保存` 为第一段闭环。“去过、居住过、想去、下一站、不感兴趣”是彼此独立的关系；同一地点可以同时去过和居住过，而“下一站”在整座博物馆里唯一。Web 和 Mobile 都能搜索本地地理目录、点亮关系并从本地列表移除；关系存储契约在 SQLite 与 PGlite 两端共享测试。

合规边界写死为适配器：世界 3D 地球暂缓，未完成合法供应商、审图号和版图表达核验前不绘制边界；区域地图默认使用腾讯位置服务 GL JS 代理模式，SDK URL 不带 `key`，前端不保存任何密钥，坐标使用 GCJ-02。`TravelEvent → PlaceVisit → Memory → Media`、海外瓦片、自动定位、路线规划和真机地图验证均未纳入本轮。详见 [Spike 决策](./docs/spikes/travel-globe-v0.md) 与 [Step 5 证据](./docs/test-evidence/step5/2026-12-10-travel-map-spike.md)。

## 安全边界

不在 `.env` 或源代码中保存 SQLCipher key。Mobile 真机验证需使用 Keychain/Keystore 生成并保管随机 key。Web 浏览器 LocalStore 安全性不等同原生设备。Phase 0 禁用云同步、社交和 AI。
