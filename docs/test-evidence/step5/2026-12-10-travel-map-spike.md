# Step 5 证据：旅游馆 3D/2D 地图 Spike

日期：2026-12-10

## 交付范围

- `packages/geo-fixture`：人工整理的地理展示目录，含中国、省级行政区、城市与中国香港 / 中国台湾示例点；不是测绘成果或权威边界数据。
- `packages/domain` / `packages/contracts` / `packages/local-store`：
  - `GeoUnit`、`UserGeoRelation` 与校验规则。
  - `GeoUnitRepository`、`GeoRelationRepository`。
  - `WorldGlobeAdapter`、`RegionalMapAdapter` 强制抽象。
  - 同一地理单元可同时有多种关系；`planned_next` 在博物馆内唯一。
- `packages/application`：地理 fixture 持久化、旅游快照、关系设置与移除用例。
- `packages/test-kit`：SQLite 与 PGlite 共享 geo 契约；Web、Mobile、test-kit 三处均运行。
- Web `/travel`：腾讯位置服务区域 3D/2D 地图、关系标记、本地搜索、关系点选与保存、地图不可用时的本地列表回退。
- Mobile `/travel`：无地图 SDK 的最小关系界面；明确标注真机地图与权限验证延后。
- 首页 / 导航：影视馆、旅游馆两个开放入口；hall registry 中 `travel` 从 `planned` 改为 `available`。

## 合规边界

- `WorldGlobeAdapter` 本轮为 `deferred`：不绘制世界边界数据，不发布未经核验的全球版图表达。
- `RegionalMapAdapter` 使用腾讯位置服务 GL JS 默认代理模式：
  - SDK URL 为 `https://map.qq.com/api/gljs?v=1.exp`，不带 `key`。
  - 在 SDK 脚本之前设置 `window._TMapSecurityConfig`，service host 使用 WorkBuddy 运行时占位符。
  - 前端源码、`.env` 和仓库中没有任何地图密钥。
- 坐标使用 GCJ-02；只做中国大陆区域的开发验证。海外瓦片属于非默认场景，本轮不渲染。
- 未使用 Google Maps、Apple Maps、Bing 海外版、Mapbox、Leaflet + OpenStreetMap 或非合规第三方瓦片。
- 精确位置、轨迹和他人位置数据不采集、不公开；关系只写本地库。
- 浏览器截图中可见腾讯地图版权信息 `©2026 Tencent - GS(2026)1190号`。

## 自动化验证

最终 `pnpm verify` 通过：

```text
Workspace structure and configuration are valid.
lint: passed
typecheck: all workspace packages passed
scripts: 9 pass / 0 fail
packages/design-tokens: 3 pass / 0 fail
packages/db-schema: 7 pass / 0 fail
packages/backup: 5 pass / 0 fail
packages/domain: 3 pass / 0 fail
packages/hall-registry: 5 pass / 0 fail
packages/geo-fixture: 4 pass / 0 fail
packages/local-store: 4 pass / 0 fail
packages/catalog-fixture: 5 pass / 0 fail
packages/application: 5 pass / 0 fail
apps/api: 1 pass / 0 fail
packages/test-kit: 22 pass / 0 fail
apps/mobile: 39 pass / 0 fail
apps/web: 28 pass / 0 fail
total: 140 pass / 0 fail
```

关键 geo 契约结果：

```text
node-sqlite geo: geo fixtures persist once and remain searchable
node-sqlite geo: geo relation states are independent but next stop is exclusive
node-sqlite geo: geo relations survive reopen and clear stays soft

mobile-sqlite geo: geo fixtures persist once and remain searchable
mobile-sqlite geo: geo relation states are independent but next stop is exclusive
mobile-sqlite geo: geo relations survive reopen and clear stays soft

pglite geo: geo fixtures persist once and remain searchable
pglite geo: geo relation states are independent but next stop is exclusive
pglite geo: geo relations survive reopen and clear stays soft
```

构建结果：

```text
apps/mobile build: Exported: dist
apps/web build: Route (app)
  /, /_not-found, /backup, /cinema, /storage-spike, /travel
Expo native config verified for com.lifemuseum.phase0 / com.lifemuseum.phase0.
```

说明：第一次完整 verify 在 Next 清理 `.next/turbopack` 时命中 safe-delete 批量确认保护；清理缓存后最终完整重跑通过。

## 真实浏览器冒烟

环境：Edge (`playwright-cli --browser=msedge`)，`http://localhost:3000`。

1. 首次打开 `/` 显示建馆表单；导航中可见影视馆、旅游馆、备份与恢复。
2. 创建本地博物馆 `Step5 旅行档案` 后，首页显示 `02 / 22` 两个开放展厅；旅游馆卡片正确指向 `/travel`。
3. 打开 `/travel`：
   - 展示“全球 3D 地球 · 暂缓”和“区域 3D/2D 地图 · 腾讯位置服务”边界说明。
   - 腾讯地图区域底图渲染成功，地图版权信息可见。
   - 本地地理目录搜索与列表可操作，展示名称使用“中国香港”“中国台湾”。
4. 选择“北京市区”，依次标记“去过”和“居住过”；关系列表变为 2 条，两个按钮均为 pressed，说明关系独立。
5. 选择“上海市区”标记“下一站”，再选择“广州市”标记“下一站”；关系总数保持 3，只有“广州市 · 下一站”存在，上海的下一条下一站关系已被独占约束清除。
6. 刷新页面后，3 条关系仍在：广州市 · 下一站、北京市区 · 居住过、北京市区 · 去过（到访 1 次）。地图状态显示 `已显示 3 个标记`。
7. 截图：`docs/test-evidence/step5/travel-spike-browser.png`。

浏览器控制台说明：

- 初始加载有一条 `favicon.ico` 404，与本轮功能无关。
- 在普通 `localhost` Next 开发服务器中，WorkBuddy 的 `__WB_HTTP_PORT__ / __WB_TMAP_SECRET__` 占位符不会被替换；腾讯 SDK 因此记录鉴权 / 海外图请求失败日志。源码中没有密钥，也没有把密钥下发到前端。地图底图仍正常渲染；真实代理注入需在 WorkBuddy 运行环境中另行验证。下一步若在该环境看到 0 鉴权错误，可把此边界升级为 PASS。

## 未验证边界

- 真机 Android / iOS 地图 SDK、定位权限、SQLCipher 运行时与地图性能，按用户要求延后。
- WorkBuddy 运行时占位符替换后的地图代理鉴权结果未在本机普通 Next dev 环境验证。
- 世界 3D 地球、海外瓦片、国家边界数据和审图号适配未开放。
- `TravelEvent → PlaceVisit → Memory → Media` 未实现；本轮只做地理关系。
- POI 搜索、路线规划、自动定位、轨迹与他人位置数据不采集。
- 跨浏览器存储与云同步未测试；云同步仍属于后续阶段。

## CI

实现提交：`61d426b feat: add travel hall geo relations and regional map spike`，已推送 `main`。

GitHub Actions run `48493688335` completed / success：

- `workspace`：success
- `ios-project`：success
- `android-apk`：skipped（手动工作流）
- `ios-simulator`：skipped（手动工作流）

CI URL：https://github.com/yanying77/LifeMuseum/actions/runs/48493688335
