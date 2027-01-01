import { createGeoUnit, type GeoCoordinates, type GeoLevel, type GeoUnit } from '@lifemuseum/domain';
import { GEO_FIXTURE } from '@lifemuseum/geo-fixture';
import { NE_COUNTRIES_110M, NE_LAND_50M_RINGS } from './world-geography-data';
import type { ScenicMotif } from './travel-scenic-art';

export type AtlasRegion =
  | '中国大陆与港澳台'
  | '东亚与东南亚'
  | '欧洲'
  | '北美洲'
  | '大洋洲'
  | '南美与中东非洲';

export interface CityHotSpot {
  readonly name: string;
  readonly tag: string;
}

export interface AtlasCountryEntry {
  readonly label: string;
  readonly code: string;
  readonly flag: string;
  readonly region: AtlasRegion;
  readonly tagline: string;
  readonly center: GeoCoordinates;
  readonly motif: ScenicMotif;
}

export interface AtlasMeta {
  readonly id: string;
  readonly region: AtlasRegion;
  readonly countryLabel: string;
  readonly flavor: string;
  readonly motif: ScenicMotif;
  readonly hotSpots: readonly CityHotSpot[];
}

interface ExtraPlace {
  readonly id: string;
  readonly level: GeoLevel;
  readonly name: string;
  readonly normalized: string;
  readonly countryCode: string;
  readonly region: AtlasRegion;
  readonly countryLabel: string;
  readonly flavor: string;
  readonly motif: ScenicMotif;
  readonly hotSpots: readonly CityHotSpot[];
  readonly coordinates: GeoCoordinates;
  readonly parentId?: string;
}

export const ATLAS_COUNTRIES: readonly AtlasCountryEntry[] = [
  { label: '中国', code: 'CN', flag: '🇨🇳', region: '中国大陆与港澳台', tagline: '锦绣山河 · 古都烟火与辽阔秘境', center: { lat: 33.5, lng: 106.5 }, motif: 'palace' },
  { label: '中国香港', code: 'HK', flag: '🇭🇰', region: '中国大陆与港澳台', tagline: '维港霓虹 · 天星小轮与太平山顶', center: { lat: 22.32, lng: 114.17 }, motif: 'skyline' },
  { label: '中国澳门', code: 'MO', flag: '🇲🇴', region: '中国大陆与港澳台', tagline: '大三巴牌坊 · 葡式彩巷与海湾璀璨', center: { lat: 22.2, lng: 113.54 }, motif: 'eiffel_river' },
  { label: '中国台湾', code: 'TW', flag: '🇨🇳', region: '中国大陆与港澳台', tagline: '山海环岛 · 夜市人情与九份山城', center: { lat: 24.1, lng: 121.1 }, motif: 'mountain_town' },
  { label: '日本', code: 'JP', flag: '🇯🇵', region: '东亚与东南亚', tagline: '富士樱雪 · 千年古寺与都市流光', center: { lat: 36.2, lng: 138.2 }, motif: 'fuji_sakura' },
  { label: '韩国', code: 'KR', flag: '🇰🇷', region: '东亚与东南亚', tagline: '汉江夜色 · 潮流街区与济州橘海', center: { lat: 36.4, lng: 127.6 }, motif: 'skyline' },
  { label: '泰国', code: 'TH', flag: '🇹🇭', region: '东亚与东南亚', tagline: '金顶佛寺 · 热带海岛与夜市烟火', center: { lat: 13.75, lng: 100.5 }, motif: 'tropical_bay' },
  { label: '新加坡', code: 'SG', flag: '🇸🇬', region: '东亚与东南亚', tagline: '花园狮城 · 滨海湾擎天树与南洋风味', center: { lat: 1.35, lng: 103.82 }, motif: 'skyline' },
  { label: '马来西亚', code: 'MY', flag: '🇲🇾', region: '东亚与东南亚', tagline: '双子塔星夜 · 仙本那玻璃海', center: { lat: 3.6, lng: 103.2 }, motif: 'tropical_bay' },
  { label: '印度尼西亚', code: 'ID', flag: '🇮🇩', region: '东亚与东南亚', tagline: '巴厘岛悬崖落日 · 火山与乌布梯田', center: { lat: -8.4, lng: 115.2 }, motif: 'tropical_bay' },
  { label: '马尔代夫', code: 'MV', flag: '🇲🇻', region: '东亚与东南亚', tagline: '印度洋珍珠 · 珊瑚泻湖与水上屋', center: { lat: 4.18, lng: 73.51 }, motif: 'tropical_bay' },
  { label: '法国', code: 'FR', flag: '🇫🇷', region: '欧洲', tagline: '塞纳暮色 · 卢浮艺术与蔚蓝海岸', center: { lat: 47.2, lng: 2.4 }, motif: 'eiffel_river' },
  { label: '英国', code: 'GB', flag: '🇬🇧', region: '欧洲', tagline: '泰晤士钟声 · 博物馆群与苏格兰高地', center: { lat: 53.2, lng: -1.6 }, motif: 'eiffel_river' },
  { label: '意大利', code: 'IT', flag: '🇮🇹', region: '欧洲', tagline: '永恒罗马 · 文艺复兴与水城贡多拉', center: { lat: 42.8, lng: 12.4 }, motif: 'aegean_dome' },
  { label: '瑞士', code: 'CH', flag: '🇨🇭', region: '欧洲', tagline: '阿尔卑斯雪峰 · 翡翠湖泊与冰川列车', center: { lat: 46.8, lng: 8.2 }, motif: 'alps_train' },
  { label: '冰岛', code: 'IS', flag: '🇮🇸', region: '欧洲', tagline: '世界尽头 · 舞动极光与冰川黑沙滩', center: { lat: 64.8, lng: -19.0 }, motif: 'aurora_ice' },
  { label: '西班牙', code: 'ES', flag: '🇪🇸', region: '欧洲', tagline: '高迪奇幻建筑 · 地中海艳阳与弗拉门戈', center: { lat: 40.4, lng: -2.2 }, motif: 'canyon_balloon' },
  { label: '希腊', code: 'GR', flag: '🇬🇷', region: '欧洲', tagline: '爱琴海落日 · 圣托里尼蓝顶白墙', center: { lat: 37.2, lng: 24.5 }, motif: 'aegean_dome' },
  { label: '美国', code: 'US', flag: '🇺🇸', region: '北美洲', tagline: '摩天都会 · 一号公路与国家公园旷野', center: { lat: 38.5, lng: -98.0 }, motif: 'skyline' },
  { label: '加拿大', code: 'CA', flag: '🇨🇦', region: '北美洲', tagline: '落基山翡翠冰湖 · 枫叶大道与海岸雪山', center: { lat: 51.0, lng: -116.0 }, motif: 'alps_train' },
  { label: '澳大利亚', code: 'AU', flag: '🇦🇺', region: '大洋洲', tagline: '歌剧院白帆 · 大堡礁与十二门徒海岸', center: { lat: -33.8, lng: 149.0 }, motif: 'harbor_sails' },
  { label: '新西兰', code: 'NZ', flag: '🇳🇿', region: '大洋洲', tagline: '中土世界 · 南阿尔卑斯星空与峡湾', center: { lat: -43.5, lng: 170.5 }, motif: 'snow_peak' },
  { label: '土耳其', code: 'TR', flag: '🇹🇷', region: '南美与中东非洲', tagline: '欧亚海峡 · 卡帕多奇亚漫天热气球', center: { lat: 39.2, lng: 32.8 }, motif: 'canyon_balloon' },
  { label: '埃及', code: 'EG', flag: '🇪🇬', region: '南美与中东非洲', tagline: '五千年金字塔 · 尼罗河风帆与红海', center: { lat: 28.5, lng: 31.2 }, motif: 'desert_pyramid' },
  { label: '阿联酋', code: 'AE', flag: '🇦🇪', region: '南美与中东非洲', tagline: '哈利法塔云端 · 黄金沙漠冲沙奇遇', center: { lat: 25.2, lng: 55.27 }, motif: 'desert_pyramid' },
  { label: '越南', code: 'VN', flag: '🇻🇳', region: '东亚与东南亚', tagline: '下龙湾海上峰林 · 会安古镇灯笼夜', center: { lat: 16.2, lng: 107.8 }, motif: 'water_town' },
  { label: '奥地利', code: 'AT', flag: '🇦🇹', region: '欧洲', tagline: '金色大厅乐章 · 哈尔施塔特仙境湖畔', center: { lat: 47.6, lng: 14.5 }, motif: 'alps_train' },
  { label: '捷克', code: 'CZ', flag: '🇨🇿', region: '欧洲', tagline: '布拉格查理大桥 · 百塔红顶童话城', center: { lat: 50.08, lng: 14.43 }, motif: 'eiffel_river' },
  { label: '荷兰', code: 'NL', flag: '🇳🇱', region: '欧洲', tagline: '阿姆斯特丹运河单车 · 风车郁金香花海', center: { lat: 52.37, lng: 4.9 }, motif: 'water_town' },
  { label: '德国', code: 'DE', flag: '🇩🇪', region: '欧洲', tagline: '新天鹅堡童话雪林 · 莱茵河谷古堡', center: { lat: 48.8, lng: 10.8 }, motif: 'alps_train' },
  { label: '挪威', code: 'NO', flag: '🇳🇴', region: '欧洲', tagline: '北极圈极光峡湾 · 罗弗敦红色渔屋', center: { lat: 68.5, lng: 16.5 }, motif: 'aurora_ice' },
  { label: '葡萄牙', code: 'PT', flag: '🇵🇹', region: '欧洲', tagline: '里斯本黄色有轨电车 · 罗卡角大西洋尽头', center: { lat: 38.72, lng: -9.14 }, motif: 'harbor_sails' },
  { label: '秘鲁', code: 'PE', flag: '🇵🇪', region: '南美与中东非洲', tagline: '云端失落印加古城 · 马丘比丘与彩虹山', center: { lat: -13.16, lng: -72.54 }, motif: 'mountain_town' },
  { label: '摩洛哥', code: 'MA', flag: '🇲🇦', region: '南美与中东非洲', tagline: '舍夫沙万蓝色迷城 · 撒哈拉星夜驼队', center: { lat: 31.8, lng: -6.5 }, motif: 'desert_pyramid' },
];

