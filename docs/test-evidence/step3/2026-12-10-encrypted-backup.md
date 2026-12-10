# Step 3 `.lifemuseum` 加密备份与原子恢复验证记录（2026-12-10）

## 范围

Step 3 的目标是在本地优先前提下，给 Web 与 Mobile 两端补上一条完整、可审查、不会静默破坏当前库的备份/恢复路径。备份格式需要版本化、加密、带完整性校验；恢复需要在写当前库之前拒绝错误口令、损坏容器和非法路径，并且失败时不留下半成品。

本轮完成共享备份包、两端界面、共享契约测试与 Web 浏览器烟测。按用户决定，安卓/iPhone 真机文件分享、文档选择和 SQLCipher 运行时继续延后到项目大致完工之后。

## 交付内容

### 共享格式与服务

- `packages/backup/src/archive.ts`：容器头 `LFMUBK01`、`containerVersion: 1`；Argon2id + AES-256-GCM；每次导出生成新的随机 salt 与每帧 nonce；帧索引纳入 AAD；`complete.json` 保存帧摘要与条目数。
- `packages/backup/src/tables.ts`：Schema V0 显式表/列 allowlist、删除顺序与自引用/循环外键延迟修复列。
- `packages/backup/src/service.ts`：逻辑数据库快照、媒体哈希校验、恢复前完整性检查、媒体补偿写入、单事务数据库快照替换、恢复后完整性检查与 `backup_operation` 记录。
- 默认 KDF：`t=3, m=32768, p=1`。测试 KDF：`t=1, m=8, p=1`。口令长度 8–1024 字符，不保存、不上传、无找回后门。
- 错误口令、截断、密文损坏、manifest 哈希不符、路径穿越、条目数/大小超限都统一失败为 `备份无法解密或已损坏` 或明确的校验错误，且不写入目标库。

### Web

- `apps/web/app/backup/page.tsx`：导出口令与恢复口令分离；生成并下载 `.lifemuseum`；选择文件后先 inspect，再显示摘要与 SHA-256，用户确认后才恢复；阶段进度、成功/错误状态和浏览器存储风险提示。
- `apps/web/src/museum/backup-ports.ts` 与 `apps/web/src/storage/web-media-files.ts`：把 PGlite store 与 IndexedDB 媒体 object store 接到共享备份服务。
- 首页与全局导航加入“备份与恢复”入口；首页不再声称备份尚未接入。

### Mobile

- `apps/mobile/app/backup.tsx`：与 Web 等价的导出/检查/确认恢复流程；口令分离；进度、摘要、错误与危险操作确认。
- `apps/mobile/src/museum/backup-ports.ts`：把 SQLCipher store、SecureStore 生成的随机 key 路径和文档目录媒体接到共享备份服务。
- `apps/mobile/src/storage/mobile-media-files.ts`：新增备份媒体读写/删除适配器，复用影视馆的 `mediaRelativePathParts` 路径安全规则。
- `apps/mobile/src/storage/backup-files.ts`：`expo-sharing` 导出到系统分享目标，`expo-document-picker` 导入 `.lifemuseum` 文件。
- `apps/mobile/src/storage/backup-file-names.ts` 及单测：备份文件名清洗与扩展名校验。
- `apps/mobile/app.config.ts` 与 `apps/mobile/src/native-config.ts`：加入并校验 `expo-sharing` 插件。

### 配置与依赖

- `apps/mobile` 新增 `expo-sharing@57.0.27`、`expo-document-picker@57.0.3`。
- `apps/web/next.config.ts` 加入 `@lifemuseum/backup` transpile。
- `scripts/check-workspace.mjs` 加入 `packages/backup`。
- `docs/toolchain-snapshot.json` 记录新增 Expo 模块与已审查的 lockfile SHA-256。
- README 增补 Step 3 与备份包说明。

## 执行命令与结果

```bash
pnpm verify
```

最终结果完整通过：

