import type { WishDimension, WishPriority } from '@lifemuseum/domain';

export interface CuratedWishInspiration {
  readonly id: string;
  readonly title: string;
  readonly dimension: WishDimension;
  readonly priority: WishPriority;
  readonly whyItMatters: string;
}

export const WISHES_LIBRARY: readonly CuratedWishInspiration[] = [
  {
    id: 'wish:iceland-aurora',
    title: '在极北的雪原下亲眼看一次极光',
    dimension: 'experience',
    priority: 'north_star',
    whyItMatters: '站在零下十度的旷野，等绿色光幕在星空缓缓舞动。',
  },
  {
    id: 'wish:scenic-train',
    title: '独自坐一趟跨越山海的观景长途列车',
    dimension: 'experience',
    priority: 'this_year',
    whyItMatters: '靠窗听着铁轨节拍，看风景从海岸一路变换成雪峰。',
  },
  {
    id: 'wish:half-marathon',
    title: '认真备赛并完成人生第一场半程马拉松',
    dimension: 'experience',
    priority: 'this_year',
    whyItMatters: '用二十一公里的呼吸与配速，证明自己比想象中更有韧性。',
  },
  {
    id: 'wish:photo-zine',
    title: '挑选自己的摄影作品印制一本限量画册',
    dimension: 'experience',
    priority: 'north_star',
    whyItMatters: '把屏幕里的光影变成有纸张气味、可以拿在手里的实体书。',
  },
  {
    id: 'wish:piano-piece',
    title: '完整流畅地弹奏一首最爱的钢琴曲',
    dimension: 'skill',
    priority: 'this_year',
    whyItMatters: '让旋律不再只是耳机的回放，而是从自己指尖流淌出来。',
  },
  {
    id: 'wish:ceramics-cup',
    title: '在景德镇亲手拉坯并烧制一只日常茶杯',
    dimension: 'experience',
    priority: 'someday',
    whyItMatters: '以后每个清晨喝茶时，手里捧的都是自己留下的指纹。',
  },
  {
    id: 'wish:night-study-room',
    title: '拥有一间满墙书架与暖光台灯的深夜书房',
    dimension: 'possess',
    priority: 'north_star',
    whyItMatters: '无论外界多喧嚣，推开门就有属于自己的精神栖息地。',
  },
  {
    id: 'wish:film-rangefinder',
    title: '拥有一台能陪伴十年的全机械胶片旁轴相机',
    dimension: 'possess',
    priority: 'someday',
    whyItMatters: '慢下来对焦、测光、过片，每一张 36 格底片都郑重其事。',
  },
  {
    id: 'wish:vinyl-corner',
    title: '在客厅搭出一角温暖的黑胶听音角',
    dimension: 'possess',
    priority: 'this_year',
    whyItMatters: '周末下雨天放下唱针，听完整张专辑的 A 面与 B 面。',
  },
  {
    id: 'wish:parents-trip',
    title: '带父母去一座他们年轻时一直向往的城市',
    dimension: 'experience',
    priority: 'north_star',
    whyItMatters: '趁他们步伐依然轻快，一起留下几张笑容灿烂的合照。',
  },
  {
    id: 'wish:learn-language',
    title: '用一门新语言流畅看完一部无字幕电影',
    dimension: 'skill',
    priority: 'someday',
    whyItMatters: '多懂一门语言，就像为世界多打开一扇透光的窗。',
  },
  {
    id: 'wish:stargazing-desert',
    title: '在无光害的沙漠或高原仰望整条夏季银河',
    dimension: 'experience',
    priority: 'someday',
    whyItMatters: '重新感受人类之渺小，也把眼前的烦恼轻轻放回星河里。',
  },
  {
    id: 'wish:cook-feast',
    title: '亲手做一桌拿手私房菜招待最好的朋友',
    dimension: 'experience',
    priority: 'this_year',
    whyItMatters: '厨房烟火与客厅碰杯声，是成年后最难得的踏实幸福。',
  },
  {
    id: 'wish:indie-project',
    title: '独立设计并发布一件让自己骄傲的数字作品',
    dimension: 'experience',
    priority: 'north_star',
    whyItMatters: '从零到一亲手打磨每个像素与交互，给世界留一份礼物。',
  },
  {
    id: 'wish:hot-air-balloon',
    title: '在清晨日出时乘热气球缓缓升上山谷',
    dimension: 'experience',
    priority: 'someday',
    whyItMatters: '和百余只彩球一起漂浮在金色晨雾之上。',
  },
  {
    id: 'wish:symphony-live',
    title: '在世界级音乐厅听一场现场交响乐',
    dimension: 'experience',
    priority: 'this_year',
    whyItMatters: '感受不经麦克风修饰的原声弦乐与铜管扑面而来。',
  },
  {
    id: 'wish:scuba-dive',
    title: '考取潜水证，潜入蔚蓝海底听自己的呼吸声',
    dimension: 'skill',
    priority: 'someday',
    whyItMatters: '去拜访占地球百分之七十的另一个安静星球。',
  },
  {
    id: 'wish:plant-balcony',
    title: '把阳台养出一片四季有风有绿意的迷你植物园',
    dimension: 'possess',
    priority: 'this_year',
    whyItMatters: '每天醒来给叶片喷水，在城市水泥里留住生长的节奏。',
  },
  {
    id: 'wish:read-classic-epic',
    title: '不刷手机，沉心通读完一部百万字文学巨著',
    dimension: 'media',
    priority: 'this_year',
    whyItMatters: '在碎片时代给自己留一段缓慢而深邃的精神远行。',
  },
  {
    id: 'wish:handcrafted-leather',
    title: '亲手缝制一件带自己姓名字母压印的皮具',
    dimension: 'possess',
    priority: 'someday',
    whyItMatters: '用几小时专注穿针引线，换一件越用越亮泽的陪伴之物。',
  },
  {
    id: 'wish:volunteer-day',
    title: '参与一次长期有温度的公益或自然保护行动',
    dimension: 'experience',
    priority: 'this_year',
    whyItMatters: '把自己的时间分给陌生人与自然，心里会变得格外充盈。',
  },
  {
    id: 'wish:sunrise-mountain',
    title: '背起行囊登顶一座雪山观景台迎接金色日照金山',
    dimension: 'experience',
    priority: 'north_star',
    whyItMatters: '黑夜徒步的每一步，都会在第一缕阳光打亮山巅时得到回响。',
  },
  {
    id: 'wish:letter-future',
    title: '给十年后的自己写一封认真封存的纸质长信',
    dimension: 'experience',
    priority: 'this_year',
    whyItMatters: '让未来的自己亲眼看见，此刻的我们有多勇敢与真诚。',
  },
  {
    id: 'wish:custom-desk-lamp',
    title: '挑一盏能陪自己看二十年书的经典设计台灯',
    dimension: 'possess',
    priority: 'someday',
    whyItMatters: '好设计会在无数个静谧夜晚，不动声色地照亮心情。',
  },
];
