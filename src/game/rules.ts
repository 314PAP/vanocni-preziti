import { GameSaveData, InteractiveEntity, LevelDefinition, PlayerInventory, Position } from '../types/game';

export const BOTTLE_REFUND_KZ = 3;
export const GOLDEN_BOTTLE_REFUND_KZ = 15;
export const INTERACTION_RADIUS = 55;
export const DOG_SNIFF_RADIUS = 110;
export const STORAGE_KEY = 'ceske_vanoce_game_save_v1';

export function calculateDistance(a: Position, b: Position): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function isEntityInteractable(playerPos: Position, entity: InteractiveEntity): boolean {
  if (entity.collected) return false;
  return calculateDistance(playerPos, { x: entity.x, y: entity.y }) <= (INTERACTION_RADIUS + entity.radius);
}

export function isEntityNearDog(dogPos: Position, entity: InteractiveEntity): boolean {
  if (entity.collected) return false;
  return calculateDistance(dogPos, { x: entity.x, y: entity.y }) <= (DOG_SNIFF_RADIUS + entity.radius);
}

export function calculateBottleReward(isGolden: boolean = false): number {
  return isGolden ? GOLDEN_BOTTLE_REFUND_KZ : BOTTLE_REFUND_KZ;
}

export function getCompassDirection(from: Position, to: Position): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dirX = Math.abs(dx) > 45 ? (dx > 0 ? 'vpravo' : 'vlevo') : '';
  const dirY = Math.abs(dy) > 45 ? (dy > 0 ? 'dolů' : 'nahoru') : '';
  return [dirY, dirX].filter(Boolean).join(' ').trim() || 'tady blízko';
}

export interface StickVectorResult {
  move: { dx: number; dy: number } | null;
  knobX: number;
  knobY: number;
}

export function computeStickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzonePx: number = 8
): StickVectorResult {
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist <= deadzonePx || maxRadius <= 0) {
    return { move: null, knobX: 0, knobY: 0 };
  }
  const nx = dx / dist;
  const ny = dy / dist;
  const clamped = Math.min(dist, maxRadius);
  return {
    move: { dx: nx, dy: ny },
    knobX: nx * clamped,
    knobY: ny * clamped,
  };
}

export interface ClampedCanvasBox {
  left: number;
  top: number;
  pointerX: number;
}

export function clampCanvasBox(
  centerX: number,
  topY: number,
  boxW: number,
  boxH: number,
  canvasW: number,
  canvasH: number,
  margin: number = 8
): ClampedCanvasBox {
  const maxLeft = Math.max(margin, canvasW - margin - boxW);
  const left = Math.max(margin, Math.min(maxLeft, centerX - boxW / 2));
  const maxTop = Math.max(margin, canvasH - margin - boxH);
  const top = Math.max(margin, Math.min(maxTop, topY));
  const pointerMin = left + Math.min(12, boxW / 2);
  const pointerMax = left + boxW - Math.min(12, boxW / 2);
  const pointerX = Math.max(pointerMin, Math.min(pointerMax, centerX));
  return { left, top, pointerX };
}

export function checkLevelComplete(level: LevelDefinition, currentCount: number, inventory: PlayerInventory): boolean {
  switch (level.id) {
    case 1:
      // Rescued dog and cleared at least 2 snowdrifts
      return currentCount >= level.targetCount;
    case 2:
      // Battery jumped
      return currentCount >= level.targetCount;
    case 3:
      // Food bank packages collected
      return currentCount >= level.targetCount;
    case 4:
      // Medical cannabis acquired
      return inventory.hasCannabisPrescription;
    case 5:
      // Burning car extinguished by mechanic
      return inventory.hasMechanicRescue;
    case 6:
      // Flood valve turned off
      return inventory.floodValveClosed;
    case 7:
      // Bottles collected for return
      return currentCount >= level.targetCount;
    case 8:
      // Found the pristine whisky with unbroken glass
      return inventory.hasWhiskySpecialGlass;
    case 9:
      // Wrapped all gifts & tree prepared
      return currentCount >= level.targetCount;
    case 10:
      // Level 10 celebration
      return true;
    default:
      return currentCount >= level.targetCount;
  }
}

export function createInitialInventory(): PlayerInventory {
  return {
    moneyKz: 20,
    bottlesCollected: 0,
    hasCables: false,
    foodItemsCollected: 0,
    hasCannabisPrescription: false,
    hasMechanicRescue: false,
    floodValveClosed: false,
    hasWhiskySpecialGlass: false,
    giftsWrapped: 0,
    totalGiftsOpened: 0,
  };
}