- `check:workspace`：PASS。
- `lint`：PASS。
- `typecheck`：13 个 workspace project 的 typecheck 全部 PASS。
- `test`：125 个 Node/tsx 测试全部 PASS，0 fail。
  - `packages/backup` 归档单测：5/5 PASS。
  - `packages/test-kit` node:sqlite 备份契约：5/5 PASS。
  - Web PGlite 备份契约：5/5 PASS。
  - Mobile SQLite 备份契约：5/5 PASS。
  - 影视记录与媒体在 SQLite 和 PGlite 两边都能完成加密导出与干净恢复。
- `build`：所有 workspace 包构建 PASS；Web 生产构建生成 `/`、`/backup`、`/cinema`、`/storage-spike`；Mobile `expo export --platform android` 成功并导出 Android JS bundle。
- `check:native`：Expo 配置解析 PASS，`com.lifemuseum.phase0`。

首轮 `pnpm verify` 曾在 Next 清理 `.next/turbopack` 时撞到沙箱的 bulk-delete guard；这是构建缓存清理的环境保护，不是源码失败。清理后的完整重跑全部通过，以上为最终重跑结果。

## Web 浏览器烟测

使用本地 dev server 与 Edge 浏览器，访问 `http://localhost:3000/`：

1. 首次进入完成离线建馆，首页导航出现“备份与恢复”。
2. 进入 `/backup`，导出区与恢复区分别显示独立的口令输入框。
3. 输入口令并点击“生成 .lifemuseum 备份”，浏览器下载 `lifemuseum-我的人生博物馆-2026-12-10.lifemuseum`。
4. 页面显示备份摘要：25 条记录、0 个媒体、SHA-256 `1d9effd016902d66b10931fe2069d07fdbc17505e98dc65c9e459143b03596dd`。
5. 在恢复区单独输入同一口令，选择刚下载的备份文件；inspect 通过后显示相同博物馆名、记录数与 SHA-256，并出现“确认恢复并替换当前数据”。
6. 点击确认后，页面显示“恢复完成：我的人生博物馆”和“恢复完成，页面数据已重新从本地数据库读取”。
7. 浏览器 console error：0 条。

烟测中曾发现 Web 导出口令与恢复口令共用一个 React state，恢复输入框会继承导出口令；已修复为两个独立 state 并重跑浏览器流程。

## 明确未验证的边界

- 安卓/iPhone 真机：未做。用户明确要求等项目大致完工后再做真机测试。
- `expo-sharing` 的系统分享面板、`expo-document-picker` 的权限与返回 URI 行为、新增插件后的 Development Build：未做真机验证；只完成 Expo 配置解析与 Android JS bundle 导出。
- SQLCipher 真机运行时的 `PRAGMA cipher_version`、密钥生命周期与跨设备恢复：仍未宣称 Gate PASS。
- 跨浏览器 PGlite/IndexedDB 兼容矩阵：未做，Web 当前只验证 Chromium/Edge 子集。
- 大体积备份（接近 512 MB 上限）、20,000 条目上限与低端设备 Argon2id 耗时：未做真机/大样本压测。
- 口令恢复：故意不提供。忘记口令的备份无法恢复。
- 云同步、社交、匹配、AI、支付、小程序：均不在本轮范围。

## 结论

Step 3 的代码与自动化层面已完成：`.lifemuseum` V1 格式、加密归档、逻辑快照、原子恢复、媒体补偿和两端界面都已接入；SQLite/PGlite 共享契约与 Web 真实浏览器导出→检查→恢复流程通过。下一步可进入真机 Gate 或其他展厅；真机测试继续按用户要求延后。

## 提交与 CI

- Commit：`cadae9c feat: add encrypted .lifemuseum backup and restore`，已推送到 `main`。
- GitHub Actions：[run 48485345607](https://github.com/yanying77/LifeMuseum/actions/runs/48485345607)，overall `success`。
  - `workspace`：success。
  - `ios-project`：success。
  - `android-apk`：skipped（手动工作流条件未触发）。
  - `ios-simulator`：skipped（手动工作流条件未触发）。
