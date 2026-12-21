import React, { useEffect, useRef, useState, useCallback } from 'react';
import { InteractiveEntity, LevelDefinition, PlayerInventory, Position } from '../types/game';
import { calculateDistance, isEntityInteractable, isEntityNearDog, calculateBottleReward, getCompassDirection, clampCanvasBox } from '../game/rules';
import { sounds } from '../services/soundEffects';

interface CanvasGameProps {
  level: LevelDefinition;
  inventory: PlayerInventory;
  onUpdateInventory: (inv: Partial<PlayerInventory>) => void;
  onProgressChange: (count: number) => void;
  onLevelSuccess: () => void;
  onAddLog: (msg: string) => void;
  onDogBark: () => void;
  onNearestChange?: (hasTarget: boolean) => void;
  virtualMove: { dx: number; dy: number } | null;
  actionTriggered: boolean;
  onActionConsumed: () => void;
  barkTriggered?: boolean;
  onBarkConsumed?: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
  life: number;
  maxLife: number;
}

interface Footprint {
  x: number;
  y: number;
  angle: number;
  alpha: number;
  isDog: boolean;
}

interface FloatingText {
  id: number;
  text: string;
  x: number;
  y: number;
  alpha: number;
  color: string;
}

export const CanvasGame: React.FC<CanvasGameProps> = ({
  level,
  inventory,
  onUpdateInventory,
  onProgressChange,
  onLevelSuccess,
  onAddLog,
  onDogBark,
  onNearestChange,
  virtualMove,
  actionTriggered,
  onActionConsumed,
  barkTriggered = false,
  onBarkConsumed,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Simulation state held in refs for 60fps performance without React re-render lag
  const playerRef = useRef<Position>({ ...level.initialPlayerPos });
  const playerVelRef = useRef<Position>({ x: 0, y: 0 });
  const playerFacingRef = useRef<'left' | 'right'>('right');
  const playerWalkCycleRef = useRef<number>(0);

  const dogRef = useRef<Position>({ ...level.initialDogPos });
  const dogFacingRef = useRef<'left' | 'right'>('right');
  const dogWagRef = useRef<number>(0);
  const dogBubbleRef = useRef<{ text: string; timer: number } | null>(null);

  const entitiesRef = useRef<InteractiveEntity[]>(JSON.parse(JSON.stringify(level.entities)));
  const progressCountRef = useRef<number>(0);
  const targetCountRef = useRef<number>(level.targetCount);

  const particlesRef = useRef<Particle[]>([]);
  const footprintsRef = useRef<Footprint[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const nextFloatId = useRef<number>(1);
  const barkWavesRef = useRef<{ x: number; y: number; radius: number; alpha: number }[]>([]);
  const sniffHighlightRef = useRef<{ id: string; timer: number } | null>(null);

  const keysPressed = useRef<Set<string>>(new Set());
  const touchDestination = useRef<Position | null>(null);
  const autoInteractEntityIdRef = useRef<string | null>(null);
  const activeCanvasPointerIdRef = useRef<number | null>(null);
  const hasDraggedCanvasRef = useRef<boolean>(false);
  const pointerDownCanvasPosRef = useRef<Position | null>(null);
  const lastNearestFlagRef = useRef<boolean>(false);
  const [nearestEntity, setNearestEntity] = useState<InteractiveEntity | null>(null);

  // Keep live refs for 60fps loop & event handlers to prevent stale closures
  const inventoryRef = useRef<PlayerInventory>(inventory);
  useEffect(() => {
    inventoryRef.current = inventory;
  }, [inventory]);

  const virtualMoveRef = useRef<{ dx: number; dy: number } | null>(virtualMove);
  useEffect(() => {
    virtualMoveRef.current = virtualMove;
  }, [virtualMove]);

  const levelCompletedRef = useRef<boolean>(false);

  // Local level state flags for multi-step per-level mission progression
  const localFlagsRef = useRef({
    hasShovel: false,
    hasShedKey: false,
    hasCables: false,
    hasFoodVoucher: false,
    packedFoodBox: false,
    hasRecipeVerified: false,
    hasDosePrepared: false,
    hasCannabisPrescription: false,
    hasFireGloves: false,
    hasMechanicRescue: false,
    hasWrench: false,
    debrisCleared: false,
    floodValveClosed: false,
    talkedToKajda: false,
    hasWhiskyBox: false,
    paidWhisky: false,
    hasWhiskySpecialGlass: false,
  });

  // Sync level change
  useEffect(() => {
    playerRef.current = { ...level.initialPlayerPos };
    dogRef.current = { ...level.initialDogPos };
    entitiesRef.current = JSON.parse(JSON.stringify(level.entities));
    progressCountRef.current = 0;
    targetCountRef.current = level.targetCount;
    levelCompletedRef.current = false;
    footprintsRef.current = [];
    particlesRef.current = [];
    barkWavesRef.current = [];
    sniffHighlightRef.current = null;
    touchDestination.current = null;
    autoInteractEntityIdRef.current = null;
    activeCanvasPointerIdRef.current = null;
    lastNearestFlagRef.current = false;
    onNearestChange?.(false);
    localFlagsRef.current = {
      hasShovel: false,
      hasShedKey: false,
      hasCables: false,
      hasFoodVoucher: false,
      packedFoodBox: false,
      hasRecipeVerified: false,
      hasDosePrepared: false,
      hasCannabisPrescription: false,
      hasFireGloves: false,
      hasMechanicRescue: false,
      hasWrench: false,
      debrisCleared: false,
      floodValveClosed: false,
      talkedToKajda: false,
      hasWhiskyBox: false,
      paidWhisky: false,
      hasWhiskySpecialGlass: false,
    };
    onProgressChange(0);
    dogBubbleRef.current = {
      text: level.id === 1 ? 'Kňučím v závěji! Najdi lopatu!' : 'Haf! Betynka je s tebou!',
      timer: 180,
    };
  }, [level, onProgressChange]);

  const interactActionRef = useRef<() => void>(() => {});
  const barkActionRef = useRef<() => void>(() => {});

  // Key listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Avoid scrolling on space/arrows
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      keysPressed.current.add(e.code);
      keysPressed.current.add(e.key.toLowerCase());

      if (e.code === 'Space' || e.key.toLowerCase() === 'e') {
        interactActionRef.current();
      }
      if (e.key.toLowerCase() === 'b' || e.key.toLowerCase() === 'h') {
        barkActionRef.current();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.code);
      keysPressed.current.delete(e.key.toLowerCase());
    };

    const handleBlur = () => {
      keysPressed.current.clear();
      touchDestination.current = null;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [level]);

  // Handle external virtual action (from mobile button)
  useEffect(() => {
    if (actionTriggered) {
      interactActionRef.current();
      onActionConsumed();
    }
  }, [actionTriggered, onActionConsumed]);

  // Handle external bark trigger (from mobile "Haf!" or HUD "Betynka" button)
  useEffect(() => {
    if (barkTriggered) {
      barkActionRef.current();
      onBarkConsumed?.();
    }
  }, [barkTriggered, onBarkConsumed]);

  const addFloatingText = (text: string, x: number, y: number, color: string = '#fef08a') => {
    floatingTextsRef.current.push({
      id: nextFloatId.current++,
      text,
      x,
      y,
      alpha: 1,
      color,
    });
  };

  const getNextLogicalEntity = useCallback((uncollected: InteractiveEntity[]): InteractiveEntity | null => {
    const flags = localFlagsRef.current;
    const byId = (id: string) => uncollected.find((e) => e.id === id);

    switch (level.id) {
      case 1: {
        if (!flags.hasShovel) return byId('shovel_tool') || null;
        const drifts = uncollected.filter((e) => e.type === 'snowdrift');
        if (drifts.length > 0) {
          drifts.sort((a, b) => calculateDistance(playerRef.current, a) - calculateDistance(playerRef.current, b));
          return drifts[0];
        }
        return byId('dog_betynka') || null;
      }
      case 2:
        if (!flags.hasShedKey) return byId('npc_novak') || null;
        if (!flags.hasCables) return byId('cables_shed') || null;
        return byId('car_neighbor') || null;
      case 3: {
        if (!flags.hasFoodVoucher) return byId('npc_jana') || null;
        const foods = uncollected.filter((e) => e.type === 'food_item');
        if (foods.length > 0) {
          foods.sort((a, b) => calculateDistance(playerRef.current, a) - calculateDistance(playerRef.current, b));
          return foods[0];
        }
        return byId('npc_lukas') || null;
      }
      case 4:
        if (!flags.hasRecipeVerified) return byId('npc_pharm_klara') || null;
        if (!flags.hasDosePrepared) return byId('npc_pharm_petra') || null;
        return byId('pharmacy_counter') || null;
      case 5:
        if (!flags.hasFireGloves) return byId('tool_fire_gloves') || null;
        if (!flags.hasMechanicRescue) return byId('mirek_mechanic') || null;
        return byId('burning_car') || null;
      case 6:
        if (!flags.hasWrench) return byId('tool_wrench') || null;
        if (!flags.debrisCleared) return byId('debris_gate') || null;
        return byId('flood_valve') || null;
      case 7: {
        const bottles = uncollected.filter((e) => e.type === 'bottle');
        if (bottles.length > 0) {
          bottles.sort((a, b) => calculateDistance(playerRef.current, a) - calculateDistance(playerRef.current, b));
          return bottles[0];
        }
        return byId('bottle_machine') || null;
      }
      case 8:
        if (!flags.talkedToKajda) return byId('npc_kajda') || null;
        if (!flags.hasWhiskyBox) return byId('box_pristine') || null;
        if (!flags.paidWhisky) return byId('npc_cashier') || null;
        return byId('npc_kajda') || null;
      case 9: {
        const gifts = uncollected.filter((e) => e.type === 'gift');
        if (gifts.length > 0) {
          gifts.sort((a, b) => calculateDistance(playerRef.current, a) - calculateDistance(playerRef.current, b));
          return gifts[0];
        }
        return byId('xmas_tree') || null;
      }
      default:
        return null;
    }
  }, [level.id]);

  const triggerDogBark = useCallback(() => {
    sounds.playDogBark();
    dogWagRef.current += 20;

    const isTrapped = level.id === 1 && entitiesRef.current.some((e) => e.type === 'dog' && !e.collected);
    const activeDogPos = isTrapped
      ? entitiesRef.current.find((e) => e.type === 'dog') || dogRef.current
      : dogRef.current;

    // Emit expanding cyan sniff radar wave from Betynka
    barkWavesRef.current.push({ x: activeDogPos.x, y: activeDogPos.y, radius: 14, alpha: 1 });
    barkWavesRef.current.push({ x: activeDogPos.x, y: activeDogPos.y, radius: 4, alpha: 0.75 });

    const uncollected = entitiesRef.current.filter((e) => !e.collected);
    const smartTarget = getNextLogicalEntity(uncollected);

    // Also check any collectible bottles or smart objective near Betynka
    const validNearby = uncollected.filter(
      (e) =>
        !e.customData?.decorative &&
        e.id !== 'box_broken_1' &&
        e.id !== 'box_broken_2' &&
        e.id !== 'box_soldout' &&
        (e.type === 'bottle' || e.id === smartTarget?.id) &&
        isEntityNearDog(activeDogPos, e)
    );

    if (validNearby.length > 0) {
      validNearby.sort((a, b) => calculateDistance(activeDogPos, a) - calculateDistance(activeDogPos, b));
      const item = validNearby[0];
      const shortName = item.label.split('(')[0].trim();
      sniffHighlightRef.current = { id: item.id, timer: 160 };
      dogBubbleRef.current = {
        text: `Čenich: ${shortName}!`,
        timer: 160,
      };
      addFloatingText('Haf! Čenichám tady! 🐾', activeDogPos.x, activeDogPos.y - 32, '#38bdf8');
      onAddLog(`Betynka vyčenichala nablízku: ${shortName}`);
    } else if (smartTarget) {
      sniffHighlightRef.current = { id: smartTarget.id, timer: 170 };
      const dirLabel = getCompassDirection(playerRef.current, smartTarget);
      const shortName = smartTarget.label.split('(')[0].trim();

      dogBubbleRef.current = {
        text: `Haf! Cíl je ${dirLabel}! 🐾`,
        timer: 160,
      };
      addFloatingText(`Haf! (${dirLabel}) 🐾`, activeDogPos.x, activeDogPos.y - 32, '#38bdf8');
      onAddLog(`Betynka radí: ${shortName} (${dirLabel})`);
    } else {
      dogBubbleRef.current = { text: 'Haf-haf! Vše hotovo! 🎄', timer: 120 };
      addFloatingText('Haf-haf! 🐕', activeDogPos.x, activeDogPos.y - 32, '#cbd5e1');
    }
  }, [getNextLogicalEntity, level.id, onAddLog]);

  barkActionRef.current = triggerDogBark;

  const completeCurrentLevel = (delayMs: number) => {
    if (levelCompletedRef.current) return;
    levelCompletedRef.current = true;
    sounds.playLevelSuccess();
    setTimeout(() => onLevelSuccess(), delayMs);
  };

  const isPersistentNpcExhausted = (entity: InteractiveEntity): boolean => {
    const flags = localFlagsRef.current;
    if (entity.customData?.decorative) return true;
    switch (entity.id) {
      case 'npc_novak':
        return flags.hasShedKey;
      case 'npc_jana':
        return flags.hasFoodVoucher;
      case 'npc_lukas':
        return flags.packedFoodBox;
      case 'npc_pharm_klara':
        return flags.hasRecipeVerified;
      case 'npc_pharm_petra':
        return flags.hasDosePrepared;
      case 'npc_cashier':
        return flags.paidWhisky;
      case 'npc_kajda':
        return flags.talkedToKajda && !flags.paidWhisky;
      default:
        return false;
    }
  };

  // Execute action on nearby entity
  const handleInteractAction = () => {
    if (levelCompletedRef.current) return;
    const playerPos = playerRef.current;
    const candidates = entitiesRef.current.filter(
      (e) => !e.collected && isEntityInteractable(playerPos, e)
    );

    if (candidates.length === 0) {
      triggerDogBark();
      return;
    }

    // Prioritize active actionable targets over decorative/completed persistent NPCs
    candidates.sort((a, b) => {
      const aDone = isPersistentNpcExhausted(a) ? 1 : 0;
      const bDone = isPersistentNpcExhausted(b) ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      return calculateDistance(playerPos, a) - calculateDistance(playerPos, b);
    });
    const target = candidates[0];
    const flags = localFlagsRef.current;

    if (target.type === 'bottle') {
      target.collected = true;
      const isGold = target.label.toLowerCase().includes('zlatý') || target.label.toLowerCase().includes('15 kč');
      const reward = calculateBottleReward(isGold);
      sounds.playBottlePickup();
      onUpdateInventory({
        bottlesCollected: inventoryRef.current.bottlesCollected + 1,
        moneyKz: inventoryRef.current.moneyKz + reward,
      });
      addFloatingText(`+${reward} Kč (Lahváč!)`, target.x, target.y - 20, '#4ade80');
      onAddLog(`Vrácen lahváč: +${reward} Kč`);

      if (level.id === 7) {
        progressCountRef.current += 1;
        onProgressChange(progressCountRef.current);
        const remainingBottles = entitiesRef.current.filter((e) => e.type === 'bottle' && !e.collected).length;
        if (remainingBottles === 0) {
          dogBubbleRef.current = { text: 'Šup k automatu vpravo! ♻️', timer: 180 };
          onAddLog('Všechny lahváče máš! Odevzdej přepravku do zeleného automatu vpravo!');
        }
      }
    } else if (target.type === 'tool') {
      target.collected = true;
      sounds.playClick();
      const toolType = target.customData?.toolType;
      if (toolType === 'shovel') {
        flags.hasShovel = true;
        progressCountRef.current += 1;
        onProgressChange(progressCountRef.current);
        addFloatingText('Lopata v ruce! 🪏 (1/5)', target.x, target.y - 24, '#38bdf8');
        onAddLog('Máš sněžnou lopatu! Teď proházej všechny 3 závěje k Betynce.');
        dogBubbleRef.current = { text: 'Hurá, proházej ke mně cestu!', timer: 160 };
      } else if (toolType === 'gloves') {
        flags.hasFireGloves = true;
        progressCountRef.current += 1;
        onProgressChange(progressCountRef.current);
        addFloatingText('Protipožární rukavice! 🧤', target.x, target.y - 24, '#fb923c');
        onAddLog('Máš protipožární rukavice! Nezapomeň na mechanika Mirka.');
      } else if (toolType === 'wrench') {
        flags.hasWrench = true;
        progressCountRef.current += 1;
        onProgressChange(progressCountRef.current);
        addFloatingText('Těžký hasák získán! 🔧 (1/3)', target.x, target.y - 24, '#facc15');
        onAddLog('Máš hasák! Odstraň zaseknuté prkno uprostřed česla.');
      }
    } else if (target.type === 'npc') {
      if (target.customData?.decorative) {
        sounds.playClick();
        addFloatingText(target.customData.dialogue || 'Veselé Vánoce!', target.x, target.y - 34, '#fde047');
        onAddLog(`${target.customData.name}: ${target.customData.dialogue}`);
        return;
      }

      if (target.id === 'npc_novak') {
        if (!flags.hasShedKey) {
          flags.hasShedKey = true;
          sounds.playCash();
          progressCountRef.current += 1;
          onProgressChange(progressCountRef.current);
          target.label = 'Pan Novák (Čeká u Škodovky)';
          addFloatingText('Klíč od kůlny získán! 🔑 (1/3)', target.x, target.y - 32, '#facc15');
          onAddLog('Pan Novák ti dal klíč od kůlny! Skoč pro kabely.');
          dogBubbleRef.current = { text: 'Odemkneme kůlnu nahoře!', timer: 150 };
        } else {
          sounds.playClick();
          addFloatingText('Novák: Kabely jsou v kůlně! 🔑', target.x, target.y - 32, '#cbd5e1');
        }
      } else if (target.id === 'npc_jana') {
        if (!flags.hasFoodVoucher) {
          flags.hasFoodVoucher = true;
          sounds.playCash();
          progressCountRef.current += 1;
          onProgressChange(progressCountRef.current);
          target.label = 'Jana (Výdejní lístek předán ✓)';
          addFloatingText('Jana: Tady máš lístek! 📋 (1/5)', target.x, target.y - 32, '#4ade80');
          onAddLog('Jana z potravinové pomoci ti dala lístek. Posbírej 3 dobroty a dojdi k Lukášovi!');
          dogBubbleRef.current = { text: 'Super! Šup pro dobroty!', timer: 150 };
        } else {
          sounds.playClick();
          addFloatingText('Jana: Nezapomeň na salát i maso!', target.x, target.y - 32, '#cbd5e1');
        }
      } else if (target.id === 'npc_lukas') {
        const remainingFood = entitiesRef.current.filter((e) => e.type === 'food_item' && !e.collected).length;
        if (!flags.hasFoodVoucher || remainingFood > 0) {
          sounds.playClick();
          addFloatingText(
            !flags.hasFoodVoucher ? 'Nejdřív se zapiš u Jany! 📋' : `Lukáš: Chybí ti ještě ${remainingFood} dobrota!`,
            target.x,
            target.y - 32,
            '#f87171'
          );
          dogBubbleRef.current = { text: !flags.hasFoodVoucher ? 'Nejprve za Janou!' : 'Sesbírej všechny dobroty!', timer: 140 };
          return;
        }
        if (!flags.packedFoodBox) {
          flags.packedFoodBox = true;
          sounds.playCash();
          progressCountRef.current += 1;
          onProgressChange(progressCountRef.current);
          addFloatingText('Lukáš zabalil tašku! 🎁🍲 (5/5)', target.x, target.y - 32, '#4ade80');
          onAddLog('Jana a Lukáš společně nachystali plnou vánoční tašku potravinové pomoci!');
          completeCurrentLevel(900);
        }
      } else if (target.id === 'npc_pharm_klara') {
        if (!flags.hasRecipeVerified) {
          flags.hasRecipeVerified = true;
          sounds.playCash();
          progressCountRef.current += 1;
          onProgressChange(progressCountRef.current);
          target.label = 'Profi lékárnice Klára (e-Recept ověřen ✓)';
          addFloatingText('Klára: e-Recept platný! 📱✅ (1/3)', target.x, target.y - 32, '#34d399');
          onAddLog('Profi lékárnice Klára v Lékárně U Hradeb ověřila e-recept. Pokračuj k Petře!');
          dogBubbleRef.current = { text: 'Teď za lékárnicí Petrou!', timer: 150 };
        } else {
          sounds.playClick();
          addFloatingText('Klára: Petra ti připraví dávku!', target.x, target.y - 32, '#cbd5e1');
        }
      } else if (target.id === 'npc_pharm_petra') {
        if (!flags.hasRecipeVerified) {
          sounds.playClick();
          addFloatingText('Petra: Nejprve ověř e-Recept u Kláry! 📱', target.x, target.y - 32, '#f87171');
          dogBubbleRef.current = { text: 'Nejdřív ke Kláře vlevo!', timer: 140 };
          return;
        }
        if (!flags.hasDosePrepared) {
          flags.hasDosePrepared = true;
          sounds.playCash();
          progressCountRef.current += 1;
          onProgressChange(progressCountRef.current);
          target.label = 'Profi lékárnice Petra (Dávka v okénku ✓)';
          addFloatingText('Petra: Dávka připravena! ⚗️ (2/3)', target.x, target.y - 32, '#34d399');
          onAddLog('Lékárnice Petra odemkla trezor a připravila dózu k výdejnímu okénku!');
          dogBubbleRef.current = { text: 'Vyzvedni dózu vpravo!', timer: 150 };
        } else {
          sounds.playClick();
          addFloatingText('Petra: Dóza čeká u okénka vpravo!', target.x, target.y - 32, '#cbd5e1');
        }
      } else if (target.id === 'npc_kajda') {
        if (!flags.talkedToKajda) {
          flags.talkedToKajda = true;
          sounds.playClick();
          progressCountRef.current += 1;
          onProgressChange(progressCountRef.current);
          target.label = 'Kajda (Čeká na zaplacenou whisky pod stromeček)';
          addFloatingText('Kajda: Sežeň celou whisky pod stromeček! 🥃 (1/4)', target.x, target.y - 32, '#facc15');
          onAddLog('Kajda shání nerozbitou whisky se sklenicí pod stromeček! Hledej vzadu v regálu.');
          dogBubbleRef.current = { text: 'Najdeme celou krabici vzadu!', timer: 160 };
        } else if (!flags.hasWhiskyBox) {
          sounds.playClick();
          addFloatingText('Kajda: Pozor, v regálu jsou rozbité! 🔍', target.x, target.y - 32, '#fbbf24');
        } else if (!flags.paidWhisky) {
          sounds.playClick();
          addFloatingText('Kajda: Nejdřív ji zaplať u pokladny! 💳', target.x, target.y - 32, '#f87171');
        } else if (!flags.hasWhiskySpecialGlass) {
          flags.hasWhiskySpecialGlass = true;
          inventoryRef.current.hasWhiskySpecialGlass = true;
          onUpdateInventory({ hasWhiskySpecialGlass: true });
          sounds.playBottlePickup();
          sounds.playCash();
          progressCountRef.current += 1;
          onProgressChange(progressCountRef.current);
          addFloatingText('KAJDA MÁ WHISKY POD STROMEČEK! 🎄🥃 (4/4)', target.x, target.y - 34, '#4ade80');
          onAddLog('Předal jsi neporušenou whisky se sklenicí Kajdovi pod stromeček!');
          completeCurrentLevel(1000);
        }
      } else if (target.id === 'npc_cashier') {
        if (!flags.hasWhiskyBox) {
          sounds.playClick();
          addFloatingText('Pokladní: Nemáš žádnou neporušenou kazetu! 🛒', target.x, target.y - 32, '#f87171');
          dogBubbleRef.current = { text: !flags.talkedToKajda ? 'Nejdřív za Kajdou!' : 'Najdi celou kazetu v regálu!', timer: 150 };
          return;
        }
        if (!flags.paidWhisky) {
          flags.paidWhisky = true;
          sounds.playCash();
          progressCountRef.current += 1;
          onProgressChange(progressCountRef.current);
          target.label = 'Pokladna Globus (Zaplaceno ✓)';
          addFloatingText('Zaplaceno! Běž ke Kajdovi! 💳✅ (3/4)', target.x, target.y - 32, '#4ade80');
          onAddLog('Whisky zaplacena u pokladny Globusu! Vrať se ke Kajdovi ke vchodu.');
          dogBubbleRef.current = { text: 'Zpátky ke Kajdovi vlevo!', timer: 160 };
        } else {
          sounds.playClick();
          addFloatingText('Pokladní: Účtenku máš, utíkej ke Kajdovi!', target.x, target.y - 32, '#cbd5e1');
        }
      }
    } else if (target.type === 'snowdrift') {
      if (!flags.hasShovel) {
        sounds.playClick();
        addFloatingText('Nejdříve vezmi lopatu u lampy! 🪏', target.x, target.y - 24, '#f87171');
        dogBubbleRef.current = { text: 'Lopata je u lampy vlevo!', timer: 140 };
        return;
      }
      target.collected = true;
      sounds.playShovel();
      progressCountRef.current += 1;
      onProgressChange(progressCountRef.current);
      addFloatingText('Odházeno! ❄️', target.x, target.y - 20, '#93c5fd');
      onAddLog('Sněhová závěj úspěšně odházena lopatou!');

      for (let i = 0; i < 15; i++) {
        particlesRef.current.push({
          x: target.x + (Math.random() - 0.5) * 30,
          y: target.y + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 4,
          vy: -Math.random() * 3 - 1,
          size: Math.random() * 3 + 2,
          alpha: 1,
          color: '#ffffff',
          life: 0,
          maxLife: 25,
        });
      }

      const remainingDrifts = entitiesRef.current.filter((e) => e.type === 'snowdrift' && !e.collected).length;
      if (remainingDrifts === 0) {
        dogBubbleRef.current = { text: 'Cesta je volná! Zachraň mě! 🐾', timer: 160 };
      }
    } else if (target.type === 'dog' && level.id === 1) {
      const remainingDrifts = entitiesRef.current.filter((e) => e.type === 'snowdrift' && !e.collected).length;
      if (remainingDrifts > 0) {
        sounds.playDogBark();
        addFloatingText(`Proházej ještě ${remainingDrifts} závěj(e)! ❄️`, target.x, target.y - 25, '#f87171');
        dogBubbleRef.current = { text: `Zbývají ${remainingDrifts} závěje přede mnou!`, timer: 150 };
        return;
      }
      target.collected = true;
      dogRef.current = { x: target.x, y: target.y };
      sounds.playDogBark();
      progressCountRef.current += 1;
      onProgressChange(progressCountRef.current);
      dogBubbleRef.current = { text: 'Díky za záchranu! 🐾', timer: 200 };
      addFloatingText('Betynka zachráněna! ❤️ (5/5)', target.x, target.y - 25, '#f43f5e');
      onAddLog('Jezevčice Betynka byla zachráněna ze závěje a radostně vrtí ocáskem!');
      completeCurrentLevel(900);
    } else if (target.type === 'cable') {
      if (!flags.hasShedKey) {
        sounds.playClick();
        addFloatingText('Kůlna zamčená! Promluv s panem Novákem! 🔑', target.x, target.y - 25, '#f87171');
        dogBubbleRef.current = { text: 'Klíč od kůlny má pan Novák!', timer: 150 };
        return;
      }
      target.collected = true;
      sounds.playClick();
      flags.hasCables = true;
      inventoryRef.current.hasCables = true;
      progressCountRef.current += 1;
      onProgressChange(progressCountRef.current);
      onUpdateInventory({ hasCables: true });
      addFloatingText('Kabely získány! 🔌 (2/3)', target.x, target.y - 25, '#fbbf24');
      onAddLog('Máš startovací kabely! Rychle ke Škodovce pana Nováka!');
      dogBubbleRef.current = { text: 'Šup ke Škodovce!', timer: 150 };
    } else if (target.type === 'car' && level.id === 2) {
      if (!flags.hasShedKey) {
        addFloatingText('Nejprve si vezmi klíč od pana Nováka! 🔑', target.x, target.y - 45, '#f87171');
        sounds.playClick();
        return;
      }
      if (!flags.hasCables) {
        dogBubbleRef.current = { text: 'Nejdříve seber kabely v kůlně!', timer: 140 };
        addFloatingText('Nejprve najdi kabely v kůlně! ⚠️', target.x, target.y - 45, '#f87171');
        sounds.playClick();
        return;
      }
      target.collected = true;
      sounds.playCarEngine();
      progressCountRef.current += 1;
      onProgressChange(progressCountRef.current);
      for (let i = 0; i < 25; i++) {
        particlesRef.current.push({
          x: target.x - 25 + (Math.random() - 0.5) * 20,
          y: target.y - 10 + (Math.random() - 0.5) * 15,
          vx: (Math.random() - 0.5) * 6,
          vy: -Math.random() * 5 - 2,
          size: Math.random() * 3 + 2,
          alpha: 1,
          color: Math.random() > 0.5 ? '#facc15' : '#38bdf8',
          life: 0,
          maxLife: 35,
        });
      }
      addFloatingText('ŠKODOVKA NASTARTOVÁNA! VROOOM! 🚗💨 (3/3)', target.x, target.y - 45, '#4ade80');
      onAddLog('Kabely zapojeny! Motor Škodovky pana Nováka naskočil!');
      completeCurrentLevel(1000);
    } else if (target.type === 'food_item') {
      if (!flags.hasFoodVoucher) {
        sounds.playClick();
        addFloatingText('Nejprve se zapiš u Jany pro lístek! 📋', target.x, target.y - 24, '#f87171');
        dogBubbleRef.current = { text: 'Zapiš se u Jany vlevo!', timer: 140 };
        return;
      }
      target.collected = true;
      sounds.playCash();
      progressCountRef.current += 1;
      onProgressChange(progressCountRef.current);
      addFloatingText(`Sebráno: ${target.label.split('(')[0]} 🍲`, target.x, target.y - 20, '#fbbf24');
      onAddLog(`Vyzvednuta potravinová pomoc: ${target.label}`);
      const remainingFood = entitiesRef.current.filter((e) => e.type === 'food_item' && !e.collected).length;
      if (remainingFood === 0) {
        dogBubbleRef.current = { text: 'Vše máme! Teď k Lukášovi! 🎁', timer: 160 };
        onAddLog('Všechny 3 dobroty máš! Zajdi k Lukášovi vpravo zabalit tašku.');
      }
    } else if (target.type === 'pharmacy_jar' && level.id === 4) {
      if (!flags.hasRecipeVerified) {
        sounds.playClick();
        addFloatingText('Nejprve ověř e-Recept u lékárnice Kláry! 📱', target.x, target.y - 25, '#f87171');
        dogBubbleRef.current = { text: 'Za Klárou vlevo!', timer: 140 };
        return;
      }
      if (!flags.hasDosePrepared) {
        sounds.playClick();
        addFloatingText('Lékárnice Petra musí nejprve připravit dávku! ⚗️', target.x, target.y - 25, '#f87171');
        dogBubbleRef.current = { text: 'Požádej Petru uprostřed!', timer: 140 };
        return;
      }
      target.collected = true;
      sounds.playCash();
      flags.hasCannabisPrescription = true;
      inventoryRef.current.hasCannabisPrescription = true;
      progressCountRef.current += 1;
      onProgressChange(progressCountRef.current);
      onUpdateInventory({ hasCannabisPrescription: true });
      addFloatingText('Konopí k inhalaci z Lékárny U Hradeb! 🌿 (3/3)', target.x, target.y - 25, '#4ade80');
      onAddLog('Profi lékárnice Klára a Petra z Lékárny U Hradeb vydaly léčebné konopí k inhalaci na e-recept!');
      completeCurrentLevel(900);
    } else if (target.type === 'mechanic' && level.id === 5) {
      target.collected = true;
      sounds.playDogBark();
      flags.hasMechanicRescue = true;
      progressCountRef.current += 1;
      onProgressChange(progressCountRef.current);
      addFloatingText('Mirek běží s hasičákem! 👨‍🔧🧯', target.x, target.y - 25, '#38bdf8');
      onAddLog('Automechanik Mirek se chopil pěnového hasicího přístroje!');
      dogBubbleRef.current = {
        text: flags.hasFireGloves ? 'Mirek pomůže! Rychle k autu!' : 'Nezapomeň protipožární rukavice!',
        timer: 150,
      };
    } else if (target.type === 'car' && level.id === 5) {
      if (!flags.hasFireGloves) {
        dogBubbleRef.current = { text: 'Vezmi nejdřív protipožární rukavice!', timer: 140 };
        addFloatingText('Pálí to! Vezmi rukavice v dílně! 🧤', target.x, target.y - 45, '#f87171');
        sounds.playClick();
        return;
      }
      if (!flags.hasMechanicRescue) {
        dogBubbleRef.current = { text: 'Běž do servisu pro automechanika Mirka!', timer: 140 };
        addFloatingText('Běž pro Mirka do dílny! ⚠️', target.x, target.y - 45, '#f87171');
        sounds.playClick();
        return;
      }
      target.collected = true;
      sounds.playExtinguisher();
      inventoryRef.current.hasMechanicRescue = true;
      onUpdateInventory({ hasMechanicRescue: true });
      progressCountRef.current += 1;
      onProgressChange(progressCountRef.current);
      for (let i = 0; i < 30; i++) {
        particlesRef.current.push({
          x: target.x - 20 + (Math.random() - 0.5) * 40,
          y: target.y - 15 + (Math.random() - 0.5) * 25,
          vx: (Math.random() - 0.5) * 4,
          vy: -Math.random() * 4 - 1,
          size: Math.random() * 5 + 3,
          alpha: 1,
          color: '#f8fafc',
          life: 0,
          maxLife: 40,
        });
      }
      addFloatingText('PSSSST! Požár uhašen! 🧯💨 (3/3)', target.x, target.y - 45, '#38bdf8');
      onAddLog('Automechanik Mirek uhasil plameny na hořícím autě!');
      completeCurrentLevel(1000);
    } else if (target.type === 'debris' && level.id === 6) {
      if (!flags.hasWrench) {
        sounds.playClick();
        addFloatingText('Bez hasáku prkno nevypáčíš! 🔧', target.x, target.y - 25, '#f87171');
        dogBubbleRef.current = { text: 'Hasák leží na paletě vlevo!', timer: 140 };
        return;
      }
      target.collected = true;
      flags.debrisCleared = true;
      sounds.playShovel();
      progressCountRef.current += 1;
      onProgressChange(progressCountRef.current);
      addFloatingText('Prkno uvolněno! 🪵💦 (2/3)', target.x, target.y - 25, '#38bdf8');
      onAddLog('Zaseknuté prkno u česla uvolněno! Teď otoč stavidlem vpravo.');
      dogBubbleRef.current = { text: 'Teď otoč stavidlem vpravo!', timer: 150 };
    } else if (target.type === 'valve' && level.id === 6) {
      if (!flags.hasWrench) {
        sounds.playClick();
        addFloatingText('Potřebuješ těžký hasák z první palety! 🔧', target.x, target.y - 25, '#f87171');
        return;
      }
      if (!flags.debrisCleared) {
        sounds.playClick();
        addFloatingText('Nejdřív odstraň zaseknuté prkno uprostřed! 🪵', target.x, target.y - 25, '#f87171');
        return;
      }
      target.collected = true;
      sounds.playShovel();
      flags.floodValveClosed = true;
      inventoryRef.current.floodValveClosed = true;
      progressCountRef.current += 1;
      onProgressChange(progressCountRef.current);
      onUpdateInventory({ floodValveClosed: true });
      addFloatingText('Stavidlo uzavřeno! Voda mizí! 🌊⚙️ (3/3)', target.x, target.y - 25, '#38bdf8');
      onAddLog('Uzavřel jsi stavidlo, blesková potopa opadla!');
      completeCurrentLevel(900);
    } else if (target.type === 'machine' && level.id === 7) {
      const remainingBottles = entitiesRef.current.filter((e) => e.type === 'bottle' && !e.collected).length;
      if (remainingBottles > 0) {
        sounds.playClick();
        addFloatingText(`Chybí ještě ${remainingBottles} lahváčů v parku! 🍺`, target.x, target.y - 28, '#f87171');
        dogBubbleRef.current = { text: `Ještě ${remainingBottles} láhve v parku!`, timer: 140 };
        return;
      }
      target.collected = true;
      sounds.playCash();
      onUpdateInventory({ moneyKz: inventoryRef.current.moneyKz + 10 });
      progressCountRef.current += 1;
      onProgressChange(progressCountRef.current);
      addFloatingText('Přepravka vykoupena! +10 Kč bonus! ♻️ (7/7)', target.x, target.y - 28, '#4ade80');
      onAddLog('Výkupní automat spočítal všechny láhve a vyplatil bonus +10 Kč!');
      completeCurrentLevel(900);
    } else if (target.type === 'whisky_box' && level.id === 8) {
      if (!flags.talkedToKajda) {
        sounds.playClick();
        addFloatingText('Promluv si nejdřív s Kajdou u vchodu! 🗣️', target.x, target.y - 28, '#f87171');
        dogBubbleRef.current = { text: 'Kajda stojí u vchodu vlevo!', timer: 140 };
        return;
      }
      if (target.id === 'box_pristine') {
        target.collected = true;
        flags.hasWhiskyBox = true;
        sounds.playBottlePickup();
        progressCountRef.current += 1;
        onProgressChange(progressCountRef.current);
        addFloatingText('CELÁ KAZETA PRO KAJDU! Teď k pokladně! 🥃 (2/4)', target.x, target.y - 30, '#fbbf24');
        onAddLog('Našel jsi jedinou nepoškozenou whisky se sklenicí pro Kajdu! Zaplať ji u pokladny vpravo dole.');
        dogBubbleRef.current = { text: 'Hurá na pokladnu vpravo dole!', timer: 160 };
      } else if (target.id === 'box_soldout') {
        sounds.playClick();
        addFloatingText('Tady je vyprodáno! Hledej vpravo! 🏷️', target.x, target.y - 24, '#f87171');
        onAddLog('Prázdná police – whisky se speciální sklenicí už byla skoro vyprodaná.');
      } else {
        sounds.playClick();
        addFloatingText('Křáp! Rozbitá sklenice... 💥', target.x, target.y - 24, '#ef4444');
        onAddLog('V téhle krabici byla sklenička prasklá. Hledej dál v regálu!');
      }
    } else if (target.type === 'gift') {
      target.collected = true;
      sounds.playCash();
      progressCountRef.current += 1;
      onProgressChange(progressCountRef.current);
      addFloatingText('Dárek nachystán! 🎁✨', target.x, target.y - 22, '#f43f5e');
      onAddLog(`Připraveno: ${target.label}`);
      const remainingGifts = entitiesRef.current.filter((e) => e.type === 'gift' && !e.collected).length;
      if (remainingGifts === 0) {
        dogBubbleRef.current = { text: 'Dárky hotové! Rozsviť stromeček! 🎄', timer: 160 };
        onAddLog('Všechny 4 dárky jsou pod větvemi! Teď rozsviť vánoční stromeček!');
      }
    } else if (target.type === 'tree') {
      const remainingGifts = entitiesRef.current.filter((e) => e.type === 'gift' && !e.collected).length;
      if (remainingGifts > 0) {
        sounds.playClick();
        addFloatingText(`Nejdřív nachystej ještě ${remainingGifts} dárek/y! 🎁`, target.x, target.y - 28, '#f87171');
        dogBubbleRef.current = { text: `Zbývají ${remainingGifts} dárky!`, timer: 140 };
        return;
      }
      target.collected = true;
      sounds.playCash();
      progressCountRef.current += 1;
      onProgressChange(progressCountRef.current);
      addFloatingText('STROMEČEK SVÍTÍ! 🎄✨ (5/5)', target.x, target.y - 30, '#facc15');
      onAddLog('Vánoční stromeček se rozzářil! Ježíšek už nese dárky do 10. levelu!');
      completeCurrentLevel(900);
    }
  };
  interactActionRef.current = handleInteractAction;

  const getCanvasCoords = (clientX: number, clientY: number): Position | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  // Canvas pointer down/move/up for smooth mobile tap-to-interact AND drag-to-steer
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pos = getCanvasCoords(e.clientX, e.clientY);
    if (!pos) return;
    activeCanvasPointerIdRef.current = e.pointerId;
    pointerDownCanvasPosRef.current = pos;
    hasDraggedCanvasRef.current = false;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }

    const tapTolerance = e.pointerType === 'touch' ? 24 : 15;
    const clickedEntity = entitiesRef.current.find(
      (ent) => !ent.collected && calculateDistance(pos, { x: ent.x, y: ent.y }) <= ent.radius + tapTolerance
    );

    if (clickedEntity) {
      if (isEntityInteractable(playerRef.current, clickedEntity)) {
        touchDestination.current = null;
        autoInteractEntityIdRef.current = null;
        handleInteractAction();
      } else {
        touchDestination.current = { x: clickedEntity.x, y: clickedEntity.y };
        autoInteractEntityIdRef.current = clickedEntity.id;
      }
    } else {
      autoInteractEntityIdRef.current = null;
      touchDestination.current = pos;
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeCanvasPointerIdRef.current !== e.pointerId) return;
    const pos = getCanvasCoords(e.clientX, e.clientY);
    if (!pos) return;
    if (
      pointerDownCanvasPosRef.current &&
      calculateDistance(pointerDownCanvasPosRef.current, pos) > 12
    ) {
      hasDraggedCanvasRef.current = true;
      autoInteractEntityIdRef.current = null;
    }
    if (hasDraggedCanvasRef.current) {
      touchDestination.current = pos;
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeCanvasPointerIdRef.current !== e.pointerId) return;
    activeCanvasPointerIdRef.current = null;
    if (hasDraggedCanvasRef.current) {
      touchDestination.current = null;
    }
    hasDraggedCanvasRef.current = false;
    pointerDownCanvasPosRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  // Main 60 FPS animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let lastTime = performance.now();

    const loop = (currentTime: number) => {
      const dt = Math.min((currentTime - lastTime) / 1000, 0.05);
      lastTime = currentTime;

      // 1. Process movement inputs (Keyboard + Touch + Virtual Joystick)
      let moveX = 0;
      let moveY = 0;
      const speed = 190 * dt;

      // Keyboard
      if (keysPressed.current.has('KeyW') || keysPressed.current.has('ArrowUp') || keysPressed.current.has('w')) moveY -= 1;
      if (keysPressed.current.has('KeyS') || keysPressed.current.has('ArrowDown') || keysPressed.current.has('s')) moveY += 1;
      if (keysPressed.current.has('KeyA') || keysPressed.current.has('ArrowLeft') || keysPressed.current.has('a')) moveX -= 1;
      if (keysPressed.current.has('KeyD') || keysPressed.current.has('ArrowRight') || keysPressed.current.has('d')) moveX += 1;

      // Virtual joystick (read via ref to avoid stale closure)
      const vMove = virtualMoveRef.current;
      if (vMove && (vMove.dx !== 0 || vMove.dy !== 0)) {
        moveX += vMove.dx;
        moveY += vMove.dy;
      }

      // Touch destination click
      if (touchDestination.current) {
        const dx = touchDestination.current.x - playerRef.current.x;
        const dy = touchDestination.current.y - playerRef.current.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 8) {
          moveX = dx / dist;
          moveY = dy / dist;
        } else {
          touchDestination.current = null;
        }
      }

      // Normalize diagonal
      const mag = Math.sqrt(moveX * moveX + moveY * moveY);
      if (mag > 0) {
        moveX = (moveX / mag) * speed;
        moveY = (moveY / mag) * speed;

        playerRef.current.x = Math.max(30, Math.min(canvas.width - 30, playerRef.current.x + moveX));
        playerRef.current.y = Math.max(80, Math.min(canvas.height - 40, playerRef.current.y + moveY));

        if (moveX < -0.1) playerFacingRef.current = 'left';
        if (moveX > 0.1) playerFacingRef.current = 'right';

        playerWalkCycleRef.current += dt * 12;

        // Occasional footprint in snow
        if (Math.random() < 0.08 && level.bgType === 'snow_street') {
          footprintsRef.current.push({
            x: playerRef.current.x,
            y: playerRef.current.y + 12,
            angle: Math.atan2(moveY, moveX),
            alpha: 0.6,
            isDog: false,
          });
        }
      }

      const isDogTrappedInLoop = level.id === 1 && entitiesRef.current.some((e) => e.type === 'dog' && !e.collected);

      // 2. Dog following AI with wag and trot (only once Betynka is rescued)
      if (!isDogTrappedInLoop) {
        const dogDx = playerRef.current.x - dogRef.current.x;
        const dogDy = playerRef.current.y - dogRef.current.y;
        const dogDist = Math.sqrt(dogDx * dogDx + dogDy * dogDy);
        const targetDogDist = 45;

        if (dogDist > targetDogDist) {
          const dogSpeed = 160 * dt;
          dogRef.current.x += (dogDx / dogDist) * dogSpeed;
          dogRef.current.y += (dogDy / dogDist) * dogSpeed;
          dogFacingRef.current = dogDx < 0 ? 'left' : 'right';
          dogWagRef.current += dt * 18;

          if (Math.random() < 0.06 && level.bgType === 'snow_street') {
            footprintsRef.current.push({
              x: dogRef.current.x,
              y: dogRef.current.y + 8,
              angle: Math.atan2(dogDy, dogDx),
              alpha: 0.5,
              isDog: true,
            });
          }
        } else {
          dogWagRef.current += dt * 6;
        }
      }

      // Decrement dog speech bubble
      if (dogBubbleRef.current) {
        dogBubbleRef.current.timer -= 1;
        if (dogBubbleRef.current.timer <= 0) dogBubbleRef.current = null;
      }

      // 3. Ambient snowflakes only in outdoor winter scenes
      const isOutdoorSnow = level.bgType === 'snow_street' || level.bgType === 'bottle_park';
      if (particlesRef.current.length < 50 && isOutdoorSnow) {
        particlesRef.current.push({
          x: Math.random() * canvas.width,
          y: -10,
          vx: (Math.random() - 0.2) * 1.5,
          vy: Math.random() * 1.8 + 1.2,
          size: Math.random() * 3 + 1.5,
          alpha: Math.random() * 0.7 + 0.3,
          color: '#ffffff',
          life: 0,
          maxLife: 280,
        });
      }

      // Update particles
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life += 1;
        if (p.life > p.maxLife || p.y > canvas.height + 20) {
          particlesRef.current.splice(i, 1);
        }
      }

      // Update floating texts
      for (let i = floatingTextsRef.current.length - 1; i >= 0; i--) {
        const ft = floatingTextsRef.current[i];
        ft.y -= 25 * dt;
        ft.alpha -= 0.6 * dt;
        if (ft.alpha <= 0) {
          floatingTextsRef.current.splice(i, 1);
        }
      }

      // Auto-interact when arriving at a tapped entity
      if (autoInteractEntityIdRef.current) {
        const targetEnt = entitiesRef.current.find(
          (e) => e.id === autoInteractEntityIdRef.current && !e.collected
        );
        if (!targetEnt) {
          autoInteractEntityIdRef.current = null;
        } else if (isEntityInteractable(playerRef.current, targetEnt)) {
          autoInteractEntityIdRef.current = null;
          touchDestination.current = null;
          interactActionRef.current();
        }
      }

      // Update nearest entity check (prioritize actionable targets over completed persistent NPCs)
      const candidates = entitiesRef.current.filter(
        (e) => !e.collected && isEntityInteractable(playerRef.current, e)
      );
      const hasNearest = candidates.length > 0;
      if (hasNearest !== lastNearestFlagRef.current) {
        lastNearestFlagRef.current = hasNearest;
        onNearestChange?.(hasNearest);
      }
      if (hasNearest) {
        candidates.sort((a, b) => {
          const aDone = isPersistentNpcExhausted(a) ? 1 : 0;
          const bDone = isPersistentNpcExhausted(b) ? 1 : 0;
          if (aDone !== bDone) return aDone - bDone;
          return calculateDistance(playerRef.current, a) - calculateDistance(playerRef.current, b);
        });
        setNearestEntity(candidates[0]);
      } else {
        setNearestEntity(null);
      }

      // -------------------------------------------------------------
      // RENDERING CANVAS
      // -------------------------------------------------------------
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Background rendering per level theme
      renderEnvironmentBackground(ctx, canvas, level.bgType, currentTime);

      // Render footprints in snow
      ctx.fillStyle = 'rgba(148, 163, 184, 0.3)';
      footprintsRef.current.forEach((fp) => {
        ctx.beginPath();
        ctx.ellipse(fp.x, fp.y, fp.isDog ? 2.5 : 4.5, fp.isDog ? 1.5 : 2.5, fp.angle, 0, Math.PI * 2);
        ctx.fill();
      });

      const isDogStillTrapped = level.id === 1 && entitiesRef.current.some((e) => e.type === 'dog' && !e.collected);
      const effectiveDogPos = isDogStillTrapped ? { x: -9999, y: -9999 } : dogRef.current;

      // Render interactive entities (keep cars & trees visible after completion for visual payoff)
      entitiesRef.current.forEach((entity) => {
        if (!entity.collected || entity.type === 'car' || entity.type === 'tree') {
          renderEntity(ctx, entity, playerRef.current, effectiveDogPos, currentTime);
        }
      });

      // Update sniff highlight & bark radar waves
      if (sniffHighlightRef.current) {
        sniffHighlightRef.current.timer -= 1;
        if (sniffHighlightRef.current.timer <= 0) sniffHighlightRef.current = null;
      }
      for (let i = barkWavesRef.current.length - 1; i >= 0; i--) {
        const w = barkWavesRef.current[i];
        w.radius += 165 * dt;
        w.alpha -= 1.35 * dt;
        if (w.alpha <= 0) barkWavesRef.current.splice(i, 1);
      }

      // Render expanding sniff sonar rings from Betynka
      barkWavesRef.current.forEach((wave) => {
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${Math.max(0, wave.alpha).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // Render Brown Dachshund companion (Betynka) once free
      if (!isDogStillTrapped) {
        renderDachshund(ctx, dogRef.current, dogFacingRef.current, dogWagRef.current);
      }

      // Render Player Character
      renderPlayer(ctx, playerRef.current, playerFacingRef.current, playerWalkCycleRef.current);

      // Render Dog Speech Bubble if active
      if (dogBubbleRef.current) {
        const bubblePos = isDogStillTrapped
          ? entitiesRef.current.find((e) => e.type === 'dog') || dogRef.current
          : dogRef.current;
        renderSpeechBubble(ctx, dogBubbleRef.current.text, bubblePos.x, bubblePos.y - 38);
      }

      // Render Weather particles (snowflakes)
      particlesRef.current.forEach((p) => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      });

      // Render Floating Text announcements (+3 Kč, Haf!, Kajda speech, etc.) clamped inside canvas bounds
      floatingTextsRef.current.forEach((ft) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.alpha);
        ctx.font = 'bold 14px system-ui, sans-serif';
        const textW = ctx.measureText(ft.text).width;
        const boxW = Math.min(textW + 20, canvas.width - 16);
        const boxH = 26;
        const clamped = clampCanvasBox(ft.x, ft.y - 18, boxW, boxH, canvas.width, canvas.height, 8);
        const centerX = clamped.left + boxW / 2;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(clamped.left, clamped.top, boxW, boxH, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = ft.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ft.text, centerX, clamped.top + boxH / 2, boxW - 12);
        ctx.restore();
      });

      animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [level]);

  // Helper: Draw richly illustrated environment background based on level theme
  const renderEnvironmentBackground = (
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    theme: string,
    time: number
  ) => {
    const w = canvas.width;
    const h = canvas.height;

    if (theme === 'snow_street') {
      // Starry twilight winter sky with warm horizon glow
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.42);
      skyGrad.addColorStop(0, '#070d1e');
      skyGrad.addColorStop(0.6, '#172554');
      skyGrad.addColorStop(1, '#334155');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h * 0.42);

      // Subtle twinkling stars & crescent moon
      const starPositions = [
        [45, 22], [115, 36], [190, 18], [285, 32], [395, 20], [490, 42], [585, 16], [670, 34], [630, 58],
      ];
      starPositions.forEach(([sx, sy], idx) => {
        const tw = 0.45 + 0.55 * Math.sin(time * 0.003 + idx * 1.7);
        ctx.fillStyle = `rgba(254, 249, 195, ${tw.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, idx % 3 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
        ctx.fill();
      });

      // Crescent Moon
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(650, 46, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0d1836';
      ctx.beginPath();
      ctx.arc(657, 42, 14, 0, Math.PI * 2);
      ctx.fill();

      // Distant snowy hills & evergreen treeline silhouette
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.38);
      ctx.quadraticCurveTo(180, h * 0.27, 360, h * 0.36);
      ctx.quadraticCurveTo(540, h * 0.26, w, h * 0.38);
      ctx.lineTo(w, h * 0.42);
      ctx.lineTo(0, h * 0.42);
      ctx.fill();

      // Charming Czech town houses with pitched snow roofs, chimneys & glowing windows
      const houses = [
        { x: 24, w: 108, y: 66, roofColor: '#7f1d1d', wallColor: '#1e293b', winRows: [86, 124] },
        { x: 152, w: 136, y: 48, roofColor: '#991b1b', wallColor: '#0f172a', winRows: [72, 114] },
        { x: 316, w: 126, y: 74, roofColor: '#3f6212', wallColor: '#1e293b', winRows: [94, 130] },
        { x: 468, w: 148, y: 54, roofColor: '#7c2d12', wallColor: '#0f172a', winRows: [76, 118] },
      ];

      houses.forEach((house, hIdx) => {
        const wallH = h * 0.38 - house.y;
        // Chimney
        ctx.fillStyle = '#475569';
        ctx.fillRect(house.x + house.w * 0.7, house.y - 26, 14, 22);
        // Smoke puff
        const smokeY = ((time * 0.015 + hIdx * 18) % 24);
        ctx.fillStyle = `rgba(226, 232, 240, ${(0.32 - smokeY * 0.01).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(house.x + house.w * 0.7 + 7, house.y - 32 - smokeY * 0.6, 5 + smokeY * 0.15, 0, Math.PI * 2);
        ctx.fill();

        // Main facade
        ctx.fillStyle = house.wallColor;
        ctx.fillRect(house.x, house.y, house.w, wallH);

        // Pitched Roof + snow layer
        ctx.fillStyle = house.roofColor;
        ctx.beginPath();
        ctx.moveTo(house.x - 8, house.y);
        ctx.lineTo(house.x + house.w / 2, house.y - 30);
        ctx.lineTo(house.x + house.w + 8, house.y);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(house.x - 8, house.y);
        ctx.lineTo(house.x + house.w / 2, house.y - 30);
        ctx.lineTo(house.x + house.w + 8, house.y);
        ctx.stroke();

        // Warm illuminated windows with crossbars
        house.winRows.forEach((wy) => {
          for (let wx = house.x + 18; wx < house.x + house.w - 28; wx += 36) {
            ctx.fillStyle = '#fde047';
            ctx.fillRect(wx, wy, 18, 22);
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(wx, wy, 18, 22);
            ctx.beginPath();
            ctx.moveTo(wx + 9, wy);
            ctx.lineTo(wx + 9, wy + 22);
            ctx.moveTo(wx, wy + 11);
            ctx.lineTo(wx + 18, wy + 11);
            ctx.stroke();
          }
        });

        // Festive string of colorful Christmas lights along eave
        const bulbColors = ['#fb7185', '#facc15', '#4ade80', '#38bdf8'];
        for (let bx = house.x + 6; bx < house.x + house.w - 4; bx += 16) {
          const cIdx = (Math.floor(bx / 16) + Math.floor(time * 0.002)) % bulbColors.length;
          ctx.fillStyle = bulbColors[cIdx];
          ctx.beginPath();
          ctx.arc(bx, house.y + 3, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Textured snow street with soft blue shadow drifts and cobblestone road hint
      const snowGrad = ctx.createLinearGradient(0, h * 0.38, 0, h);
      snowGrad.addColorStop(0, '#f1f5f9');
      snowGrad.addColorStop(0.35, '#e2e8f0');
      snowGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = snowGrad;
      ctx.fillRect(0, h * 0.38, w, h * 0.62);

      // Subtle snowbank ridge line & cleared lane tracks
      ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.fillRect(0, h * 0.56, w, 6);
      ctx.fillRect(0, h * 0.72, w, 8);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(150, h * 0.39, 95, 10, 0, 0, Math.PI * 2);
      ctx.ellipse(520, h * 0.39, 130, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Corner decorated evergreen tree in background
      renderPineTree(ctx, 675, 195);
      const treeLights = ['#f43f5e', '#facc15', '#38bdf8', '#4ade80'];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = treeLights[(i + Math.floor(time * 0.003)) % treeLights.length];
        ctx.beginPath();
        ctx.arc(662 + (i % 3) * 11, 145 + Math.floor(i / 2) * 16, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ornate wrought-iron street lantern with warm golden halo
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(100, h * 0.42);
      ctx.lineTo(100, 104);
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(92, 94, 16, 14);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(95, 97, 10, 9);

      const lampGlow = ctx.createRadialGradient(100, 102, 5, 100, 102, 105);
      lampGlow.addColorStop(0, 'rgba(253, 224, 71, 0.5)');
      lampGlow.addColorStop(0.5, 'rgba(251, 191, 36, 0.18)');
      lampGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = lampGlow;
      ctx.beginPath();
      ctx.arc(100, 102, 105, 0, Math.PI * 2);
      ctx.fill();

      // Cozy wooden shed on Level 2 housing the starter cables
      if (level.id === 2) {
        // Warm glow from inside shed
        ctx.fillStyle = '#78350f';
        ctx.fillRect(195, 115, 90, 72);
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 1.5;
        for (let px = 205; px < 285; px += 10) {
          ctx.beginPath();
          ctx.moveTo(px, 115);
          ctx.lineTo(px, 187);
          ctx.stroke();
        }
        ctx.fillStyle = '#291002';
        ctx.fillRect(205, 125, 70, 62);
        const shedGlow = ctx.createRadialGradient(240, 145, 6, 240, 145, 42);
        shedGlow.addColorStop(0, 'rgba(251, 191, 36, 0.28)');
        shedGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = shedGlow;
        ctx.fillRect(205, 125, 70, 62);

        // Snow-covered pitched shed roof
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.moveTo(183, 118);
        ctx.lineTo(240, 86);
        ctx.lineTo(297, 118);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(183, 118);
        ctx.lineTo(240, 86);
        ctx.lineTo(297, 118);
        ctx.stroke();

        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 10px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(localFlagsRef.current.hasShedKey ? 'KŮLNA 🔓' : 'KŮLNA 🔒', 240, 112);
        ctx.textAlign = 'left';
      }
    } else if (theme === 'mechanic_garage') {
      // Brick & steel garage interior with workshop lighting & tools
      const wallGrad = ctx.createLinearGradient(0, 0, 0, h * 0.36);
      wallGrad.addColorStop(0, '#0f172a');
      wallGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, w, h * 0.36);

      // Corrugated steel roller bay door
      ctx.fillStyle = '#334155';
      ctx.fillRect(360, 26, 220, h * 0.36 - 26);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      for (let ry = 36; ry < h * 0.36; ry += 12) {
        ctx.beginPath();
        ctx.moveTo(360, ry);
        ctx.lineTo(580, ry);
        ctx.stroke();
      }

      // Concrete workshop floor with subtle perspective grid
      const floorGrad = ctx.createLinearGradient(0, h * 0.36, 0, h);
      floorGrad.addColorStop(0, '#334155');
      floorGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, h * 0.36, w, h * 0.64);

      // Yellow & black hazard curb stripe
      for (let hx = 0; hx < w; hx += 24) {
        ctx.fillStyle = (hx / 24) % 2 === 0 ? '#facc15' : '#0f172a';
        ctx.fillRect(hx, h * 0.36 - 6, 24, 6);
      }

      // Overhead glowing shop lamps
      [170, 480].forEach((lx) => {
        const cone = ctx.createRadialGradient(lx, 70, 8, lx, 150, 140);
        cone.addColorStop(0, 'rgba(253, 224, 71, 0.25)');
        cone.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.arc(lx, 120, 140, 0, Math.PI * 2);
        ctx.fill();
      });

      // Illuminated garage signboard
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(28, 18, 305, 38, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb923c';
      ctx.font = 'bold 15px system-ui';
      ctx.fillText('🔧 AUTOSERVIS & MECHANIK MIREK', 42, 42);

      // Tool pegboard on left wall
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(42, 72, 110, 68);
      ctx.strokeStyle = '#64748b';
      ctx.strokeRect(42, 72, 110, 68);
      ctx.fillStyle = '#94a3b8';
      for (let tx = 56; tx <= 130; tx += 22) {
        ctx.fillRect(tx, 84, 5, 36);
        ctx.beginPath();
        ctx.arc(tx + 2.5, 84, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Realistic treaded tire stacks
      [0, 1, 2].forEach((idx) => {
        const ty = h * 0.38 + idx * 24;
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.roundRect(w - 94, ty, 48, 20, 6);
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
    } else if (theme === 'food_bank') {
      // Warm wooden festive community hall
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(0, 0, w, h * 0.35);

      // Warm parquet floor
      const woodGrad = ctx.createLinearGradient(0, h * 0.35, 0, h);
      woodGrad.addColorStop(0, '#92400e');
      woodGrad.addColorStop(1, '#78350f');
      ctx.fillStyle = woodGrad;
      ctx.fillRect(0, h * 0.35, w, h * 0.65);
      ctx.strokeStyle = 'rgba(69, 26, 3, 0.35)';
      ctx.lineWidth = 1;
      for (let py = h * 0.35 + 24; py < h; py += 24) {
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(w, py);
        ctx.stroke();
      }

      // Festive emerald header banner
      ctx.fillStyle = '#14532d';
      ctx.fillRect(0, 0, w, 54);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 52, w, 3);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 16px system-ui';
      ctx.fillText('🎄 VÁNOČNÍ POTRAVINOVÁ POMOC · JANA & LUKÁŠ', 32, 34);

      // Frosted snow windows on back wall
      [80, 600].forEach((wx) => {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(wx, 72, 64, 62);
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 4;
        ctx.strokeRect(wx, 72, 64, 62);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(wx + 4, 118, 56, 12);
      });

      // Decorative tree in corner
      renderPineTree(ctx, 680, 210);

      // Festive covered serving tables
      const tables = [
        { x: 165, y: 205, w: 195, h: 46 },
        { x: 405, y: 185, w: 190, h: 46 },
      ];
      tables.forEach((t, idx) => {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(t.x + 4, t.y + 8, t.w, t.h);
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.roundRect(t.x, t.y, t.w, t.h, 6);
        ctx.fill();
        ctx.fillStyle = '#fef2f2';
        ctx.fillRect(t.x + 12, t.y + 4, t.w - 24, t.h - 10);
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 2;
        ctx.strokeRect(t.x + 14, t.y + 6, t.w - 28, t.h - 14);
        // Crate/basket accents
        ctx.fillStyle = idx === 0 ? '#15803d' : '#d97706';
        ctx.fillRect(t.x + 18, t.y + 10, 18, 12);
      });
    } else if (theme === 'pharmacy') {
      // Bright clean apothecary floor with subtle diagonal tiles
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.12)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 62);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 62; gy < h; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Teal fascia header with glowing emerald cross
      const pharmGrad = ctx.createLinearGradient(0, 0, w, 0);
      pharmGrad.addColorStop(0, '#0f766e');
      pharmGrad.addColorStop(1, '#047857');
      ctx.fillStyle = pharmGrad;
      ctx.fillRect(0, 0, w, 62);

      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.roundRect(28, 15, 32, 32, 6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(41, 20, 6, 22);
      ctx.fillRect(33, 28, 22, 6);

      ctx.font = 'bold 17px system-ui';
      ctx.fillText('LÉKÁRNA U HRADEB · VÝDEJ NA E-RECEPT', 74, 37);

      // Apothecary shelving behind counter
      ctx.fillStyle = '#d1fae5';
      ctx.fillRect(140, 84, 460, 88);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      ctx.strokeRect(140, 84, 460, 88);
      const jarColors = ['#10b981', '#0ea5e9', '#f59e0b', '#059669', '#14b8a6'];
      for (let jx = 165; jx < 570; jx += 34) {
        ctx.fillStyle = jarColors[(jx / 34) % jarColors.length | 0];
        ctx.beginPath();
        ctx.roundRect(jx, 96, 16, 24, 3);
        ctx.roundRect(jx + 4, 136, 14, 22, 3);
        ctx.fill();
      }

      // Secure glass cannabis vault cabinet on the right
      ctx.fillStyle = '#064e3b';
      ctx.beginPath();
      ctx.roundRect(512, 92, 74, 72, 6);
      ctx.fill();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#a7f3d0';
      ctx.font = 'bold 9px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('TREZOR', 549, 108);
      ctx.font = '18px system-ui';
      ctx.fillText('🌿', 549, 140);
      ctx.textAlign = 'left';

      // Polished pharmacy counter
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(140, 174, 460, 34, 6);
      ctx.fill();
      ctx.fillStyle = '#0d9488';
      ctx.fillRect(140, 174, 460, 7);
      ctx.fillStyle = '#0f766e';
      ctx.font = 'bold 10px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('1. E-RECEPT', 230, 195);
      ctx.fillText('2. PŘÍPRAVA', 390, 195);
      ctx.fillText('3. VÝDEJ', 545, 195);
      ctx.textAlign = 'left';
    } else if (theme === 'flooded_street') {
      // Radiant sunny sky with beams
      const sunnySky = ctx.createLinearGradient(0, 0, 0, h * 0.36);
      sunnySky.addColorStop(0, '#0284c7');
      sunnySky.addColorStop(1, '#bae6fd');
      ctx.fillStyle = sunnySky;
      ctx.fillRect(0, 0, w, h * 0.36);

      // Bright glowing sun
      const sunGlow = ctx.createRadialGradient(84, 52, 18, 84, 52, 95);
      sunGlow.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
      sunGlow.addColorStop(0.5, 'rgba(253, 224, 71, 0.35)');
      sunGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(84, 52, 95, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(84, 52, 32, 0, Math.PI * 2);
      ctx.fill();

      // Town silhouettes along flooded street
      ctx.fillStyle = '#334155';
      ctx.fillRect(180, 68, 120, h * 0.36 - 68);
      ctx.fillRect(340, 52, 150, h * 0.36 - 52);
      ctx.fillRect(520, 76, 130, h * 0.36 - 76);

      if (localFlagsRef.current.floodValveClosed) {
        // Drained wet cobblestone street
        ctx.fillStyle = '#475569';
        ctx.fillRect(0, h * 0.36, w, h * 0.64);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.beginPath();
        ctx.ellipse(260, 340, 55, 16, 0, 0, Math.PI * 2);
        ctx.ellipse(460, 380, 70, 18, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Shimmering floodwaters
        const waterGrad = ctx.createLinearGradient(0, h * 0.36, 0, h);
        waterGrad.addColorStop(0, '#0284c7');
        waterGrad.addColorStop(0.5, '#0369a1');
        waterGrad.addColorStop(1, '#075985');
        ctx.fillStyle = waterGrad;
        ctx.fillRect(0, h * 0.36, w, h * 0.64);

        // Animated shimmer waves
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          const waveX = (time * 0.055 + i * 95) % (w + 80) - 40;
          const waveY = h * 0.42 + i * 32;
          ctx.beginPath();
          ctx.moveTo(waveX, waveY);
          ctx.quadraticCurveTo(waveX + 25, waveY - 4, waveX + 55, waveY);
          ctx.stroke();
        }
      }

      // Detailed wooden plank pallets floating on water
      const pallets = [
        [180, 240, 76, 52],
        [318, 228, 84, 52],
        [450, 248, 82, 52],
      ];
      pallets.forEach(([px, py, pw, ph]) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.fillRect(px + 3, py + 5, pw, ph);
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 4);
        ctx.fill();
        ctx.fillStyle = '#d97706';
        for (let slat = 4; slat < ph - 4; slat += 12) {
          ctx.fillRect(px + 4, py + slat, pw - 8, 8);
        }
      });
    } else if (theme === 'bottle_park') {
      // Starlit snowy park
      const parkSky = ctx.createLinearGradient(0, 0, 0, h * 0.32);
      parkSky.addColorStop(0, '#090f24');
      parkSky.addColorStop(1, '#1e293b');
      ctx.fillStyle = parkSky;
      ctx.fillRect(0, 0, w, h * 0.32);

      const parkSnow = ctx.createLinearGradient(0, h * 0.32, 0, h);
      parkSnow.addColorStop(0, '#f1f5f9');
      parkSnow.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = parkSnow;
      ctx.fillRect(0, h * 0.32, w, h * 0.68);

      // Winding park pathway
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 42;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(40, 310);
      ctx.bezierCurveTo(220, 220, 440, 380, 680, 290);
      ctx.stroke();

      // Park benches with snow caps
      [250, 510].forEach((bx) => {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(bx, 185, 58, 12);
        ctx.fillRect(bx + 6, 197, 6, 12);
        ctx.fillRect(bx + 46, 197, 6, 12);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx, 182, 58, 4);
      });

      // Snow-covered pines
      renderPineTree(ctx, 115, 138);
      renderPineTree(ctx, 390, 118);
      renderPineTree(ctx, 595, 142);
    } else if (theme === 'globus_market') {
      // Polished supermarket tiled floor with warm ambient lighting
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f1f5f9';
      for (let gx = 0; gx < w; gx += 48) {
        for (let gy = 64; gy < h; gy += 48) {
          if (((gx / 48) + (gy / 48)) % 2 === 0) {
            ctx.fillRect(gx, gy, 48, 48);
          }
        }
      }

      // Globus signature orange-red top banner with festive stars
      const globusGrad = ctx.createLinearGradient(0, 0, w, 0);
      globusGrad.addColorStop(0, '#c2410c');
      globusGrad.addColorStop(0.5, '#ea580c');
      globusGrad.addColorStop(1, '#dc2626');
      ctx.fillStyle = globusGrad;
      ctx.fillRect(0, 0, w, 58);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px system-ui';
      ctx.fillText('🛒 GLOBUS HYPERMARKET · VÁNOČNÍ AKCE & WHISKY', 32, 36);

      // Detailed supermarket aisle gondolas with colorful bottles & red AKCE tags
      [132, 294].forEach((sy, idx) => {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.roundRect(175, sy, 490, 38, 5);
        ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(180, sy + 5, 480, 12);

        // Red AKCE price tags
        for (let tx = 210; tx < 620; tx += 95) {
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(tx, sy + 20, 34, 14);
          ctx.fillStyle = '#fef08a';
          ctx.font = 'bold 8px system-ui';
          ctx.fillText(idx === 0 ? 'AKCE' : 'SLEVA', tx + 4, sy + 30);
        }
      });

      ctx.fillStyle = '#334155';
      ctx.font = 'bold 12px system-ui';
      ctx.fillText('ODDĚLENÍ ALKOHOL & LUXUSNÍ DÁRKOVÉ KAZETY', 195, 120);

      // Golden spotlight under the pristine whisky palette
      const goldSpot = ctx.createRadialGradient(595, 215, 10, 595, 215, 75);
      goldSpot.addColorStop(0, 'rgba(250, 204, 21, 0.34)');
      goldSpot.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = goldSpot;
      ctx.beginPath();
      ctx.arc(595, 215, 75, 0, Math.PI * 2);
      ctx.fill();

      // Globus Checkout Desk (Pokladna 1) at bottom-right
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(520, 388, 140, 58, 8);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(530, 396, 72, 18); // conveyor belt
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.roundRect(522, 356, 136, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('POKLADNA 1 · GLOBUS', 590, 369);
      ctx.textAlign = 'left';
    } else if (theme === 'cozy_room' || theme === 'grand_xmas') {
      // Rich festive red Christmas living room wall with wallpaper sheen
      const wallGrad = ctx.createLinearGradient(0, 0, 0, h * 0.36);
      wallGrad.addColorStop(0, '#7f1d1d');
      wallGrad.addColorStop(1, '#991b1b');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, w, h * 0.36);

      // Garland string along wall
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 24);
      ctx.quadraticCurveTo(180, 48, 360, 24);
      ctx.quadraticCurveTo(540, 48, w, 24);
      ctx.stroke();

      // Stone fireplace with crackling logs & warm glow
      ctx.fillStyle = '#44403c';
      ctx.beginPath();
      ctx.roundRect(52, 42, 126, 128, 6);
      ctx.fill();
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.roundRect(70, 72, 90, 94, 4);
      ctx.fill();

      const fireOsc = Math.sin(time * 0.012) * 7;
      const fireGlow = ctx.createRadialGradient(115, 130, 8, 115, 135, 115);
      fireGlow.addColorStop(0, 'rgba(251, 146, 60, 0.5)');
      fireGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = fireGlow;
      ctx.beginPath();
      ctx.arc(115, 135, 115, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(88, 152);
      ctx.lineTo(115, 88 + fireOsc);
      ctx.lineTo(142, 152);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(98, 152);
      ctx.lineTo(115, 108 + fireOsc * 0.6);
      ctx.lineTo(132, 152);
      ctx.fill();

      // Warm wooden floor planks
      const parquetGrad = ctx.createLinearGradient(0, h * 0.36, 0, h);
      parquetGrad.addColorStop(0, '#78350f');
      parquetGrad.addColorStop(1, '#451a03');
      ctx.fillStyle = parquetGrad;
      ctx.fillRect(0, h * 0.36, w, h * 0.64);

      // Ornate Christmas rug with gold trim
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.roundRect(160, h * 0.45, 360, 200, 10);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.strokeRect(168, h * 0.45 + 8, 344, 184);
    }
  };

  // Helper: Draw layered snow-capped pine tree
  const renderPineTree = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    ctx.fillStyle = '#5c2d0c';
    ctx.fillRect(x - 6, y, 12, 42);

    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.moveTo(x, y - 48);
    ctx.lineTo(x + 36, y + 4);
    ctx.lineTo(x - 36, y + 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#166534';
    ctx.beginPath();
    ctx.moveTo(x, y - 74);
    ctx.lineTo(x + 28, y - 22);
    ctx.lineTo(x - 28, y - 22);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.moveTo(x, y - 92);
    ctx.lineTo(x + 19, y - 48);
    ctx.lineTo(x - 19, y - 48);
    ctx.closePath();
    ctx.fill();

    // Snow cap accents
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(x, y - 92);
    ctx.lineTo(x + 9, y - 72);
    ctx.lineTo(x - 9, y - 72);
    ctx.closePath();
    ctx.fill();
  };

  // Helper: Draw interactive game entity
  const renderEntity = (
    ctx: CanvasRenderingContext2D,
    entity: InteractiveEntity,
    playerPos: Position,
    dogPos: Position,
    time: number
  ) => {
    const isClose = isEntityInteractable(playerPos, entity);
    const isDogNear = isEntityNearDog(dogPos, entity);

    ctx.save();
    ctx.translate(entity.x, entity.y);

    // Glowing aura when interactable or smelled by dog
    if (isClose) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, entity.radius + 6 + Math.sin(time * 0.008) * 3, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isDogNear) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, entity.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Highlight ring when spotted by Betynka's bark radar
    if (!entity.collected && sniffHighlightRef.current?.id === entity.id) {
      const pulse = Math.sin(time * 0.015) * 5;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, entity.radius + 12 + pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Specific entity renderings
    switch (entity.type) {
      case 'bottle': {
        const isGold = entity.label.toLowerCase().includes('zlatý') || entity.label.toLowerCase().includes('15 kč');
        if (isGold) {
          const gGlow = ctx.createRadialGradient(0, -4, 3, 0, -4, 18);
          gGlow.addColorStop(0, 'rgba(250, 204, 21, 0.45)');
          gGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = gGlow;
          ctx.beginPath();
          ctx.arc(0, -4, 18, 0, Math.PI * 2);
          ctx.fill();
        }
        // Ground shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.beginPath();
        ctx.ellipse(0, 8, 7, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        // Rounded beer bottle body & neck
        ctx.fillStyle = isGold ? '#eab308' : '#15803d';
        ctx.beginPath();
        ctx.roundRect(-5.5, -10, 11, 17, 3);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(-2.5, -19, 5, 11, 1.5);
        ctx.fill();
        // Label band
        ctx.fillStyle = isGold ? '#fef9c3' : '#f8fafc';
        ctx.fillRect(-5, -4, 10, 6);
        ctx.fillStyle = isGold ? '#b45309' : '#dc2626';
        ctx.fillRect(-5, -2, 10, 2);
        // Crown Cap
        ctx.fillStyle = isGold ? '#fef08a' : '#dc2626';
        ctx.fillRect(-3, -21, 6, 3);
        // Glass specular highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fillRect(-3.5, -8, 1.8, 12);
        break;
      }
      case 'snowdrift': {
        // Shaded icy snowbank mound
        ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 10, entity.radius + 4, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        const driftGrad = ctx.createRadialGradient(-6, -8, 4, 0, 0, entity.radius);
        driftGrad.addColorStop(0, '#ffffff');
        driftGrad.addColorStop(0.7, '#e2e8f0');
        driftGrad.addColorStop(1, '#cbd5e1');
        ctx.fillStyle = driftGrad;
        ctx.beginPath();
        ctx.arc(0, 0, entity.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-5, -6, entity.radius * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.font = '13px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText('❄️', 0, 5);
        ctx.textAlign = 'left';
        break;
      }
      case 'car': {
        // Detailed retro Czech Škoda 120 / Felicia
        const isRepaired = (level.id === 2 && (localFlagsRef.current.hasCables && entity.collected));

        // Car Shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 22, 54, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Main Car Body (Classic Royal Blue)
        ctx.fillStyle = '#1d4ed8';
        ctx.beginPath();
        ctx.roundRect(-50, -14, 100, 32, 6);
        ctx.fill();

        // Cabin and Windows
        ctx.fillStyle = '#1e40af';
        ctx.beginPath();
        ctx.roundRect(-30, -32, 58, 20, 4);
        ctx.fill();

        // Glass Windows with winter reflections
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(-26, -29, 22, 14);
        ctx.fillRect(0, -29, 24, 14);

        // Snow on roof
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-32, -35, 62, 5);

        // Roof rack with luggage
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-28, -35);
        ctx.lineTo(28, -35);
        ctx.stroke();

        // Luggage box / spare tire
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-16, -44, 32, 9);

        // Chrome bumper and grill
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-52, 6, 6, 8);
        ctx.fillRect(46, 6, 6, 8);

        // License plate
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-18, 10, 36, 7);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('NOVÁK 120', 0, 15);

        // Headlights
        ctx.fillStyle = isRepaired ? '#fef08a' : '#fde047';
        ctx.beginPath();
        ctx.arc(-49, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.fillRect(-50, 6, 3, 4);

        // Light beam if repaired
        if (isRepaired) {
          const beam = ctx.createLinearGradient(-50, 0, -110, 0);
          beam.addColorStop(0, 'rgba(254, 240, 138, 0.7)');
          beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(-50, -4);
          ctx.lineTo(-120, -18);
          ctx.lineTo(-120, 18);
          ctx.lineTo(-50, 4);
          ctx.fill();
        }

        // Wheels with chrome hubcaps
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-30, 18, 9, 0, Math.PI * 2);
        ctx.arc(26, 18, 9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(-30, 18, 4, 0, Math.PI * 2);
        ctx.arc(26, 18, 4, 0, Math.PI * 2);
        ctx.fill();

        // Flames and smoke on Level 5 (burning car)
        if (level.id === 5 && !entity.collected) {
          const flameOsc = Math.sin(time * 0.02) * 6;
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.moveTo(-42, -14);
          ctx.lineTo(-26, -46 + flameOsc);
          ctx.lineTo(-10, -14);
          ctx.fill();

          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.moveTo(-36, -14);
          ctx.lineTo(-26, -38 + flameOsc);
          ctx.lineTo(-16, -14);
          ctx.fill();

          // Black smoke
          ctx.fillStyle = 'rgba(71, 85, 105, 0.7)';
          ctx.beginPath();
          ctx.arc(-26, -55 + flameOsc, 12, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'mechanic': {
        // Mechanic Mirek in denim overalls, orange mechanic cap, holding red foam extinguisher
        ctx.fillStyle = 'rgba(15, 23, 42, 0.3)';
        ctx.beginPath();
        ctx.ellipse(0, 19, 13, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Boots
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-7, 13, 5, 6);
        ctx.fillRect(2, 13, 5, 6);

        // Overalls + Orange shirt sleeves
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.roundRect(-11, -6, 22, 16, 4);
        ctx.fill();
        ctx.fillStyle = '#1d4ed8';
        ctx.beginPath();
        ctx.roundRect(-9, -4, 18, 20, 3);
        ctx.fill();
        // Pocket
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(-4, 2, 8, 6);

        // Head & smiling beard
        ctx.fillStyle = '#fed7aa';
        ctx.beginPath();
        ctx.arc(0, -15, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(3, -16, 1.3, 0, Math.PI * 2);
        ctx.fill();

        // Orange mechanic cap with visor
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.arc(0, -18, 9, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(0, -19, 12, 3);

        // Detailed Foam Extinguisher with white nozzle & gauge
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.roundRect(10, -4, 9, 20, 3);
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(12, -7, 5, 3);
        ctx.fillRect(17, -5, 6, 2);
        break;
      }
      case 'npc': {
        const role = entity.customData?.role || 'kajda';
        const npcName = entity.customData?.name || 'Postava';
        const bob = Math.sin(time * 0.005 + entity.x * 0.05) * 1.5;

        // Shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
        ctx.beginPath();
        ctx.ellipse(0, 20, 13, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(0, bob);

        // Shoes/Boots
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-7, 12, 5, 7);
        ctx.fillRect(2, 12, 5, 7);

        // Role-specific outfit palette & details
        let coatColor = '#1e3a8a';
        let accentColor = '#f59e0b';
        let hairColor = '#451a03';
        let hasBeanie = false;
        let beanieColor = '#b45309';

        if (role === 'pharmacist') {
          coatColor = '#ffffff';
          accentColor = '#10b981';
          hairColor = entity.id.includes('petra') ? '#eab308' : '#78350f';
        } else if (role === 'jana') {
          coatColor = '#9f1239';
          accentColor = '#15803d';
          hairColor = '#9a3412';
        } else if (role === 'lukas') {
          coatColor = '#1e293b';
          accentColor = '#dc2626';
          hairColor = '#292524';
        } else if (role === 'kajda') {
          coatColor = '#3f6212';
          accentColor = '#facc15';
          hairColor = '#451a03';
          hasBeanie = true;
          beanieColor = '#d97706';
        } else if (role === 'cashier') {
          coatColor = '#ea580c';
          accentColor = '#facc15';
          hairColor = '#78350f';
        } else if (role === 'novak') {
          coatColor = '#475569';
          accentColor = '#94a3b8';
          hairColor = '#cbd5e1';
          hasBeanie = true;
          beanieColor = '#334155';
        } else if (role === 'owner') {
          coatColor = '#be123c';
          accentColor = '#a855f7';
          hairColor = '#7c2d12';
        }

        // Torso / Coat
        ctx.fillStyle = coatColor;
        ctx.beginPath();
        ctx.roundRect(-11, -7, 22, 21, 5);
        ctx.fill();

        if (role === 'pharmacist') {
          // Medical coat lapels & green cross badge
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = '#10b981';
          ctx.fillRect(-6, -2, 6, 6);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-4, -1, 2, 4);
          ctx.fillRect(-5, 0, 4, 2);
        } else if (role === 'jana' || role === 'lukas' || role === 'cashier') {
          // Volunteer / Cashier apron or vest
          ctx.fillStyle = accentColor;
          ctx.beginPath();
          ctx.roundRect(-7, -3, 14, 15, 2);
          ctx.fill();
        } else {
          // Warm scarf
          ctx.fillStyle = accentColor;
          ctx.beginPath();
          ctx.roundRect(-9, -8, 18, 5, 2);
          ctx.fill();
        }

        // Head
        ctx.fillStyle = '#fed7aa';
        ctx.beginPath();
        ctx.arc(0, -16, 8.5, 0, Math.PI * 2);
        ctx.fill();

        // Hair or Hat
        ctx.fillStyle = hasBeanie ? beanieColor : hairColor;
        ctx.beginPath();
        ctx.arc(0, -18.5, 9, Math.PI, 0);
        ctx.fill();
        if (role === 'pharmacist' || role === 'jana' || role === 'owner') {
          ctx.fillStyle = hairColor;
          ctx.fillRect(-9, -18, 3, 9);
          ctx.fillRect(6, -18, 3, 9);
        }
        if (hasBeanie && role === 'kajda') {
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath();
          ctx.arc(0, -28, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Eyes & cheerful smile
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-2.5, -16.5, 1.2, 0, Math.PI * 2);
        ctx.arc(2.5, -16.5, 1.2, 0, Math.PI * 2);
        ctx.fill();

        if (role === 'novak') {
          // Bushy grey mustache
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(-4, -13, 8, 2.5);
        }

        // Prop in hand (whisky bag for Kajda once delivered, clipboard for Jana/Klara)
        if (role === 'kajda' && localFlagsRef.current.hasWhiskySpecialGlass) {
          ctx.fillStyle = '#eab308';
          ctx.fillRect(10, -4, 9, 12);
        } else if (role === 'jana' || entity.id === 'npc_pharm_klara') {
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(9, -4, 8, 10);
        }

        ctx.restore();

        // Permanent crisp mini nameplate under NPC (clamped inside canvas bounds)
        ctx.font = 'bold 10px system-ui, sans-serif';
        const nmW = ctx.measureText(npcName).width + 12;
        const nmClamped = clampCanvasBox(entity.x, entity.y + 23, nmW, 15, 720, 480, 6);
        const nmRelX = nmClamped.left - entity.x;
        const nmRelY = nmClamped.top - entity.y;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.beginPath();
        ctx.roundRect(nmRelX, nmRelY, nmW, 15, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(npcName, nmRelX + nmW / 2, nmRelY + 7.5);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        break;
      }
      case 'tool': {
        const toolType = entity.customData?.toolType || 'shovel';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.beginPath();
        ctx.ellipse(0, 12, 14, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        if (toolType === 'shovel') {
          // Wooden handle + aluminum snow blade
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(-8, -16);
          ctx.lineTo(5, 4);
          ctx.stroke();
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(-12, -20, 8, 5);
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.roundRect(1, 0, 16, 15, 3);
          ctx.fill();
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (toolType === 'gloves') {
          // Pair of fireproof insulated red & silver gloves
          [-7, 5].forEach((gx) => {
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.roundRect(gx - 5, -9, 10, 16, 4);
            ctx.fill();
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(gx - 5, 2, 10, 5);
          });
        } else {
          // Heavy red plumber's wrench (Hasák)
          ctx.save();
          ctx.rotate(-0.4);
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.roundRect(-14, -4, 24, 7, 2);
          ctx.fill();
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(6, -9, 9, 14);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(10, -4, 6, 4);
          ctx.restore();
        }
        break;
      }
      case 'debris': {
        // Jammed wooden plank & ice chunks blocking drain
        ctx.fillStyle = '#0369a1';
        ctx.beginPath();
        ctx.ellipse(0, 6, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.rotate(-0.25);
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.roundRect(-20, -6, 40, 11, 2);
        ctx.fill();
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(-8, -8, 6, 0, Math.PI * 2);
        ctx.arc(9, 4, 5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'machine': {
        // Tall green Czech bottle return vending machine (Výkup lahváčů)
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 26, 24, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.roundRect(-20, -28, 40, 52, 5);
        ctx.fill();
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Top sign
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-16, -24, 32, 9);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 7px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText('VÝKUP', 0, -17);

        // Glowing cyan display + circular bottle chute
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-14, -11, 16, 12);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-12, -9, 12, 8);
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.arc(9, -3, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Voucher slot
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-8, 10, 16, 4);
        ctx.textAlign = 'left';
        break;
      }
      case 'cable': {
        // Red and black battery cables
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(-4, 0, 12, 0, Math.PI);
        ctx.stroke();
        ctx.strokeStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(4, 0, 12, 0, Math.PI);
        ctx.stroke();
        break;
      }
      case 'food_item': {
        const item = entity.customData?.item || 'vanocka';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.beginPath();
        ctx.ellipse(0, 10, 16, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        if (item === 'vanocka') {
          // Braided golden Czech Vánočka with powdered sugar
          ctx.fillStyle = '#d97706';
          ctx.beginPath();
          ctx.ellipse(0, 2, 16, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.ellipse(0, -3, 12, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath();
          ctx.arc(-5, -4, 2, 0, Math.PI * 2);
          ctx.arc(2, -5, 2, 0, Math.PI * 2);
          ctx.arc(7, -2, 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (item === 'salad') {
          // Festive bowl of potato salad
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(0, 2, 14, 0, Math.PI);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.ellipse(0, 1, 13, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#22c55e';
          ctx.beginPath();
          ctx.arc(-4, 0, 2, 0, Math.PI * 2);
          ctx.arc(4, 2, 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Juicy Christmas meat cut / steak for Betynka on a white plate
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(0, 4, 17, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1;
          ctx.stroke();
          // Steak cut
          ctx.fillStyle = '#b91c1c';
          ctx.beginPath();
          ctx.ellipse(-1, 2, 11, 6, -0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.ellipse(-2, 1, 8.5, 4.2, -0.15, 0, Math.PI * 2);
          ctx.fill();
          // Bone / marbling
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath();
          ctx.arc(4, 2, 2.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(254, 242, 242, 0.7)';
          ctx.fillRect(-7, 0, 5, 1.5);
        }
        break;
      }
      case 'pharmacy_jar': {
        // Amber apothecary jar for medical inhalation cannabis + inhaler mouthpiece accent
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.beginPath();
        ctx.ellipse(0, 14, 14, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.roundRect(-11, -10, 22, 24, 4);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(-9, -16, 18, 7, 2);
        ctx.fill();
        // Medical inhaler tip badge
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.roundRect(-3, -21, 6, 5, 1.5);
        ctx.fill();
        ctx.fillStyle = '#ecfdf5';
        ctx.fillRect(-9, -4, 18, 13);
        ctx.fillStyle = '#15803d';
        ctx.font = 'bold 10px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText('🌿', 0, 4);
        ctx.font = 'bold 5px system-ui';
        ctx.fillText('INHAL.', 0, 9);
        ctx.textAlign = 'left';
        break;
      }
      case 'whisky_box': {
        const isPristine = entity.id === 'box_pristine';
        const isSoldOut = entity.id === 'box_soldout';
        ctx.fillStyle = isPristine ? '#ca8a04' : isSoldOut ? '#cbd5e1' : '#475569';
        ctx.beginPath();
        ctx.roundRect(-18, -22, 36, 44, 4);
        ctx.fill();
        if (isPristine) {
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.fillStyle = isSoldOut ? '#dc2626' : '#fef08a';
        ctx.font = 'bold 7px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(isSoldOut ? 'VYPRODÁNO' : 'WHISKY', 0, -9);
        ctx.font = '15px system-ui';
        ctx.fillText(isPristine ? '🥃' : isSoldOut ? '🏷️' : '💥', 0, 14);
        ctx.textAlign = 'left';
        break;
      }
      case 'valve': {
        // Large pipe valve
        ctx.fillStyle = '#475569';
        ctx.fillRect(-8, -8, 16, 24);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(0, -8, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, -8, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'tree': {
        renderPineTree(ctx, 0, 15);
        // Lights
        const lightColors = ['#f43f5e', '#facc15', '#38bdf8', '#4ade80'];
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = lightColors[(i + Math.floor(time * 0.003)) % lightColors.length];
          ctx.beginPath();
          ctx.arc(-15 + (i * 7), -40 + (i % 3) * 16, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'gift': {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.beginPath();
        ctx.ellipse(0, 12, 13, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.roundRect(-11, -10, 22, 20, 3);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-2, -10, 4, 20);
        ctx.fillRect(-11, -2, 22, 4);
        ctx.beginPath();
        ctx.arc(-3, -12, 3, 0, Math.PI * 2);
        ctx.arc(3, -12, 3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'dog': {
        // Trapped Betynka peeking out of snowdrift
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.ellipse(0, 10, 26, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        renderDachshund(ctx, { x: 0, y: 0 }, 'left', time * 0.015);
        break;
      }
      default:
        ctx.font = '20px system-ui';
        ctx.fillText('⭐', -10, 8);
    }

    // Dynamic, clamped label pill so edge NPCs like Kajda never clip outside canvas
    if (isClose) {
      const fullLabel = entity.label;
      ctx.font = 'bold 13px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      const textMetrics = ctx.measureText(fullLabel);
      const boxW = Math.min(Math.max(textMetrics.width + 28, 80), 704);
      const boxH = 28;
      const clamped = clampCanvasBox(entity.x, entity.y - entity.radius - 42, boxW, boxH, 720, 480, 8);
      const boxX = clamped.left - entity.x;
      const boxY = clamped.top - entity.y;
      const pointerRelX = clamped.pointerX - entity.x;

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;

      // Background tooltip pill
      ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 8);
      // Small pointer notch pointing down towards the entity
      ctx.moveTo(pointerRelX - 6, boxY + boxH);
      ctx.lineTo(pointerRelX, boxY + boxH + 6);
      ctx.lineTo(pointerRelX + 6, boxY + boxH);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Tooltip Text with crisp white color
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fullLabel, boxX + boxW / 2, boxY + boxH / 2, boxW - 18);
    }

    ctx.restore();
  };

  // Helper: Draw Cozy Illustrated Player Character (Winter Parka, Pom-pom Beanie, Scarf, Walking Boots)
  const renderPlayer = (
    ctx: CanvasRenderingContext2D,
    pos: Position,
    facing: 'left' | 'right',
    walkCycle: number
  ) => {
    ctx.save();
    ctx.translate(pos.x, pos.y);

    const isLeft = facing === 'left';
    if (isLeft) ctx.scale(-1, 1);

    const walkOffset = Math.sin(walkCycle) * 3.5;

    // Ground Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 17, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boots
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-7, 8 + walkOffset, 6, 9, 2);
    ctx.roundRect(1, 8 - walkOffset, 6, 9, 2);
    ctx.fill();

    // Warm Red Parka with rounded shoulders & fur hem
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(-11, -11, 22, 21, 6);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-10, 7, 20, 3);

    // Trailing Festive Green Scarf
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.roundRect(-9, -12, 18, 6, 3);
    ctx.fill();
    ctx.fillRect(-12, -10, 5, 11);

    // Head with rosy winter cheek
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -19, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.beginPath();
    ctx.arc(3.5, -17, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Knitted Navy Beanie + White Trim + Pom-pom
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(0, -22, 9.5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-9.5, -24, 19, 4, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -31, 4, 0, Math.PI * 2);
    ctx.fill();

    // Eye
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(3, -19.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(3.4, -20, 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  // Helper: Draw Brown Dachshund Companion (Hnědá jezevčice Betynka)
  const renderDachshund = (
    ctx: CanvasRenderingContext2D,
    pos: Position,
    facing: 'left' | 'right',
    wagAngle: number
  ) => {
    ctx.save();
    ctx.translate(pos.x, pos.y);

    const isLeft = facing === 'left';
    if (isLeft) ctx.scale(-1, 1);

    // Subtle soft shadow underneath low-slung body
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 11, 24, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fur color palette (Classic smooth-haired mahogany brown with tan points)
    const coatDark = '#6e3012';     // Rich deep chocolate brown
    const coatMid = '#8d3b14';      // Chestnut brown
    const coatTan = '#c27838';      // Warm caramel tan points (muzzle, chest, paws, eyebrows)
    const coatHighlight = '#a34819';// Back highlight

    // 1. Back paws (far side / depth)
    ctx.fillStyle = coatDark;
    ctx.beginPath();
    ctx.roundRect(-16, 5, 5, 7, [1, 1, 2, 2]); // back leg
    ctx.roundRect(10, 5, 5, 7, [1, 1, 2, 2]);  // front leg far side
    ctx.fill();

    // 2. High-set wagging tail (slender, curved upward and tapering)
    const wag = Math.sin(wagAngle) * 0.45;
    ctx.save();
    ctx.translate(-22, -2);
    ctx.rotate(wag - 0.35);
    ctx.strokeStyle = coatMid;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-8, -4, -14, -8);
    ctx.stroke();
    // Tail tip darker
    ctx.strokeStyle = coatDark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.lineTo(-14, -8);
    ctx.stroke();
    ctx.restore();

    // 3. Elongated classic sausage body (hallmark dachshund 3:1 proportion)
    ctx.fillStyle = coatMid;
    ctx.beginPath();
    ctx.ellipse(-2, 2, 22, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm tan underbelly & chest
    ctx.fillStyle = coatTan;
    ctx.beginPath();
    ctx.ellipse(8, 5, 8, 4.5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Body highlight along the spine
    ctx.fillStyle = coatHighlight;
    ctx.beginPath();
    ctx.ellipse(-3, -3, 17, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4. Front paws (near side - short, stubby, adorable turned-out paws)
    // Hind paw
    ctx.fillStyle = coatMid;
    ctx.beginPath();
    ctx.roundRect(-12, 4, 6, 8, [2, 2, 3, 3]);
    ctx.fill();
    ctx.fillStyle = coatTan; // tan paw tip
    ctx.beginPath();
    ctx.roundRect(-13, 10, 8, 3, 1.5);
    ctx.fill();

    // Front paw (proud deep chest)
    ctx.fillStyle = coatMid;
    ctx.beginPath();
    ctx.roundRect(14, 4, 6, 8, [2, 2, 3, 3]);
    ctx.fill();
    ctx.fillStyle = coatTan; // tan paw tip
    ctx.beginPath();
    ctx.roundRect(13, 10, 8, 3, 1.5);
    ctx.fill();

    // 5. Festive Holiday Collar (Red with golden bell)
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(15, -4, 4, 9, 1.5);
    ctx.fill();
    // Golden Bell
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(17, 5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // 6. Distinct Head (Proud arch, slender hound skull)
    ctx.fillStyle = coatMid;
    ctx.beginPath();
    ctx.ellipse(20, -5, 8, 7, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // 7. Long Tapered Hound Snout (classic hunting dachshund muzzle)
    ctx.fillStyle = coatTan;
    ctx.beginPath();
    ctx.moveTo(22, -6);
    ctx.lineTo(34, -2); // nose bridge
    ctx.lineTo(34, 1);  // nose bottom
    ctx.lineTo(22, 2);  // jaw
    ctx.closePath();
    ctx.fill();

    // Black shiny nose
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(34.5, -0.5, 2.5, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Nose highlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(34, -1.2, 0.7, 0, Math.PI * 2);
    ctx.fill();

    // Little smile / mouth line
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(32, 1);
    ctx.lineTo(26, 2);
    ctx.stroke();

    // 8. Long Silky Floppy Ear (hangs low past the jawline)
    ctx.fillStyle = coatDark;
    ctx.beginPath();
    ctx.ellipse(19, -2, 5, 10, 0.35, 0, Math.PI * 2);
    ctx.fill();
    // Ear fold highlight
    ctx.strokeStyle = coatMid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(19, -2, 4, 0.5, 2.5);
    ctx.stroke();

    // 9. Expressive Eye & Cute Tan Eyebrow
    // Tan eyebrow spot
    ctx.fillStyle = coatTan;
    ctx.beginPath();
    ctx.ellipse(22, -10, 2, 1.2, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Eye
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(23, -6.5, 2, 0, Math.PI * 2);
    ctx.fill();
    // Eye sparkle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(22.3, -7.2, 0.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  // Helper: Draw comic speech bubble (clamped inside canvas bounds)
  const renderSpeechBubble = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number) => {
    ctx.save();
    ctx.font = 'bold 12px system-ui, sans-serif';
    const textWidth = ctx.measureText(text).width;
    const padding = 10;
    const boxW = Math.min(textWidth + padding * 2, 704);
    const boxH = 26;
    const clamped = clampCanvasBox(x, y - boxH, boxW, boxH, 720, 480, 8);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;

    // Rounded box
    ctx.beginPath();
    ctx.roundRect(clamped.left, clamped.top, boxW, boxH, 6);
    ctx.fill();
    ctx.stroke();

    // Little pointer tail to dog
    ctx.beginPath();
    ctx.moveTo(clamped.pointerX - 4, clamped.top + boxH);
    ctx.lineTo(clamped.pointerX, clamped.top + boxH + 6);
    ctx.lineTo(clamped.pointerX + 4, clamped.top + boxH);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText(text, clamped.left + boxW / 2, clamped.top + boxH - 9, boxW - 14);
    ctx.restore();
  };

  return (
    <div ref={containerRef} className="relative w-fit max-w-full max-h-[54dvh] sm:max-h-[58vh] mx-auto flex flex-col items-center justify-center select-none overflow-hidden bg-slate-900 rounded-xl shadow-2xl border border-slate-700/80">
      <canvas
        ref={canvasRef}
        width={720}
        height={480}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        className="w-auto max-w-full h-full max-h-[54dvh] sm:max-h-[58vh] aspect-[3/2] object-contain cursor-pointer touch-none block"
      />

      {/* Floating Action Badge when near interactive entity (tappable on mobile too) */}
      {nearestEntity && (
        <button
          type="button"
          onClick={handleInteractAction}
          className="absolute bottom-2.5 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 max-w-[92%] animate-bounce cursor-pointer touch-manipulation"
        >
          <div className="bg-amber-400 text-slate-950 font-bold px-3 sm:px-4 py-1.5 sm:py-2 rounded-full shadow-lg border-2 border-white flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm max-w-full">
            <span className="bg-slate-950 text-white text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 rounded font-mono shrink-0">
              <span className="sm:hidden">KLEPNI</span>
              <span className="hidden sm:inline">MEZERNÍK / KLEPNI</span>
            </span>
            <span className="truncate">{nearestEntity.label}</span>
          </div>
        </button>
      )}
    </div>
  );
};