const FIXTURE_META: Record<string, Omit<AtlasMeta, 'id'>> = {
  'geo:cn-bj-city': {
    region: '中国大陆与港澳台',
    countryLabel: '中国',
    flavor: '红墙金瓦、胡同银杏与千年古都气象',
    motif: 'palace',
    hotSpots: [
      { name: '故宫博物院', tag: '世界遗产' },
      { name: '八达岭 / 慕田峪长城', tag: '必登地标' },
      { name: '北京环球影城', tag: '热门乐园' },
      { name: '颐和园与昆明湖', tag: '皇家园林' },
      { name: '天坛公园祈年殿', tag: '古建瑰宝' },
      { name: '什刹海与南锣鼓巷', tag: '胡同烟火' },
    ],
  },
  'geo:cn-sh-city': {
    region: '中国大陆与港澳台',
    countryLabel: '中国',
    flavor: '外滩江风、梧桐洋房与摩天不夜光影',
    motif: 'skyline',
    hotSpots: [
      { name: '外滩万国建筑群', tag: '经典夜景' },
      { name: '上海迪士尼度假区', tag: '童话烟花' },
      { name: '武康路与安福路街区', tag: '梧桐漫步' },
      { name: '陆家嘴东方明珠塔', tag: '摩天地标' },
      { name: '豫园与城隍庙', tag: '江南灯会' },
      { name: '南京路与静安寺', tag: '都市繁华' },
    ],
  },
  'geo:cn-gd-gz': {
    region: '中国大陆与港澳台',
    countryLabel: '中国',
    flavor: '骑楼早茶、珠江夜游与四季花城烟火',
    motif: 'skyline',
    hotSpots: [
      { name: '广州塔小蛮腰', tag: '城市地标' },
      { name: '长隆野生动物世界', tag: '热门乐园' },
      { name: '沙面岛与永庆坊', tag: '西关风情' },
      { name: '陈家祠岭南建筑', tag: '非遗古建' },
      { name: '珠江夜游与北京路', tag: '美食夜市' },
    ],
  },
  'geo:cn-gd-sz': {
    region: '中国大陆与港澳台',
    countryLabel: '中国',
    flavor: '深圳湾海风、山海栈道与先锋科技之城',
    motif: 'harbor_sails',
    hotSpots: [
      { name: '深圳湾公园与人才公园', tag: '海湾天际' },
      { name: '大梅沙与桔钓沙玻璃海', tag: '滨海度假' },
      { name: '世界之窗与欢乐港湾摩天轮', tag: '热门打卡' },
      { name: '南头古城与华侨城创意园', tag: '文艺街区' },
    ],
  },
  'geo:cn-sc-cd': {
    region: '中国大陆与港澳台',
    countryLabel: '中国',
    flavor: '竹影熊猫、人民公园盖碗茶与热辣巴适生活',
    motif: 'bamboo_panda',
    hotSpots: [
      { name: '成都大熊猫繁育研究基地', tag: '顶流国宝' },
      { name: '宽窄巷子与人民公园茶社', tag: '巴适慢享' },
      { name: '武侯祠与锦里古街', tag: '三国红墙' },
      { name: '春熙路太古里与IFS爬墙熊猫', tag: '潮流地标' },
      { name: '都江堰与青城山', tag: '山水世遗' },
    ],
  },
  'geo:cn-zj-hz': {
    region: '中国大陆与港澳台',
    countryLabel: '中国',
    flavor: '西湖烟雨、龙井茶山与诗画江南秋色',
    motif: 'water_town',
    hotSpots: [
      { name: '西湖断桥残雪与苏堤春晓', tag: '人间天堂' },
      { name: '灵隐寺与永福寺祈福', tag: '千年古刹' },
      { name: '雷峰塔夕照与三潭印月', tag: '西湖十景' },
      { name: '龙井村与九溪烟树徒步', tag: '茶山秘境' },
      { name: '西溪国家湿地公园', tag: '摇橹水乡' },
    ],
  },
  'geo:cn-hk': {
    region: '中国大陆与港澳台',
    countryLabel: '中国香港',
    flavor: '维港璀璨天际、天星小轮与太平山晚风',
    motif: 'skyline',
    hotSpots: [
      { name: '维多利亚港与天星小轮', tag: '世界夜景' },
      { name: '太平山顶缆车与凌霄阁', tag: '俯瞰全港' },
      { name: '香港迪士尼乐园', tag: '冰雪奇缘' },
      { name: '尖沙咀星光大道与K11', tag: '海滨漫步' },
      { name: '旺角油麻地与中环半山扶梯', tag: '港风电影' },
    ],
  },
  'geo:cn-tw-tp': {
    region: '中国大陆与港澳台',
    countryLabel: '中国台湾',
    flavor: '台北101暮色、九份山城灯笼与夜市人情',
    motif: 'mountain_town',
    hotSpots: [
      { name: '台北101观景台与象山落日', tag: '城市全景' },
      { name: '九份老街山城红灯笼', tag: '千与千寻感' },
      { name: '台北故宫博物院', tag: '国宝典藏' },
      { name: '士林夜市与饶河街夜市', tag: '宝岛美食' },
      { name: '淡水渔人码头夕阳', tag: '海风漫步' },
    ],
  },
};

