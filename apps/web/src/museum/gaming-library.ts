import type { CartridgeStyle, GamePlatform } from '@lifemuseum/domain';

export interface GameLibraryEntry {
  readonly id: string;
  readonly title: string;
  readonly studio: string;
  readonly releaseYear: number;
  readonly platform: GamePlatform;
  readonly genre: string;
  readonly tagline: string;
  readonly cartridgeStyle: CartridgeStyle;
}

/** 48 curated classics across open-world, indie, RPG, strategy, retro & tabletop. */
export const GAMING_LIBRARY: readonly GameLibraryEntry[] = [
  { id: 'game:zelda-botw', title: '塞尔达传说：旷野之息', studio: 'Nintendo EPD', releaseYear: 2017, platform: 'switch', genre: '开放世界冒险', tagline: '走出复苏神庙，整片海拉鲁随风展开。', cartridgeStyle: 'emerald_hyrule' },
  { id: 'game:zelda-totk', title: '塞尔达传说：王国之泪', studio: 'Nintendo EPD', releaseYear: 2023, platform: 'switch', genre: '开放世界冒险', tagline: '跃下空岛，用想象力拼凑属于自己的冒险。', cartridgeStyle: 'emerald_hyrule' },
  { id: 'game:elden-ring', title: '艾尔登法环', studio: 'FromSoftware', releaseYear: 2022, platform: 'pc', genre: '动作 RPG', tagline: '黄金树照耀交界地，褪色者的史诗征途。', cartridgeStyle: 'famicom_gold' },
  { id: 'game:black-myth', title: '黑神话：悟空', studio: '游戏科学', releaseYear: 2024, platform: 'pc', genre: '动作冒险', tagline: '踏平坎坷成大道，斗罢艰险又出发。', cartridgeStyle: 'famicom_gold' },
  { id: 'game:rdr2', title: '荒野大镖客：救赎 2', studio: 'Rockstar Games', releaseYear: 2018, platform: 'playstation', genre: '开放世界叙事', tagline: '西部落幕前，亚瑟·摩根最后的温柔与救赎。', cartridgeStyle: 'crimson_blade' },
  { id: 'game:bg3', title: '博德之门 3', studio: 'Larian Studios', releaseYear: 2023, platform: 'pc', genre: 'CRPG', tagline: '每一次掷骰都改写命运的奇幻史诗。', cartridgeStyle: 'obsidian_souls' },
  { id: 'game:witcher3', title: '巫师 3：狂猎', studio: 'CD PROJEKT RED', releaseYear: 2015, platform: 'pc', genre: '开放世界 RPG', tagline: '陶森特的晚风、昆特牌与猎魔人的白狼传说。', cartridgeStyle: 'crimson_blade' },
  { id: 'game:cyberpunk2077', title: '赛博朋克 2077', studio: 'CD PROJEKT RED', releaseYear: 2020, platform: 'pc', genre: '科幻 RPG', tagline: '夜之城永不眠，霓虹雨夜里燃烧传奇。', cartridgeStyle: 'cyber_cyan' },
  { id: 'game:sekiro', title: '只狼：影逝二度', studio: 'FromSoftware', releaseYear: 2019, platform: 'playstation', genre: '动作', tagline: '打铁声清脆如雷，犹豫就会败北。', cartridgeStyle: 'crimson_blade' },
  { id: 'game:bloodborne', title: '血源诅咒', studio: 'FromSoftware', releaseYear: 2015, platform: 'playstation', genre: '动作 RPG', tagline: '亚楠长夜，猎人醒于梦境与古神之间。', cartridgeStyle: 'obsidian_souls' },
  { id: 'game:dark-souls', title: '黑暗之魂', studio: 'FromSoftware', releaseYear: 2011, platform: 'pc', genre: '动作 RPG', tagline: '传火祭祀场边，赞美太阳。', cartridgeStyle: 'obsidian_souls' },
  { id: 'game:ghost-tsushima', title: '对马岛之魂', studio: 'Sucker Punch', releaseYear: 2020, platform: 'playstation', genre: '动作冒险', tagline: '循风而行，红叶与芒草间的武士俳句。', cartridgeStyle: 'crimson_blade' },
  { id: 'game:gow-2018', title: '战神（2018）', studio: 'Santa Monica Studio', releaseYear: 2018, platform: 'playstation', genre: '动作冒险', tagline: '一镜到底的九界父子之旅。', cartridgeStyle: 'cobalt_odyssey' },
  { id: 'game:tlou', title: '最后生还者', studio: 'Naughty Dog', releaseYear: 2013, platform: 'playstation', genre: '叙事冒险', tagline: '末日废墟里的长颈鹿与永恒羁绊。', cartridgeStyle: 'emerald_hyrule' },
  { id: 'game:persona5r', title: '女神异闻录 5 皇家版', studio: 'ATLUS', releaseYear: 2019, platform: 'playstation', genre: 'JRPG', tagline: '白日东京少年，夜晚偷心怪盗团。', cartridgeStyle: 'crimson_blade' },
  { id: 'game:nier-automata', title: '尼尔：机械纪元', studio: 'PlatinumGames', releaseYear: 2017, platform: 'pc', genre: '动作 RPG', tagline: '人类荣光永存，真结局的合唱令人落泪。', cartridgeStyle: 'obsidian_souls' },
  { id: 'game:ff7-remake', title: '最终幻想 VII 重制版', studio: 'Square Enix', releaseYear: 2020, platform: 'playstation', genre: 'JRPG', tagline: '米德加星光之下，重逢破坏剑与爱丽丝。', cartridgeStyle: 'cyber_cyan' },
  { id: 'game:mario-odyssey', title: '超级马力欧：奥德赛', studio: 'Nintendo EPD', releaseYear: 2017, platform: 'switch', genre: '3D 平台跳跃', tagline: '纽敦市霓虹庆典，回归纯粹的游戏快乐。', cartridgeStyle: 'crimson_blade' },
  { id: 'game:acnh', title: '集合啦！动物森友会', studio: 'Nintendo EPD', releaseYear: 2020, platform: 'switch', genre: '生活模拟', tagline: '海浪、流星雨与无人岛上的慢时光。', cartridgeStyle: 'emerald_hyrule' },
  { id: 'game:splatoon3', title: '斯普拉遁 3', studio: 'Nintendo EPD', releaseYear: 2022, platform: 'switch', genre: '涂地射击', tagline: '三分钟一局的鲜艳墨水狂欢。', cartridgeStyle: 'cyber_cyan' },
  { id: 'game:xenoblade', title: '异度神剑：终极版', studio: 'Monolith Soft', releaseYear: 2020, platform: 'switch', genre: 'JRPG', tagline: '在巨神界草原眺望机神界的壮阔风景。', cartridgeStyle: 'cobalt_odyssey' },
  { id: 'game:hollow-knight', title: '空洞骑士', studio: 'Team Cherry', releaseYear: 2017, platform: 'pc', genre: '银河恶魔城', tagline: '圣巢深处泪水之城的钢琴独奏。', cartridgeStyle: 'cobalt_odyssey' },
  { id: 'game:celeste', title: '蔚蓝 Celeste', studio: 'Maddy Makes Games', releaseYear: 2018, platform: 'switch', genre: '平台跳跃', tagline: '深呼吸，爬上塞莱斯特山与自己和解。', cartridgeStyle: 'cyber_cyan' },
  { id: 'game:hades', title: '黑帝斯 Hades', studio: 'Supergiant Games', releaseYear: 2020, platform: 'pc', genre: '肉鸽动作', tagline: '逃离冥界百次依然欲罢不能的电吉他爽感。', cartridgeStyle: 'crimson_blade' },
  { id: 'game:stardew', title: '星露谷物语', studio: 'ConcernedApe', releaseYear: 2016, platform: 'pc', genre: '农场模拟', tagline: '辞别都市格子间，回鹈鹕镇种下一季蓝莓。', cartridgeStyle: 'emerald_hyrule' },
  { id: 'game:disco-elysium', title: '极乐迪斯科', studio: 'ZA/UM', releaseYear: 2019, platform: 'pc', genre: '叙事 RPG', tagline: '在瑞瓦肖微凉的春雨里与二十四种思维对话。', cartridgeStyle: 'famicom_gold' },
  { id: 'game:ori-wotw', title: '奥日与萤火意志', studio: 'Moon Studios', releaseYear: 2020, platform: 'xbox', genre: '平台动作', tagline: '每一帧都能截成壁纸的光影童话。', cartridgeStyle: 'cobalt_odyssey' },
  { id: 'game:outer-wilds', title: '星际拓荒 Outer Wilds', studio: 'Mobius Digital', releaseYear: 2019, platform: 'pc', genre: '太空探索解谜', tagline: '22 分钟的宇宙篝火与一生只能玩一次的震撼。', cartridgeStyle: 'famicom_gold' },
  { id: 'game:it-takes-two', title: '双人成行', studio: 'Hazelight Studios', releaseYear: 2021, platform: 'pc', genre: '双人合作', tagline: '创意喷涌的双人奇幻冒险，必须并肩通关。', cartridgeStyle: 'cyber_cyan' },
  { id: 'game:portal2', title: '传送门 2', studio: 'Valve', releaseYear: 2011, platform: 'pc', genre: '第一人称解谜', tagline: '光圈科技实验室里最机智的物理谜题。', cartridgeStyle: 'cyber_cyan' },
  { id: 'game:minecraft', title: '我的世界 Minecraft', studio: 'Mojang Studios', releaseYear: 2011, platform: 'pc', genre: '沙盒创造', tagline: '第一晚挖出的三格土洞与永不落幕的方块世界。', cartridgeStyle: 'emerald_hyrule' },
  { id: 'game:civ6', title: '文明 VI', studio: 'Firaxis Games', releaseYear: 2016, platform: 'pc', genre: '4X 策略', tagline: '“再来一回合”，抬头窗外已天亮。', cartridgeStyle: 'famicom_gold' },
  { id: 'game:balatro', title: '小丑牌 Balatro', studio: 'LocalThunk', releaseYear: 2024, platform: 'pc', genre: '卡牌肉鸽', tagline: '指数级倍率爆炸的霓虹扑克美学。', cartridgeStyle: 'crimson_blade' },
  { id: 'game:slay-the-spire', title: '杀戮尖塔', studio: 'MegaCrit', releaseYear: 2019, platform: 'pc', genre: '牌组构筑', tagline: '牌库构筑肉鸽的殿堂级标杆。', cartridgeStyle: 'obsidian_souls' },
  { id: 'game:monster-hunter-world', title: '怪物猎人：世界', studio: 'Capcom', releaseYear: 2018, platform: 'pc', genre: '共斗动作', tagline: '与猎友围坐星辰据点猫饭，向古龙拔刀。', cartridgeStyle: 'famicom_gold' },
  { id: 'game:halo-mcc', title: '光环：士官长合集', studio: 'Bungie / 343', releaseYear: 2014, platform: 'xbox', genre: '科幻 FPS', tagline: '环带星穹下的史诗交响与斯巴达传奇。', cartridgeStyle: 'cobalt_odyssey' },
  { id: 'game:forza-horizon5', title: '极限竞速：地平线 5', studio: 'Playground Games', releaseYear: 2021, platform: 'xbox', genre: '开放世界竞速', tagline: '在墨西哥火山、海滩与丛林间自由飞驰。', cartridgeStyle: 'famicom_gold' },
  { id: 'game:pal-sword', title: '仙剑奇侠传', studio: '大宇资讯', releaseYear: 1995, platform: 'pc', genre: '经典武侠 RPG', tagline: '余杭客栈、锁妖塔与一生难忘的蝶恋。', cartridgeStyle: 'emerald_hyrule' },
  { id: 'game:pokemon-emerald', title: '宝可梦：绿宝石', studio: 'Game Freak', releaseYear: 2004, platform: 'handheld', genre: '掌机 RPG', tagline: 'GBA 屏幕微光里的丰缘地区与裂空座。', cartridgeStyle: 'emerald_hyrule' },
  { id: 'game:chrono-trigger', title: '超时空之轮', studio: 'Square', releaseYear: 1995, platform: 'handheld', genre: '复古 JRPG', tagline: '跨越百万年时空的像素黄金时代丰碑。', cartridgeStyle: 'famicom_gold' },
  { id: 'game:tetris-effect', title: '俄罗斯方块效应', studio: 'Enhance', releaseYear: 2018, platform: 'vr', genre: '音画益智', tagline: '在璀璨星河与节奏共振中落下方块。', cartridgeStyle: 'cyber_cyan' },
  { id: 'game:hl-alyx', title: '半衰期：爱莉克斯', studio: 'Valve', releaseYear: 2020, platform: 'vr', genre: 'VR 科幻冒险', tagline: '伸手触碰 17 号城市的沉浸式里程碑。', cartridgeStyle: 'cyber_cyan' },
  { id: 'game:monument-valley', title: '纪念碑谷', studio: 'ustwo games', releaseYear: 2014, platform: 'mobile', genre: '视觉解谜', tagline: '艾舍尔不可能建筑里的静谧诗篇。', cartridgeStyle: 'cobalt_odyssey' },
  { id: 'game:genshin', title: '原神', studio: 'HoYoverse', releaseYear: 2020, platform: 'mobile', genre: '开放世界 RPG', tagline: '穿越七国风土与管弦交响的提瓦特旅途。', cartridgeStyle: 'cobalt_odyssey' },
  { id: 'game:catan', title: '卡坦岛 Catan', studio: 'Klaus Teuber', releaseYear: 1995, platform: 'boardgame', genre: '德式策略桌游', tagline: '“谁有多余的木头和砖块？”聚会经典开场。', cartridgeStyle: 'famicom_gold' },
  { id: 'game:splendor', title: '璀璨宝石 Splendor', studio: 'Space Cowboys', releaseYear: 2014, platform: 'boardgame', genre: '引擎构筑桌游', tagline: '沉甸甸的宝石筹码与静默博弈的乐趣。', cartridgeStyle: 'cobalt_odyssey' },
  { id: 'game:avalon', title: '阿瓦隆 Avalon', studio: 'Don Eskridge', releaseYear: 2012, platform: 'boardgame', genre: '身份推理桌游', tagline: '梅林与刺客间的眼神交锋与满桌欢笑。', cartridgeStyle: 'obsidian_souls' },
  { id: 'game:dnd-5e', title: '龙与地下城 TRPG 跑团', studio: 'Wizards of the Coast', releaseYear: 2014, platform: 'boardgame', genre: '桌面角色扮演', tagline: '20 面骰大成功时，整张桌子一起欢呼的夜晚。', cartridgeStyle: 'crimson_blade' },
];
