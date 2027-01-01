# 🏗️ LifeMuseum 系统架构与本地安全白皮书

本文档说明 **LifeMuseum（记录人生）** 的 Monorepo 分层架构、Local-First 双端数据库设计、媒体存储方案、`.lifemuseum` V1 加密备份协议以及 3D / 动效工程实现。

---

## 1. 架构核心原则

1. **Local-First（本地优先）**：所有业务写入首先并完全落盘于用户本地设备。应用无账号体系、无中心化追踪、断网可全功能运行。
2. **双端共享内核**：Web 端（Next.js 16）与移动端（Expo SDK 57）共享同一套 `@lifemuseum/domain`、`@lifemuseum/application`、`@lifemuseum/local-store`、`@lifemuseum/db-schema` 与 `@lifemuseum/backup`，避免业务逻辑分叉。
3. **PostgreSQL & SQLite 双端同构契约**：
   - **Web 端**：使用 `@electric-sql/pglite`（WASM PostgreSQL）持久化至浏览器 `idb://lifemuseum-v0`（IndexedDB），图片与视频二进制存入独立 IndexedDB Object Store。
   - **移动端**：使用 `expo-sqlite`（启用 `useSQLCipher: true` 原生插件）存储加密数据库，密钥由系统 Keychain / Keystore（`expo-secure-store`）管理；媒体文件落盘至应用沙盒文档目录。
   - **双端契约测试**：`packages/test-kit` 对同一套用例分别驱动 SQLite（`node:sqlite`）与真实 PGlite 执行全量契约测试，确保两端行为一致。

---

## 2. Monorepo 分层职责

```text
lifemuseum/
├── apps/
│   ├── web/                    # Next.js 16 (App Router + Turbopack)
│   │   ├── app/                # 26 条路由：3D 首页、22 馆专页、/timeline、/backup、/api/cover-search
│   │   ├── public/covers/      # 652 份本地实景封面与主题摄影（断网即显）
│   │   └── src/museum/         # 展馆引擎、3D 地球仪引擎、封面解析器、Subframe 动效适配与仓储端口
│   ├── mobile/                 # Expo SDK 57 / React Native 0.86
│   │   ├── app/                # 同步 22 馆与加密备份原生页面
│   │   └── src/storage/        # SQLCipher 适配层与原生媒体文件管理
│   └── api/                    # Fastify 5 最小化后端骨架（预留未来可选自托管同步）
├── packages/
│   ├── domain/                 # 纯业务实体、状态机、生命之光双轴发光算法
│   ├── contracts/              # LocalStore / Repository / MediaFilePort / CatalogProvider 接口定义
│   ├── application/            # 全馆用例编排、跨馆投影（愿望 / 经历 / 时间线）
│   ├── db-schema/              # 不可变迁移脚本（0001_v0 / 0002_travel）与 SHA-256 校验生成器
│   ├── local-store/            # 统一 SqlLocalStore、事务迁移运行器、UUIDv7 生成器
│   ├── backup/                 # .lifemuseum V1 加密归档打包、校验与原子恢复
│   ├── hall-registry/          # 冻结的 22 座一级展厅元数据注册表
│   ├── design-tokens/          # DTCG 视觉 Token 源与多端构建脚本
│   ├── catalog-fixture/        # 影视纵切测试目录夹具
│   ├── geo-fixture/            # 地理展示目录夹具
│   └── test-kit/               # 跨方言存储与备份契约测试工具集
└── docs/                       # 演示截图、展厅手册、架构文档、设计评审与测试证据
```

---

## 3. 数据库与媒体存储设计

- **统一记忆模型**：核心业务表围绕 `museum`、`profile`、`hall_instance`、`memory`、`media_asset`、`media_binding` 展开，影视（`catalog_work`、`user_work_relation`、`viewing_event`）、旅行（`geo_unit`、`user_geo_relation`、`travel_event`、`place_visit`）与生命之光（`activity`、`user_activity_relation`、`activity_record`）拥有一等关系表，其余专馆采用强类型 JSON Schema 扩展字段 + 统一 `memory` 投影，实现 **22 馆全量汇流至 `/timeline` 与 `/self`**。
- **内容寻址媒体去重**：媒体导入时计算原始字节的 **SHA-256** 摘要；同一博物馆内重复导入同一原片（例如将旅行照或书房实拍装裱进光影画廊）自动复用已有 `media_asset`，实现零冗余存储。
- **软删除垃圾箱**：所有核心记录均支持移入垃圾箱与一键恢复，恢复时完整保留原始 ID、时间戳与媒体绑定。

---

## 4. `.lifemuseum` V1 加密备份协议（`packages/backup`）

为防止浏览器清理站点数据或换机丢失记忆，LifeMuseum 内置了自包含的加密备份容器：

1. **密钥派生**：使用 **Argon2id** 从用户自定义口令与随机盐派生主密钥；口令仅驻留内存，绝不持久化、绝不上传、不存在找回后门。
2. **逐帧认证加密**：容器内的 manifest、逻辑数据库快照以及每个媒体文件帧均使用独立的随机 nonce 执行 **AES-256-GCM** 认证加密。
3. **原子恢复与防篡改**：恢复流程按严格顺序执行——① 校验 AEAD 标签、manifest 版本、哈希及条目/体积上限 → ② 校验当前数据库完整性 → ③ 补偿式写入媒体文件 → ④ 单事务替换数据库逻辑快照并保留目标方言迁移校验记录 → ⑤ 恢复后再次校验数据库完整性。任何口令错误或字节篡改均会安全中止，不污染现有数据。

---

## 5. 前端视觉、3D 渲染与性能架构

- **3D 展馆大厅（`exhibition-engine.ts`）与 3D 地球仪（`travel-globe-engine.ts`）**：按需动态导入 Three.js，使用防闪烁的阻尼相机控制与显式资源销毁（`destroy()`），支持 `prefers-reduced-motion`、移动端降像素比关闭 MSAA，以及 WebGL 不可用时的平滑降级。
- **零重排性能守护**：禁用全屏 `backdrop-filter` 后方的持续背景动画；生命之光 75 项目录同步首帧初始化，实现零白屏瞬开；顶部 2px 进度条与卡片动效仅操作 GPU 合成属性（`transform` / `opacity`）。
- **零密钥封面搜索代理（`/api/cover-search`）**：Web 端内置轻量级服务端路由（自动设置 IPv4 优先避免国内网络超时），为自定义新建影视与详情页「自动换海报」提供零门槛海报匹配；同时支持用户可选填入自己的 TMDB Token（仅存于本机浏览器）。

---

## 6. 质量闸门与 CI 验证

仓库配置了 GitHub Actions CI（`.github/workflows/ci.yml`），每次提交推送自动执行 `pnpm verify`：

1. `pnpm check:workspace`：校验 14 个工作区目录、精确依赖锁版本、环境变量安全与 `docs/toolchain-snapshot.json` 锁文件 SHA-256 一致性。
2. `pnpm lint`：全仓 ESLint 规范检查（0 错误）。
3. `pnpm typecheck`：构建 Design Tokens 并串联全仓 TypeScript 严格类型检查。
4. `pnpm test`：运行脚本测试、领域测试、SQLite / PGlite 双端契约测试、加密备份契约测试以及 26 项 Web UI / SSR 诚实首屏测试。
5. `pnpm build`：全量构建所有包、Web 端 26 条路由与 Mobile 端导出检查。
6. `pnpm check:native`：校验 Expo 原生配置与插件完整性。
