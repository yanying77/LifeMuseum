# VS-01 影视馆纵向切片验证记录（2026-12-10）

## 范围

Step 2 的目标是把影视馆从占位页变成一条可真正使用的本地闭环：公共目录搜索 → 写入本地目录 → 建立“我与作品的关系” → 保存一次观看 → 时间线投影 → 截图绑定 → 删除与恢复，并确认 SQLite 语义与 PGlite 语义一致。

本轮同时完成 Web 与 Mobile 两端界面。Mobile 只做到 JS bundle 与真机代码路径准备；按用户决定，安卓/iPhone 真机测试延后到项目大致完工之后。

## 交付内容

### 数据与业务层

- `packages/domain/src/cinema.ts`：`CatalogWork`、`UserWorkRelation`、`ViewingEvent`、`Memory` 及领域构造函数。
- `packages/contracts/src/index.ts`：目录、关系、观看事件、记忆与媒体绑定端口。
- `packages/local-store/src/cinema.ts`：fixture upsert、自建作品、幂等关系、观看事件、垃圾箱、媒体绑定仓储。
- `packages/local-store/src/media-assets.ts`：按 SHA-256 + 字节数 + MIME 去重的媒体资产预留/激活/放弃。
- `packages/application/src/cinema.ts`：`persistCatalogResult`、`createUserCinemaWork`、`setWorkRelation`、`recordViewing`、`importViewingMedia`、`listCinemaTimeline`、`trashViewing`、`restoreViewing`、`buildCinemaSnapshot`。
- `packages/catalog-fixture/`：30 条合成目录数据，覆盖 `fixture:movie-001`、同标题不同年份、emoji/中文、长标题、缺失年份与六种作品类型。

### Web

- `apps/web/app/cinema/page.tsx`：300ms 防抖搜索、取消与失败状态、作品详情、关系 chip、观看记录表单、媒体导入、时间线、垃圾箱、图片查看器。
- `apps/web/src/storage/web-media-files.ts`：媒体字节存到独立 IndexedDB object store，数据库只保存相对路径与哈希。
- `apps/web/src/museum/cinema-ports.ts`：从 WebStoreHandle 构造 CinemaPorts。

### Mobile

- `apps/mobile/app/cinema.tsx`：与 Web 等价的完整影视馆界面；RN 端使用时间文本输入与 chip 选择代替原生 select，剧透内容默认不渲染，点击后才显示。
- `apps/mobile/src/museum/cinema-ports.ts`：从 MobileStoreHandle 构造 CinemaPorts。
- `apps/mobile/src/storage/mobile-media-files.ts`：图片选择器返回 base64 → cache 暂存并计算 SHA-256 → document 目录移动提交；数据库只保存相对路径。
- `apps/mobile/src/storage/mobile-media-paths.ts`：纯函数路径/Base64 安全规则，可在 Node 下测试。
- `apps/mobile/app.config.ts` 与 `apps/mobile/src/native-config.ts`：加入并校验 `expo-image-picker` 插件。

### 依赖变更

- `apps/mobile`：新增 `expo-image-picker@57.0.22`、`expo-file-system@57.0.7`、workspace 依赖 `@lifemuseum/catalog-fixture`。
- `pnpm-lock.yaml` 与 `docs/toolchain-snapshot.json` 已同步；新增 `expoImagePicker` / `expoFileSystem` 快照字段。

## 执行命令与结果

```bash
pnpm verify
```

完整通过：

- `check:workspace`：PASS。
- `lint`：PASS。
- `typecheck`：design tokens 重建、12 个 workspace project 的 typecheck 全部 PASS。
- `test`：101 个 Node/tsx 测试全部 PASS，0 fail。
  - 共享仓储契约：node:sqlite 14/14 PASS。
  - 影视契约：node:sqlite 7/7 PASS，真实 PGlite 7/7 PASS。
  - Mobile SQLite：27/27 PASS（含影视契约、媒体路径规则、SQLCipher 准备状态测试）。
  - Web PGlite：18/18 PASS（含影视契约与存储状态测试）。
  - fixture、领域、迁移校验、应用用例、媒体补偿逻辑均 PASS。
- `build`：所有 workspace 包构建 PASS；Web 生产构建生成 `/`、`/cinema`、`/storage-spike` 静态页面；Mobile `expo export --platform android` 成功，Android JS bundle 1334 modules。
- `check:native`：Expo 配置解析 PASS，`com.lifemuseum.phase0`。

## Web 浏览器烟测

使用本地 dev server 与 Edge 浏览器，访问 `http://localhost:3000/`（全新浏览器 profile）：

1. 首次进入显示建馆表单；用默认名称“我的人生博物馆”完成离线建馆。
2. 首页显示 `01 / 22`，影视馆是唯一已开放入口，其余展厅显示筹备中。
3. 进入影视馆，搜索“海边的放映机”：返回 2024 与 1988 两条；2024 排在前面，符合 VS-01 排序要求。
4. 打开 `fixture:movie-001`，作品详情显示“测试目录 · fixture:movie-001 · 2024”。
5. 点击“已看”关系 chip，按钮进入 pressed 状态，并显示成功提示。
6. 填写地点“放映厅 A”与影评“浏览器烟测：这是只属于本地的一条影评。”，保存观看记录。
7. 观看记录卡片与“人生时间线 · 影视”同时出现这条记录，显示时间、已看关系、0 张图片与完整影评。
8. 搜索“模拟错误”显示 `Fixture provider temporarily unavailable`，错误状态可见。
9. reload 页面后再次进入 `/cinema`，时间线仍保留该记录，证明 PGlite IndexedDB 持久化生效。

浏览器控制台在 `localhost` 下只有 favicon 404；没有应用运行错误。使用 `127.0.0.1` 访问 Next 16 dev server 时，其跨源保护会阻止部分 `/_next/static` 资源并返回 403；这只是本地 dev origin 配置差异，改用 `localhost` 后消失。

## 明确未验证的边界

- 安卓/iPhone 真机运行：未做。用户明确要求等项目大致完工后再做真机测试。
- 新增 `expo-image-picker` 插件后，需要重新生成 Development Build；当前只验证了 Expo 配置解析与 Android JS bundle 导出。
- Mobile 图片选择、权限申请、图片查看器在真机上的行为：未做。已验证的是纯路径/Base64 规则单测、共享媒体契约与 bundle 编译。
- SQLCipher 真机运行时的 `PRAGMA cipher_version`、密钥生命周期、加密文件恢复：仍未宣称 Gate PASS。
- `.lifemuseum` 加密备份与原子恢复：未实现，因此本轮没有任何备份往返证据。
- 授权目录 API / 正规公开数据：未接入。当前只有合成 fixture 与用户自建作品。
- 云同步、社交、匹配、AI、支付、小程序：均不在本轮范围。

## 结论

VS-01 的本地闭环在代码与自动化层面完成：两端共用同一套仓储与用例，SQLite 与 PGlite 语义一致，Web 端真实浏览器点击流程通过，Mobile 端完成到可导出 JS bundle 的程度。下一步可以进入 `.lifemuseum` 备份与恢复，把本轮的影视快照纳入往返验证；真机测试继续按用户要求延后。

## 提交与 CI

- Commit：`ea78220 feat: add cinema vertical slice`，已推送到 `main`。
- GitHub Actions：[run 48478322776](https://github.com/yanying77/LifeMuseum/actions/runs/48478322776)。
  - `workspace`：success。
  - `ios-project`：success。
  - `android-apk`：skipped（手动工作流条件未触发）。
  - `ios-simulator`：skipped（手动工作流条件未触发）。
