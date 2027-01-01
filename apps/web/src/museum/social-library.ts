import type { SocialCircle } from '@lifemuseum/domain';

export interface CuratedSocialTemplate {
  readonly id: string;
  readonly name: string;
  readonly circle: SocialCircle;
  readonly relationLabel: string;
  readonly metEraOrYear: string;
  readonly cityOrBond: string;
  readonly gratitudeNote: string;
}

export const SOCIAL_LIBRARY: readonly CuratedSocialTemplate[] = [
  {
    id: 'soc:parents-home',
    name: '爸爸妈妈',
    circle: 'family',
    relationLabel: '父母至亲',
    metEraOrYear: '生命起点',
    cityOrBond: '永远亮着灯的故乡餐桌',
    gratitudeNote: '每次回家推开门闻到饭菜香，就知道身后永远有退路。',
  },
  {
    id: 'soc:grandparents',
    name: '外婆 / 爷爷奶奶',
    circle: 'family',
    relationLabel: '长辈温情',
    metEraOrYear: '童年时光',
    cityOrBond: '夏夜蒲扇与老院子',
    gratitudeNote: '把童年最慢、最甜的夏天都留在了记忆深处。',
  },
  {
    id: 'soc:sibling-cousin',
    name: '一起长大的手足 / 表亲',
    circle: 'family',
    relationLabel: '兄弟姐妹',
    metEraOrYear: '少年至今',
    cityOrBond: '共享童年秘密的同盟',
    gratitudeNote: '世界上最懂彼此来路与家常默契的人。',
  },
  {
    id: 'soc:partner-soul',
    name: '人生伴侣 / 挚爱',
    circle: 'family',
    relationLabel: '人生伴侣',
    metEraOrYear: '重要相遇之年',
    cityOrBond: '并肩看遍四季三餐',
    gratitudeNote: '把平凡日子过成温暖诗篇的头号同行人。',
  },
  {
    id: 'soc:decade-bestie',
    name: '十年老友',
    circle: 'close_friend',
    relationLabel: '挚友知己',
    metEraOrYear: '青春读书时代',
    cityOrBond: '哪怕半年不见也能一秒接上话',
    gratitudeNote: '见过彼此最狼狈与最意气风发的样子，依然随时能约出来喝一杯。',
  },
  {
    id: 'soc:midnight-confidant',
    name: '深夜长谈知己',
    circle: 'close_friend',
    relationLabel: '精神知音',
    metEraOrYear: '人海相逢',
    cityOrBond: '散步与夜聊搭档',
    gratitudeNote: '不用解释前因后果就能听懂弦外之音的难得默契。',
  },
  {
    id: 'soc:dorm-roommates',
    name: '学生时代同窗室友',
    circle: 'school_work',
    relationLabel: '大学 / 中学同窗',
    metEraOrYear: '校园岁月',
    cityOrBond: '熄灯后的卧谈会与球场',
    gratitudeNote: '一起赶过早八、熬过期末夜，把青春笑声留在了那栋宿舍楼。',
  },
  {
    id: 'soc:respected-mentor',
    name: '点醒过我的恩师 / 前辈',
    circle: 'school_work',
    relationLabel: '良师引路人',
    metEraOrYear: '求学或初入职场',
    cityOrBond: '一句话改变视野的引路灯',
    gratitudeNote: '在我还不确定自己能走多远时，先一步给了我信任与笃定。',
  },
  {
    id: 'soc:trench-teammate',
    name: '并肩打过硬仗的队友',
    circle: 'school_work',
    relationLabel: '黄金搭档同僚',
    metEraOrYear: '职场攻坚期',
    cityOrBond: '放心把后背交给彼此的合作者',
    gratitudeNote: '一起熬过最难的交付夜，也一起举杯庆祝上线成功。',
  },
  {
    id: 'soc:travel-buddy',
    name: '看世界的旅行搭子',
    circle: 'companion',
    relationLabel: '远行同行者',
    metEraOrYear: '旅途结伴',
    cityOrBond: '赶过早班机、追过日落山海',
    gratitudeNote: '节奏合拍、情绪稳定，让每一程陌生的风景都加倍快乐。',
  },
  {
    id: 'soc:sports-partner',
    name: '球场 / 跑道运动伙伴',
    circle: 'companion',
    relationLabel: '运动搭档',
    metEraOrYear: '日常流汗时光',
    cityOrBond: '周末球馆与清晨跑道',
    gratitudeNote: '互相督促不偷懒，大汗淋漓之后一起喝冰水的畅快友情。',
  },
  {
    id: 'soc:gaming-squad',
    name: '联机开黑固定小队',
    circle: 'companion',
    relationLabel: '游戏战友',
    metEraOrYear: '无数个周末夜晚',
    cityOrBond: '耳机里的欢声笑语',
    gratitudeNote: '不管白天工作多累，上线听到那句“来啦”就瞬间回血。',
  },
  {
    id: 'soc:creative-collab',
    name: '共同创作的灵感拍档',
    circle: 'companion',
    relationLabel: '创作伙伴',
    metEraOrYear: '共创计划',
    cityOrBond: '火花四溅的头脑风暴',
    gratitudeNote: '把彼此一个小小的念头碰撞成真正落地的作品。',
  },
  {
    id: 'soc:book-hobby-club',
    name: '读书会 / 兴趣同好社群',
    circle: 'community',
    relationLabel: '精神角落社群',
    metEraOrYear: '长期同好聚会',
    cityOrBond: '因纯粹热爱而聚在一起的一群人',
    gratitudeNote: '在各自忙碌的生活之外，保留一片不谈功利只聊热爱的绿洲。',
  },
  {
    id: 'soc:warm-neighbor',
    name: '街坊邻里与常去小店熟人',
    circle: 'community',
    relationLabel: '日常烟火熟面孔',
    metEraOrYear: '街区日常',
    cityOrBond: '点头微笑的附近温度',
    gratitudeNote: '一句“今天下班挺早呀”，让诺大的城市有了具体的归属感。',
  },
];
