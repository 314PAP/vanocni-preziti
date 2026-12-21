import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDistance,
  calculateBottleReward,
  getCompassDirection,
  isEntityInteractable,
  isEntityNearDog,
  checkLevelComplete,
  createInitialInventory,
  LEVEL_10_GIFTS,
} from './rules';
import { LevelDefinition, Position } from '../types/game';

test('calculateDistance computes Euclidean distance accurately', () => {
  const p1: Position = { x: 0, y: 0 };
  const p2: Position = { x: 30, y: 40 };
  assert.equal(calculateDistance(p1, p2), 50);
});

test('calculateBottleReward returns 3 for standard and 15 for golden', () => {
  assert.equal(calculateBottleReward(false), 3);
  assert.equal(calculateBottleReward(true), 15);
});

test('getCompassDirection describes relative target direction in Czech', () => {
  assert.equal(getCompassDirection({ x: 100, y: 300 }, { x: 400, y: 120 }), 'nahoru vpravo');
  assert.equal(getCompassDirection({ x: 400, y: 120 }, { x: 100, y: 300 }), 'dolů vlevo');
  assert.equal(getCompassDirection({ x: 100, y: 100 }, { x: 110, y: 110 }), 'tady blízko');
});

test('isEntityInteractable respects interaction radius and collected state', () => {
  const playerPos: Position = { x: 100, y: 100 };
  const closeEntity = {
    id: 'ent1',
    type: 'bottle' as const,
    x: 120,
    y: 100,
    radius: 15,
    label: 'Lahváč',
    collected: false,
  };
  const farEntity = {
    id: 'ent2',
    type: 'bottle' as const,
    x: 300,
    y: 300,
    radius: 15,
    label: 'Lahváč daleko',
    collected: false,
  };
  const collectedEntity = {
    id: 'ent3',
    type: 'bottle' as const,
    x: 105,
    y: 100,
    radius: 15,
    label: 'Sebraný lahváč',
    collected: true,
  };

  assert.equal(isEntityInteractable(playerPos, closeEntity), true);
  assert.equal(isEntityInteractable(playerPos, farEntity), false);
  assert.equal(isEntityInteractable(playerPos, collectedEntity), false);
});

test('isEntityNearDog sniffs within dog sniff radius', () => {
  const dogPos: Position = { x: 50, y: 50 };
  const nearEntity = {
    id: 'sniff1',
    type: 'bottle' as const,
    x: 120,
    y: 50,
    radius: 10,
    label: 'V závěji',
    collected: false,
  };
  const outsideEntity = {
    id: 'sniff2',
    type: 'bottle' as const,
    x: 250,
    y: 50,
    radius: 10,
    label: 'Mimo dosah',
    collected: false,
  };

  assert.equal(isEntityNearDog(dogPos, nearEntity), true);
  assert.equal(isEntityNearDog(dogPos, outsideEntity), false);
});

test('checkLevelComplete handles various level goals properly', () => {
  const dummyLevel: LevelDefinition = {
    id: 1,
    title: 'Level 1',
    subtitle: 'Test',
    theme: 'Snow',
    description: 'Test',
    goalDescription: 'Test',
    targetCount: 3,
    bgType: 'snow_street',
    initialPlayerPos: { x: 0, y: 0 },
    initialDogPos: { x: 0, y: 0 },
    entities: [],
    dialogueIntro: [],
    victoryMessage: 'Win',
  };

  const inv = createInitialInventory();
  assert.equal(checkLevelComplete(dummyLevel, 2, inv), false);
  assert.equal(checkLevelComplete(dummyLevel, 3, inv), true);

  // Level 8 (Whisky with special glass)
  const level8 = { ...dummyLevel, id: 8 };
  assert.equal(checkLevelComplete(level8, 1, inv), false);
  inv.hasWhiskySpecialGlass = true;
  assert.equal(checkLevelComplete(level8, 1, inv), true);

  // Level 2 (Battery jump condition with cables)
  const level2 = { ...dummyLevel, id: 2, targetCount: 2 };
  assert.equal(checkLevelComplete(level2, 1, inv), false);
  assert.equal(checkLevelComplete(level2, 2, inv), true);

  // Level 10 (Always can celebrate once in level 10)
  const level10 = { ...dummyLevel, id: 10 };
  assert.equal(checkLevelComplete(level10, 0, inv), true);
});

test('LEVEL_10_GIFTS contains abundant diverse Christmas rewards', () => {
  assert.ok(LEVEL_10_GIFTS.length >= 6);
  const whiskyGift = LEVEL_10_GIFTS.find(g => g.id === 'gift_whisky_glass');
  assert.ok(whiskyGift);
  assert.ok(whiskyGift.name.includes('Whisky'));
  assert.ok(whiskyGift.name.includes('Kajdu'));
  const dogGift = LEVEL_10_GIFTS.find(g => g.id === 'gift_dog_bone');
  assert.ok(dogGift && dogGift.name.includes('Maso') && dogGift.icon === '🥩');
  const pharmGift = LEVEL_10_GIFTS.find(g => g.id === 'gift_cannabis_drops');
  assert.ok(pharmGift && pharmGift.name.includes('Inhalaci'));
});