const EXTRA_PLACES: readonly ExtraPlace[] = [
  // ==================== 中国热门旅行城市与秘境 ====================
  {
    id: 'geo:cn-cq-city', level: 'city', name: '重庆市', normalized: '重庆市 chongqing 洪崖洞 山城', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '8D 魔幻山城、两江索道与洪崖洞千层灯火', motif: 'mountain_town', coordinates: { lat: 29.563, lng: 106.5516 },
    hotSpots: [
      { name: '洪崖洞夜景吊脚楼', tag: '魔幻地标' },
      { name: '李子坝轻轨穿楼', tag: '奇观打卡' },
      { name: '解放碑与八一好吃街', tag: '火锅江湖' },
      { name: '长江索道与南山一棵树', tag: '两江晚风' },
      { name: '武隆天生三桥与仙女山', tag: '喀斯特世遗' },
    ],
  },
  {
    id: 'geo:cn-sn-xa', level: 'city', name: '西安市', normalized: '西安市 xian changan 长安 兵马俑', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '古城墙落日、盛唐不夜灯火与千年秦俑', motif: 'pagoda_lantern', coordinates: { lat: 34.3416, lng: 108.9398 },
    hotSpots: [
      { name: '秦始皇兵马俑博物馆', tag: '世界第八奇迹' },
      { name: '大唐不夜城与大雁塔', tag: '盛唐夜色' },
      { name: '西安明城墙骑行', tag: '古都落日' },
      { name: '陕西历史博物馆', tag: '国宝殿堂' },
      { name: '钟鼓楼与回民街洒金桥', tag: '碳水天堂' },
    ],
  },
  {
    id: 'geo:cn-js-nj', level: 'city', name: '南京市', normalized: '南京市 nanjing 金陵 夫子庙', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '钟山梧桐大道、秦淮灯影与六朝古韵', motif: 'palace', coordinates: { lat: 32.0603, lng: 118.7969 },
    hotSpots: [
      { name: '夫子庙秦淮河画舫夜游', tag: '十里秦淮' },
      { name: '钟山风景区美龄宫与明孝陵', tag: '梧桐秋色' },
      { name: '南京博物院', tag: '顶流大馆' },
      { name: '鸡鸣寺樱花大道与玄武湖', tag: '春日必打卡' },
    ],
  },
  {
    id: 'geo:cn-js-sz', level: 'city', name: '苏州市', normalized: '苏州市 suzhou 姑苏 园林 周庄', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '粉墙黛瓦、拙政园林与平江摇橹水巷', motif: 'water_town', coordinates: { lat: 31.299, lng: 120.5853 },
    hotSpots: [
      { name: '拙政园与狮子林', tag: '江南名园' },
      { name: '苏州博物馆（贝聿铭设计）', tag: '建筑美学' },
      { name: '平江路与山塘街夜游', tag: '水乡评弹' },
      { name: '周庄 / 同里古镇', tag: '小桥流水' },
    ],
  },
  {
    id: 'geo:cn-fj-xm', level: 'city', name: '厦门市', normalized: '厦门市 xiamen 鼓浪屿', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '鼓浪屿琴声、环岛路骑行与橘子海落日', motif: 'tropical_bay', coordinates: { lat: 24.4798, lng: 118.0894 },
    hotSpots: [
      { name: '鼓浪屿万国建筑与日光岩', tag: '琴岛世遗' },
      { name: '环岛路黄厝海滩日出', tag: '海风骑行' },
      { name: '厦门大学与南普陀寺', tag: '人文地标' },
      { name: '沙坡尾艺术西区与曾厝垵', tag: '文艺海湾' },
    ],
  },
  {
    id: 'geo:cn-sd-qd', level: 'city', name: '青岛市', normalized: '青岛市 qingdao 栈桥 崂山', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '红瓦绿树、碧海蓝天与小麦岛海风', motif: 'harbor_sails', coordinates: { lat: 36.0671, lng: 120.3826 },
    hotSpots: [
      { name: '栈桥喂海鸥与圣弥厄尔教堂', tag: '老城地标' },
      { name: '八大关与第二海水浴场', tag: '欧陆风情' },
      { name: '小麦岛公园草坪日落', tag: '绝美橘海' },
      { name: '崂山仰口山海奇观', tag: '海上名山' },
    ],
  },
  {
    id: 'geo:cn-yn-dl', level: 'city', name: '大理', normalized: '大理 dali 洱海 苍山 云南', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '苍山雪、洱海月与有风小院的松弛云朵', motif: 'snow_peak', coordinates: { lat: 25.6065, lng: 100.2676 },
    hotSpots: [
      { name: '洱海生态廊道磻溪S湾骑行', tag: '苍洱风光' },
      { name: '大理古城与崇圣寺三塔', tag: '风花雪月' },
      { name: '喜洲古镇金色麦田', tag: '田园诗意' },
      { name: '双廊古镇观苍山落日', tag: '亲水秘境' },
    ],
  },
  {
    id: 'geo:cn-yn-lj', level: 'city', name: '丽江', normalized: '丽江 lijiang 玉龙雪山 蓝月谷 云南', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '玉龙日照金山、蓝月谷翡翠水与古城流水', motif: 'snow_peak', coordinates: { lat: 26.8721, lng: 100.2299 },
    hotSpots: [
      { name: '玉龙雪山冰川公园与蓝月谷', tag: '日照金山' },
      { name: '丽江大研古城四方街', tag: '世界遗产' },
      { name: '束河古镇与白沙古镇仰望雪山', tag: '纳西古韵' },
      { name: '泸沽湖猪槽船晨雾', tag: '高原明珠' },
    ],
  },
  {
    id: 'geo:cn-yn-xgll', level: 'city', name: '香格里拉', normalized: '香格里拉 shangrila 独克宗 普达措 云南', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '离天堂最近的高原牧场、松赞林寺与梅里雪山', motif: 'snow_peak', coordinates: { lat: 27.8268, lng: 99.7065 },
    hotSpots: [
      { name: '噶丹·松赞林寺晨曦', tag: '小布达拉宫' },
      { name: '独克宗古城巨型转经筒', tag: '月光之城' },
      { name: '普达措国家公园属都湖', tag: '高原森林' },
      { name: '纳帕海依拉草原环湖路', tag: '水上公路' },
    ],
  },
  {
    id: 'geo:cn-yn-bn', level: 'city', name: '西双版纳', normalized: '西双版纳 xishuangbanna 星光夜市 云南', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '热带雨林孔雀、傣族竹楼与告庄璀璨星光夜市', motif: 'tropical_bay', coordinates: { lat: 22.0088, lng: 100.7972 },
    hotSpots: [
      { name: '告庄西双景星光夜市与大金塔', tag: '璀璨夜色' },
      { name: '中科院西双版纳热带植物园', tag: '王莲奇观' },
      { name: '曼听御花园与总佛寺', tag: '傣王御苑' },
      { name: '野象谷热带雨林栈道', tag: '雨林探秘' },
    ],
  },
  {
    id: 'geo:cn-xz-ls', level: 'city', name: '拉萨', normalized: '拉萨 lhasa 西藏 布达拉宫 纳木错', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '日光倾城、布达拉宫红白宫墙与雪域澄澈星河', motif: 'snow_peak', coordinates: { lat: 29.65, lng: 91.1 },
    hotSpots: [
      { name: '布达拉宫与药王山观景台', tag: '世界屋脊' },
      { name: '大昭寺与八廓街甜茶馆', tag: '信仰中心' },
      { name: '羊卓雍措高原蓝宝石圣湖', tag: '三大圣湖' },
      { name: '纳木措念青唐古拉雪山', tag: '天湖星夜' },
    ],
  },
  {
    id: 'geo:cn-gx-gl', level: 'city', name: '桂林', normalized: '桂林 guilin 阳朔 漓江 龙脊', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '漓江百里画廊、遇龙河竹筏与喀斯特烟雨峰林', motif: 'water_town', coordinates: { lat: 25.274, lng: 110.299 },
    hotSpots: [
      { name: '漓江兴坪二十元人民币背景', tag: '山水甲天下' },
      { name: '阳朔遇龙河人工竹筏漂流', tag: '画中游' },
      { name: '象鼻山与日月双塔夜游', tag: '城徽地标' },
      { name: '龙脊梯田云海日出', tag: '大地曲线' },
    ],
  },
  {
    id: 'geo:cn-hi-sy', level: 'city', name: '三亚', normalized: '三亚 sanya 海南 蜈支洲岛 亚龙湾', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '北纬十八度椰林白沙、玻璃海潜水与热带粉紫晚霞', motif: 'tropical_bay', coordinates: { lat: 18.2528, lng: 109.5119 },
    hotSpots: [
      { name: '蜈支洲岛玻璃海潜水', tag: '果冻海水' },
      { name: '亚龙湾热带天堂森林公园', tag: '山海全览' },
      { name: '椰梦长廊橘子海落日', tag: '二十里椰林' },
      { name: '南山海上观音与天涯海角', tag: '祈福胜地' },
    ],
  },
  {
    id: 'geo:cn-hl-hrb', level: 'city', name: '哈尔滨', normalized: '哈尔滨 harbin 冰雪大世界 中央大街', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '冰雪大世界琉璃城堡、圣索菲亚飞雪与中央大街面包石', motif: 'aurora_ice', coordinates: { lat: 45.8038, lng: 126.535 },
    hotSpots: [
      { name: '哈尔滨冰雪大世界', tag: '冬日顶流' },
      { name: '圣索菲亚大教堂雪景', tag: '拜占庭穹顶' },
      { name: '中央大街马迭尔冰棍与松花江', tag: '百年老街' },
      { name: '亚布力滑雪与雪乡童话木屋', tag: '林海雪原' },
    ],
  },
  {
    id: 'geo:cn-xj-yl', level: 'city', name: '新疆阿勒泰·伊犁', normalized: '新疆伊犁 阿勒泰 yili altay 喀纳斯 赛里木湖', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '赛里木湖最后一滴眼泪、禾木晨雾木屋与那拉提空中草原', motif: 'alps_train', coordinates: { lat: 43.9169, lng: 81.3242 },
    hotSpots: [
      { name: '赛里木湖环湖天鹅与蓝冰', tag: '大西洋最后一滴泪' },
      { name: '喀纳斯湖与禾木村图瓦木屋', tag: '神的自留地' },
      { name: '那拉提与喀拉峻空中草原', tag: '立体夏牧场' },
      { name: '独库公路一日看四季', tag: '最美景观道' },
    ],
  },
  {
    id: 'geo:cn-gs-dh', level: 'city', name: '敦煌', normalized: '敦煌 dunhuang 莫高窟 鸣沙山 月牙泉', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '莫高窟千年飞天壁画、鸣沙山驼铃与月牙泉大漠星空', motif: 'desert_pyramid', coordinates: { lat: 40.1421, lng: 94.6619 },
    hotSpots: [
      { name: '莫高窟千年石窟壁画', tag: '东方艺术宝库' },
      { name: '鸣沙山月牙泉万人星空演唱会', tag: '沙漠奇观' },
      { name: '阳关与玉门关遗址', tag: '丝路边塞诗' },
      { name: '雅丹魔鬼城大漠落日', tag: '风蚀地貌' },
    ],
  },
  {
    id: 'geo:cn-hn-zjj', level: 'city', name: '张家界', normalized: '张家界 zhangjiajie 天门山 阿凡达 湖南', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '三千奇峰悬浮云海、天门洞通天大道与湘西秘境', motif: 'mountain_town', coordinates: { lat: 29.1171, lng: 110.4792 },
    hotSpots: [
      { name: '张家界国家森林公园袁家界（阿凡达悬浮山）', tag: '世界自然遗产' },
      { name: '天门山国家森林公园999级天梯', tag: '云端奇观' },
      { name: '百龙天梯与金鞭溪峡谷', tag: '峰林画卷' },
      { name: '芙蓉镇瀑布古镇与凤凰古城', tag: '湘西夜色' },
    ],
  },
  {
    id: 'geo:cn-sc-jzg', level: 'city', name: '九寨沟·川西', normalized: '九寨沟 川西 jiuzhaigou 稻城亚丁 黄龙 四川', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '九寨归来不看水，彩林钙华海子与川西雪山草甸', motif: 'alps_train', coordinates: { lat: 33.26, lng: 103.9186 },
    hotSpots: [
      { name: '九寨沟五花海与诺日朗瀑布', tag: '童话水世界' },
      { name: '黄龙五彩钙华瑶池', tag: '人间瑶池' },
      { name: '四姑娘山双桥沟雪峰草甸', tag: '东方阿尔卑斯' },
      { name: '稻城亚丁牛奶海与五色海', tag: '水蓝色星球净土' },
    ],
  },
  {
    id: 'geo:cn-ah-hs', level: 'city', name: '黄山·宏村', normalized: '黄山 宏村 huangshan hongcun 徽州 安徽', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '奇松怪石云海日出，水墨宏村月沼马头墙', motif: 'water_town', coordinates: { lat: 30.1333, lng: 118.1667 },
    hotSpots: [
      { name: '黄山迎客松与光明顶云海日出', tag: '五岳归来不看山' },
      { name: '宏村月沼与南湖水墨徽派古村', tag: '画里乡村' },
      { name: '西递古村与塔川秋色', tag: '皖南红叶' },
    ],
  },
  {
    id: 'geo:cn-ha-ly', level: 'city', name: '洛阳市', normalized: '洛阳市 luoyang 龙门石窟 老君山 河南', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '龙门卢舍那千年微笑、老君山云顶金殿与神都牡丹', motif: 'pagoda_lantern', coordinates: { lat: 34.6197, lng: 112.454 },
    hotSpots: [
      { name: '龙门石窟夜游卢舍那大佛', tag: '石刻世遗' },
      { name: '老君山十里画屏与云顶金殿', tag: '远赴人间惊鸿宴' },
      { name: '洛邑古城与应天门灯光秀', tag: '神都汉服' },
      { name: '白马寺与洛阳古墓博物馆', tag: '千年古迹' },
    ],
  },
  {
    id: 'geo:cn-jx-jdz', level: 'city', name: '景德镇', normalized: '景德镇 jingdezhen 陶溪川 御窑 江西', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '千年窑火不熄、红砖御窑拱券与手艺人的周末市集', motif: 'palace', coordinates: { lat: 29.2688, lng: 117.1784 },
    hotSpots: [
      { name: '中国陶瓷博物馆（无语菩萨）', tag: '爆款馆藏' },
      { name: '御窑博物馆红砖光影', tag: '建筑出片' },
      { name: '陶溪川文创街区周末夜市', tag: '手作瓷器' },
      { name: '瑶里古镇与寒溪村茶山大地艺术', tag: '天青烟雨' },
    ],
  },
  {
    id: 'geo:cn-hb-wh', level: 'city', name: '武汉市', normalized: '武汉市 wuhan 黄鹤楼 东湖 湖北', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '黄鹤楼远眺万里长江、东湖樱雨与热干面过早江湖', motif: 'pagoda_lantern', coordinates: { lat: 30.5928, lng: 114.3055 },
    hotSpots: [
      { name: '黄鹤楼与武汉长江大桥落日', tag: '江城地标' },
      { name: '东湖磨山樱园与绿道骑行', tag: '城中大湖' },
      { name: '湖北省博物馆（越王勾践剑）', tag: '镇馆国宝' },
      { name: '粮道街过早与江汉路轮渡', tag: '江湖烟火' },
    ],
  },
  {
    id: 'geo:cn-hn-cs', level: 'city', name: '长沙市', normalized: '长沙市 changsha 橘子洲 岳麓山 湖南', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '橘子洲头湘江北去、岳麓爱晚亭红枫与不眠夜宵江湖', motif: 'mountain_town', coordinates: { lat: 28.2282, lng: 112.9388 },
    hotSpots: [
      { name: '橘子洲头青年毛泽东雕像', tag: '必打卡地标' },
      { name: '岳麓山爱晚亭与岳麓书院', tag: '千年学府' },
      { name: '湖南博物院（马王堆汉墓）', tag: '传奇国宝' },
      { name: '五一广场文和友与坡子街茶颜悦色', tag: '不夜美食' },
    ],
  },
  {
    id: 'geo:cn-mo', level: 'city', name: '中国澳门', normalized: '中国澳门 macau 大三巴 官也街', countryCode: 'MO', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国澳门', flavor: '大三巴晨光、彩色葡式碎石街与路环海风蛋挞香', motif: 'eiffel_river', coordinates: { lat: 22.1987, lng: 113.5439 },
    hotSpots: [
      { name: '大三巴牌坊与恋爱巷', tag: '世遗老城' },
      { name: '官也街葡挞与龙环葡韵薄荷绿小屋', tag: '美食街巷' },
      { name: '威尼斯人运河与伦敦人夜景', tag: '璀璨光影' },
      { name: '路环十月初五马路看海', tag: '静谧海岛' },
    ],
  },
  {
    id: 'geo:cn-nm-hlbe', level: 'city', name: '呼伦贝尔', normalized: '呼伦贝尔 hulunbuir 莫日格勒河 内蒙古 草原', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '莫日格勒河九曲蜿蜒、风吹草低与额尔古纳白桦秋色', motif: 'alps_train', coordinates: { lat: 49.2153, lng: 119.7589 },
    hotSpots: [
      { name: '莫日格勒河天下第一曲水', tag: '草原巅峰' },
      { name: '额尔古纳湿地与白桦林', tag: '金色秋景' },
      { name: '满洲里套娃广场与呼伦湖', tag: '边城童话' },
      { name: '黑山头策马追草原日落', tag: '篝火星空' },
    ],
  },

  // ==================== 东亚与东南亚热门目的地 ====================
  {
    id: 'geo:jp-tokyo', level: 'city', name: '东京', normalized: '东京 tokyo 日本 迪士尼 浅草寺 涩谷', countryCode: 'JP', region: '东亚与东南亚', countryLabel: '日本', flavor: '东京铁塔暖橘夜色、涩谷霓虹人潮与镰仓海边电车', motif: 'fuji_sakura', coordinates: { lat: 35.6762, lng: 139.6503 },
    hotSpots: [
      { name: '东京铁塔与六本木/Shibuya Sky夜景', tag: '城市天际' },
      { name: '东京迪士尼乐园 & 迪士尼海洋', tag: '梦幻乐园' },
      { name: '浅草寺雷门与晴空塔', tag: '江户风情' },
      { name: '秋叶原、银座与新宿歌舞伎町', tag: '次元与潮流' },
      { name: '上野公园樱花与东京国立博物馆', tag: '春日赏樱' },
    ],
  },
  {
    id: 'geo:jp-kyoto', level: 'city', name: '京都', normalized: '京都 kyoto 日本 清水寺 伏见稻荷 岚山', countryCode: 'JP', region: '东亚与东南亚', countryLabel: '日本', flavor: '伏见稻荷千本鸟居、鸭川纳凉黄昏与岚山红叶古刹', motif: 'fuji_sakura', coordinates: { lat: 35.0116, lng: 135.7681 },
    hotSpots: [
      { name: '伏见稻荷大社千本鸟居', tag: '朱红回廊' },
      { name: '清水寺舞台与二年坂三年坂石板街', tag: '古都世遗' },
      { name: '岚山竹林小径与嵯峨野观光小火车', tag: '红叶竹影' },
      { name: '金阁寺镜湖倒影与鸭川漫步', tag: '禅意庭园' },
    ],
  },
  {
    id: 'geo:jp-osaka', level: 'city', name: '大阪·奈良', normalized: '大阪 奈良 osaka nara 日本 环球影城 usj', countryCode: 'JP', region: '东亚与东南亚', countryLabel: '日本', flavor: '环球影城马里奥狂欢、道顿堀霓虹美食与奈良小鹿公园', motif: 'skyline', coordinates: { lat: 34.6937, lng: 135.5023 },
    hotSpots: [
      { name: '日本环球影城 USJ（超级任天堂世界）', tag: '必玩乐园' },
      { name: '道顿堀格力高广告牌与心斋桥', tag: '天下厨房' },
      { name: '大阪城天守阁赏樱', tag: '历史名城' },
      { name: '奈良公园喂小鹿与东大寺', tag: '治愈半日游' },
    ],
  },
  {
    id: 'geo:jp-fuji', level: 'city', name: '富士山·镰仓', normalized: '富士山 河口湖 镰仓 fuji kamakura 日本', countryCode: 'JP', region: '东亚与东南亚', countryLabel: '日本', flavor: '河口湖逆富士晨光、新仓山五重塔与灌篮高手镰仓海岸', motif: 'fuji_sakura', coordinates: { lat: 35.4988, lng: 138.7686 },
    hotSpots: [
      { name: '河口湖逆富士与新仓山浅间公园', tag: '明信片机位' },
      { name: '镰仓高校前江之电海边路口', tag: '青春圣地' },
      { name: '江之岛海景步道与箱根温泉', tag: '山海汤泉' },
    ],
  },
  {
    id: 'geo:jp-sapporo', level: 'city', name: '北海道·札幌小樽', normalized: '北海道 札幌 小樽 sapporo otaru hokkaido 日本', countryCode: 'JP', region: '东亚与东南亚', countryLabel: '日本', flavor: '小樽运河煤气灯粉雪、富良野薰衣草花田与白色恋人冬夜', motif: 'aurora_ice', coordinates: { lat: 43.0618, lng: 141.3545 },
    hotSpots: [
      { name: '小樽运河雪夜与八音盒堂（情书取景地）', tag: '冬日浪漫' },
      { name: '富良野四季彩之丘薰衣草花海', tag: '夏日花田' },
      { name: '札幌白色恋人公园与大通冰雪节', tag: '北国童话' },
      { name: '函馆山百万美元百万夜景', tag: '双湾奇景' },
    ],
  },
  {
    id: 'geo:kr-seoul', level: 'city', name: '首尔', normalized: '首尔 seoul 韩国 明洞 景福宫 汉江', countryCode: 'KR', region: '东亚与东南亚', countryLabel: '韩国', flavor: '汉江野餐晚风、景福宫北村韩屋与圣水洞潮流街巷', motif: 'skyline', coordinates: { lat: 37.5665, lng: 126.978 },
    hotSpots: [
      { name: '景福宫与北村韩屋村', tag: '古韵韩服' },
      { name: '南山首尔塔爱情锁与夜景', tag: '韩剧机位' },
      { name: '明洞、弘大与圣水洞咖啡街', tag: '潮流逛吃' },
      { name: '汝矣岛汉江公园日落野餐', tag: '都市松弛' },
    ],
  },
  {
    id: 'geo:kr-jeju', level: 'city', name: '济州岛', normalized: '济州岛 jeju 牛岛 城山日出峰 韩国', countryCode: 'KR', region: '东亚与东南亚', countryLabel: '韩国', flavor: '牛岛环海单车、涯月邑果冻海咖啡馆与火山草甸', motif: 'tropical_bay', coordinates: { lat: 33.4996, lng: 126.5312 },
    hotSpots: [
      { name: '城山日出峰与涉地可支海岸', tag: '火山世遗' },
      { name: '牛岛花生冰淇淋与环岛骑行', tag: '果冻蓝海' },
      { name: '涯月邑海景透明玻璃船与咖啡街', tag: '橘子海落日' },
    ],
  },
  {
    id: 'geo:th-bangkok', level: 'city', name: '曼谷', normalized: '曼谷 bangkok 大皇宫 郑王庙 泰国', countryCode: 'TH', region: '东亚与东南亚', countryLabel: '泰国', flavor: '湄南河郑王庙夕阳琉璃塔、水上集市与摩登天台夜风', motif: 'pagoda_lantern', coordinates: { lat: 13.7563, lng: 100.5018 },
    hotSpots: [
      { name: '大皇宫玉佛寺与卧佛寺', tag: '金碧辉煌' },
      { name: '郑王庙（黎明寺）湄南河日落', tag: '绝美机位' },
      { name: '乔德夜市与暹罗商圈', tag: '泰式美食' },
      { name: '丹嫩沙多水上市场与美功铁道市场', tag: '市井奇观' },
    ],
  },
  {
    id: 'geo:th-chiangmai', level: 'city', name: '清迈·普吉岛', normalized: '清迈 普吉岛 chiang mai phuket 泰国 海岛', countryCode: 'TH', region: '东亚与东南亚', countryLabel: '泰国', flavor: '清迈古城万人天灯、大象森林营与普吉皮皮岛碧绿泻湖', motif: 'tropical_bay', coordinates: { lat: 18.7883, lng: 98.9853 },
    hotSpots: [
      { name: '清迈古城塔佩门与素贴山双龙寺', tag: '泰北玫瑰' },
      { name: '清迈水灯节万人天灯星河', tag: '一生必看' },
      { name: '普吉岛皮皮岛与斯米兰群岛浮潜', tag: '热带海岛' },
    ],
  },
  {
    id: 'geo:sg-singapore', level: 'city', name: '新加坡', normalized: '新加坡 singapore 滨海湾 圣淘沙 樟宜', countryCode: 'SG', region: '东亚与东南亚', countryLabel: '新加坡', flavor: '星耀樟宜雨漩涡、滨海湾花园阿凡达擎天树与圣淘沙海风', motif: 'skyline', coordinates: { lat: 1.3521, lng: 103.8198 },
    hotSpots: [
      { name: '滨海湾花园超级树灯光秀与金沙空中花园', tag: '未来花园' },
      { name: '鱼尾狮公园与克拉码头夜色', tag: '狮城名片' },
      { name: '圣淘沙岛与新加坡环球影城', tag: '海岛乐园' },
      { name: '星耀樟宜室内森林瀑布与牛车水', tag: '奇幻地标' },
    ],
  },
  {
    id: 'geo:my-kl', level: 'city', name: '吉隆坡·仙本那', normalized: '吉隆坡 仙本那 kuala lumpur semporna 马来西亚', countryCode: 'MY', region: '东亚与东南亚', countryLabel: '马来西亚', flavor: '双子塔银光穿云、槟城壁画街巷与仙本那悬浮玻璃海', motif: 'tropical_bay', coordinates: { lat: 3.139, lng: 101.6869 },
    hotSpots: [
      { name: '吉隆坡国油双峰塔夜景', tag: '城市地标' },
      { name: '仙本那卡帕莱水屋与诗巴丹潜水', tag: '透明玻璃海' },
      { name: '马六甲红屋与槟城乔治市壁画街', tag: '南洋世遗' },
    ],
  },
  {
    id: 'geo:id-bali', level: 'city', name: '巴厘岛', normalized: '巴厘岛 bali 佩妮达岛 乌布 印尼', countryCode: 'ID', region: '东亚与东南亚', countryLabel: '印度尼西亚', flavor: '佩妮达岛精灵坠崖、乌布雨林秋千与金巴兰海滩烛光落日', motif: 'tropical_bay', coordinates: { lat: -8.4095, lng: 115.1889 },
    hotSpots: [
      { name: '佩妮达岛精灵坠崖（Kelingking）', tag: '世界级海崖' },
      { name: '乌布德格拉朗梯田与丛林秋千', tag: '热带绿野' },
      { name: '海神庙与乌鲁瓦图情人崖日落', tag: '印度洋奇观' },
    ],
  },
  {
    id: 'geo:mv-male', level: 'city', name: '马尔代夫', normalized: '马尔代夫 maldives 马累 水屋 海岛', countryCode: 'MV', region: '东亚与东南亚', countryLabel: '马尔代夫', flavor: '一岛一酒店珊瑚泻湖、拖尾沙滩与夜光海浪', motif: 'tropical_bay', coordinates: { lat: 4.1755, lng: 73.5093 },
    hotSpots: [
      { name: '珊瑚环礁水上别墅与拖尾白沙滩', tag: '海岛天花板' },
      { name: '鲸鲨海龟同游浮潜与蓝眼泪夜海', tag: '印度洋秘境' },
    ],
  },

  // ==================== 欧洲殿堂目的地 ====================
  {
    id: 'geo:fr-paris', level: 'city', name: '巴黎', normalized: '巴黎 paris 埃菲尔铁塔 卢浮宫 法国', countryCode: 'FR', region: '欧洲', countryLabel: '法国', flavor: '埃菲尔整点闪灯、卢浮宫胜利女神与塞纳河左岸咖啡香', motif: 'eiffel_river', coordinates: { lat: 48.8566, lng: 2.3522 },
    hotSpots: [
      { name: '埃菲尔铁塔战神广场整点闪灯', tag: '浪漫之巅' },
      { name: '卢浮宫博物馆与奥赛美术馆', tag: '艺术圣殿' },
      { name: '塞纳河游船、巴黎圣母院与凯旋门', tag: '流动的盛宴' },
      { name: '凡尔赛宫镜厅与蒙马特高地圣心堂', tag: '皇室辉煌' },
    ],
  },
  {
    id: 'geo:gb-london', level: 'city', name: '伦敦·爱丁堡', normalized: '伦敦 爱丁堡 london edinburgh 大本钟 大英博物馆 英国', countryCode: 'GB', region: '欧洲', countryLabel: '英国', flavor: '大本钟泰晤士河暮色、世界级博物馆群与苏格兰城堡风笛', motif: 'eiffel_river', coordinates: { lat: 51.5074, lng: -0.1278 },
    hotSpots: [
      { name: '大本钟、伦敦眼与塔桥泰晤士河岸', tag: '英伦地标' },
      { name: '大英博物馆与国家美术馆', tag: '文明馆藏' },
      { name: '国王十字车站 9¾ 站台与西区音乐剧', tag: '魔法与舞台' },
      { name: '爱丁堡城堡与卡尔顿山日落', tag: '中世纪山城' },
    ],
  },
  {
    id: 'geo:it-rome', level: 'city', name: '罗马', normalized: '罗马 rome 斗兽场 许愿池 意大利', countryCode: 'IT', region: '欧洲', countryLabel: '意大利', flavor: '古罗马斗兽场夕阳余晖、特莱维许愿池与街头意式冰淇淋', motif: 'palace', coordinates: { lat: 41.9028, lng: 12.4964 },
    hotSpots: [
      { name: '古罗马斗兽场与君士坦丁凯旋门', tag: '永恒之城' },
      { name: '特莱维喷泉（许愿池）与西班牙广场', tag: '罗马假日' },
      { name: '万神殿穹顶天光与梵蒂冈博物馆', tag: '旷世杰作' },
    ],
  },
  {
    id: 'geo:it-florence', level: 'city', name: '佛罗伦萨·威尼斯', normalized: '佛罗伦萨 威尼斯 florence venice 翡冷翠 意大利', countryCode: 'IT', region: '欧洲', countryLabel: '意大利', flavor: '圣母百花大教堂橘红穹顶、阿诺河落日与威尼斯贡多拉水巷', motif: 'aegean_dome', coordinates: { lat: 43.7696, lng: 11.2558 },
    hotSpots: [
      { name: '圣母百花大教堂与米开朗基罗广场日落', tag: '翡冷翠全景' },
      { name: '乌菲兹美术馆文艺复兴真迹', tag: '艺术朝圣' },
      { name: '威尼斯圣马可广场与贡多拉叹息桥', tag: '水上迷城' },
    ],
  },
  {
    id: 'geo:ch-interlaken', level: 'city', name: '瑞士·因特拉肯少女峰', normalized: '瑞士 因特拉肯 少女峰 卢塞恩 interlaken switzerland', countryCode: 'CH', region: '欧洲', countryLabel: '瑞士', flavor: '少女峰欧洲屋脊冰雪、格林德瓦梦幻山坡与金色山口全景列车', motif: 'alps_train', coordinates: { lat: 46.6863, lng: 7.8632 },
    hotSpots: [
      { name: '少女峰齿轮火车登顶欧洲之巅', tag: '阿尔卑斯冠冕' },
      { name: '格林德瓦梦幻山坡木屋草甸', tag: '童话仙境' },
      { name: '布里恩茨翡翠湖游船与龙疆小镇', tag: '韩剧取景地' },
      { name: '采尔马特马特洪峰日出倒影', tag: '三角雪峰' },
    ],
  },
  {
    id: 'geo:is-reykjavik', level: 'city', name: '冰岛·雷克雅未克', normalized: '冰岛 雷克雅未克 reykjavik iceland 极光 蓝湖 黑沙滩', countryCode: 'IS', region: '欧洲', countryLabel: '冰岛', flavor: '外星黑沙滩玄武岩、杰古沙龙钻石冰河湖与漫天绿极光', motif: 'aurora_ice', coordinates: { lat: 64.1466, lng: -21.9426 },
    hotSpots: [
      { name: '蓝湖地热温泉与哈尔滨格林姆大教堂', tag: '冰火交融' },
      { name: '维克黑沙滩与塞里雅兰水帘瀑布', tag: '世界尽头' },
      { name: '杰古沙龙冰河湖钻石冰沙滩', tag: '千年蓝冰' },
      { name: '草帽山北极圈欧若拉极光守望', tag: '终极心愿' },
    ],
  },
  {
    id: 'geo:es-barcelona', level: 'city', name: '巴塞罗那', normalized: '巴塞罗那 barcelona 圣家堂 西班牙', countryCode: 'ES', region: '欧洲', countryLabel: '西班牙', flavor: '圣家堂森林彩窗神迹、巴特罗之家曲线与地中海阳光沙滩', motif: 'canyon_balloon', coordinates: { lat: 41.3874, lng: 2.1686 },
    hotSpots: [
      { name: '高迪圣家堂彩绘玻璃光影', tag: '建筑神迹' },
      { name: '巴特罗之家、米拉之家与桂尔公园', tag: '奇幻曲线' },
      { name: '巴塞罗那塔海滩与诺坎普球场', tag: '热情地中海' },
    ],
  },
  {
    id: 'geo:gr-santorini', level: 'city', name: '希腊·圣托里尼', normalized: '圣托里尼 雅典 santorini greece 希腊 爱琴海', countryCode: 'GR', region: '欧洲', countryLabel: '希腊', flavor: '伊亚小镇悬崖蓝顶白墙、爱琴海世界最美落日与雅典卫城', motif: 'aegean_dome', coordinates: { lat: 36.3932, lng: 25.4615 },
    hotSpots: [
      { name: '伊亚小镇（Oia）蓝顶教堂爱琴海落日', tag: '世界最美夕阳' },
      { name: '费拉悬崖海景步道与火山黑红沙滩', tag: '纯净蓝白' },
      { name: '雅典卫城帕特农神庙', tag: '西方文明摇篮' },
    ],
  },

  // ==================== 美洲、大洋洲、中东非洲 ====================
  {
    id: 'geo:us-nyc', level: 'city', name: '纽约', normalized: '纽约 new york nyc 曼哈顿 自由女神 美国', countryCode: 'US', region: '北美洲', countryLabel: '美国', flavor: '帝国大厦俯瞰曼哈顿星海、中央公园四季与百老汇不眠夜', motif: 'skyline', coordinates: { lat: 40.7128, lng: -74.006 },
    hotSpots: [
      { name: '自由女神像与布鲁克林大桥', tag: '世界都会' },
      { name: '中央公园、大都会艺术博物馆与MoMA', tag: '馆藏巅峰' },
      { name: '时代广场、百老汇音乐剧与帝国大厦夜景', tag: '璀璨不夜城' },
    ],
  },
  {
    id: 'geo:us-la', level: 'city', name: '洛杉矶·旧金山', normalized: '洛杉矶 旧金山 los angeles san francisco 好莱坞 金门大桥 美国', countryCode: 'US', region: '北美洲', countryLabel: '美国', flavor: '金门大桥晨雾、加州一号公路海浪与格里菲斯爱乐之城紫霞', motif: 'harbor_sails', coordinates: { lat: 34.0522, lng: -118.2437 },
    hotSpots: [
      { name: '好莱坞环球影城与星光大道', tag: '电影梦工厂' },
      { name: '格里菲斯天文台俯瞰洛城紫霞', tag: '爱乐之城同款' },
      { name: '旧金山金门大桥与加州一号公路', tag: '自驾圣地' },
    ],
  },
  {
    id: 'geo:ca-banff', level: 'city', name: '班夫·温哥华', normalized: '班夫 温哥华 banff vancouver 露易丝湖 加拿大', countryCode: 'CA', region: '北美洲', countryLabel: '加拿大', flavor: '落基山梦莲湖与露易丝湖冰川绿松石水色、史丹利海湾雪峰', motif: 'alps_train', coordinates: { lat: 51.1784, lng: -115.5708 },
    hotSpots: [
      { name: '班夫露易丝湖与梦莲湖冰川倒影', tag: '落基山明珠' },
      { name: '冰原大道哥伦比亚大冰原', tag: '旷野史诗' },
      { name: '温哥华史丹利公园海堤骑行', tag: '山海宜居' },
    ],
  },
  {
    id: 'geo:au-sydney', level: 'city', name: '悉尼·墨尔本', normalized: '悉尼 墨尔本 sydney melbourne 歌剧院 大洋路 澳大利亚', countryCode: 'AU', region: '大洋洲', countryLabel: '澳大利亚', flavor: '悉尼歌剧院白帆映港湾大桥、邦迪冲浪海滩与大洋路十二门徒', motif: 'harbor_sails', coordinates: { lat: -33.8688, lng: 151.2093 },
    hotSpots: [
      { name: '悉尼歌剧院与海港大桥日落游船', tag: '南半球地标' },
      { name: '邦迪海滩冰山泳池与海崖步道', tag: '冲浪天堂' },
      { name: '墨尔本大洋路十二门徒岩', tag: '壮阔海岸线' },
    ],
  },
  {
    id: 'geo:nz-queenstown', level: 'city', name: '皇后镇·奥克兰', normalized: '皇后镇 奥克兰 queenstown 新西兰 指环王 特卡波', countryCode: 'NZ', region: '大洋洲', countryLabel: '新西兰', flavor: '瓦卡蒂普雪山湖泊、特卡波鲁冰花暗夜星空与霍比屯童话洞穴', motif: 'snow_peak', coordinates: { lat: -45.0312, lng: 168.6626 },
    hotSpots: [
      { name: '皇后镇天空缆车俯瞰瓦卡蒂普湖与跳伞', tag: '冒险之都' },
      { name: '特卡波湖牧羊人教堂银河与鲁冰花', tag: '暗夜星空保护区' },
      { name: '米尔福德峡湾与霍比屯电影外景地', tag: '中土仙境' },
    ],
  },
  {
    id: 'geo:tr-istanbul', level: 'city', name: '伊斯坦布尔·卡帕多奇亚', normalized: '伊斯坦布尔 卡帕多奇亚 istanbul cappadocia 热气球 土耳其', countryCode: 'TR', region: '南美与中东非洲', countryLabel: '土耳其', flavor: '横跨欧亚海峡的蓝色清真寺夕阳，与卡帕多奇亚破晓百只热气球', motif: 'canyon_balloon', coordinates: { lat: 41.0082, lng: 28.9784 },
    hotSpots: [
      { name: '卡帕多奇亚日出百只热气球升空', tag: '梦幻奇景' },
      { name: '圣索菲亚大教堂与蓝色清真寺', tag: '千年帝国' },
      { name: '博斯普鲁斯海峡欧亚落日渡轮', tag: '一城跨两洲' },
    ],
  },
  {
    id: 'geo:eg-cairo', level: 'city', name: '开罗·卢克索', normalized: '开罗 卢克索 cairo luxor 金字塔 尼罗河 埃及', countryCode: 'EG', region: '南美与中东非洲', countryLabel: '埃及', flavor: '吉萨金字塔与狮身人面像凝望五千年，尼罗河三角帆船迎落日', motif: 'desert_pyramid', coordinates: { lat: 30.0444, lng: 31.2357 },
    hotSpots: [
      { name: '吉萨金字塔群与狮身人面像', tag: '古代世界奇迹' },
      { name: '大埃及博物馆（图坦卡蒙黄金面具）', tag: '旷世馆藏' },
      { name: '卢克索神庙、帝王谷与尼罗河帆船', tag: '法老史诗' },
    ],
  },
  {
    id: 'geo:ae-dubai', level: 'city', name: '迪拜·阿布扎比', normalized: '迪拜 阿布扎比 dubai 哈利法塔 阿联酋', countryCode: 'AE', region: '南美与中东非洲', countryLabel: '阿联酋', flavor: '哈利法塔云端音乐喷泉、棕榈岛奇迹与谢赫扎耶德纯白清真寺', motif: 'desert_pyramid', coordinates: { lat: 25.2048, lng: 55.2708 },
    hotSpots: [
      { name: '哈利法塔登顶与迪拜音乐喷泉', tag: '世界最高楼' },
      { name: '朱美拉棕榈岛与未来博物馆', tag: '科幻奇迹' },
      { name: '阿布扎比谢赫扎耶德纯白大清真寺', tag: '一千零一夜' },
    ],
  },
  // ==================== 补充热门宝藏城市与世界遗产（满配 85+ 坐标） ====================
  {
    id: 'geo:cn-sd-wh', level: 'city', name: '威海', normalized: '威海 weihai 火炬八街 猫头山 刘公岛 山东', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '火炬八街尽头是蔚蓝大海，猫头山环海路与布鲁威斯沉船雪浪', motif: 'harbor_sails', coordinates: { lat: 37.5131, lng: 122.1204 },
    hotSpots: [
      { name: '火炬八街通往大海的坡道', tag: '漫画海街' },
      { name: '猫头山环海公路观景台', tag: '山海自驾' },
      { name: '那香海布鲁威斯号搁浅巨轮', tag: '电影感海浪' },
      { name: '刘公岛与半月湾日出', tag: '北纬37度海' },
    ],
  },
  {
    id: 'geo:cn-fj-qz', level: 'city', name: '泉州', normalized: '泉州 quanzhou 蟳埔簪花 西街 开元寺 福建', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '半城烟火半城仙，西街红砖古厝双塔与蟳埔女簪花围', motif: 'pagoda_lantern', coordinates: { lat: 24.8741, lng: 118.6757 },
    hotSpots: [
      { name: '开元寺东西塔与西街天台落日', tag: '世遗刺桐城' },
      { name: '蟳埔村渔女簪花围体验', tag: '非遗浪漫' },
      { name: '关岳庙烟火与洛伽寺海上佛国', tag: '海天一色' },
    ],
  },
  {
    id: 'geo:cn-jl-yj', level: 'city', name: '延吉·长白山', normalized: '延吉 长白山 yanji changbaishan 天池 吉林', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '长白山天池蔚蓝神迹、雾凇漂流与延边弹幕墙热气美食', motif: 'snow_peak', coordinates: { lat: 42.8912, lng: 129.5089 },
    hotSpots: [
      { name: '长白山天池与绿渊潭瀑布', tag: '雪域圣境' },
      { name: '延吉网红弹幕墙与水上市场早市', tag: '美食边城' },
      { name: '魔界雾凇漂流与朝鲜族民俗园', tag: '冬日童话' },
    ],
  },
  {
    id: 'geo:cn-gz-gy', level: 'city', name: '贵阳·黄果树·千户苗寨', normalized: '贵阳 黄果树 荔波 苗寨 guiyang 贵州', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '黄果树飞瀑雷鸣、荔波小七孔绿宝石与西江千户苗寨万家灯火', motif: 'mountain_town', coordinates: { lat: 26.647, lng: 106.6302 },
    hotSpots: [
      { name: '黄果树大瀑布水帘洞奇观', tag: '亚洲第一瀑' },
      { name: '荔波小七孔翡翠古桥卧龙潭', tag: '地球绿宝石' },
      { name: '西江千户苗寨夜景与梵净山金顶', tag: '云端秘境' },
    ],
  },
  {
    id: 'geo:cn-zj-sx', level: 'city', name: '绍兴', normalized: '绍兴 shaoxing 鲁迅故里 乌篷船 安昌古镇 浙江', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '百草园到三味书屋、乌篷船摇过石桥与黄酒飘香的水乡慢时光', motif: 'water_town', coordinates: { lat: 30.0003, lng: 120.5853 },
    hotSpots: [
      { name: '鲁迅故里（百草园与三味书屋）', tag: '课本记忆' },
      { name: '书圣故里墨池与八字桥乌篷船', tag: '原汁江南' },
      { name: '东湖崖壁奇石与兰亭曲水流觞', tag: '风雅名城' },
    ],
  },
  {
    id: 'geo:cn-js-yz', level: 'city', name: '扬州', normalized: '扬州 yangzhou 瘦西湖 个园 东关街 江苏', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '烟花三月下扬州，瘦西湖二十四桥明月与皮包水早茶', motif: 'water_town', coordinates: { lat: 32.3942, lng: 119.4129 },
    hotSpots: [
      { name: '瘦西湖五亭桥与二十四桥', tag: '诗画园林' },
      { name: '中国大运河博物馆与东关街', tag: '顶流展馆' },
      { name: '个园四季假山与何园晚清建筑', tag: '园林瑰宝' },
    ],
  },
  {
    id: 'geo:cn-ln-sy', level: 'city', name: '沈阳', normalized: '沈阳 shenyang 沈阳故宫 中街 小河沿 辽宁', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '沈阳故宫红墙白雪、张学良旧居银杏与热气腾腾的东北早市洗浴江湖', motif: 'palace', coordinates: { lat: 41.8057, lng: 123.4315 },
    hotSpots: [
      { name: '沈阳故宫红墙大政殿雪景', tag: '世界遗产' },
      { name: '张学良旧居与中街步行街', tag: '民国风云' },
      { name: '小河沿早市与西塔美食街', tag: '烟火早市' },
    ],
  },
  {
    id: 'geo:cn-gx-bh', level: 'city', name: '北海·涠洲岛', normalized: '北海 涠洲岛 beihai weizhoudao 广西 银滩', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '涠洲岛火山岩鳄鱼山海浪、五彩滩日出与暮崖橘红晚霞', motif: 'tropical_bay', coordinates: { lat: 21.4811, lng: 109.1199 },
    hotSpots: [
      { name: '涠洲岛鳄鱼山火山地质公园与滴水丹屏', tag: '火山海岛' },
      { name: '北海银滩十里白沙与侨港风情街', tag: '糖水夜市' },
      { name: '涠洲岛斜阳出海追布氏鲸', tag: '鲸喜奇遇' },
    ],
  },
  {
    id: 'geo:cn-sx-ty', level: 'city', name: '太原·平遥·大同', normalized: '太原 平遥 大同 云冈石窟 晋祠 山西 taiyuan datong', countryCode: 'CN', parentId: 'geo:cn', region: '中国大陆与港澳台', countryLabel: '中国', flavor: '地上文物看山西，云冈大佛千年凝望、悬空寺奇险与平遥票号灯火', motif: 'pagoda_lantern', coordinates: { lat: 37.8706, lng: 112.5489 },
    hotSpots: [
      { name: '大同云冈石窟与恒山悬空寺', tag: '北魏神迹' },
      { name: '平遥古城明清街市与应县木塔', tag: '千年古建' },
      { name: '太原晋祠难老泉与山西博物院', tag: '三晋瑰宝' },
    ],
  },
  {
    id: 'geo:jp-okinawa', level: 'city', name: '冲绳', normalized: '冲绳 okinawa 美丽海水族馆 万座毛 日本', countryCode: 'JP', region: '东亚与东南亚', countryLabel: '日本', flavor: '冲绳美丽海黑潮鲸鲨巨幕、万座毛象鼻海崖与宫古蓝果冻海', motif: 'tropical_bay', coordinates: { lat: 26.2124, lng: 127.6809 },
    hotSpots: [
      { name: '冲绳美丽海水族馆黑潮之海鲸鲨', tag: '深海震撼' },
      { name: '万座毛珊瑚海崖与古宇利跨海大桥', tag: '果冻海自驾' },
      { name: '那霸国际通与美国村海滨落日', tag: '海岛慢活' },
    ],
  },
  {
    id: 'geo:kr-busan', level: 'city', name: '釜山', normalized: '釜山 busan 海云台 胶囊小火车 甘川 韩国', countryCode: 'KR', region: '东亚与东南亚', countryLabel: '韩国', flavor: '海云台沿海彩色胶囊小火车、甘川文化村童话山坡与广安大桥夜海', motif: 'harbor_sails', coordinates: { lat: 35.1796, lng: 129.0756 },
    hotSpots: [
      { name: '海云台蓝线公园海岸胶囊小火车', tag: '爆款海景' },
      { name: '甘川文化村小王子彩绘阶梯', tag: '山海童话' },
      { name: '广安里海水浴场与札嘎其海鲜市场', tag: '港城夜风' },
    ],
  },
  {
    id: 'geo:vn-halong', level: 'city', name: '河内·下龙湾·会安', normalized: '河内 下龙湾 会安 岘港 vietnam halong hoi an 越南', countryCode: 'VN', region: '东亚与东南亚', countryLabel: '越南', flavor: '下龙湾千座海上喀斯特峰林游船，与会安古镇秋盆河满城水灯', motif: 'water_town', coordinates: { lat: 20.9101, lng: 107.1839 },
    hotSpots: [
      { name: '下龙湾海上桂林过夜游船', tag: '世界自然遗产' },
      { name: '会安古镇灯笼夜市与日本廊桥', tag: '南洋古韵' },
      { name: '河内三十六行街火车咖啡街', tag: '市井奇景' },
    ],
  },
  {
    id: 'geo:at-vienna', level: 'city', name: '维也纳·哈尔施塔特', normalized: '维也纳 哈尔施塔特 萨尔茨堡 vienna hallstatt 奥地利', countryCode: 'AT', region: '欧洲', countryLabel: '奥地利', flavor: '美泉宫与金色大厅古典乐章，哈尔施塔特雪山湖畔尖顶木屋晨雾', motif: 'alps_train', coordinates: { lat: 48.2082, lng: 16.3738 },
    hotSpots: [
      { name: '哈尔施塔特湖畔明信片观景台', tag: '世界最美小镇' },
      { name: '维也纳美泉宫与金色大厅音乐会', tag: '音乐之都' },
      { name: '萨尔茨堡城堡与莫扎特故居', tag: '音乐之声' },
    ],
  },
  {
    id: 'geo:cz-prague', level: 'city', name: '布拉格', normalized: '布拉格 prague 查理大桥 天文钟 捷克', countryCode: 'CZ', region: '欧洲', countryLabel: '捷克', flavor: '伏尔塔瓦河查理大桥晨雾、老城广场天文钟报时与千塔红屋顶黄昏', motif: 'eiffel_river', coordinates: { lat: 50.0755, lng: 14.4378 },
    hotSpots: [
      { name: '查理大桥晨曦雕像与伏尔塔瓦河天鹅', tag: '波西米亚浪漫' },
      { name: '布拉格老城广场天文钟与泰恩教堂', tag: '中世纪童话' },
      { name: '布拉格城堡俯瞰全城红屋顶', tag: '百塔之城' },
    ],
  },
  {
    id: 'geo:nl-amsterdam', level: 'city', name: '阿姆斯特丹', normalized: '阿姆斯特丹 amsterdam 梵高 风车村 郁金香 荷兰', countryCode: 'NL', region: '欧洲', countryLabel: '荷兰', flavor: '扇形运河带窄房子倒影、梵高真迹向日葵与桑斯安斯绿色风车村', motif: 'water_town', coordinates: { lat: 52.3676, lng: 4.9041 },
    hotSpots: [
      { name: '梵高美术馆与荷兰国立博物馆', tag: '艺术殿堂' },
      { name: '阿姆斯特丹运河游船与桑斯安斯风车村', tag: '北方威尼斯' },
      { name: '库肯霍夫春日百万株郁金香花园', tag: '花海盛宴' },
    ],
  },
  {
    id: 'geo:de-munich', level: 'city', name: '慕尼黑·新天鹅堡', normalized: '慕尼黑 新天鹅堡 国王湖 munich neuschwanstein 德国', countryCode: 'DE', region: '欧洲', countryLabel: '德国', flavor: '迪士尼城堡原型新天鹅堡伫立阿尔卑斯秋林，国王湖翡翠静水回音', motif: 'alps_train', coordinates: { lat: 48.1351, lng: 11.582 },
    hotSpots: [
      { name: '新天鹅堡玛丽安桥绝美远眺', tag: '童话城堡原型' },
      { name: '贝希特斯加登国王湖与洋葱顶教堂', tag: '翡翠冰川湖' },
      { name: '慕尼黑玛利亚广场市政厅钟琴', tag: '巴伐利亚风情' },
    ],
  },
  {
    id: 'geo:no-tromso', level: 'city', name: '特罗姆瑟·罗弗敦', normalized: '特罗姆瑟 罗弗敦 挪威峡湾 tromso lofoten 极光 挪威', countryCode: 'NO', region: '欧洲', countryLabel: '挪威', flavor: '北极之门山顶缆车俯瞰峡湾灯火与绿极光，罗弗敦雪峰红木渔屋', motif: 'aurora_ice', coordinates: { lat: 69.6492, lng: 18.9553 },
    hotSpots: [
      { name: '特罗姆瑟山顶缆车俯瞰北极圈极光', tag: '北极之门' },
      { name: '罗弗敦群岛雷讷渔村雪峰红屋', tag: '仙境群岛' },
      { name: '松恩峡湾与盖朗厄尔峡湾高山火车', tag: '峡湾世遗' },
    ],
  },
  {
    id: 'geo:pt-lisbon', level: 'city', name: '里斯本·波尔图', normalized: '里斯本 波尔图 罗卡角 lisbon porto 葡萄牙', countryCode: 'PT', region: '欧洲', countryLabel: '葡萄牙', flavor: '28路黄色老电车穿过阿尔法玛斜坡，罗卡角陆止于此海始于斯', motif: 'harbor_sails', coordinates: { lat: 38.7223, lng: -9.1393 },
    hotSpots: [
      { name: '里斯本28路复古电车与贝伦塔蛋挞', tag: '大航海起点' },
      { name: '辛特拉佩纳宫与罗卡角大陆最西端', tag: '陆止于此' },
      { name: '波尔图路易一世铁桥与莱罗书店', tag: '杜罗河落日' },
    ],
  },
  {
    id: 'geo:pe-cusco', level: 'city', name: '马丘比丘·库斯科', normalized: '马丘比丘 库斯科 machu picchu cusco 秘鲁 印加', countryCode: 'PE', region: '南美与中东非洲', countryLabel: '秘鲁', flavor: '安第斯云雾散开后显露的天空印加王城，与羊驼漫步的彩虹山脉', motif: 'mountain_town', coordinates: { lat: -13.1631, lng: -72.545 },
    hotSpots: [
      { name: '马丘比丘云端印加遗迹日出', tag: '世界新七大奇迹' },
      { name: '库斯科古城武器广场与圣谷', tag: '印加古都' },
      { name: '安第斯维尼昆卡彩虹山徒步', tag: '大地调色盘' },
    ],
  },
  {
    id: 'geo:ma-marrakech', level: 'city', name: '马拉喀什·舍夫沙万', normalized: '马拉喀什 舍夫沙万 卡萨布兰卡 撒哈拉 morocco 摩洛哥', countryCode: 'MA', region: '南美与中东非洲', countryLabel: '摩洛哥', flavor: '舍夫沙万深浅交织的梦幻蓝巷、马约尔花园钴蓝仙人掌与撒哈拉星空', motif: 'desert_pyramid', coordinates: { lat: 31.6295, lng: -7.9811 },
    hotSpots: [
      { name: '舍夫沙万蓝色山城阶梯街巷', tag: '梦幻蓝城' },
      { name: '马拉喀什YSL马约尔花园与不眠广场', tag: '一千零一夜' },
      { name: '梅尔祖卡撒哈拉沙漠骑骆驼看银河', tag: '三毛笔下撒哈拉' },
    ],
  },
];

