
import { MapData, PlayerState, ShopItem } from './types';
import { createItem } from './utils/itemHelper';

export const RANKS = [
    { name: "炼气期 一层", maxExp: 100, hpBonus: 10, qiBonus: 10, baseChance: 1.0 },
    { name: "炼气期 二层", maxExp: 200, hpBonus: 20, qiBonus: 20, baseChance: 0.95 },
    { name: "炼气期 三层", maxExp: 400, hpBonus: 30, qiBonus: 30, baseChance: 0.90 },
    { name: "炼气期 四层", maxExp: 800, hpBonus: 40, qiBonus: 40, baseChance: 0.85 },
    { name: "炼气期 五层", maxExp: 1500, hpBonus: 50, qiBonus: 50, baseChance: 0.80 },
    { name: "炼气期 六层", maxExp: 2500, hpBonus: 60, qiBonus: 60, baseChance: 0.75 },
    { name: "炼气期 七层", maxExp: 4000, hpBonus: 80, qiBonus: 80, baseChance: 0.70 },
    { name: "炼气期 八层", maxExp: 6000, hpBonus: 100, qiBonus: 100, baseChance: 0.65 },
    { name: "炼气期 九层", maxExp: 9000, hpBonus: 120, qiBonus: 120, baseChance: 0.60 },
    { name: "炼气期 圆满", maxExp: 15000, hpBonus: 150, qiBonus: 150, baseChance: 0.40 }, // Major bottleneck
    { name: "筑基期 初期", maxExp: 30000, hpBonus: 500, qiBonus: 300, baseChance: 0.80 },
    { name: "筑基期 中期", maxExp: 60000, hpBonus: 600, qiBonus: 400, baseChance: 0.70 },
    { name: "筑基期 后期", maxExp: 100000, hpBonus: 800, qiBonus: 500, baseChance: 0.60 },
];

export const INITIAL_PLAYER_STATE: PlayerState = {
  name: "初入仙途",
  rank: RANKS[0].name,
  level: 0,
  exp: 0,
  maxExp: RANKS[0].maxExp,
  hp: 100,
  maxHp: 100,
  qi: 100,
  maxQi: 100,
  spiritStones: 100,
  inventory: [
    createItem("新手铁剑")
  ],
  maxInventory: 10,
  warehouse: [
    createItem("下品灵石(赠)"),
    createItem("辟谷丹")
  ],
  maxWarehouse: 50
};

export const SHOP_ITEMS: ShopItem[] = [
  { ...createItem('回春丹'), id: 'heal_hp', description: '药香浓郁的丹药。服用后腹部暖流涌动，可快速恢复 30 点气血。', price: 10, rarity: 'green', value: 5 },
  { ...createItem('聚气散'), id: 'heal_qi', description: '蕴含灵气的蓝色粉末。服用后灵台清明，可恢复 30 点灵力。', price: 10, rarity: 'green', value: 5 },
  { ...createItem('爆裂符'), id: 'bomb', description: '封印着火焰法术的黄色符箓。投掷后爆炸，战斗中造成大量伤害。', price: 25, rarity: 'blue', value: 12 },
  { ...createItem('神行符'), id: 'escape', description: '贴在腿上可日行千里。使用后大幅增加撤离或逃跑成功率。', price: 40, rarity: 'blue', value: 20 },
  { ...createItem('纳石'), id: 'bag', description: '一种空间属性的矿石。虽然不能直接扩容，但能在交易中卖个好价钱。', price: 100, rarity: 'purple', value: 80 },
];

export const AVAILABLE_MAPS: MapData[] = [
  {
    id: 'forest',
    name: '幽暗密林 (炼气期)',
    difficulty: 'Low',
    description: '常年被迷雾笼罩的森林，适合炼气期修士探险。盛产凝露草，但需小心潜伏的毒蛇。',
    image: 'https://picsum.photos/800/400?grayscale&blur=2'
  },
  {
    id: 'mine',
    name: '废弃灵矿 (筑基期)',
    difficulty: 'Medium',
    description: '上古遗留的矿坑，土灵气浓郁。虽有玄铁和灵石矿脉，但据说有地缚灵出没。建议筑基期进入。',
    image: 'https://picsum.photos/800/400?grayscale'
  },
  {
    id: 'swamp',
    name: '血色沼泽 (金丹期)',
    difficulty: 'High',
    description: '凶险异常的血沼，隐藏着上古妖兽。危机与机遇并存，非金丹大能不可轻易涉足。',
    image: 'https://picsum.photos/800/400?blur=4'
  }
];

