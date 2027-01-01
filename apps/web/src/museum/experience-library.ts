import type { ExperienceKind } from '@lifemuseum/domain';

export interface CuratedExperiencePrompt {
  readonly id: string;
  readonly title: string;
  readonly experienceKind: ExperienceKind;
  readonly chapterOrEra: string;
  readonly takeaway: string;
}

export const EXPERIENCE_LIBRARY: readonly CuratedExperiencePrompt[] = [
  // 人生第一次
  {
    id: 'exp:first-solo-trip',
    title: '第一次独自背上行囊去陌生的远方',
    experienceKind: 'first_time',
    chapterOrEra: '青春独立期',
    takeaway: '发现一个人看地图、赶车、在异乡吃晚饭并不可怕，世界从此打开了边界。',
  },
  {
    id: 'exp:first-own-room',
    title: '第一次搬进完全由自己布置的独立居所',
    experienceKind: 'first_time',
    chapterOrEra: '独立生活起点',
    takeaway: '坐在还没拆完纸箱的地板上吃外卖，心里却满是掌控生活的踏实自由。',
  },
  {
    id: 'exp:first-paycheck',
    title: '人生第一次凭自己的本事赚到收入',
    experienceKind: 'first_time',
    chapterOrEra: '自立瞬间',
    takeaway: '给家人买了一份礼物，真正体会到靠双手立足于世的底气。',
  },
  {
    id: 'exp:first-stage-talk',
    title: '第一次站在聚光灯或众人面前完整表达',
    experienceKind: 'first_time',
    chapterOrEra: '突破怯场',
    takeaway: '手心出汗声音微颤，但讲完最后一句话时听见了真实的掌声。',
  },

  // 重要节点
  {
    id: 'exp:graduation-farewell',
    title: '告别校园、把青春装进行李箱的那一天',
    experienceKind: 'pivotal_node',
    chapterOrEra: '毕业季',
    takeaway: '回头看了一眼空荡荡的宿舍与林荫道，正式迈向更辽阔的江湖。',
  },
  {
    id: 'exp:move-new-city',
    title: '拖着两只行李箱奔赴一座全新城市定居',
    experienceKind: 'pivotal_node',
    chapterOrEra: '城市迁徙',
    takeaway: '在陌生的地铁线路图里重新扎根，把异乡一步步走成第二故乡。',
  },
  {
    id: 'exp:major-decision',
    title: '遵从内心做出的那次重大人生抉择',
    experienceKind: 'pivotal_node',
    chapterOrEra: '分岔路口',
    takeaway: '没有选众人眼里最稳妥的路，但多年后回望无比庆幸当时的诚实。',
  },

  // 成就与突破
  {
    id: 'exp:hard-exam-cert',
    title: '长久挑灯苦读后终于拿下的关键考试或认证',
    experienceKind: 'breakthrough',
    chapterOrEra: '厚积薄发',
    takeaway: '那些清晨与深夜写满的草稿纸，最终都化作了查分那一秒的轻舟已过万重山。',
  },
  {
    id: 'exp:ship-masterpiece',
    title: '倾尽全力打磨并交付人生第一件代表作品',
    experienceKind: 'breakthrough',
    chapterOrEra: '创造高光',
    takeaway: '证明了自己不仅能空想，更能耐住寂寞把一件事做到极致。',
  },
  {
    id: 'exp:physical-feat',
    title: '突破体能极限完成的一场长距离挑战',
    experienceKind: 'breakthrough',
    chapterOrEra: '身心蜕变',
    takeaway: '身体会记住熬过撞墙期后的呼吸节奏，从此面对困难多了一份笃定。',
  },

  // 挑战与转折
  {
    id: 'exp:valley-restart',
    title: '走过一段漫长低谷后重新找回生活支点',
    experienceKind: 'turning_point',
    chapterOrEra: '至暗与微光',
    takeaway: '允许自己脆弱、休整再慢慢起身，裂缝里照进来的光最珍贵。',
  },
  {
    id: 'exp:career-pivot',
    title: '鼓起勇气告别熟悉轨道、跨界重新出发',
    experienceKind: 'turning_point',
    chapterOrEra: '赛道转向',
    takeaway: '归零不是浪费过往，以前走过的每一步都在暗中托举新的方向。',
  },
  {
    id: 'exp:mindset-shift',
    title: '彻底改变我看待世界与自己的一次观念觉醒',
    experienceKind: 'turning_point',
    chapterOrEra: '内在成熟',
    takeaway: '不再活在外界评价的标尺里，开始按照自己的节奏策展人生。',
  },

  // 人生阶段回顾
  {
    id: 'exp:childhood-era',
    title: '无忧无虑的童年老街与漫长夏日回顾',
    experienceKind: 'era_review',
    chapterOrEra: '童年时代',
    takeaway: '蝉鸣、冰棍、动画片与晚风，是生命底色里永远温柔的原乡。',
  },
  {
    id: 'exp:student-years',
    title: '书本、操场与少年意气的求学岁月总章',
    experienceKind: 'era_review',
    chapterOrEra: '学生时期',
    takeaway: '拥有最纯粹的好奇心与最真挚的同窗情谊。',
  },
  {
    id: 'exp:recent-three-years',
    title: '最近三年蜕变最快的这段成长章节',
    experienceKind: 'era_review',
    chapterOrEra: '近期人生篇章',
    takeaway: '褪去浮躁，越来越清楚什么人、什么事真正值得珍惜。',
  },
];