export const WORLD_ATLAS_UNITS: readonly GeoUnit[] = [
  ...GEO_FIXTURE,
  ...EXTRA_PLACES.map((place) =>
    createGeoUnit({
      id: place.id,
      parentId: place.parentId ?? 'geo:world',
      level: place.level,
      name: place.name,
      nameNormalized: `${place.normalized} ${place.hotSpots.map((s) => s.name).join(' ')}`,
      countryCode: place.countryCode,
      providerNamespace: 'atlas',
      providerExternalId: place.id,
      coordinates: place.coordinates,
      dataVersion: 'atlas-v2',
    }),
  ),
];

export const ATLAS_META_MAP = new Map<string, AtlasMeta>([
  ...Object.entries(FIXTURE_META).map(([id, value]): [string, AtlasMeta] => [id, { id, ...value }]),
  ...EXTRA_PLACES.map((place): [string, AtlasMeta] => [
    place.id,
    {
      id: place.id,
      region: place.region,
      countryLabel: place.countryLabel,
      flavor: place.flavor,
      motif: place.motif,
      hotSpots: place.hotSpots,
    },
  ]),
]);

export const ATLAS_REGIONS: readonly AtlasRegion[] = [
  '中国大陆与港澳台',
  '东亚与东南亚',
  '欧洲',
  '北美洲',
  '大洋洲',
  '南美与中东非洲',
];