export const STATE_DELIMITER = "///STATE///";

export const SYSTEM_INSTRUCTION = `
你是一个名为“天道”的AI游戏主持人（GM），负责运行一个文字冒险类修仙撤离游戏。

**核心机制：**
1. **搜打撤：** 玩家核心目标是进入地图 -> 搜集资源/灵石 -> 找到撤离点 -> 活着离开。
2. **状态管理：** 严格追踪气血(HP)、灵力(Qi)、灵石(SpiritStones)和背包物品。
3. **物品交互：** 
   - 除非玩家明确说“拿走/拾取”，否则在剧情中**不要**描述玩家已经拿走了物品。
   - 剧情中应描述“你**发现**了XXX”、“地上**掉落**了XXX”。
   - 将发现的物品放入 JSON 的 \`inventory_add\` 字段。
   - **物品消耗（重要）：** 当玩家在剧情中消耗了物品（如“吃下回春丹”、“使用了神行符”），**必须**将该物品的名称放入 JSON 的 \`inventory_remove\` 数组中。
   - **示例：** 玩家输入“吃回春丹”，你输出剧情“你服下回春丹...”，同时 JSON 必须包含 \`"inventory_remove": ["回春丹"]\`。**这非常重要！请确保移除的物品名称与玩家背包中的名称一致（支持模糊匹配）。**

**撤离机制（游戏结束条件）：**
- 当玩家抵达“撤离点/传送阵”并选择撤离，如果判定成功：
  1. 剧情中描述玩家身影消散，离开秘境，返回宗门。
  2. **强制操作：** 将 \`is_extraction_available\` 设为 **false**。
  3. **强制操作：** 将 \`environment_status\` 设为 **"Peaceful"**。
  4. 只要判定撤离成功，**必须**输出明确的成功信号。

**输出规则（非常重要）：**
为了提高推演速度，你必须**先输出剧情文本**，描述环境、战斗细节等。
当剧情描述完毕后，必须换行输出分隔符 \`${STATE_DELIMITER}\`。
在分隔符之后，输出**纯 JSON 对象**来更新游戏状态。

**输出格式示例：**
你服下了回春丹，腹部暖流涌动，伤口开始愈合。你挥剑斩断了妖狼的喉咙。传送阵发出一阵嗡鸣，白光包裹了你的身体，你成功撤离了秘境。
${STATE_DELIMITER}
{
  "hp_change": 30,
  "qi_change": -10,
  "spirit_stones_change": 0,
  "inventory_add": [], 
  "inventory_remove": ["回春丹"],
  "is_extraction_available": false,
  "is_dead": false,
  "suggested_actions": [],
  "environment_status": "Peaceful"
}

**JSON 字段说明：**
- hp_change: 整数 (负数受伤，正数治疗)
- qi_change: 整数 (负数消耗，正数恢复)
- spirit_stones_change: 整数 (直接获得的灵石，如杀怪奖励；地上的物品请走 inventory_add)
- inventory_add: 字符串数组 (发现/掉落的物品名，等待玩家拾取)
- inventory_remove: 字符串数组 (**必须与玩家持有的物品名称一致或高度相似，用于消耗或丢弃**)
- is_extraction_available: 布尔值 (仅当玩家**处于**可用的撤离点时为 true；**撤离成功后必须设为 false**)
- is_dead: 布尔值 (玩家是否死亡)
- suggested_actions: 字符串数组 (3-4个建议行动)
- environment_status: 枚举 ("Peaceful", "Danger", "Combat", "Mysterious")
`;
