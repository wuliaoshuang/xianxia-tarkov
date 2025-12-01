
import { GameItem, ItemRarity } from '../types';

export const getItemRarity = (name: string): ItemRarity => {
  let rarity: ItemRarity = 'gray';

  // 1. Determine Base Rarity from Keywords (High priority to Low)
  
  // Orange: Legendary/Divine
  // Exclude "神行" (common speed charm)
  if (name.match(/神(?!行)|仙|圣|帝|传说|逆天|造化|洪荒|神器/)) {
      rarity = 'orange';
  } 
  // Purple: Epic/High Cultivation
  else if (name.match(/天阶|极品|魔核|妖丹|龙|凤|凰|麒麟|紫府|元婴|万年|天材/)) {
      rarity = 'purple';
  } 
  // Blue: Rare/Core Materials
  // Exclude "灵石" (Spirit Stone) unless modified to prevent basic currency being Blue
  // Exclude "精铁" (Refined Iron) which is usually common/uncommon
  else if (name.match(/上品|玄|灵(?!石)|精(?!铁)|宝|核心|稀有|金丹|筑基|千年|精华|玄铁|秘银/)) {
      rarity = 'blue';
  } 
  // Green: Uncommon/Basic Resources
  else if (name.match(/中品|凝露|铁|符|丹|药|草|木|妖|兽|灵石|百年|藤|皮|骨|血|肉/)) {
      rarity = 'green';
  }

  // 2. Downgrade Logic for Low Quality Modifiers
  // "Broken Low Grade Spirit Stone" -> Matches "灵石"(Green) -> Downgrades to Gray
  if (name.match(/下品|破损|碎片|残|废|凡|枯|朽|劣/)) {
      if (rarity === 'orange') rarity = 'purple';
      else if (rarity === 'purple') rarity = 'blue';
      else if (rarity === 'blue') rarity = 'green';
      else rarity = 'gray';
  }

  return rarity;
};

export const getItemValue = (rarity: ItemRarity): number => {
  switch (rarity) {
    case 'orange': return Math.floor(500 + Math.random() * 500);
    case 'purple': return Math.floor(200 + Math.random() * 200);
    case 'blue': return Math.floor(50 + Math.random() * 100);
    case 'green': return Math.floor(10 + Math.random() * 30);
    case 'gray': return Math.floor(1 + Math.random() * 5);
  }
};

// Calculate exact value for currency items (Spirit Stones)
const calculateSpiritStoneValue = (name: string): number | null => {
    // Only apply to items explicitly identified as Spirit Stones (and not Ores/Veins)
    if (!name.includes('灵石') || name.includes('矿') || name.includes('脉') || name.includes('母')) {
        return null;
    }

    let baseValue = 1; // Default: Low Grade (下品)

    if (name.includes('极品')) baseValue = 1000;
    else if (name.includes('上品')) baseValue = 100;
    else if (name.includes('中品')) baseValue = 10;
    // '下品' or unspecified defaults to 1

    // Parse Quantity: "x3", "10枚", "5颗"
    let quantity = 1;
    // Regex matches: x10, *10, 10枚, 10颗, or just a number at the end preceded by space
    const qtyMatch = name.match(/[xX*](\d+)/) || name.match(/(\d+)\s*[枚颗个块]/) || name.match(/\s+(\d+)$/);
    if (qtyMatch) {
        quantity = parseInt(qtyMatch[1], 10);
    }

    let totalValue = baseValue * quantity;

    // Penalty for Broken/Fragmented stones (if explicitly named "Broken Spirit Stone")
    // Note: User prompt implies strict 1/10/100/1000, but if it's "broken", it should be worth less?
    // Let's assume a broken stone is worth 1/10th, min 1.
    if (name.match(/破损|碎片|残|废/)) {
        totalValue = Math.max(1, Math.floor(totalValue / 10));
    }

    return totalValue;
};

export const getRarityColorClass = (rarity: ItemRarity, type: 'text' | 'border' | 'bg') => {
  const map = {
    orange: { text: 'text-orange-500', border: 'border-orange-500', bg: 'bg-orange-900/50' },
    purple: { text: 'text-purple-400', border: 'border-purple-500', bg: 'bg-purple-900/50' },
    blue: { text: 'text-blue-400', border: 'border-blue-500', bg: 'bg-blue-900/50' },
    green: { text: 'text-emerald-400', border: 'border-emerald-500', bg: 'bg-emerald-900/50' },
    gray: { text: 'text-slate-400', border: 'border-slate-600', bg: 'bg-slate-800' },
  };
  return map[rarity][type];
};

