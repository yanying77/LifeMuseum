# Step 1｜本地持久化底座 + 首次使用 + 22 馆落库

- 日期：2026-12-10
- 提交范围：`lifemuseum` 仓库，Step 1 首轮实现
- 结论：**本地存储底座已在 Web 与 Mobile 两端通过同一套契约测试**；这不等于真机 Gate 通过。

## 1. 本次交付

| 组件 | 产物 | 说明 |
|---|---|---|
| `packages/hall-registry` | 22 馆版本化注册表 | 来自冻结的 V1.1 内容体系；校验重复 code、排序、必填字段；新增展厅只需追加并升版本 |
| `packages/db-schema` | Postgres 方言 Schema V0 | 与 SQLite V0 同表同列；循环外键通过后置 `ALTER TABLE` 处理；由 `scripts/embed-sql.mjs` 生成内联模块 |
| `packages/local-store` | `SqlLocalStore` | 单一 Repository 实现，同时支持 SQLite 与 Postgres；事务串行化；迁移 checksum 校验与回滚 |
| `packages/local-store` | 仓库实现 | LocalProfile、Museum、Hall、MuseumHall；首次使用在同一事务内完成 |
| `packages/test-kit` | 7 项共享契约 | 两端跑同一 fixture、同一断言 |
| `apps/mobile` | expo-sqlite 驱动 | SQLCipher key 来自 SecureStore；每次连接都验证 FK 已启用 |
| `apps/web` | PGlite 驱动 | `idb://lifemuseum-v0`；占位符 `?` → `$n`；BIGINT 在驱动边界转 number |
| Web/Mobile UI | 首次使用 + 首页 | 离线命名建馆、加载/错误/空/已建馆四态；入口展厅来自数据库；全局 `＋记录` 入口 |

## 2. 验证结果

`pnpm verify` 退出码 0，包含 workspace 结构检查、lint、全量类型检查、测试、Web/API 构建、Mobile bundle 导出与原生配置校验。

| 测试集 | 结果 | 覆盖 |
|---|---:|---|
| `@lifemuseum/hall-registry` | 5/5 PASS | 22 馆冻结顺序、结构校验、扩展拒绝 |
| `@lifemuseum/db-schema` | 7/7 PASS | SQLite 迁移幂等/篡改/回滚；PG SQL 与生成文件一致；两种方言表与列一致 |
| `@lifemuseum/local-store` | 4/4 PASS | 占位符改写、引号内不改写、UUIDv7 排序与格式 |
| `@lifemuseum/test-kit`（node:sqlite） | 7/7 PASS | 迁移、首次建馆、22 馆 seed、重开持久化、事务回滚、未知展厅拒绝、并发事务串行 |
| `apps/mobile`（SQLite） | 15/15 PASS | 共享契约 + SQLCipher key 生成/复用/损坏拒绝 + 原生配置 |
| `apps/web`（PGlite） | 11/11 PASS | 共享契约 + 首页首帧状态 + 浏览器存储状态不虚假承诺 |
| 全仓库 | PASS | `pnpm verify` |

## 3. 重要边界

以下项目**没有**因为本次实现而变成通过状态：

- 没有做真实浏览器端到端点击验证；首页 UI 已被静态渲染测试与生产构建覆盖，但 IndexedDB 中的完整首次点击流程尚未用真实浏览器截图确认。
- Android/iPhone 真机 SQLCipher、Keychain/Keystore、卸载重装、迁移和备份恢复仍是 `NOT TESTED`。
- `.lifemuseum` 加密备份尚未实现。
- 影视馆仍是无记录能力的建造说明页；Step 2 才接入目录搜索、观看记录和媒体。
- 真实影视目录、3D 地图、社交、AI 匹配、支付均未接入。

## 4. 本地环境备注

- 仓库要求 Node 24.21.0；机器全局 Node 版本较旧，验证使用项目忽略目录中的 `.toolchain/node-v24.21.0-win-x64`。
- 本机沙箱对批量删除有保护：warm cache 下 `next build` 清理 `.next/turbopack` 会被拦截。移走 `.next` 后构建成功，CI 未出现该问题；这是环境问题，不是代码缺陷。
- `pnpm-lock.yaml` 变更后已重新计算并写入 `docs/toolchain-snapshot.json` 的 `lockfileSha256`，`check:workspace` 通过。
