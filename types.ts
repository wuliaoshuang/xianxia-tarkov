
export enum GamePhase {
  MENU = 'MENU',
  PROFILE = 'PROFILE',
  MAP_SELECTION = 'MAP_SELECTION',
  SHOP = 'SHOP',
  CULTIVATION = 'CULTIVATION',
  GAMEPLAY = 'GAMEPLAY',
  RESULT = 'RESULT'
}

export type ItemRarity = 'gray' | 'green' | 'blue' | 'purple' | 'orange';

export interface GameItem {
  id: string;
  name: string;
  description: string; // Auto-generated or defined
  rarity: ItemRarity;
  value: number; // Spirit stone value
}

export interface PlayerState {
  name: string;
  rank: string;
  level: number; // Internal numeric level (0 = Qi Refining 1)
  exp: number;
  maxExp: number;
  hp: number;
  maxHp: number;
  qi: number; 
  maxQi: number;
  spiritStones: number; 
  inventory: GameItem[]; // Changed from string[] to GameItem[]
  maxInventory: number;
  warehouse: GameItem[]; // Changed from string[] to GameItem[]
  maxWarehouse: number; 
  lastBreakthroughResult?: { success: boolean, msg: string };
}

export interface MapData {
  id: string;
  name: string;
  difficulty: 'Low' | 'Medium' | 'High';
  description: string;
  image: string;
}

export interface ShopItem extends GameItem {
  price: number; // Cost to buy
  effect?: string;
}

export interface LogEntry {
  id: string;
  type: 'narrative' | 'system' | 'combat' | 'loot';
  text: string;
  timestamp: string;
}

export interface AIStateUpdate {
  hp_change: number;
  qi_change: number;
  spirit_stones_change?: number; 
  inventory_add?: string[]; // AI still returns strings, we convert them
  inventory_remove?: string[];
  is_extraction_available: boolean;
  is_dead: boolean;
  suggested_actions: string[];
  environment_status: 'Peaceful' | 'Danger' | 'Combat' | 'Mysterious';
}

export interface StreamResponse {
  fullText: string; 
  narrative: string; 
  state: AIStateUpdate; 
}
