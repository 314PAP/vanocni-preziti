export type GameState = 'title' | 'playing' | 'level_intro' | 'level_complete' | 'paused' | 'level_10_celebration';

export interface Position {
  x: number;
  y: number;
}

export interface InteractiveEntity {
  id: string;
  type: 'bottle' | 'snowdrift' | 'cable' | 'car' | 'mechanic' | 'dog' | 'food_item' | 'pharmacy_jar' | 'whisky_box' | 'valve' | 'gift' | 'tree' | 'npc' | 'tool' | 'machine' | 'debris';
  x: number;
  y: number;
  radius: number;
  label: string;
  collected?: boolean;
  active?: boolean;
  state?: any;
  customData?: any;
}

export interface LevelDefinition {
  id: number;
  title: string;
  subtitle: string;
  theme: string;
  description: string;
  goalDescription: string;
  targetCount: number;
  bgType: 'snow_street' | 'mechanic_garage' | 'food_bank' | 'pharmacy' | 'flooded_street' | 'bottle_park' | 'globus_market' | 'cozy_room' | 'grand_xmas';
  flavorImage?: string;
  initialPlayerPos: Position;
  initialDogPos: Position;
  entities: InteractiveEntity[];
  dialogueIntro: string[];
  victoryMessage: string;
}

export interface PlayerInventory {
  moneyKz: number;
  bottlesCollected: number;
  hasCables: boolean;
  foodItemsCollected: number;
  hasCannabisPrescription: boolean;
  hasMechanicRescue: boolean;
  floodValveClosed: boolean;
  hasWhiskySpecialGlass: boolean;
  giftsWrapped: number;
  totalGiftsOpened: number;
}

export interface GameSaveData {
  highestUnlockedLevel: number;
  totalBottlesReturned: number;
  totalMoneyKz: number;
  unlockedAchievements: string[];
  soundEnabled: boolean;
}
