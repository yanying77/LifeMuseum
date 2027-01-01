import type { BookSpinePalette, NovelCategory } from '@lifemuseum/domain';

export interface NovelLibraryEntry {
  readonly id: string;
  readonly title: string;
  readonly author: string;
  readonly year: number;
  readonly region: string;
  readonly category: NovelCategory;
  readonly tags: readonly string[];
  readonly tagline: string;
  readonly palette: BookSpinePalette;
}

export const NOVEL_LIBRARY: readonly NovelLibraryEntry[] = [
  // 出版文学 (Published Literary Classics & Modern Fiction)
  { id: 'novel:to-live', title: '活着', author: '余华', year: 1993, region: '中国', category: 'published', tags: ['乡土', '命运', '当代文学'], tagline: '人是为活着本身而活着，而不是为了活着之外的任何事物。', palette: 'ochre' },
  { id: 'novel:one-hundred-years', title: '百年孤独', author: '加西亚·马尔克斯', year: 1967, region: '哥伦比亚', category: 'published', tags: ['魔幻现实', '家族史诗'], tagline: '多年以后，面对行刑队，奥雷里亚诺·布恩迪亚上校将会回想起那个遥远的下午。', palette: 'burgundy' },
  { id: 'novel:earth-altar', title: '我与地坛', author: '史铁生', year: 1991, region: '中国', category: 'published', tags: ['生命哲思', '散文小说'], tagline: '死是一件不必急于求成的事，死是一个必然会降临的节日。', palette: 'forest' },
  { id: 'novel:besieged-city', title: '围城', author: '钱锺书', year: 1947, region: '中国', category: 'published', tags: ['讽刺', '民国', '知识分子'], tagline: '婚姻是一座围城，城外的人想进去，城里的人想出来。', palette: 'slate' },
  { id: 'novel:moon-and-sixpence', title: '月亮与六便士', author: '毛姆', year: 1919, region: '英国', category: 'published', tags: ['理想', '艺术', '自我'], tagline: '满地都是六便士，他却抬头看见了月亮。', palette: 'navy' },
  { id: 'novel:ordinary-world', title: '平凡的世界', author: '路遥', year: 1986, region: '中国', category: 'published', tags: ['成长', '时代', '奋斗'], tagline: '人们宁愿去关心一个蹩脚电影演员的吃喝拉撒，而不愿了解一个普通人波涛汹涌的内心世界。', palette: 'ochre' },
  { id: 'novel:white-deer-plain', title: '白鹿原', author: '陈忠实', year: 1993, region: '中国', category: 'published', tags: ['关中', '家族', '历史'], tagline: '半个世纪渭河平原上的宗族史诗与土地魂灵。', palette: 'burgundy' },
  { id: 'novel:norwegian-wood', title: '挪威的森林', author: '村上春树', year: 1987, region: '日本', category: 'published', tags: ['青春', '孤独', '都市'], tagline: '死并非生的对立面，而是作为生的一部分永存。', palette: 'forest' },
  { id: 'novel:1984', title: '1984', author: '乔治·奥威尔', year: 1949, region: '英国', category: 'published', tags: ['反乌托邦', '政治寓言'], tagline: '谁控制过去就控制未来，谁控制现在就控制过去。', palette: 'slate' },
  { id: 'novel:unbearable-lightness', title: '不能承受的生命之轻', author: '米兰·昆德拉', year: 1984, region: '捷克', category: 'published', tags: ['哲思', '爱情', '欧洲文学'], tagline: '最沉重的负担压迫着我们，让我们屈服于它。', palette: 'navy' },
  { id: 'novel:stranger', title: '局外人', author: '阿尔贝·加缪', year: 1942, region: '法国', category: 'published', tags: ['存在主义', '荒诞'], tagline: '在隆冬，我终于知道，我身上有一个不可战胜的夏天。', palette: 'parchment' },
  { id: 'novel:great-gatsby', title: '了不起的盖茨比', author: '菲茨杰拉德', year: 1925, region: '美国', category: 'published', tags: ['爵士时代', '美国梦'], tagline: '于是我们奋力向前划，逆流而上，却不断被推回过去。', palette: 'navy' },
  { id: 'novel:dream-red-chamber', title: '红楼梦', author: '曹雪芹', year: 1791, region: '中国', category: 'published', tags: ['古典巅峰', '世情', '诗词'], tagline: '满纸荒唐言，一把辛酸泪。都云作者痴，谁解其中味。', palette: 'burgundy' },
  { id: 'novel:kite-runner', title: '追风筝的人', author: '卡勒德·胡赛尼', year: 2003, region: '阿富汗/美国', category: 'published', tags: ['救赎', '友情', '成长'], tagline: '为你，千千万万遍。', palette: 'ochre' },
  { id: 'novel:blossoms', title: '繁花', author: '金宇澄', year: 2013, region: '中国', category: 'published', tags: ['上海', '沪语', '市井'], tagline: '上帝不响，像一切全由我定。', palette: 'plum' },
  { id: 'novel:my-altay', title: '我的阿勒泰', author: '李娟', year: 2010, region: '中国', category: 'published', tags: ['北疆', '草原', '治愈'], tagline: '再颠簸的生活，也要闪亮地过呀。', palette: 'forest' },
  { id: 'novel:long-bye-north', title: '额尔古纳河右岸', author: '迟子建', year: 2005, region: '中国', category: 'published', tags: ['鄂温克', '自然', '史诗'], tagline: '我是雨和雪的老熟人了，我有九十岁了。', palette: 'slate' },
  { id: 'novel:brothers-karamazov', title: '卡拉马佐夫兄弟', author: '陀思妥耶夫斯基', year: 1880, region: '俄国', category: 'published', tags: ['灵魂拷问', '俄国经典'], tagline: '爱具体的人，而不是抽象的人类。', palette: 'burgundy' },
  { id: 'novel:monte-cristo', title: '基督山伯爵', author: '大仲马', year: 1844, region: '法国', category: 'published', tags: ['复仇', '传奇', '冒险'], tagline: '人类的一切智慧都包含在这四个字里面：等待和希望。', palette: 'navy' },
  { id: 'novel:invisible-cities', title: '看不见的城市', author: '伊塔洛·卡尔维诺', year: 1972, region: '意大利', category: 'published', tags: ['建筑想象', '诗意'], tagline: '记忆中的形象一旦被词语固定住，就给抹掉了。', palette: 'parchment' },
  { id: 'novel:no-longer-human', title: '人间失格', author: '太宰治', year: 1948, region: '日本', category: 'published', tags: ['私小说', '青春阵痛'], tagline: '生而为人，我很抱歉；但依然渴望被阳光照亮。', palette: 'slate' },
  { id: 'novel:my-brilliant-friend', title: '我的天才女友', author: '埃莱娜·费兰特', year: 2011, region: '意大利', category: 'published', tags: ['女性友谊', '那不勒斯四部曲'], tagline: '两个女孩在暴烈与尘埃中彼此照见、共同突围的半生。', palette: 'plum' },

  // 科幻奇幻 (Sci-Fi & Fantasy)
  { id: 'novel:three-body', title: '三体', author: '刘慈欣', year: 2008, region: '中国', category: 'scifi_fantasy', tags: ['硬科幻', '宇宙社会学', '雨果奖'], tagline: '给岁月以文明，而不是给文明以岁月。', palette: 'navy' },
  { id: 'novel:dune', title: '沙丘', author: '弗兰克·赫伯特', year: 1965, region: '美国', category: 'scifi_fantasy', tags: ['太空歌剧', '生态政治'], tagline: '恐惧是思维的杀手。', palette: 'ochre' },
  { id: 'novel:foundation', title: '银河帝国：基地', author: '艾萨克·阿西莫夫', year: 1951, region: '美国', category: 'scifi_fantasy', tags: ['黄金时代', '心理史学'], tagline: '暴力是无能者的最后避难所。', palette: 'navy' },
  { id: 'novel:lord-of-rings', title: '魔戒', author: 'J.R.R. 托尔金', year: 1954, region: '英国', category: 'scifi_fantasy', tags: ['史诗奇幻', '中土世界'], tagline: '即使是最渺小的人，也能改变未来的轨迹。', palette: 'forest' },
  { id: 'novel:harry-potter', title: '哈利·波特与魔法石', author: 'J.K. 罗琳', year: 1997, region: '英国', category: 'scifi_fantasy', tags: ['魔法', '童年', '成长'], tagline: '霍格沃茨永远欢迎你回家。', palette: 'burgundy' },
  { id: 'novel:hitchhiker', title: '银河系漫游指南', author: '道格拉斯·亚当斯', year: 1979, region: '英国', category: 'scifi_fantasy', tags: ['冷幽默', '科幻喜剧'], tagline: '不要恐慌，记得带上一条毛巾；宇宙终极答案是 42。', palette: 'navy' },
  { id: 'novel:flowers-for-algernon', title: '献给阿尔吉侬的花束', author: '丹尼尔·凯斯', year: 1966, region: '美国', category: 'scifi_fantasy', tags: ['软科幻', '催泪', '人性'], tagline: '如果有机会，请放在后院阿尔吉侬的坟上一些花。', palette: 'parchment' },
  { id: 'novel:story-of-your-life', title: '你一生的故事', author: '特德·姜', year: 2002, region: '美国', category: 'scifi_fantasy', tags: ['语言学', '时间哲思', '星云奖'], tagline: '从一开始我就知道结局，但我依然拥抱这沿途的每一刻。', palette: 'slate' },
  { id: 'novel:folding-beijing', title: '北京折叠', author: '郝景芳', year: 2014, region: '中国', category: 'scifi_fantasy', tags: ['社会科幻', '雨果奖'], tagline: '三个互相折叠的城市空间，翻转着不同人群的昼夜。', palette: 'slate' },
  { id: 'novel:project-hail-mary', title: '挽救计划', author: '安迪·威尔', year: 2021, region: '美国', category: 'scifi_fantasy', tags: ['硬核太空', '跨星系友情'], tagline: '孤身醒来在光年之外的飞船里，和外星工程师一起拯救太阳。', palette: 'ochre' },
  { id: 'novel:song-ice-fire', title: '冰与火之歌：权力的游戏', author: '乔治·R.R. 马丁', year: 1996, region: '美国', category: 'scifi_fantasy', tags: ['低魔史诗', '群像权谋'], tagline: '凛冬将至，凡人皆有一死。', palette: 'burgundy' },
  { id: 'novel:neuromancer', title: '神经漫游者', author: '威廉·吉布森', year: 1984, region: '美国', category: 'scifi_fantasy', tags: ['赛博朋克鼻祖', '矩阵'], tagline: '港湾上空的天色，就像调到了无人频道的电视屏幕。', palette: 'plum' },

  // 悬疑推理 (Mystery & Detective)
  { id: 'novel:suspect-x', title: '嫌疑人X的献身', author: '东野圭吾', year: 2005, region: '日本', category: 'mystery', tags: ['社会派推理', '极致诡计'], tagline: '究竟是设计一道无人能解的题更难，还是解开它更难？', palette: 'slate' },
  { id: 'novel:white-night-walk', title: '白夜行', author: '东野圭吾', year: 1999, region: '日本', category: 'mystery', tags: ['宿命', '悬疑长篇'], tagline: '我的天空里没有太阳，总是黑夜，但并不暗，因为有东西代替了太阳。', palette: 'navy' },
  { id: 'novel:and-then-none', title: '无人生还', author: '阿加莎·克里斯蒂', year: 1939, region: '英国', category: 'mystery', tags: ['暴风雪山庄', '古典推理'], tagline: '十个小士兵，孤岛童谣与无法逃离的审判。', palette: 'burgundy' },
  { id: 'novel:orient-express', title: '东方快车谋杀案', author: '阿加莎·克里斯蒂', year: 1934, region: '英国', category: 'mystery', tags: ['波洛', '列车密室'], tagline: '大雪困住的豪华特快上，十二位陌生人共享同一个秘密。', palette: 'plum' },
  { id: 'novel:sherlock', title: '福尔摩斯探案全集', author: '阿瑟·柯南·道尔', year: 1892, region: '英国', category: 'mystery', tags: ['维多利亚伦敦', '侦探鼻祖'], tagline: '排除一切不可能的，剩下的即使再不可思议，也必然是真相。', palette: 'forest' },
  { id: 'novel:decagon-house', title: '十角馆事件', author: '绫辻行人', year: 1987, region: '日本', category: 'mystery', tags: ['新本格开山', '叙述诡计'], tagline: '孤岛十角奇馆里，一句话翻转整本书的时空。', palette: 'slate' },
  { id: 'novel:long-night-book', title: '长夜难明', author: '紫金陈', year: 2017, region: '中国', category: 'mystery', tags: ['社会悬疑', '正义追寻'], tagline: '十年饮冰，难凉热血，只为照亮那一段不见天日的长夜。', palette: 'navy' },
  { id: 'novel:zodiac-murders', title: '占星术杀人魔法', author: '岛田庄司', year: 1981, region: '日本', category: 'mystery', tags: ['本格神作', '御手洗洁'], tagline: '尘封四十年的奇诡手记与天马行空的黄金解谜。', palette: 'plum' },
  { id: 'novel:miracles-namiya', title: '解忧杂货店', author: '东野圭吾', year: 2012, region: '日本', category: 'mystery', tags: ['温情奇幻', '时空书信'], tagline: '你的地图是一张白纸，所以无论去向何方，决定权都在你自己手里。', palette: 'ochre' },

  // 网络长篇 (Chinese Web Novels & Serial Epics)
  { id: 'novel:lord-of-mysteries', title: '诡秘之主', author: '爱潜水的乌贼', year: 2018, region: '中国', category: 'web_novel', tags: ['蒸汽朋克', '克苏鲁', '序列体系'], tagline: '赞美愚者！蒸汽与机械的浪潮中，谁能触及非凡？', palette: 'plum' },
  { id: 'novel:mortal-journey', title: '凡人修仙传', author: '忘语', year: 2008, region: '中国', category: 'web_novel', tags: ['凡人流开山', '修仙'], tagline: '一个普通山村穷小子，凭谨慎与毅力步步踏入大道长生。', palette: 'forest' },
  { id: 'novel:kings-avatar', title: '全职高手', author: '蝴蝶蓝', year: 2011, region: '中国', category: 'web_novel', tags: ['电竞群像', '热血荣耀'], tagline: '荣耀，再玩十年也不会腻！', palette: 'burgundy' },
  { id: 'novel:joy-of-life', title: '庆余年', author: '猫腻', year: 2007, region: '中国', category: 'web_novel', tags: ['架空权谋', '朝堂江湖'], tagline: '若这世界不公，便提着现代灵魂在庆国搅动风云。', palette: 'ochre' },
  { id: 'novel:snow-sword-stride', title: '雪中悍刀行', author: '烽火戏诸侯', year: 2012, region: '中国', category: 'web_novel', tags: ['新派武侠', '庙堂江湖'], tagline: '小二，上酒！北凉铁骑甲天下，江湖夜雨十年灯。', palette: 'slate' },
  { id: 'novel:dao-bizarre-immortal', title: '道诡异仙', author: '狐尾的笔', year: 2021, region: '中国', category: 'web_novel', tags: ['中式民俗克苏鲁', '双界癫狂'], tagline: '我分不清，我真的分不清啊！坐忘道与白玉京的迷离幻界。', palette: 'burgundy' },
  { id: 'novel:shrouding-heavens', title: '遮天', author: '辰东', year: 2010, region: '中国', category: 'web_novel', tags: ['九龙拉棺', '东方玄幻'], tagline: '冰冷与黑暗并存的宇宙深处，九具庞大的龙尸拉着一口青铜古棺。', palette: 'navy' },
  { id: 'novel:sword-comes', title: '剑来', author: '烽火戏诸侯', year: 2017, region: '中国', category: 'web_novel', tags: ['仙侠', '道理与少年'], tagline: '遇事不决，可问春风；春风不语，即随本心。', palette: 'forest' },
  { id: 'novel:renegade-immortal', title: '仙逆', author: '耳根', year: 2009, region: '中国', category: 'web_novel', tags: ['修真', '顺凡逆仙'], tagline: '顺为凡，逆则仙，只在心中一念间。', palette: 'slate' },
  { id: 'novel:great-storyteller', title: '大奉打更人', author: '卖报小郎君', year: 2020, region: '中国', category: 'web_novel', tags: ['探案仙侠', '爽快幽默'], tagline: '此去经年，以刀破局，为天下苍生开太平。', palette: 'ochre' },

  // 轻小说 & 东亚物语 (Light Novels & Youth Fiction)
  { id: 'novel:spice-and-wolf', title: '狼与香辛料', author: '支仓冻砂', year: 2006, region: '日本', category: 'light_novel', tags: ['行商经济', '公路奇幻'], tagline: '行商人与贤狼赫萝驶向北方故乡的微甜旅途。', palette: 'ochre' },
  { id: 'novel:monogatari', title: '化物语', author: '西尾维新', year: 2006, region: '日本', category: 'light_novel', tags: ['怪异', '文字游戏', '青春'], tagline: '能够拯救你的，自始至终只有你自己。', palette: 'plum' },
  { id: 'novel:hyouka', title: '冰菓', author: '米泽穗信', year: 2001, region: '日本', category: 'light_novel', tags: ['日常推理', '古典部'], tagline: '节能主义少年的灰色高中生活，因一句“我很好奇”染上玫瑰色。', palette: 'forest' },
  { id: 'novel:night-is-short', title: '春宵苦短，少女前进吧！', author: '森见登美彦', year: 2006, region: '日本', category: 'light_novel', tags: ['京都奇谭', '浪漫荒诞'], tagline: '在伪电气白兰与旧书市交织的京都奇幻一夜里奔跑。', palette: 'burgundy' },
  { id: 'novel:three-days-happiness', title: '三日间的幸福', author: '三秋缒', year: 2013, region: '日本', category: 'light_novel', tags: ['时间买卖', '催泪治愈'], tagline: '以一年一万日元卖出余生后，才发现最后三十天闪耀着光芒。', palette: 'parchment' },

  // 中短篇集 (Novellas & Short Story Collections)
  { id: 'novel:little-prince', title: '小王子', author: '圣埃克苏佩里', year: 1943, region: '法国', category: 'novella', tags: ['童话寓言', '治愈'], tagline: '真正重要的东西，用眼睛是看不见的。', palette: 'parchment' },
  { id: 'novel:old-man-sea', title: '老人与海', author: '海明威', year: 1952, region: '美国', category: 'novella', tags: ['硬汉文学', '诺贝尔奖'], tagline: '一个人可以被毁灭，但不能被打败。', palette: 'navy' },
  { id: 'novel:metamorphosis', title: '变形记', author: '弗朗茨·卡夫卡', year: 1915, region: '奥匈帝国', category: 'novella', tags: ['现代主义', '荒诞'], tagline: '一天早晨，格里高尔从不安的睡梦中醒来，发现自己变成了一只巨大的甲虫。', palette: 'slate' },
  { id: 'novel:border-town', title: '边城', author: '沈从文', year: 1934, region: '中国', category: 'novella', tags: ['湘西', '田园牧歌'], tagline: '这个人也许永远不回来了，也许明天回来。', palette: 'forest' },
  { id: 'novel:ficciones', title: '虚构集', author: '博尔赫斯', year: 1944, region: '阿根廷', category: 'novella', tags: ['迷宫', '无限图书馆'], tagline: '我心里一直都在暗暗设想，天堂应该是图书馆的模样。', palette: 'burgundy' },
  { id: 'novel:golden-age', title: '黄金时代', author: '王小波', year: 1992, region: '中国', category: 'novella', tags: ['幽默哲思', '自由精神'], tagline: '那一天我二十一岁，在我一生的黄金时代，我有好多奢望。', palette: 'ochre' },
];

export const NOVEL_LIBRARY_BY_ID = new Map(NOVEL_LIBRARY.map((item) => [item.id, item]));