export function loadGameSave(): GameSaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        highestUnlockedLevel: Math.max(1, Math.min(10, parsed.highestUnlockedLevel || 1)),
        totalBottlesReturned: parsed.totalBottlesReturned || 0,
        totalMoneyKz: parsed.totalMoneyKz || 20,
        unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
        soundEnabled: parsed.soundEnabled !== false,
      };
    }
  } catch {
    // Fallback if storage fails or disabled
  }
  return {
    highestUnlockedLevel: 1,
    totalBottlesReturned: 0,
    totalMoneyKz: 20,
    unlockedAchievements: ['FIRST_STEPS'],
    soundEnabled: true,
  };
}

export function saveGameProgress(data: Partial<GameSaveData>): void {
  try {
    const current = loadGameSave();
    const updated: GameSaveData = {
      ...current,
      ...data,
      highestUnlockedLevel: Math.max(current.highestUnlockedLevel, data.highestUnlockedLevel || 1),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Storage fail safe
  }
}

export interface ChristmasGiftReward {
  id: string;
  name: string;
  category: 'speciální' | 'vtipné' | 'lahůdka' | 'legenda';
  icon: string;
  description: string;
  czechLore: string;
}

export const LEVEL_10_GIFTS: ChristmasGiftReward[] = [
  {
    id: 'gift_whisky_glass',
    name: 'Skotská Whisky & Speciální Sklenice pro Kajdu',
    category: 'legenda',
    icon: '🥃',
    description: 'Jediná nepobouchaná dárková kazeta z Globusu pro Kajdu pod stromeček!',
    czechLore: 'Kajda září štěstím! Žádná prasklinka, čistý křišťál pod vánoční jedličku.',
  },
  {
    id: 'gift_dog_bone',
    name: 'Královské Vánoční Maso pro Betynku',
    category: 'lahůdka',
    icon: '🥩',
    description: 'Hnědá jezevčice Betynka dostala pořádný flák svátečního masa a radostně vrtí ocáskem.',
    czechLore: 'Věrná psí parťačka Betynka tě provedla sněhem, mrazem i potopou. Šťavnaté masíčko si zaslouží!',
  },
  {
    id: 'gift_cannabis_drops',
    name: 'Léčebné Konopí k Inhalaci z Lékárny U Hradeb',
    category: 'speciální',
    icon: '🌿',
    description: '100% legální léčebné konopí k inhalaci na e-recept od profi lékárnic Kláry a Petry z Lékárny U Hradeb.',
    czechLore: 'Vánoční klid bez bolesti zaručen. Děda má přesnou dávku k inhalaci z Lékárny U Hradeb.',
  },
  {
    id: 'gift_car_warranty',
    name: 'Poukázka na Doživotní Opravy od Automechanika Mirka',
    category: 'vtipné',
    icon: '🔧',
    description: 'Zachránce tvého auta z hořících plamenů nabízí své montérky navždy.',
    czechLore: 'Když ti auto začne hořet na Štědrý den, Mirek přijede i se startovacími kabely a pěnou.',
  },
  {
    id: 'gift_golden_bottle',
    name: 'Zlatý Nevratný Lahváč Vánočního Šampiona',
    category: 'legenda',
    icon: '🍺',
    description: 'Tento lahváč se nevrací do automatu. Zůstává navždy jako trofej!',
    czechLore: 'DEV:PIPAP certifikát sběrače roku. Vráceno přes desítky přepravek.',
  },
  {
    id: 'gift_food_feast',
    name: 'Štědrovečerní Balíček od Jany a Lukáše',
    category: 'lahůdka',
    icon: '🍲',
    description: 'Bohatá potravinová pomoc od Jany a Lukáše, která zahřeje na těle i na duši.',
    czechLore: 'Vánočka, bramborový salát a dobroty bez starostí. Poděl se i se sousedem Novákem!',
  },
  {
    id: 'gift_warm_sweater',
    name: 'Pletený Svetr s motivem Betynky v Závěji',
    category: 'vtipné',
    icon: '🧶',
    description: 'Nekouše, hřeje i v -20°C a kalamita tě v něm nezaskočí.',
    czechLore: 'Originální kousek s vyšitou Betynkou z vánočních trhů. Soused závidí.',
  },
  {
    id: 'gift_snow_chains',
    name: 'Nové Startovací Kabely & Sněhové Řetězy',
    category: 'speciální',
    icon: '🔋',
    description: 'Už nikdy tě nepřekvapí vybitá autobaterie v kalamitě.',
    czechLore: 'Pro souseda Nováka z druhého patra. Ať mu Škodovka chytne na první škrtnutí.',
  },
];
