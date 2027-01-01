import type { CulinaryPalette, FoodKind } from '@lifemuseum/domain';

export interface FoodLibraryEntry {
  readonly id: string;
  readonly title: string;
  readonly foodKind: FoodKind;
  readonly cuisine: string;
  readonly cityOrPlace: string;
  readonly flavorTags: readonly string[];
  readonly tagline: string;
  readonly palette: CulinaryPalette;
  readonly ingredients?: readonly string[];
  readonly recipeSteps?: readonly string[];
}

/** 48 curated Chinese regional dishes, global flavors, cafes & signature home recipes. */
export const FOOD_LIBRARY: readonly FoodLibraryEntry[] = [
  { id: 'food:chongqing-hotpot', title: '重庆老灶九宫格火锅', foodKind: 'restaurant', cuisine: '川渝火锅', cityOrPlace: '重庆', flavorTags: ['麻辣', '烟火', '醇厚'], tagline: '牛油翻滚，鸭肠毛肚七上八下的热辣江湖。', palette: 'chili_sichuan' },
  { id: 'food:shunde-dimsum', title: '顺德早茶虾饺与双皮奶', foodKind: 'restaurant', cuisine: '广府粤菜', cityOrPlace: '佛山 · 顺德', flavorTags: ['鲜香', '清甜', '治愈'], tagline: '一盅两件，水牛奶皮吹弹可破的岭南慢晨。', palette: 'porcelain_canton' },
  { id: 'food:beijing-shuanrou', title: '老北京景泰蓝铜锅涮肉', foodKind: 'restaurant', cuisine: '京味菜', cityOrPlace: '北京', flavorTags: ['鲜香', '醇厚', '烟火'], tagline: '清汤炭火手切鲜羊肉，蘸满麻酱韭菜花。', palette: 'saffron_bistro' },
  { id: 'food:xian-roujiamo', title: '腊汁肉夹馍配油泼扯面', foodKind: 'street_food', cuisine: '西北面食', cityOrPlace: '西安', flavorTags: ['鲜香', '烟火', '麻辣'], tagline: '白吉馍酥脆掉渣，滚油泼辣子瞬间香气扑鼻。', palette: 'chili_sichuan' },
  { id: 'food:lanzhou-noodle', title: '清晨头锅兰州牛肉面', foodKind: 'street_food', cuisine: '西北面食', cityOrPlace: '兰州', flavorTags: ['鲜香', '醇厚', '治愈'], tagline: '一清二白三红四绿五黄，毛细二细任挑。', palette: 'saffron_bistro' },
  { id: 'food:chaoshan-beef', title: '潮汕现切吊龙牛肉火锅', foodKind: 'restaurant', cuisine: '潮汕菜', cityOrPlace: '汕头 / 潮州', flavorTags: ['鲜香', '治愈'], tagline: '胸口朥与沙茶酱，把牛肉的鲜嫩吃到极致。', palette: 'porcelain_canton' },
  { id: 'food:yunnan-mushroom', title: '云南雨季野生菌火锅', foodKind: 'restaurant', cuisine: '滇菜', cityOrPlace: '昆明 / 大理', flavorTags: ['鲜香', '醇厚', '治愈'], tagline: '鸡枞见手青在土鸡汤里熬出山野奇鲜。', palette: 'matcha_kyoto' },
  { id: 'food:shanghai-xiaolong', title: '蟹粉小笼包与葱油拌面', foodKind: 'street_food', cuisine: '本帮江浙菜', cityOrPlace: '上海', flavorTags: ['鲜香', '清甜'], tagline: '轻轻提、慢慢移、先开窗、后喝汤。', palette: 'porcelain_canton' },
  { id: 'food:hangzhou-dongpo', title: '西湖畔东坡肉与龙井虾仁', foodKind: 'restaurant', cuisine: '杭帮菜', cityOrPlace: '杭州', flavorTags: ['清甜', '醇厚', '鲜香'], tagline: '色泽红亮入口即化，伴一盏明前龙井清香。', palette: 'matcha_kyoto' },
  { id: 'food:changsha-stinkytofu', title: '长沙夜市臭豆腐与糖油粑粑', foodKind: 'street_food', cuisine: '湘菜小吃', cityOrPlace: '长沙', flavorTags: ['麻辣', '烟火', '清甜'], tagline: '外焦里嫩灌满蒜蓉汤汁，霓虹夜市的快乐密码。', palette: 'chili_sichuan' },
  { id: 'food:chengdu-maokaoya', title: '成都巷子冒烤鸭配冰粉', foodKind: 'street_food', cuisine: '川菜', cityOrPlace: '成都', flavorTags: ['麻辣', '烟火', '清甜'], tagline: '烤鸭皮吸饱红油冒菜汤，再来一碗红糖冰粉解辣。', palette: 'chili_sichuan' },
  { id: 'food:guilin-ricenoodle', title: '桂林卤菜粉配酸豆角', foodKind: 'street_food', cuisine: '桂菜小吃', cityOrPlace: '桂林', flavorTags: ['酸爽', '鲜香', '烟火'], tagline: '干拌先尝锅烧与卤水香，再添一勺骨头汤。', palette: 'saffron_bistro' },
  { id: 'food:wuhan-reganmian', title: '武汉过早热干面配蛋酒', foodKind: 'street_food', cuisine: '鄂菜小吃', cityOrPlace: '武汉', flavorTags: ['醇厚', '烟火'], tagline: '芝麻酱裹紧碱水面，配一口滚烫米酒蛋花。', palette: 'saffron_bistro' },
  { id: 'food:nanjing-duck', title: '南京盐水鸭与鸭血粉丝汤', foodKind: 'street_food', cuisine: '金陵菜', cityOrPlace: '南京', flavorTags: ['鲜香', '治愈'], tagline: '桂花飘香时节，没有一只鸭子能游出长江。', palette: 'porcelain_canton' },
  { id: 'food:xiamen-shacha', title: '厦门沙茶面配海蛎煎', foodKind: 'street_food', cuisine: '闽南风味', cityOrPlace: '厦门', flavorTags: ['鲜香', '醇厚'], tagline: '花生沙茶浓郁汤底，大虾鱿鱼油条满满一碗。', palette: 'saffron_bistro' },
  { id: 'food:harbin-guobaorou', title: '哈尔滨老式金黄锅包肉', foodKind: 'restaurant', cuisine: '东北菜', cityOrPlace: '哈尔滨', flavorTags: ['酸爽', '清甜', '烟火'], tagline: '咔嚓一声酥脆入魂，老式糖醋汁激出焦香。', palette: 'saffron_bistro' },
  { id: 'food:xinjiang-lamb', title: '新疆红柳枝烤羊肉与手抓饭', foodKind: 'street_food', cuisine: '新疆菜', cityOrPlace: '乌鲁木齐 / 喀什', flavorTags: ['烟火', '鲜香', '醇厚'], tagline: '红柳枝炙烤脂香四溢，配一口冰镇卡瓦斯。', palette: 'chili_sichuan' },
  { id: 'food:hk-chachaanteng', title: '港式冰火菠萝油与丝袜奶茶', foodKind: 'cafe_dessert', cuisine: '港式茶餐厅', cityOrPlace: '香港', flavorTags: ['清甜', '醇厚', '治愈'], tagline: '刚出炉的酥皮夹厚切冰牛油，绝配茶味厚重的丝袜奶茶。', palette: 'espresso_roast' },
  { id: 'food:taipei-braisedpork', title: '台北卤肉饭与盐酥鸡', foodKind: 'street_food', cuisine: '台湾小吃', cityOrPlace: '台北', flavorTags: ['鲜香', '烟火', '醇厚'], tagline: '油亮卤汁浇透米饭，夜市九层塔香飘满街。', palette: 'saffron_bistro' },
  { id: 'food:hakata-ramen', title: '博多屋台豚骨拉面', foodKind: 'restaurant', cuisine: '日式拉面', cityOrPlace: '福冈 / 东京', flavorTags: ['醇厚', '鲜香', '治愈'], tagline: '浓白豚骨汤配溏心蛋与极细硬面，深夜暖胃之选。', palette: 'saffron_bistro' },
  { id: 'food:kyoto-matcha', title: '宇治抹茶芭菲与和菓子', foodKind: 'cafe_dessert', cuisine: '日式甜点', cityOrPlace: '京都 · 宇治', flavorTags: ['微苦', '清甜', '治愈'], tagline: '茶香微苦回甘，白玉团子与红豆层层交叠。', palette: 'matcha_kyoto' },
  { id: 'food:tokyo-sushi', title: '江户前板前 Omakase 寿司', foodKind: 'restaurant', cuisine: '日料', cityOrPlace: '东京', flavorTags: ['鲜香', '清甜'], tagline: '赤醋舍利承托当季渔获，指尖温度里的四季风物。', palette: 'porcelain_canton' },
  { id: 'food:osaka-takoyaki', title: '道顿堀现烤章鱼烧与大阪烧', foodKind: 'street_food', cuisine: '关西小吃', cityOrPlace: '大阪', flavorTags: ['烟火', '鲜香'], tagline: '木鱼花在滚烫酱汁上轻舞的烟火夜晚。', palette: 'saffron_bistro' },
  { id: 'food:bangkok-tomyum', title: '曼谷冬阴功汤配芒果糯米饭', foodKind: 'restaurant', cuisine: '泰国料理', cityOrPlace: '曼谷 / 清迈', flavorTags: ['酸爽', '麻辣', '清甜'], tagline: '香茅青柠南姜激荡热带味蕾，再以椰香芒果收尾。', palette: 'chili_sichuan' },
  { id: 'food:singapore-crab', title: '新加坡辣椒螃蟹配炸馒头', foodKind: 'restaurant', cuisine: '南洋料理', cityOrPlace: '新加坡', flavorTags: ['鲜香', '麻辣', '清甜'], tagline: '金黄炸馒头蘸满蛋花辣椒蟹汁，连汤都不剩。', palette: 'chili_sichuan' },
  { id: 'food:napoli-pizza', title: '那不勒斯柴火玛格丽特披萨', foodKind: 'restaurant', cuisine: '意大利料理', cityOrPlace: '那不勒斯 / 罗马', flavorTags: ['鲜香', '烟火', '治愈'], tagline: '豹纹焦边饼皮、水牛马苏里拉与鲜罗勒的三色礼赞。', palette: 'chili_sichuan' },
  { id: 'food:paris-croissant', title: '巴黎清晨黄油可颂与拿铁', foodKind: 'cafe_dessert', cuisine: '法式烘焙', cityOrPlace: '巴黎', flavorTags: ['醇厚', '清甜', '治愈'], tagline: '蜂窝状千层酥皮泛着发酵黄油暖香。', palette: 'espresso_roast' },
  { id: 'food:creme-brulee', title: '法式香草焦糖布蕾', foodKind: 'cafe_dessert', cuisine: '法式甜点', cityOrPlace: '巴黎 / 上海', flavorTags: ['清甜', '醇厚', '治愈'], tagline: '小勺敲碎脆焦糖外壳的那一声清响。', palette: 'berry_patisserie' },
  { id: 'food:tiramisu', title: '意式马斯卡彭提拉米苏', foodKind: 'cafe_dessert', cuisine: '意式甜点', cityOrPlace: '威尼斯 / 米兰', flavorTags: ['微苦', '醇厚', '清甜'], tagline: '浓缩咖啡与朗姆酒浸透手指饼干的丝滑温柔。', palette: 'espresso_roast' },
  { id: 'food:gelato', title: '佛罗伦萨开心果手工 Gelato', foodKind: 'cafe_dessert', cuisine: '意式冰品', cityOrPlace: '佛罗伦萨', flavorTags: ['清甜', '醇厚', '治愈'], tagline: '漫步夕阳石板路时舌尖化开的坚果绵密。', palette: 'matcha_kyoto' },
  { id: 'food:spain-paella', title: '瓦伦西亚藏红花海鲜饭', foodKind: 'restaurant', cuisine: '西班牙料理', cityOrPlace: '巴塞罗那 / 瓦伦西亚', flavorTags: ['鲜香', '烟火'], tagline: '铁锅底微焦锅巴吸满海鲜高汤与藏红花金辉。', palette: 'saffron_bistro' },
  { id: 'food:istanbul-kebab', title: '伊斯坦布尔炭烤羊排配红茶', foodKind: 'restaurant', cuisine: '土耳其料理', cityOrPlace: '伊斯坦布尔', flavorTags: ['烟火', '醇厚'], tagline: '博斯普鲁斯海峡晚风里的香料炭火与郁金香杯红茶。', palette: 'chili_sichuan' },
  { id: 'food:pour-over-yirga', title: '手冲耶加雪菲花香单品', foodKind: 'drink', cuisine: '精品咖啡', cityOrPlace: '城市咖啡馆 / 书房', flavorTags: ['微苦', '酸爽', '治愈'], tagline: '茉莉白花与柑橘尾韵，为午后翻开一页清醒。', palette: 'espresso_roast' },
  { id: 'food:dirty-coffee', title: '冰博克 Dirty 咖啡', foodKind: 'drink', cuisine: '精品咖啡', cityOrPlace: '街角咖啡馆', flavorTags: ['醇厚', '微苦', '清甜'], tagline: '滚烫意式浓缩滑入冰鲜牛乳，第一口冰火交融。', palette: 'espresso_roast' },
  { id: 'food:osmanthus-oolong', title: '桂花乌龙冷泡茶', foodKind: 'drink', cuisine: '中式茶饮', cityOrPlace: '茶室 / 自制', flavorTags: ['清甜', '治愈'], tagline: '秋日干桂花与高山乌龙在冰水里慢醒一夜。', palette: 'matcha_kyoto' },
  { id: 'food:whisky-highball', title: '深夜爵士吧威士忌嗨棒', foodKind: 'drink', cuisine: '微醺调酒', cityOrPlace: '威士忌酒吧', flavorTags: ['微苦', '酸爽', '烟火'], tagline: '手凿老冰块与细腻气泡，配一片扭转青柠皮。', palette: 'espresso_roast' },
  { id: 'food:mulled-wine', title: '冬夜肉桂热红酒', foodKind: 'drink', cuisine: '冬日热饮', cityOrPlace: '自家厨房 / 市集', flavorTags: ['醇厚', '清甜', '治愈'], tagline: '橙片、丁香与肉桂棒在微沸红酒里散出圣诞暖香。', palette: 'berry_patisserie', ingredients: ['干红葡萄酒 500ml', '鲜橙 1 个切片', '肉桂棒 1 根', '丁香 3 粒', '冰糖 20g'], recipeSteps: ['小火将橙片、香料与冰糖加少量水煮出果香', '倒入红酒保持微温切勿煮沸，焖 8 分钟即可饮用'] },
  { id: 'food:tomato-egg', title: '私房焦香番茄炒蛋', foodKind: 'home_recipe', cuisine: '家常私房', cityOrPlace: '自家厨房', flavorTags: ['鲜香', '酸爽', '治愈'], tagline: '不管走多远，永远第一时间想念的家常味道。', palette: 'saffron_bistro', ingredients: ['沙瓤大番茄 2 个', '鸡蛋 3 枚', '小葱 2 根', '白糖半勺、盐适量'], recipeSteps: ['鸡蛋加几滴料酒打散，热锅宽油炒至蓬松盛出', '余油煸香葱白，倒入番茄块加少许盐炒出浓汁', '倒回鸡蛋加半勺糖翻炒均匀，撒葱花出锅'] },
  { id: 'food:braised-pork', title: '慢炖冰糖红烧肉', foodKind: 'home_recipe', cuisine: '家常私房', cityOrPlace: '自家厨房', flavorTags: ['醇厚', '清甜', '治愈'], tagline: '肥而不腻的琥珀焦糖光泽，一勺汤汁能拌两碗米饭。', palette: 'saffron_bistro', ingredients: ['带皮五花肉 500g', '冰糖 25g', '姜片、八角、桂皮', '生抽 2 勺、老抽半勺、黄酒 3 勺'], recipeSteps: ['五花肉切块干锅煸出多余油脂至表面微黄', '小火炒出琥珀糖色，下肉块翻炒上色加黄酒与香料', '加热水没过肉块小火慢炖 50 分钟，大火收汁'] },
  { id: 'food:scallion-noodle', title: '深夜一碗焦葱拌面', foodKind: 'home_recipe', cuisine: '深夜食堂', cityOrPlace: '自家厨房', flavorTags: ['鲜香', '烟火', '治愈'], tagline: '十五分钟就能拯救疲惫夜晚的灵魂面条。', palette: 'espresso_roast', ingredients: ['细切面 1 把', '小葱 1 把切段', '生抽 2 勺、老抽 1 勺、糖半勺'], recipeSteps: ['冷油下葱段小火慢熬至焦褐酥脆', '关火淋入调好的酱汁利用余温激香', '面条煮熟过捞，浇满葱油与酥葱拌匀'] },
  { id: 'food:cola-wings', title: '琥珀可乐鸡翅', foodKind: 'home_recipe', cuisine: '家常私房', cityOrPlace: '自家厨房', flavorTags: ['清甜', '鲜香', '治愈'], tagline: '下厨新手也能百分百成功的快乐硬菜。', palette: 'saffron_bistro', ingredients: ['鸡中翅 10 只', '可乐 1 罐', '姜片、料酒、生抽 2 勺'], recipeSteps: ['鸡翅划刀焯水沥干，两面煎至金黄', '倒入生抽与可乐没过鸡翅，加姜片中火焖煮 15 分钟', '开盖大火收浓汤汁，撒白芝麻装盘'] },
  { id: 'food:steamed-bass', title: '清蒸葱丝鲈鱼', foodKind: 'home_recipe', cuisine: '粤式私房', cityOrPlace: '自家厨房', flavorTags: ['鲜香', '治愈'], tagline: '八分钟大火锁鲜，热油激香葱丝那一刻太满足。', palette: 'porcelain_canton', ingredients: ['鲜活鲈鱼 1 条', '姜丝、葱丝、红椒丝', '蒸鱼豉油 2 勺'], recipeSteps: ['鱼身垫姜葱，水开上锅大火蒸 8 分钟关火虚蒸 2 分钟', '倒掉盘中腥水，淋蒸鱼豉油并铺满新鲜葱丝', '烧滚一勺热油“滋啦”泼在葱丝上即成'] },
  { id: 'food:mapo-tofu', title: '川味麻婆豆腐', foodKind: 'home_recipe', cuisine: '川菜私房', cityOrPlace: '自家厨房', flavorTags: ['麻辣', '鲜香', '烟火'], tagline: '麻、辣、烫、嫩、香，米饭杀手头号选手。', palette: 'chili_sichuan', ingredients: ['嫩豆腐 1 盒', '牛肉末 80g', '郫县豆瓣酱 1 勺、豆豉', '花椒粉、水淀粉'], recipeSteps: ['豆腐切丁入淡盐水微焯定型', '炒香牛肉末与豆瓣酱豆豉，加水煮沸下豆腐小火烧 5 分钟', '分两次淋水淀粉勾亮芡，出锅撒现磨花椒粉与青蒜苗'] },
  { id: 'food:carbonara', title: '罗马经典蛋黄培根意面', foodKind: 'home_recipe', cuisine: '意式私房', cityOrPlace: '自家厨房', flavorTags: ['醇厚', '鲜香'], tagline: '无需淡奶油，仅凭蛋黄与帕玛森乳化出天鹅绒酱汁。', palette: 'saffron_bistro', ingredients: ['意面 120g', '厚切培根 80g', '蛋黄 2 枚', '帕玛森芝士碎、黑胡椒'], recipeSteps: ['意面煮至弹牙，保留半杯煮面水', '煎脆培根并关火降温，拌入意面与蛋黄芝士黑胡椒液', '借余温与少许煮面水快速拌至顺滑乳化'] },
  { id: 'food:japanese-curry', title: '慢熬苹果土豆日式咖喱', foodKind: 'home_recipe', cuisine: '日式家常', cityOrPlace: '自家厨房', flavorTags: ['醇厚', '清甜', '治愈'], tagline: '擦入半个苹果泥，熬出温柔浓郁的雨天幸福感。', palette: 'saffron_bistro', ingredients: ['洋葱 1 个、胡萝卜、土豆', '鸡腿肉或牛腩 300g', '日式咖喱块、苹果半个'], recipeSteps: ['洋葱小火炒成焦糖色，下肉块与蔬菜翻炒加水炖软', '擦入苹果泥，关火融入咖喱块再小火咕嘟 8 分钟'] },
  { id: 'food:basque-cake', title: '流心焦香巴斯克芝士蛋糕', foodKind: 'home_recipe', cuisine: '私房烘焙', cityOrPlace: '自家厨房', flavorTags: ['清甜', '醇厚', '治愈'], tagline: '不用打发蛋白，220℃ 高温烤出完美焦黑与溏心芝士。', palette: 'berry_patisserie', ingredients: ['奶油奶酪 250g', '细砂糖 65g', '全蛋 2 枚', '淡奶油 130g、玉米淀粉 10g'], recipeSteps: ['室温奶油奶酪拌顺，依次拌入糖、蛋液、淡奶油与淀粉', '倒入揉皱烘焙纸模具，220℃ 烤 22 分钟冷藏过夜'] },
  { id: 'food:strawberry-shortcake', title: '冬日草莓奶油戚风蛋糕', foodKind: 'cafe_dessert', cuisine: '日式甜品', cityOrPlace: '甜品店 / 自制', flavorTags: ['清甜', '治愈'], tagline: '像云朵般轻盈的奶油，裹着酸甜爆汁的鲜草莓。', palette: 'berry_patisserie' },
  { id: 'food:late-night-dumpling', title: '冬至手作白菜猪肉水饺', foodKind: 'home_recipe', cuisine: '家常节气', cityOrPlace: '自家厨房', flavorTags: ['鲜香', '治愈', '烟火'], tagline: '一家人围坐包饺子的热气腾腾，是冬天最踏实的仪式感。', palette: 'porcelain_canton', ingredients: ['五花肉馅 350g', '白菜心切碎挤水', '葱姜花椒水、香油'], recipeSteps: ['肉馅分次打入葱姜水至上劲，拌入白菜与调料', '擀皮包成元宝饺子，沸水点三遍凉水浮起即熟'] },
];