// Rich description generator
const getDescription = (name: string, rarity: ItemRarity): string => {
    let type = 'misc';
    if (name.includes('丹') || name.includes('药') || name.includes('散') || name.includes('丸')) type = 'consumable';
    else if (name.includes('剑') || name.includes('刀') || name.includes('甲') || name.includes('袍') || name.includes('盾') || name.includes('靴')) type = 'equipment';
    else if (name.includes('符') || name.includes('雷') || name.includes('咒') || name.includes('令')) type = 'charm';
    else if (name.includes('草') || name.includes('花') || name.includes('果') || name.includes('根') || name.includes('叶') || name.includes('藤')) type = 'material_plant';
    else if (name.includes('石') || name.includes('铁') || name.includes('金') || name.includes('矿') || name.includes('晶')) type = 'material_ore';
    else if (name.includes('诀') || name.includes('法') || name.includes('经') || name.includes('卷') || name.includes('图')) type = 'book';
    else if (name.includes('兽') || name.includes('皮') || name.includes('骨') || name.includes('血') || name.includes('妖') || name.includes('肉') || name.includes('核心')) type = 'monster_part';

    const intros = [
        "此物", "看上去", "手中这件物品", "仔细端详，", "传说中", "坊间流传"
    ];

    const visualDescs: Record<string, string[]> = {
        consumable: [
            "散发着淡淡药香，表面流转着微弱的光泽。", 
            "色泽圆润饱满，隐约可见丹纹。", 
            "入手温润，药力内敛而不散。", 
            "散发着诱人的清香，令人精神一振。",
            "有些粗糙，但药性似乎颇为猛烈。"
        ],
        equipment: [
            "寒光逼人，刃口锋利无比。", 
            "做工精良，表面刻有防御符文。", 
            "材质非凡，敲击声清脆悦耳。", 
            "沉甸甸的，给人一种厚重的安全感。",
            "历经岁月洗礼，却依然光亮如新。"
        ],
        charm: [
            "朱砂鲜红欲滴，仿佛刚画上去一般。", 
            "灵力波动剧烈，封印着狂暴的法术。", 
            "符纸泛黄，透着一股古老的气息。", 
            "笔力苍劲有力，蕴含着制符者的意志。",
            "光芒微闪，似乎随时都会被激活。"
        ],
        material_plant: [
            "青翠欲滴，根系居然还保持着活力。", 
            "蕴含草木精华，叶片上脉络清晰可见。", 
            "散发着奇异的香气，四周灵气似乎都汇聚于此。", 
            "生长在险恶之地，却出奇的娇嫩。",
            "不仅是药材，直接生吃似乎也有奇效。"
        ],
        material_ore: [
            "质地坚硬，表面闪烁着金属特有的冷光。", 
            "沉重压手，内部似乎蕴含着某种能量。", 
            "触手生凉，是锻造法器的上佳材料。", 
            "色彩斑斓，在光线下变幻不定。",
            "虽然不起眼，但硬度远超凡铁。"
        ],
        book: [
            "纸张泛黄脆裂，记载着玄奥晦涩的法门。", 
            "字迹飘逸若仙，仅仅观看便觉道韵流转。", 
            "合上书页，似乎能听到大道雷音。", 
            "记载了上古秘闻，价值不可估量。",
            "图文并茂，似乎是一门失传已久的绝学。"
        ],
        monster_part: [
            "散发着淡淡的凶煞之气。",
            "还残留着妖兽生前的余温。",
            "腥味扑鼻，但灵力充沛。",
            "坚硬如铁，是炼器的顶级辅材。",
            "隐约可见妖纹闪烁，颇为不凡。"
        ],
        misc: [
            "造型古朴，不知有何具体用途。", 
            "显得有些陈旧，但材质看不出名堂。", 
            "平平无奇，也许隐藏着什么秘密。", 
            "看起来普普通通，扔在路边都没人捡。",
            "或许有识货之人知晓其真正来历。"
        ]
    };

    const utilityDescs: Record<string, string[]> = {
        consumable: [
            "服用后似能精进修为，突破瓶颈。", 
            "乃是疗伤回气的佳品，行走江湖必备。", 
            "关键时刻服下，或许能救回一命。", 
            "虽不能起死回生，但足以治疗重伤。",
            "药力温和，适合在修炼时辅助使用。"
        ],
        equipment: [
            "若能炼化，定能削铁如泥。", 
            "足以抵挡同阶修士的全力一击。", 
            "乃是低阶修士梦寐以求的防身利器。", 
            "挥舞间似有风雷之声，威力惊人。",
            "穿戴在身，寻常刀剑难伤分毫。"
        ],
        charm: [
            "一旦祭出，威力足以开山裂石。", 
            "可作为杀手锏，在关键时刻扭转战局。", 
            "用来偷袭往往能收到奇效。", 
            "贴在身上感觉身轻如燕，速度倍增。",
            "蕴含防御法阵，可挡灾厄。"
        ],
        material_plant: [
            "是炼制筑基丹的绝佳主材之一。", 
            "直接吞服也有一定效果，但有些浪费。", 
            "亦可用来喂养灵兽，助其进化。", 
            "在坊市药铺中颇受欢迎，价格不菲。",
            "研磨成粉，可配制特殊的毒药或解药。"
        ],
        material_ore: [
            "是炼器师眼中的上好胚子。", 
            "若用真火提炼，或许能得到精金。", 
            "常用于布置护山大阵的阵眼。", 
            "用来强化兵器，可提升其品质。",
            "极其稀有，往往伴生在灵脉核心。"
        ],
        book: [
            "若能参悟其中奥秘，修为必将大进。", 
            "记载的内容若是流传出去，必引来腥风血雨。", 
            "是无价之宝，足以作为家族传承。", 
            "不可多得的孤本，许多大能都在寻找。",
            "虽残缺不全，但依然蕴含无上真意。"
        ],
        monster_part: [
            "可以用来制作符笔或法器。",
            "是炼制某种特殊丹药的药引。",
            "拿到拍卖会上，定能拍出高价。",
            "妖气未散，凡人触之必死。",
            "虽然血腥，却是修仙界硬通货。"
        ],
        misc: [
            "留之无用，弃之可惜，不如换些灵石。", 
            "或许机缘巧合下能解开其谜团。", 
            "当做装饰品倒也不错。", 
            "也许能从古籍中找到关于它的记载。",
            "总觉得它与某个上古遗迹有关。"
        ]
    };

    const rarityDescs = {
        gray: "评价：凡俗之物，随处可见。",
        green: "评价：略有灵气，值得一收。",
        blue: "评价：珍贵异常，筑基期可用。",
        purple: "评价：稀世珍宝，金丹难求！",
        orange: "评价：传说神物，此界难容！"
    };

    const intro = intros[Math.floor(Math.random() * intros.length)];
    const v = visualDescs[type][Math.floor(Math.random() * visualDescs[type].length)];
    const u = utilityDescs[type][Math.floor(Math.random() * utilityDescs[type].length)];
    const r = rarityDescs[rarity];
    
    return `${intro}${v}${u} ${r}`;
};