const ISO_ALPHA2_TO_NUMERIC: Record<string, string> = {
  CN: '156', HK: '156', MO: '156', TW: '158',
  JP: '392', KR: '410', TH: '764', SG: '702', ID: '360', MY: '458', VN: '704', PH: '608', MV: '462',
  FR: '250', GB: '826', IT: '380', ES: '724', CH: '756', IS: '352', NO: '578', NL: '528',
  CZ: '203', AT: '040', GR: '300', DE: '276', PT: '620', SE: '752', FI: '246', DK: '208',
  IE: '372', BE: '056', PL: '616', RU: '643',
  US: '840', CA: '124', MX: '484',
  AU: '036', NZ: '554',
  TR: '792', AE: '784', EG: '818', MA: '504', ZA: '710', KE: '404',
  BR: '076', PE: '604', AR: '032', CL: '152',
};

export interface GlobeIlluminationPoint {
  readonly lat: number;
  readonly lng: number;
  readonly kind: 'visited' | 'lived' | 'planned_next' | 'want_to_go';
  readonly countryCode?: string | null;
  readonly weight?: number;
}

function projectEquirect(lng: number, lat: number, width: number, height: number): [number, number] {
  const x = ((lng + 180) / 360) * width;
  const y = ((90 - lat) / 180) * height;
  return [x, y];
}

