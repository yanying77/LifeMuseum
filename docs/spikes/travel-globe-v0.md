# 旅游馆 3D/2D 地图 Spike V0 决策

## 目标与边界

本 Spike 验证旅游馆主链路的第一段：

```text
GeoUnit → UserGeoRelation → 区域 3D 地图标记 → 本地保存
```

本轮只做地理单元与“去过 / 居住过 / 想去 / 下一站 / 不感兴趣”关系。
`TravelEvent → PlaceVisit → Memory → Media` 仍留给后续步骤，避免把一次旅行、一个地点和一段记忆混成同一条记录。

## 合规决策

- `WorldGlobeAdapter / RegionalMapAdapter` 是强制抽象。
- `WorldGlobeAdapter`：本轮返回 `deferred`。未完成合法地图供应商、审图号、国家版图表达核验前，不绘制或发布世界边界数据。
- `RegionalMapAdapter`：本轮采用腾讯位置服务 Tencent Maps GL JS 默认代理模式；SDK URL 不带 `key`，前端不内置、不保存任何密钥。
- 本轮只使用中国大陆与正确命名的中国特别行政区/地区示例点；不渲染海外瓦片。海外展示属于非默认场景，需要另行确认供应商、用户自备密钥与授权边界。
- 坐标使用 GCJ-02。fixture 只保存近似展示坐标，不作为权威边界、测绘成果或审图依据。
- 精确地点、位置轨迹和他人位置数据不采集、不公开；用户关系只写本地库。

## 数据与产品语义

- `geo_unit` 表示行政地理层级，支持 world / country / province / state / prefecture / city / district / place。
- `user_geo_relation` 的五种关系是独立状态；同一个人可以同时“去过”和“居住过”一个地方，也可以把某个城市设为唯一 `planned_next`。
- 层级按实际行政体系适配，不把全球强行套成中国省市结构。
- 旅游入口在 Web 与 Mobile 首页可见；地图不可用时仍保留非地图的记录与状态列表。

## 本轮明确不做

- 世界 3D 地球与海外瓦片。
- 自动定位、轨迹记录、POI 搜索、路线规划。
- `TravelEvent`、`PlaceVisit`、照片/票根/视频绑定。
- 真机地图 SDK 性能与权限验证（按用户要求延后）。
- 云同步、社交、AI 匹配、公开地图页。
