<div align="center">

# 🏛️ LifeMuseum｜人生博物馆

**光 = 记忆 · 一座在夜色里亮起来的私人人生博物馆**

*Local-First · 零账号追踪 · 22/22 全馆点亮 · 3D 空间大厅 & 地球仪 · 652 份本地实景封面 · AES-256-GCM 加密金库*

[![Next.js 16](https://img.shields.io/badge/Next.js-16.3-111113?style=flat-square&logo=next.js&logoColor=f3efe6)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19.2-111113?style=flat-square&logo=react&logoColor=61dafb)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-111113?style=flat-square&logo=threedotjs&logoColor=e8c488)](https://threejs.org/)
[![Expo SDK 57](https://img.shields.io/badge/Expo-SDK_57-111113?style=flat-square&logo=expo&logoColor=f3efe6)](https://expo.dev/)
[![PGlite + SQLCipher](https://img.shields.io/badge/Storage-PGlite_%2B_SQLCipher-111113?style=flat-square&color=2b2620)](./docs/ARCHITECTURE.md)
[![Halls 22/22](https://img.shields.io/badge/Halls-22%2F22_Open-e8c488?style=flat-square&labelColor=111113)](./docs/HALLS_GUIDE.md)

<br />

<img src="./docs/screenshots/01-3d-lobby.jpg" alt="LifeMuseum 3D 空间展馆大厅" width="100%" />

</div>

---

## ✨ 为什么做 LifeMuseum？

市面上的记录工具往往是冷冰冰的表格、孤立的影评站或依赖云端账号的社交广场。**LifeMuseum（记录人生）** 把你走过的城市、看过的电影、读过的书、单曲循环的黑胶、通关的游戏、吃过的风味与坚持的热爱，收进一座**完全属于你自己、离线保存在本地设备里**的深色美术馆：

- **本地优先，绝对隐私**：无需注册、无云端追踪、断网可用。Web 端采用 **PGlite（PostgreSQL WASM）+ IndexedDB**，移动端采用 **Expo SQLite + SQLCipher**，并支持导出 **Argon2id + AES-256-GCM** 加密的 `.lifemuseum` 单文件金库，随时离线迁徙与原子恢复。
- **诚实策展，绝不伪造记忆**：首屏绝不虚构任何“假数据”、无排行榜、无焦虑打卡连胜。只有你真实记录的一部电影、一座城市、一次运动，才会在 3D 展馆、3D 地球仪、生命之光星图与人生长河时间线中真正亮起来。
- **22 / 22 一级展厅大满贯开放**：从 01「我」策展主页、02 影视、03 小说、04 音乐、05 游戏、06 3D 地球仪旅游、07·08·15 生命之光、09·10 光影画廊、11 美食、12–14 器物，一直到 16 工作、17 现场、18 宠物、19 社交、20 生活、21 人生经历与长河时间线、22 星愿灯塔，全部实现真实本地持久化闭环。
- **画廊级前端美学与实体交互工艺**：内置 **652 份真实高清封面与实景摄影**（电影海报、专辑封套、精装书封、官方游戏封面、全球城市与地标实拍、菜品与爱好摄影）；融合悬停实景预览纵卷、5 片胶片缩略图放映台、3 碟实体黑胶封套扇形轮播栈、顶部 2px 阅读进度丝带、可选 Web Audio 模拟机械触感微音效，完整适配桌面端（`1440×900`）与移动端（`390×844`）。

---

## 🖼️ 实机界面演示

### 1. 01「我」策展人主页 · 作品集头图 & 悬停实景策展索引

摒弃传统后台 KPI 堆叠，采用全宽书房摄影头图 + 重叠馆长铭牌 + 单行细线统计栏；左侧植入悬停即滑切对应展厅实景画卷的策展索引（支持鼠标悬停与键盘聚焦），右侧粘滞承载 16 轴多维馆藏星盘雷达、年度回顾展报与 `1080×1620` 高清年度策展海报 PNG 导出。

| 策展人主页头图与统计栏 | 悬停实景策展索引、16 轴星盘雷达与年度展报 |
| :---: | :---: |
| ![01 我个人主页](./docs/screenshots/02-self-portfolio.jpg) | ![01 我悬停实景策展索引](./docs/screenshots/03-self-curator-index.jpg) |

---

### 2. 02 影视馆 · 5 片胶片缩略图放映台、228 部海报墙 & 虚化海报沉浸档案

内置 **228 部**家喻户晓的经典作品，按 **电影 / 电视剧 / 综艺 / 日漫 / 国漫 / 纪录片与短剧** 六大板块与细分题材、地区、年代、观看状态、排序多维联动；主视觉配备右侧 `01–05` 胶片缩略图切换轨，点开任意影片即可进入带全宽虚化实景海报背景、1–10 刻度评分条、观影票根附件及免 Key 一键「自动换海报」的影人档案弹窗。

| 5 片胶片缩略图放映台与六大板块条 | 228 部真实 2:3 电影海报墙 |
| :---: | :---: |
| ![02 影视放映台](./docs/screenshots/04-cinema-reel-hero.jpg) | ![02 影视海报墙](./docs/screenshots/05-cinema-poster-wall.jpg) |

<div align="center">
  <img src="./docs/screenshots/06-cinema-detail-modal.jpg" alt="02 影视全宽虚化海报沉浸详情弹窗" width="88%" />
  <br />
  <sub>影片沉浸档案弹窗：全宽虚化海报光晕、一键自动换海报 / 本地上传、观看状态、1–10 分刻度评分与观影票根记录</sub>
</div>

---

### 3. 06 旅游馆 · 3D 发光地球仪、横向国家与地标带 & 城市风貌明信片

基于 Three.js 打造的抗频闪 3D 夜色地球仪，区分**去过 / 居住过 / 下一站 / 想去 / 待探索**五种光效状态并支持个人旅行照片光柱投影；下方采用旅行指南流排布：大洲标签条 → 单行横向摄影国家带（34 个国家与地区，点击飞跃 3D 地球仪定位）→ 单行横向热门必游地标速选带（350+ 热门景点一键打卡）→ 85+ 城市实景明信片与完整旅行手记航线。

| 实时 3D 地球仪与光柱投影 | 横向摄影国家带、热门地标带与城市明信片 |
| :---: | :---: |
| ![06 旅游 3D 地球仪](./docs/screenshots/07-travel-3d-globe.jpg) | ![06 旅游横向探索带与明信片](./docs/screenshots/08-travel-guide-ribbons.jpg) |

---

### 4. 04 音乐唱片室 · 真封面黑胶唱机 & 实体封套扇形轮播栈

左侧为支持落下唱针与真实专辑封面盘心同步旋转的模拟黑胶唱机，右侧为 3 碟实体封套扇形轮播栈（切盘即同步上唱盘试播），下方 64+ 经典黑胶保持 100% 无遮挡 1:1 专辑封面与露边黑胶盘，支持人生歌单装订与复古锯齿现场票根。

<div align="center">
  <img src="./docs/screenshots/09-music-turntable-crate.jpg" alt="04 午夜黑胶唱片室" width="92%" />
</div>

---

### 5. 03 深夜书房 · 05 街机卡带室 · 11 美食风味手帐 · 07·08·15 生命之光

每一座专馆均采用无遮挡实景封面画廊 + 单行横向分类滚动条 + 虚化实景封面沉浸档案弹窗：

| 03 深夜书房（64+ 精装书封与金句墙） | 05 街机与卡带室（48+ 官方封面与白金奖杯） |
| :---: | :---: |
| ![03 深夜书房](./docs/screenshots/10-novel-gallery.jpg) | ![05 街机卡带室](./docs/screenshots/11-gaming-gallery.jpg) |

| 11 美食风味手帐（48+ 实景风味与互动食谱） | 07·08·15 生命之光（75 项运动/才艺/学习实景卡片） |
| :---: | :---: |
| ![11 美食风味手帐](./docs/screenshots/12-food-gallery.jpg) | ![07 生命之光卡片](./docs/screenshots/14-lifelight-cards.jpg) |

---

### 6. 生命之光星图、21 人生长河时间线 & 全馆 22 展厅实景导览

- **生命之光双轴星盘**：外环沉淀历史、内环映照当下活力；暂停或转为过往不会清零历史积累，无等级无攀比。
- **21 人生长河时间线**：跨全馆自动汇流，每一条影视、小说、音乐、游戏、美食、旅途与生命之光记忆均以**真实封面缩略图**呈现，并配有 12 月份光阴热力带。
- **全馆实景导览抽屉 & `⌘K` 全局检索**：一键打开带 19 组实景摄影底图的 22 座展厅索引，或按 `Ctrl+K / ⌘K` 全馆瞬时检索。

| 生命之光三域星空天穹 | 21 人生长河时间线（全馆封面入河） | 全部 22 座展厅实景摄影导览抽屉 |
| :---: | :---: | :---: |
| ![生命之光星图](./docs/screenshots/13-lifelight-starmap.jpg) | ![21 人生长河时间线](./docs/screenshots/15-timeline-river.jpg) | ![22 展厅实景导览](./docs/screenshots/16-all-22-halls-atlas.jpg) |

---

### 7. 📱 移动端响应式实机演示（`390×844`）

全面通过移动端零横向溢出（`0px overflow`）与零按钮遮挡实机测试，底部配备毛玻璃原生风格 Dock 与滑动手势友好布局：

| 01「我」主页 | 02 影视海报墙 | 06 旅游探索带 | 04 黑胶封套栈 |
| :---: | :---: | :---: | :---: |
| ![移动端 我](./docs/screenshots/17-mobile-self.jpg) | ![移动端 影视](./docs/screenshots/18-mobile-cinema.jpg) | ![移动端 旅游](./docs/screenshots/19-mobile-travel.jpg) | ![移动端 音乐](./docs/screenshots/20-mobile-music.jpg) |

---

## 🗺️ 22 / 22 一级展厅全景一览

| 编号 | 展厅名称 | Web 路由 | 核心能力与内置馆藏 |
| :---: | :--- | :---: | :--- |
| **00** | 3D 空间展馆大厅 | `/` | Three.js 程序化个人美术馆、GSAP 镜头漫游、展区实时数据映射、开馆仪式 |
| **01** | 我 · 个人主页 | `/self` | 作品集头图、悬停实景预览索引、16 轴雷达、年度策展海报 PNG 导出、人生大事记 |
| **02** | 影视博物馆 | `/cinema` | 六大板块、228 部内置实景海报库、5 片胶片放映台、1–10 评分、票根时间线、自动换海报 |
| **03** | 深夜书房 | `/novel` | 64+ 经典书单、胡桃木实体书脊书架 / 封面墙双视图、折角金句摘录墙 |
| **04** | 午夜黑胶唱片室 | `/music` | 真封面黑胶唱机、3 碟扇形轮播栈、64+ 经典黑胶、人生歌单、演出票根 |
| **05** | 街机与卡带收藏室 | `/gaming` | 48+ 官方封面库、全平台主机陈列柜、游玩时长统计、白金与成就里程碑 |
| **06** | 3D 地球仪旅游馆 | `/travel` | 3D 发光地球仪、照片投影、34 国横向带、85+ 城市明信片、350+ 景点打卡、旅行航线 |
| **07·08·15** | 生命之光（运动/才艺/学习） | `/lifelight` | 互动三域星空天穹、75 项实景摄影爱好卡、历史沉淀×当下活力双轴光环、参与手记 |
| **09·10** | 光影画廊（艺术/摄影） | `/studio` | 摄影暗房与画框装裱、系列策展、SHA-256 零冗余原片复用、3D 大厅实时上墙 |
| **11** | 美食风味手帐 | `/food` | 48+ 环球与地方风味、城市寻味坐标、支持步骤勾选的私房食谱烹饪模式 |
| **12·13·14** | 器物美学馆（穿搭/收藏/科技） | `/objects` | 器物标本陈列、品牌年份与流转履历追踪、个人实拍相册 |
| **16** | 职业编年馆 | `/work` | 职业工牌标本、阶段与组织编年、代表性交付成果 |
| **17** | 现场票根馆 | `/events` | 演唱会、LiveHouse、展览与赛事复古打孔票根收藏册 |
| **18** | 宠物陪伴馆 | `/pets` | 毛孩子伙伴勋章肖像、成长阶段与温暖回忆节点 |
| **19** | 同行者人物志 | `/social` | 私密关系星轨、圈层归属与共同记忆档案 |
| **20** | 日常栖居馆 | `/life` | 烟火日常拍立得墙、空间坐标与季节氛围记录 |
| **21** | 人生经历馆 & 人生长河 | `/experience` `/timeline` | 跨馆“第一次”与人生转折碑林 + 12 月热力带 & 全馆封面时间线 |
| **22** | 星愿灯塔 | `/wishes` | 跨馆愿望自动投影（想看/想去/想读/想玩/想吃）与圆梦里程碑 |
| **VAULT** | 加密档案金库 | `/backup` | `.lifemuseum` V1 加密归档（Argon2id + AES-256-GCM）、校验与原子恢复 |

> 更详尽的展厅功能与交互说明请参阅 [**22 展厅完整导览手册 (`docs/HALLS_GUIDE.md`)**](./docs/HALLS_GUIDE.md)。

---

## 🏗️ 技术架构与 Monorepo 结构

```mermaid
flowchart TB
  subgraph Clients["多端应用层 (apps/)"]
    WEB["apps/web\nNext.js 16 + React 19 + Three.js + GSAP"]
    MOB["apps/mobile\nExpo SDK 57 + React Native 0.86"]
    API["apps/api\nFastify 5 最小模块化骨架"]
  end

  subgraph Core["共享业务内核 (packages/)"]
    DOM["@lifemuseum/domain\n纯领域实体与规则"]
    APP["@lifemuseum/application\n全馆用例编排与跨馆投影"]
    REG["@lifemuseum/hall-registry\n22 座一级展厅注册表"]
    TOK["@lifemuseum/design-tokens\nDTCG 视觉 Token 源"]
  end

  subgraph Storage["本地持久化与加密金库"]
    CTR["@lifemuseum/contracts\nRepository & Store 端口"]
    LOC["@lifemuseum/local-store\nSqlLocalStore & 迁移器"]
    SCH["@lifemuseum/db-schema\nSQLite / Postgres 双端 Schema"]
    BAK["@lifemuseum/backup\n.lifemuseum V1 (Argon2id + AES-256-GCM)"]
  end

  WEB --> APP & REG & TOK & BAK
  MOB --> APP & REG & TOK & BAK
  APP --> DOM & CTR
  LOC --> CTR & SCH
  WEB --> LOC
  MOB --> LOC
```

| 目录 | 职责说明 |
| :--- | :--- |
| `apps/web` | Next.js 16（Turbopack）Web 端：3D 展馆、3D 地球仪、22 座展厅页面、652 份本地实景封面（`public/covers/`）、PGlite + IndexedDB 持久化与 `/api/cover-search` 代理 |
| `apps/mobile` | Expo SDK 57 / React Native 0.86 移动端：支持 `expo-sqlite`（SQLCipher 插件）、`expo-image-picker`、`expo-sharing` 及 22 馆路由同步 |
| `apps/api` | Fastify 5 最小模块化单体骨架（本地离线记录不依赖服务端） |
| `packages/domain` | 纯 TypeScript 领域模型、双轴生命之光算法、关系状态机与校验规则 |
| `packages/application` | 全馆 CRUD 用例、跨馆愿望/经历/时间线聚合投影、媒体导入与去重 |
| `packages/local-store` | 双端统一的 `SqlLocalStore`、UUIDv7 生成器、数据库迁移器与仓储实现 |
| `packages/db-schema` | 不可变 SQLite / PostgreSQL 双端 Schema 与 SHA-256 校验脚本 |
| `packages/backup` | `.lifemuseum` V1 加密容器：Argon2id 密钥派生、逐帧独立随机 nonce AES-256-GCM 加密与事务级原子恢复 |
| `packages/hall-registry` | 冻结的 22 座一级展厅注册表 |
| `packages/design-tokens` | DTCG Token 源，构建 Web CSS 与 Mobile 语义化主题色 |
| `packages/test-kit` | 双端共享的 SQLite（`node:sqlite`）与 PGlite 契约测试套件 |

> 深入的存储双端架构、安全边界与加密容器协议请参阅 [**系统架构与安全白皮书 (`docs/ARCHITECTURE.md`)**](./docs/ARCHITECTURE.md)。

---

## 🚀 快速开始

### 环境要求

- **Node.js**：`24.21.0` LTS（见 `.node-version`）
- **pnpm**：`10.17.1`（见 `packageManager`）

### 本地安装与启动

```bash
# 1. 克隆仓库
git clone https://github.com/yanying77/LifeMuseum.git
cd LifeMuseum

# 2. 安装精确锁定依赖
pnpm install --frozen-lockfile

# 3. 启动 Web 端（推荐固定访问 http://localhost:3000 以保持 IndexedDB 同源一致）
pnpm dev:web
```

打开浏览器访问 **http://localhost:3000**，完成 3 秒离线开馆命名，即可步入属于你的 3D 人生博物馆。

### 其他常用命令

```bash
# 启动移动端 Expo Development Server
pnpm dev:mobile

# 启动 Fastify API 骨架
pnpm dev:api

# 执行与 GitHub Actions CI 完全一致的全仓验证（结构检查 + ESLint + 全量 TypeScript + 全量单测与契约测试 + 全量构建 + 原生配置核验）
pnpm verify
```

---

## 🔐 隐私、安全与诚实边界声明

1. **离线本地优先**：无账号、无云同步、无遥测埋点。浏览器端数据按访问源（Origin）隔离，请固定使用 `http://localhost:3000` 并定期在 `/backup` 导出 `.lifemuseum` 加密金库备份。
2. **零后门加密金库**：`.lifemuseum` 备份口令仅留存于内存，不保存、不上传、无找回后门；恢复前自动进行 AEAD 认证、manifest 与哈希完整性校验，篡改或错误口令将原子拒绝、不污染当前库。
3. **移动端原生真机边界**：`apps/mobile` 已配置 `expo-sqlite (useSQLCipher: true)`、`expo-image-picker`、`expo-sharing` 与 `eas.json`，并通过 `pnpm check:native` 与 SQLite 契约测试；完整 SQLCipher 真机二进制验证仍需通过 EAS 或本地原生环境打包真机实测（见 [Development Build 证据](./docs/test-evidence/development-build/README.md)）。
4. **互动动效署名**：部分微交互物理动效模块（`CuratorProjectIndex`、`CinemaThumbnailRail`、`VinylSleeveStack`、`glare-hover`）改编自 [Subframe Motion Library](https://www.subframe.com/motion)（MIT License），完整保留上游许可声明。

---

## 📚 项目文档导航

- 🏛️ [**22 座展厅功能与交互导览 (`docs/HALLS_GUIDE.md`)**](./docs/HALLS_GUIDE.md)
- 🏗️ [**本地优先架构与加密协议说明 (`docs/ARCHITECTURE.md`)**](./docs/ARCHITECTURE.md)
- 📝 [**版本演进与 UI 重构里程碑 (`docs/CHANGELOG.md`)**](./docs/CHANGELOG.md)
- 🎨 [**编辑式个人博物馆设计哲学 (`docs/design-review/编辑式个人博物馆_设计哲学.md`)**](./docs/design-review/编辑式个人博物馆_设计哲学.md)
- 📱 [**移动端真机连接与诊断指南 (`docs/device-setup.md`)**](./docs/device-setup.md)
- 🧪 [**工程验证与测试证据归档 (`docs/test-evidence/`)**](./docs/test-evidence/development-build/README.md)