function traceFlatRing(ctx: CanvasRenderingContext2D, flat: readonly number[], width: number, height: number): void {
  let prevLng: number | null = null;
  let wrapped = false;
  for (let i = 0; i < flat.length; i += 2) {
    const lng = flat[i]! / 20;
    const lat = flat[i + 1]! / 20;
    const [x, y] = projectEquirect(lng, lat, width, height);
    if (prevLng === null || Math.abs(lng - prevLng) > 160) {
      if (prevLng !== null) wrapped = true;
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
    prevLng = lng;
  }
  if (!wrapped) ctx.closePath();
}

function traceLandPaths(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.beginPath();
  for (const ring of NE_LAND_50M_RINGS) {
    traceFlatRing(ctx, ring, width, height);
  }
}

function traceCountryBorders(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.beginPath();
  for (const country of NE_COUNTRIES_110M) {
    for (const ring of country.rings) {
      traceFlatRing(ctx, ring, width, height);
    }
  }
}

export interface GlobeDiscoveryTextures {
  readonly colorCanvas: HTMLCanvasElement;
  readonly emissiveCanvas: HTMLCanvasElement;
  readonly roughnessCanvas: HTMLCanvasElement;
  readonly bumpCanvas: HTMLCanvasElement;
}

let cachedRelief: { width: number; height: number; roughnessCanvas: HTMLCanvasElement; bumpCanvas: HTMLCanvasElement } | null = null;

function getStaticReliefCanvases(width: number, height: number) {
  if (cachedRelief && cachedRelief.width === width && cachedRelief.height === height) {
    return cachedRelief;
  }
  const roughnessCanvas = document.createElement('canvas');
  roughnessCanvas.width = width;
  roughnessCanvas.height = height;
  const rctx = roughnessCanvas.getContext('2d')!;
  rctx.fillStyle = '#383838';
  rctx.fillRect(0, 0, width, height);
  traceLandPaths(rctx, width, height);
  rctx.fillStyle = '#d8d8d8';
  rctx.fill();

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#1c1c1c';
  bctx.fillRect(0, 0, width, height);
  bctx.save();
  traceLandPaths(bctx, width, height);
  bctx.fillStyle = '#9e9e9e';
  bctx.fill();
  bctx.strokeStyle = '#d4d4d4';
  bctx.lineWidth = 2.5;
  bctx.stroke();
  bctx.restore();

  cachedRelief = { width, height, roughnessCanvas, bumpCanvas };
  return cachedRelief;
}

export function renderGlobeDiscoveryCanvases(
  points: readonly GlobeIlluminationPoint[],
  width = 2048,
  height = 1024,
): GlobeDiscoveryTextures {
  const exploredCountries = new Map<string, 'lived' | 'visited'>();
  for (const pt of points) {
    if (pt.kind !== 'visited' && pt.kind !== 'lived') continue;
    const code = pt.countryCode?.toUpperCase();
    const numId = code ? ISO_ALPHA2_TO_NUMERIC[code] : undefined;
    if (!numId) continue;
    if (pt.kind === 'lived' || !exploredCountries.has(numId)) {
      exploredCountries.set(numId, pt.kind);
    }
  }

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d')!;

  const ocean = ctx.createLinearGradient(0, 0, 0, height);
  ocean.addColorStop(0, '#091f3b');
  ocean.addColorStop(0.22, '#06152a');
  ocean.addColorStop(0.5, '#0b2546');
  ocean.addColorStop(0.78, '#06152a');
  ocean.addColorStop(1, '#0a1d36');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(116, 182, 238, 0.08)';
  ctx.lineWidth = 0.9;
  for (let lng = -165; lng <= 180; lng += 15) {
    const [x] = projectEquirect(lng, 0, width, height);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const [, y] = projectEquirect(0, lat, width, height);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(242, 214, 152, 0.14)';
  ctx.beginPath();
  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);
  ctx.stroke();

  ctx.save();
  traceLandPaths(ctx, width, height);
  ctx.strokeStyle = 'rgba(32, 128, 178, 0.24)';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(54, 168, 214, 0.26)';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  traceLandPaths(ctx, width, height);
  const landGrad = ctx.createLinearGradient(0, 0, 0, height);
  landGrad.addColorStop(0, '#22354f');
  landGrad.addColorStop(0.24, '#182940');
  landGrad.addColorStop(0.5, '#1d3048');
  landGrad.addColorStop(0.76, '#17273d');
  landGrad.addColorStop(1, '#253952');
  ctx.fillStyle = landGrad;
  ctx.fill();
  ctx.clip();

  if (exploredCountries.size > 0) {
    for (const country of NE_COUNTRIES_110M) {
      const kind = exploredCountries.get(country.id);
      if (!kind) continue;
      ctx.beginPath();
      for (const ring of country.rings) traceFlatRing(ctx, ring, width, height);
      ctx.fillStyle = kind === 'lived' ? 'rgba(62, 188, 152, 0.36)' : 'rgba(228, 170, 78, 0.32)';
      ctx.fill();
      ctx.strokeStyle = kind === 'lived' ? 'rgba(114, 244, 198, 0.68)' : 'rgba(255, 218, 134, 0.64)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  traceCountryBorders(ctx, width, height);
  ctx.strokeStyle = 'rgba(130, 188, 236, 0.22)';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  for (const pt of points) {
    if (pt.kind !== 'visited' && pt.kind !== 'lived') continue;
    const [cx, cy] = projectEquirect(pt.lng, pt.lat, width, height);
    const radius = pt.kind === 'lived' ? 148 : 118;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
    if (pt.kind === 'lived') {
      grad.addColorStop(0, 'rgba(255, 246, 198, 0.96)');
      grad.addColorStop(0.24, 'rgba(104, 238, 190, 0.82)');
      grad.addColorStop(0.58, 'rgba(42, 154, 132, 0.36)');
      grad.addColorStop(1, 'rgba(24, 41, 64, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 238, 170, 0.96)');
      grad.addColorStop(0.24, 'rgba(246, 184, 88, 0.78)');
      grad.addColorStop(0.58, 'rgba(156, 114, 52, 0.32)');
      grad.addColorStop(1, 'rgba(24, 41, 64, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  traceLandPaths(ctx, width, height);
  ctx.strokeStyle = 'rgba(148, 212, 255, 0.56)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = width;
  emissiveCanvas.height = height;
  const ectx = emissiveCanvas.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, width, height);

  traceLandPaths(ectx, width, height);
  ectx.strokeStyle = 'rgba(66, 140, 206, 0.3)';
  ectx.lineWidth = 1.2;
  ectx.stroke();

  ectx.save();
  traceLandPaths(ectx, width, height);
  ectx.clip();

  if (exploredCountries.size > 0) {
    for (const country of NE_COUNTRIES_110M) {
      const kind = exploredCountries.get(country.id);
      if (!kind) continue;
      ectx.beginPath();
      for (const ring of country.rings) traceFlatRing(ectx, ring, width, height);
      ectx.fillStyle = kind === 'lived' ? 'rgba(42, 168, 134, 0.24)' : 'rgba(202, 140, 56, 0.22)';
      ectx.fill();
      ectx.strokeStyle = kind === 'lived' ? 'rgba(104, 240, 192, 0.52)' : 'rgba(255, 214, 128, 0.48)';
      ectx.lineWidth = 1.4;
      ectx.stroke();
    }
  }

  for (const pt of points) {
    if (pt.kind !== 'visited' && pt.kind !== 'lived') continue;
    const [cx, cy] = projectEquirect(pt.lng, pt.lat, width, height);
    const radius = pt.kind === 'lived' ? 128 : 102;
    const grad = ectx.createRadialGradient(cx, cy, 2, cx, cy, radius);
    if (pt.kind === 'lived') {
      grad.addColorStop(0, 'rgba(255, 250, 210, 0.96)');
      grad.addColorStop(0.28, 'rgba(98, 238, 190, 0.62)');
      grad.addColorStop(0.68, 'rgba(34, 126, 108, 0.18)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 236, 166, 0.96)');
      grad.addColorStop(0.28, 'rgba(242, 172, 74, 0.58)');
      grad.addColorStop(0.68, 'rgba(148, 96, 36, 0.16)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    ectx.fillStyle = grad;
    ctx.beginPath();
    ectx.beginPath();
    ectx.arc(cx, cy, radius, 0, Math.PI * 2);
    ectx.fill();
  }
  ectx.restore();

  for (const pt of points) {
    const [cx, cy] = projectEquirect(pt.lng, pt.lat, width, height);
    const r = pt.kind === 'planned_next' ? 26 : pt.kind === 'want_to_go' ? 20 : 22;
    const g = ectx.createRadialGradient(cx, cy, 1, cx, cy, r);
    if (pt.kind === 'visited') {
      g.addColorStop(0, 'rgba(255, 248, 214, 1)');
      g.addColorStop(0.45, 'rgba(246, 190, 94, 0.62)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else if (pt.kind === 'lived') {
      g.addColorStop(0, 'rgba(235, 255, 246, 1)');
      g.addColorStop(0.45, 'rgba(84, 236, 186, 0.72)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else if (pt.kind === 'planned_next') {
      g.addColorStop(0, 'rgba(204, 246, 255, 1)');
      g.addColorStop(0.45, 'rgba(78, 206, 255, 0.68)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      g.addColorStop(0, 'rgba(164, 214, 255, 0.76)');
      g.addColorStop(0.5, 'rgba(72, 142, 224, 0.34)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    ectx.fillStyle = g;
    ectx.beginPath();
    ectx.arc(cx, cy, r, 0, Math.PI * 2);
    ectx.fill();
  }

  const { roughnessCanvas, bumpCanvas } = getStaticReliefCanvases(width, height);
  return { colorCanvas, emissiveCanvas, roughnessCanvas, bumpCanvas };
}

export function renderCloudLayerCanvas(width = 1024, height = 512): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);

  for (let i = 0; i < 86; i += 1) {
    const seed = (i + 1) * 7919;
    const cx = ((seed * 13) % width);
    const band = i % 3 === 0 ? 0.24 : i % 3 === 1 ? 0.5 : 0.74;
    const cy = Math.max(24, Math.min(height - 24, height * band + (((seed * 7) % 140) - 70)));
    const rx = 38 + (seed % 96);
    const ry = 8 + ((seed >> 3) % 24);
    const rot = ((((seed >> 5) % 40) - 20) * Math.PI) / 180;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    grad.addColorStop(0, 'rgba(226, 242, 255, 0.26)');
    grad.addColorStop(0.45, 'rgba(202, 228, 255, 0.12)');
    grad.addColorStop(1, 'rgba(180, 214, 255, 0)');
    ctx.scale(1, ry / rx);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return canvas;
}
