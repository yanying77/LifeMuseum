import type { MusicKind, VinylStyle } from '@lifemuseum/domain';

export interface MusicLibraryEntry {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
  readonly albumName: string;
  readonly releaseYear: number;
  readonly region: string;
  readonly musicKind: MusicKind;
  readonly genre: string;
  readonly moodTag: string;
  readonly vinylStyle: VinylStyle;
  readonly note: string;
}

export const MUSIC_LIBRARY: readonly MusicLibraryEntry[] = [
  // 华语时代经典 (Mandopop / Cantopop / Chinese Indie)
  { id: 'music:fantasy', title: '范特西', artist: '周杰伦', albumName: '范特西', releaseYear: 2001, region: '华语', musicKind: 'album', genre: '华语流行 / R&B', moodTag: '青春记忆', vinylStyle: 'crimson_jazz', note: '《爱在西元前》《简单爱》《双截棍》——一代人的华语音乐启蒙。' },
  { id: 'music:ye-huimei', title: '叶惠美', artist: '周杰伦', albumName: '叶惠美', releaseYear: 2003, region: '华语', musicKind: 'album', genre: '华语流行 / 古典跨界', moodTag: '雨夜循环', vinylStyle: 'midnight_gold', note: '《以父之名》《晴天》《东风破》，华语专辑美学的黄金坐标。' },
  { id: 'music:black-tangerine', title: '黑色柳丁', artist: '陶喆', albumName: '黑色柳丁', releaseYear: 2002, region: '华语', musicKind: 'album', genre: 'R&B / 摇滚', moodTag: '深夜独处', vinylStyle: 'amber_soul', note: '炽热、忧郁又诚恳的千禧年摇滚与灵魂乐宣言。' },
  { id: 'music:u87', title: 'U87', artist: '陈奕迅', albumName: 'U87', releaseYear: 2005, region: '华语', musicKind: 'album', genre: '粤语流行', moodTag: '港乐情怀', vinylStyle: 'crimson_jazz', note: '《浮夸》《葡萄成熟时》《夕阳无限好》，时代情绪的巅峰写照。' },
  { id: 'music:fable', title: '寓言', artist: '王菲', albumName: '寓言', releaseYear: 2000, region: '华语', musicKind: 'album', genre: '艺术流行 / 电子', moodTag: '迷幻空灵', vinylStyle: 'violet_synth', note: '前五首交响与电子织成的连贯寓言组曲，先锋又浪漫。' },
  { id: 'music:omnipotent-youth', title: '万能青年旅店', artist: '万能青年旅店', albumName: '万能青年旅店', releaseYear: 2010, region: '华语', musicKind: 'album', genre: '独立摇滚', moodTag: '北方夜风', vinylStyle: 'amber_soul', note: '《杀死那个石家庄人》《秦皇岛》，小号划破华北冬夜的苍凉。' },
  { id: 'music:jiji-breeze', title: '冀西南林路行', artist: '万能青年旅店', albumName: '冀西南林路行', releaseYear: 2020, region: '华语', musicKind: 'album', genre: '艺术摇滚 / 民谣', moodTag: '山川旅途', vinylStyle: 'emerald_folk', note: '十年磨一剑，在太行山采石与山雀鸣叫之间听见大地的呼吸。' },
  { id: 'music:ugly-slave', title: '丑奴儿', artist: '草东没有派对', albumName: '丑奴儿', releaseYear: 2016, region: '华语', musicKind: 'album', genre: '独立摇滚', moodTag: '情绪宣泄', vinylStyle: 'crimson_jazz', note: '《大风吹》《山海》，属于年轻一代的呐喊与失落。' },
  { id: 'music:summer-viva', title: '冬 未了', artist: '苏打绿', albumName: '冬 未了', releaseYear: 2015, region: '华语', musicKind: 'album', genre: '交响独立流行', moodTag: '冬日沉思', vinylStyle: 'cobalt_classic', note: '与柏林交响乐团录制的韦瓦第计划终章，温暖而肃穆。' },
  { id: 'music:sun-yanzi', title: '我要的幸福', artist: '孙燕姿', albumName: '我要的幸福', releaseYear: 2000, region: '华语', musicKind: 'album', genre: '华语流行', moodTag: '微风晴日', vinylStyle: 'emerald_folk', note: '《天黑黑》之后，清亮倔强地奔向属于自己的幸福。' },
  { id: 'music:beyond-rock', title: '乐与怒', artist: 'Beyond', albumName: '乐与怒', releaseYear: 1993, region: '华语', musicKind: 'album', genre: '粤语摇滚', moodTag: '热血理想', vinylStyle: 'midnight_gold', note: '《海阔天空》响起时，依然相信自由与热泪。' },
  { id: 'music:deng-lijun', title: '淡淡幽情', artist: '邓丽君', albumName: '淡淡幽情', releaseYear: 1983, region: '华语', musicKind: 'album', genre: '古典诗词流行', moodTag: '月下清茶', vinylStyle: 'emerald_folk', note: '十二首宋词化作温润如玉的绝唱，《但愿人长久》历久弥新。' },
  { id: 'music:pu-shu', title: '生如夏花', artist: '朴树', albumName: '生如夏花', releaseYear: 2003, region: '华语', musicKind: 'album', genre: '民谣摇滚', moodTag: '夏日出逃', vinylStyle: 'amber_soul', note: '惊鸿一般短暂，像夏花一样绚烂。' },
  { id: 'music:wu-bai', title: '爱情的尽头', artist: '伍佰 & China Blue', albumName: '爱情的尽头', releaseYear: 1996, region: '华语', musicKind: 'album', genre: '摇滚', moodTag: '公路夜驾', vinylStyle: 'crimson_jazz', note: '《挪威的森林》《Last Dance》，闭上眼睛就回到磁带时代。' },
  { id: 'music:sunset-rollercoaster', title: 'JINJI KIKKO 金桔希子', artist: '落日飞车', albumName: 'JINJI KIKKO', releaseYear: 2016, region: '华语', musicKind: 'album', genre: '浪漫合成器 / 城市流行', moodTag: '日落微醺', vinylStyle: 'violet_synth', note: '《My Jinji》，暖橘色落日余晖里摇晃的复古浪漫。' },
  { id: 'music:deca-joins', title: 'Go Slow', artist: 'deca joins', albumName: 'Go Slow', releaseYear: 2018, region: '华语', musicKind: 'album', genre: '梦幻摇滚', moodTag: '海边放空', vinylStyle: 'cobalt_classic', note: '《海浪》缓缓拍岸，让时间慢下来。' },
  { id: 'music:li-zongsheng', title: '山丘', artist: '李宗盛', albumName: '山丘', releaseYear: 2013, region: '华语', musicKind: 'song', genre: '华语民谣', moodTag: '岁月回望', vinylStyle: 'amber_soul', note: '越过山丘，才发现无人等候；越听越懂的人生自白。' },
  { id: 'music:mao-buyi', title: '平凡的一天', artist: '毛不易', albumName: '平凡的一天', releaseYear: 2018, region: '华语', musicKind: 'album', genre: '都市民谣', moodTag: '温柔日常', vinylStyle: 'emerald_folk', note: '把最平常的烟火人间唱得柔软动人。' },
  { id: 'music:no-party-cao', title: '安和桥北', artist: '宋冬野', albumName: '安和桥北', releaseYear: 2013, region: '华语', musicKind: 'album', genre: '民谣', moodTag: '旧城记忆', vinylStyle: 'amber_soul', note: '让我再看你一遍，从南到北。' },
  { id: 'music:leslie-cheung', title: '宠爱', artist: '张国荣', albumName: '宠爱', releaseYear: 1995, region: '华语', musicKind: 'album', genre: '影视金曲 / 粤语', moodTag: '银幕光影', vinylStyle: 'crimson_jazz', note: '《追》《当爱已成往事》，风华绝代的银幕声影。' },

  // 欧美传奇唱片 (Western Rock, Pop, Jazz, Electronic, R&B)
  { id: 'music:abbey-road', title: 'Abbey Road', artist: 'The Beatles', albumName: 'Abbey Road', releaseYear: 1969, region: '英国', musicKind: 'album', genre: '经典摇滚', moodTag: '阳光午后', vinylStyle: 'emerald_folk', note: 'Here Comes the Sun 与 B 面组曲，流行音乐史上最辉煌的告别。' },
  { id: 'music:dark-side-moon', title: 'The Dark Side of the Moon', artist: 'Pink Floyd', albumName: 'The Dark Side of the Moon', releaseYear: 1973, region: '英国', musicKind: 'album', genre: '前卫摇滚', moodTag: '星际失重', vinylStyle: 'violet_synth', note: '一束光穿过棱镜，用四十三分钟丈量时间、呼吸与宇宙。' },
  { id: 'music:ok-computer', title: 'OK Computer', artist: 'Radiohead', albumName: 'OK Computer', releaseYear: 1997, region: '英国', musicKind: 'album', genre: '另类摇滚', moodTag: '赛博微雨', vinylStyle: 'cobalt_classic', note: '现代孤独与科技焦虑最清冷、最震撼的世纪末预言。' },
  { id: 'music:random-access-memories', title: 'Random Access Memories', artist: 'Daft Punk', albumName: 'Random Access Memories', releaseYear: 2013, region: '法国', musicKind: 'album', genre: '电子 / 放克迪斯科', moodTag: '深夜律动', vinylStyle: 'midnight_gold', note: '给冰冷合成器注入温热人类心跳的模拟录音殿堂之作。' },
  { id: 'music:kind-of-blue', title: 'Kind of Blue', artist: 'Miles Davis', albumName: 'Kind of Blue', releaseYear: 1959, region: '美国', musicKind: 'album', genre: '爵士', moodTag: '威士忌夜灯', vinylStyle: 'cobalt_classic', note: '爵士乐史上最优雅的蓝调黄昏，适合任何下雨的深夜。' },
  { id: 'music:blonde', title: 'Blonde', artist: 'Frank Ocean', albumName: 'Blonde', releaseYear: 2016, region: '美国', musicKind: 'album', genre: '另类 R&B', moodTag: '夏末余温', vinylStyle: 'emerald_folk', note: '支离破碎却极其私密的成长记忆与夏日黄昏。' },
  { id: 'music:bohemian-night', title: 'A Night at the Opera', artist: 'Queen', albumName: 'A Night at the Opera', releaseYear: 1975, region: '英国', musicKind: 'album', genre: '华丽摇滚', moodTag: '歌剧狂想', vinylStyle: 'midnight_gold', note: 'Bohemian Rhapsody——把歌剧搬进摇滚史诗的极致浪漫。' },
  { id: 'music:thriller', title: 'Thriller', artist: 'Michael Jackson', albumName: 'Thriller', releaseYear: 1982, region: '美国', musicKind: 'album', genre: '流行 / 放克', moodTag: '黄金舞池', vinylStyle: 'crimson_jazz', note: 'Billie Jean 与 Beat It，重新定义全球流行文化的传奇黑胶。' },
  { id: 'music:folklore', title: 'folklore', artist: 'Taylor Swift', albumName: 'folklore', releaseYear: 2020, region: '美国', musicKind: 'album', genre: '独立民谣', moodTag: '森林木屋', vinylStyle: 'emerald_folk', note: '雾色森林里的毛衣、旧信与八月温柔故事。' },
  { id: 'music:parachutes', title: 'Parachutes', artist: 'Coldplay', albumName: 'Parachutes', releaseYear: 2000, region: '英国', musicKind: 'album', genre: '英伦摇滚', moodTag: '星空告白', vinylStyle: 'amber_soul', note: 'Look at the stars, look how they shine for you — 《Yellow》永不褪色。' },
  { id: 'music:good-kid-maad', title: 'good kid, m.A.A.d city', artist: 'Kendrick Lamar', albumName: 'good kid, m.A.A.d city', releaseYear: 2012, region: '美国', musicKind: 'album', genre: '嘻哈叙事', moodTag: '电影感说唱', vinylStyle: 'amber_soul', note: '一部用说唱拍成的康普顿成长短片。' },
  { id: 'music:currents', title: 'Currents', artist: 'Tame Impala', albumName: 'Currents', releaseYear: 2015, region: '澳大利亚', musicKind: 'album', genre: '迷幻合成流行', moodTag: '蜕变漂浮', vinylStyle: 'violet_synth', note: 'Let It Happen，在迷幻浪潮里学会顺流而行。' },
  { id: 'music:hotel-california', title: 'Hotel California', artist: 'Eagles', albumName: 'Hotel California', releaseYear: 1976, region: '美国', musicKind: 'album', genre: '经典摇滚', moodTag: '落日公路', vinylStyle: 'amber_soul', note: '沙漠公路尽头的霓虹灯火与双吉他经典独奏。' },
  { id: 'music:whats-going-on', title: "What's Going On", artist: 'Marvin Gaye', albumName: "What's Going On", releaseYear: 1971, region: '美国', musicKind: 'album', genre: '灵魂乐', moodTag: '温润老胶片', vinylStyle: 'emerald_folk', note: '丝绒般温暖的人文灵魂乐杰作。' },
  { id: 'music:velvet-underground', title: 'The Velvet Underground & Nico', artist: 'The Velvet Underground', albumName: 'The Velvet Underground & Nico', releaseYear: 1967, region: '美国', musicKind: 'album', genre: '艺术摇滚', moodTag: '先锋地下', vinylStyle: 'midnight_gold', note: 'Sunday Morning 的清脆钢片琴，启蒙无数后世乐队。' },
  { id: 'music:discovery', title: 'Discovery', artist: 'Daft Punk', albumName: 'Discovery', releaseYear: 2001, region: '法国', musicKind: 'album', genre: '法式浩室', moodTag: '星际迪斯科', vinylStyle: 'violet_synth', note: 'One More Time 与 Digital Love，永不散场的荧光舞会。' },
  { id: 'music:21-adele', title: '21', artist: 'Adele', albumName: '21', releaseYear: 2011, region: '英国', musicKind: 'album', genre: '灵魂流行', moodTag: '深情独白', vinylStyle: 'cobalt_classic', note: 'Rolling in the Deep 与 Someone Like You，直击心底的浑厚声线。' },
  { id: 'music:back-to-black', title: 'Back to Black', artist: 'Amy Winehouse', albumName: 'Back to Black', releaseYear: 2006, region: '英国', musicKind: 'album', genre: '复古灵魂 / 爵士', moodTag: '爵士酒馆', vinylStyle: 'crimson_jazz', note: '烟熏嗓音与复古铜管交织的炽烈灵魂。' },

  // 日韩与东亚之声 (Japanese City Pop, J-Pop, Ambient, Indie)
  { id: 'music:first-love', title: 'First Love', artist: '宇多田光', albumName: 'First Love', releaseYear: 1999, region: '日本', musicKind: 'album', genre: 'J-Pop / R&B', moodTag: '初雪心跳', vinylStyle: 'cobalt_classic', note: '最后之吻有烟草的味道——跨世纪最难忘的冬日情歌。' },
  { id: 'music:for-you-tatsuro', title: 'FOR YOU', artist: '山下达郎', albumName: 'FOR YOU', releaseYear: 1982, region: '日本', musicKind: 'album', genre: 'City Pop', moodTag: '海滨夏日', vinylStyle: 'amber_soul', note: 'Sparkle 吉他扫弦响起的一秒，盛夏太平洋海风扑面而来。' },
  { id: 'music:pacific-breeze', title: 'TIMELY!!', artist: '杏里 Anri', albumName: 'TIMELY!!', releaseYear: 1983, region: '日本', musicKind: 'album', genre: 'City Pop', moodTag: '霓虹兜风', vinylStyle: 'violet_synth', note: '80年代东京夜晚最闪亮的城市流行经典。' },
  { id: 'music:async-sakamoto', title: 'async', artist: '坂本龙一', albumName: 'async', releaseYear: 2017, region: '日本', musicKind: 'album', genre: '氛围实验 / 现代古典', moodTag: '静谧冥想', vinylStyle: 'midnight_gold', note: '如果塔可夫斯基拍了一部未曾存在的电影，这就是它的配乐。' },
  { id: 'music:modal-soul', title: 'Modal Soul', artist: 'Nujabes', albumName: 'Modal Soul', releaseYear: 2005, region: '日本', musicKind: 'album', genre: '爵士说唱 / Lo-Fi', moodTag: '书房伴读', vinylStyle: 'emerald_folk', note: 'Luv(sic) pt.3 与 Feather，最适合深夜看书与写字的温柔节拍。' },
  { id: 'music:stray-sheep', title: 'STRAY SHEEP', artist: '米津玄师', albumName: 'STRAY SHEEP', releaseYear: 2020, region: '日本', musicKind: 'album', genre: 'J-Pop / 摇滚', moodTag: '都市光影', vinylStyle: 'cobalt_classic', note: 'Lemon、感电与马与鹿，映照现代都市人群的脆弱与光亮。' },
  { id: 'music:the-book-yoasobi', title: 'THE BOOK', artist: 'YOASOBI', albumName: 'THE BOOK', releaseYear: 2021, region: '日本', musicKind: 'album', genre: 'J-Pop / 电子', moodTag: '奔向夜空', vinylStyle: 'crimson_jazz', note: '把短篇小说谱成疾驰旋律，《夜に駆ける》点亮整个夜晚。' },
  { id: 'music:seoul-hyukoh', title: '23', artist: 'HYUKOH', albumName: '23', releaseYear: 2017, region: '韩国', musicKind: 'album', genre: '独立摇滚', moodTag: '青春迷惘', vinylStyle: 'amber_soul', note: 'TOMBOY 与 Wanli 万里，二十三岁十字路口的清冽独立摇滚。' },
  { id: 'music:palette-iu', title: 'Palette', artist: 'IU', albumName: 'Palette', releaseYear: 2017, region: '韩国', musicKind: 'album', genre: 'K-Pop / R&B', moodTag: '温柔成长', vinylStyle: 'violet_synth', note: '二十五岁与自己和解的细腻日记，每一首像手写信。' },
  { id: 'music:plastic-love', title: 'Plastic Love', artist: '竹内玛莉亚', albumName: 'VARIETY', releaseYear: 1984, region: '日本', musicKind: 'song', genre: 'City Pop', moodTag: '午夜霓虹', vinylStyle: 'violet_synth', note: '跨越四十年仍在午夜公路上循环的都市流行灵魂单曲。' },

  // 影视与游戏原声 (OST & Film Scores)
  { id: 'music:interstellar-ost', title: 'Interstellar 原声带', artist: 'Hans Zimmer', albumName: 'Interstellar OST', releaseYear: 2014, region: '欧美', musicKind: 'soundtrack', genre: '管风琴交响原声', moodTag: '宇宙震撼', vinylStyle: 'midnight_gold', note: 'Cornfield Chase 与 S.T.A.Y.，教堂管风琴奏响穿越虫洞的父爱。' },
  { id: 'music:spirited-away-ost', title: '千与千寻 原声带', artist: '久石让', albumName: 'Spirited Away OST', releaseYear: 2001, region: '日本', musicKind: 'soundtrack', genre: '电影钢琴原声', moodTag: '纯真治愈', vinylStyle: 'cobalt_classic', note: '《那个夏天》琴键落下，海上列车缓缓驶向温柔记忆。' },
  { id: 'music:merry-christmas-ost', title: 'Merry Christmas Mr. Lawrence', artist: '坂本龙一', albumName: 'Merry Christmas Mr. Lawrence', releaseYear: 1983, region: '日本', musicKind: 'soundtrack', genre: '钢琴 / 合成器原声', moodTag: '冬夜钢琴', vinylStyle: 'midnight_gold', note: '宿命般隽永的五声音阶钢琴主题，听一遍记住一生。' },
  { id: 'music:la-la-land-ost', title: 'La La Land 原声带', artist: 'Justin Hurwitz', albumName: 'La La Land OST', releaseYear: 2016, region: '美国', musicKind: 'soundtrack', genre: '爵士歌舞原声', moodTag: '紫色星夜', vinylStyle: 'violet_synth', note: 'City of Stars 与 Mia & Sebastian Theme，献给所有做梦的人。' },
  { id: 'music:mood-for-love-ost', title: '花样年华 电影原声', artist: '梅林茂 / Nat King Cole', albumName: 'In the Mood for Love OST', releaseYear: 2000, region: '香港', musicKind: 'soundtrack', genre: '弦乐 / 怀旧爵士', moodTag: '旗袍暗影', vinylStyle: 'crimson_jazz', note: 'Yumeji Theme 的大提琴旋起，60年代香港雨巷近在眼前。' },
  { id: 'music:your-name-ost', title: '你的名字。原声带', artist: 'RADWIMPS', albumName: 'Your Name. OST', releaseYear: 2016, region: '日本', musicKind: 'soundtrack', genre: '摇滚 / 动画原声', moodTag: '黄昏逢魔', vinylStyle: 'cobalt_classic', note: 'Sparkle 与前前前世，彗星划破夜空时的悸动。' },
  { id: 'music:minecraft-alpha', title: 'Minecraft - Volume Alpha', artist: 'C418', albumName: 'Volume Alpha', releaseYear: 2011, region: '德国', musicKind: 'soundtrack', genre: '游戏氛围钢琴', moodTag: '独处放空', vinylStyle: 'emerald_folk', note: 'Sweden 与 Subwoofer Lullaby，方块世界里最安静的怀旧童年。' },
  { id: 'music:hollow-knight-ost', title: 'Hollow Knight 原声带', artist: 'Christopher Larkin', albumName: 'Hollow Knight OST', releaseYear: 2017, region: '澳大利亚', musicKind: 'soundtrack', genre: '室内乐游戏原声', moodTag: '泪水之城', vinylStyle: 'cobalt_classic', note: 'City of Tears 细雨与女声咏叹，圣巢废墟的悲壮诗篇。' },

  // 古典器乐 (Classical & Contemporary Instrumental)
  { id: 'music:chopin-nocturnes', title: '肖邦夜曲全集', artist: 'Frédéric Chopin', albumName: 'Nocturnes', releaseYear: 1832, region: '欧洲', musicKind: 'classical', genre: '浪漫派钢琴', moodTag: '烛光书房', vinylStyle: 'midnight_gold', note: 'Op.9 No.2 与降D大调夜曲，如月光流淌在黑色琴键上。' },
  { id: 'music:debussy-clair', title: '月光与前奏曲', artist: 'Claude Debussy', albumName: 'Suite bergamasque', releaseYear: 1905, region: '法国', musicKind: 'classical', genre: '印象派钢琴', moodTag: '印象光影', vinylStyle: 'cobalt_classic', note: 'Clair de Lune，音符像水面波纹一样在月色里散开。' },
  { id: 'music:bach-cello', title: '巴赫无伴奏大提琴组曲', artist: 'J.S. Bach / 马友友', albumName: 'Six Cello Suites', releaseYear: 1720, region: '德国', musicKind: 'classical', genre: '巴洛克室内乐', moodTag: '沉静专注', vinylStyle: 'amber_soul', note: '第一号前奏曲拉响时，世界归于纯粹秩序与安宁。' },
  { id: 'music:vivaldi-seasons', title: '维瓦尔第：四季', artist: 'Antonio Vivaldi / Max Richter', albumName: 'The Four Seasons', releaseYear: 1725, region: '意大利', musicKind: 'classical', genre: '巴洛克协奏曲', moodTag: '四季流转', vinylStyle: 'emerald_folk', note: '从春雷夏雨到冬雪炉火，弦乐绘出整年的时间画卷。' },
  { id: 'music:satie-gymnopedies', title: '吉诺佩蒂与玄秘曲', artist: 'Erik Satie', albumName: 'Gymnopédies & Gnossiennes', releaseYear: 1888, region: '法国', musicKind: 'classical', genre: '极简钢琴', moodTag: '巴黎细雨', vinylStyle: 'violet_synth', note: '稀疏而悬浮的和弦，像午后咖啡馆窗边的慢镜头。' },
  { id: 'music:einaudi-elements', title: 'Divenire / Experience', artist: 'Ludovico Einaudi', albumName: 'In a Time Lapse', releaseYear: 2013, region: '意大利', musicKind: 'classical', genre: '新古典钢琴', moodTag: '延时人生', vinylStyle: 'midnight_gold', note: '层层递进的弦乐与钢琴，像一生的四季快进掠过眼前。' },
  { id: 'music:yiruma-river', title: 'River Flows in You', artist: '李闰珉 Yiruma', albumName: 'First Love', releaseYear: 2001, region: '韩国', musicKind: 'classical', genre: '抒情钢琴', moodTag: '细水长流', vinylStyle: 'cobalt_classic', note: '轻柔绵长的钢琴旋律，像一条静静流淌在心底的河。' },
  { id: 'music:live-unplugged', title: 'MTV Unplugged in New York', artist: 'Nirvana', albumName: 'MTV Unplugged in New York', releaseYear: 1994, region: '美国', musicKind: 'live', genre: '不插电现场', moodTag: '传奇现场', vinylStyle: 'crimson_jazz', note: '烛火与百合花环绕的不插电传奇，摇滚史上最赤诚的夜晚。' },
];

export const MUSIC_LIBRARY_BY_ID = new Map(MUSIC_LIBRARY.map((item) => [item.id, item]));