export const createItem = (name: string): GameItem => {
  const rarity = getItemRarity(name);
  
  // Try to calculate exact value for currency (Spirit Stones)
  const exactValue = calculateSpiritStoneValue(name);
  
  // Use exact value if available, otherwise use random range based on rarity
  const value = exactValue !== null ? exactValue : getItemValue(rarity);
  
  return {
    id: Date.now().toString() + Math.random().toString().slice(2, 6),
    name: name,
    description: getDescription(name, rarity),
    rarity,
    value
  };
};

const SHOP_ITEM_POOL = [
    "回春丹", "聚气散", "爆裂符", "神行符", "金刚符", "解毒丹", "辟谷丹", 
    "铁精", "铜母", "凝露草", "伴妖草", "烈火符", "寒冰符", "隐身符",
    "下品法剑", "精铁盾", "道袍", "储物袋残片"
];

export const generateShopStock = (count: number = 6): GameItem[] => {
    const stock: GameItem[] = [];
    for(let i=0; i<count; i++) {
        const name = SHOP_ITEM_POOL[Math.floor(Math.random() * SHOP_ITEM_POOL.length)];
        const item = createItem(name);
        
        // Shop items are slightly more expensive to buy than their base value
        item.value = Math.ceil(item.value * 1.5); 
        stock.push(item);
    }
    return stock;
};
