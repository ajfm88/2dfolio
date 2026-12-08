// Checkpoint-05 ledgers transcribed from pret b452f2ab engine/battle/animations.asm:
// InitMultipleObjectsOAM 2231-2250; spiral 1553-1618; shoot 1703-1806;
// falling objects 2472-2652; LoadMoveAnimationTiles 375-392; AnimationCleanOAM 685-695.
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MOVE_SFX_FILES } from '../audio/sound_ids';
import { BattleScreen, type BattleOam } from './battle_screen';
import { BattleState } from './battle_state';
import { MOVE_ANIM } from './battle_move_anim';
import { playAnimation, type SubanimationHost } from './battle_subanimation';
import type { BattleAnimationData, BattleAnimationCommand } from '../rom/extractors/battle_animations';
import type { MoveSound } from '../rom/extractors/move_sounds';
import type { BattleSfx } from './battle_audio';
import type { BattleRenderTiles, RawImage } from './battle_screen_render';
import { updateFallingObjectOamEntry, writeSpiralBallOamEntry } from './battle_subanimation';
import { textBgTransfer } from '../text/bg_transfer';

const ROOT = resolve(__dirname, '../..');
const data: BattleAnimationData = JSON.parse(readFileSync(resolve(ROOT, 'data/battle_animations.json'), 'utf8'));
const moveSoundRows = JSON.parse(readFileSync(resolve(ROOT, 'data/move_sounds.json'), 'utf8')) as MoveSound[];
const emptyImage = (width = 128, height = 128): RawImage => ({ width, height,
  data: new Uint8ClampedArray(width * height * 4).fill(255) });
const sfx = (id: number): BattleSfx => ({ id, data: {} as never });
const soundMap = new Map<number, BattleSfx>(Object.keys(MOVE_SFX_FILES).map(raw => [Number(raw), sfx(Number(raw))]));

interface OamFrame { shadow: BattleOam[]; shown: BattleOam[] }
interface Trace { state: BattleState; screen: BattleScreen; host: SubanimationHost; frames: OamFrame[];
  finalShadow: BattleOam[]; finalShown: BattleOam[]; sounds: number[] }
interface Expected { frames: OamFrame[]; finalShadow: BattleOam[]; finalShown: BattleOam[] }
const zeroOam = (): BattleOam[] => Array.from({ length: 40 }, () => ({ y: 0, x: 0, tile: 0, attributes: 0 }));
const snapshot = (screen: BattleScreen, shown: boolean): BattleOam[] => Array.from({ length: 40 }, (_, i) =>
  shown ? screen.oam(i) : screen.shadowOam(i));
const copyOam = (oam: readonly BattleOam[]): BattleOam[] => oam.map(entry => ({ ...entry }));
function appendFrames(frames: OamFrame[], oam: readonly BattleOam[], count: number): void {
  for (let i = 0; i < count; i++) frames.push({ shadow: copyOam(oam), shown: copyOam(oam) });
}

function fixture(id: number, turn: 0 | 1, effect?: number): Trace {
  textBgTransfer.enabled = true; textBgTransfer.resetPortion();
  const state = new BattleState(), screen = new BattleScreen(), sounds: number[] = [];
  state.wAnimationID = id; state.hWhoseTurn = turn; state.mem[MOVE_ANIM.wAnimPalette] = 0xf0;
  const animations: BattleAnimationData = effect === undefined ? data : {
    ...data,
    animations: data.animations.map(row => row.id !== id ? row : ({ ...row, commands: [
      { kind: 'specialEffect', effect, sound: 0xff } as BattleAnimationCommand,
    ] })),
  };
  const renderTiles: BattleRenderTiles = { sprites: emptyImage(), pictures: new Map(), font: emptyImage(), extra: emptyImage(),
    hud1: emptyImage(), hud2: emptyImage(), hud3: emptyImage() };
  let buffer1 = screen.cells;
  const host: SubanimationHost = {
    screen,
    pictures: { screen, renderTiles: { pictures: renderTiles.pictures }, tileIdLists: data.tables.tileIdLists,
      monsterSprite: emptyImage(16, 32), minimizedMonSprite: data.minimizedMonSprite,
      frontPicture: () => 'front/test', backPicture: () => 'back/test' },
    audio: { frequencyModifier: 0, tempoModifier: 0, play: sound => { sounds.push(sound.id); return true; } },
    renderTiles: { sprites: renderTiles.sprites }, moveAnimationTiles: emptyImage(), moveAnimationTiles1: emptyImage(),
    moveSoundRows, moveSounds: soundMap, cries: new Map(), ballPoof: sfx(0x93), animations,
    saveScreenTilesToBuffer1() { buffer1 = screen.cells; },
    loadScreenTilesFromBuffer1() { buffer1.forEach((cell, index) => screen.put(index % 20, Math.floor(index / 20), cell)); },
  };
  return { state, screen, host, frames: [], finalShadow: [], finalShown: [], sounds };
}

function run(trace: Trace): void {
  const program = playAnimation(trace.state, trace.host);
  for (;;) {
    const step = program.next();
    if (step.done) break;
    expect(step.value).toBe('serviced');
    const shadow = snapshot(trace.screen, false);
    trace.screen.vblank();
    trace.frames.push({ shadow, shown: snapshot(trace.screen, true) });
  }
  trace.finalShadow = snapshot(trace.screen, false);
  trace.finalShown = snapshot(trace.screen, true);
}

/** BattleAnimWriteOAMEntry's independent initial OAM rule (animations.asm:1350-1379). */
function initialEntry(e: number, x: number, tile: number): { entry: BattleOam; nextE: number } {
  const y = (e + 8) & 0xff;
  let attributes = 1;
  if (y >= 40) attributes++;
  if (x >= 88) attributes += 2;
  return { entry: { y, x, tile, attributes }, nextE: y };
}
function expectedSpiral(turn: 0 | 1): Expected {
  const frames: OamFrame[] = [], oam = zeroOam(), baseY = turn ? 0xd8 : 0, baseX = turn ? 80 : 0;
  appendFrames(frames, oam, 10); // LoadMoveAnimationTiles: CopyVideoData of 79 tiles.
  for (let slot = 0; slot < 3; slot++) oam[slot] = { ...oam[slot], tile: 0x7a };
  let foundEnd = false;
  for (let start = 0; start < data.tables.spiralBallCoordinates.length; start += 2) {
    for (let slot = 0; slot < 3; slot++) {
      const at = start + 2 * slot, y = data.tables.spiralBallCoordinates[at];
      if (y === 0xff) { foundEnd = true; break; }
      const x = (baseX + data.tables.spiralBallCoordinates[at + 1]) & 0xff;
      oam[slot] = { ...oam[slot], y: (baseY + y) & 0xff, x,
        attributes: (oam[slot].attributes & 0xf0) | (x >= 88 ? 3 : 2) };
    }
    if (foundEnd) break;
    appendFrames(frames, oam, 5); // DelayFrames(5) after each complete 3-entry step.
  }
  appendFrames(frames, oam, 1); // Step 19 is half-written; CleanOAM's DelayFrame shows it.
  const cleared = zeroOam(); appendFrames(frames, cleared, 4); // ClearSprites then AnimationFlashScreen (2+2).
  return { frames, finalShadow: cleared, finalShown: cleared };
}

function expectedShootPillar(frames: OamFrame[], oam: BattleOam[], baseY: number, baseX: number,
  count: number, delay: number): void {
  appendFrames(frames, oam, 10); // Every _AnimationShootBallsUpward reloads all 79 tiles.
  let e = baseY;
  for (let slot = 0; slot < count; slot++) {
    const next = initialEntry(e, baseX, 0x7a); oam[slot] = next.entry; e = next.nextE;
  }
  appendFrames(frames, oam, 1); // DelayFrame after the initial OAM writes.
  const top = (baseY + 8) & 0xff;
  let remaining = count;
  while (remaining > 0) {
    for (let slot = 0; slot < count; slot++) {
      if (oam[slot].y === top) { oam[slot] = { ...oam[slot], y: 0 }; remaining--; }
      else oam[slot] = { ...oam[slot], y: (oam[slot].y - 4) & 0xff };
    }
    appendFrames(frames, oam, delay);
  }
}
function expectedShoot(turn: 0 | 1): Expected {
  const frames: OamFrame[] = [], oam = zeroOam(), baseY = turn ? 0 : 48, baseX = turn ? 128 : 40;
  expectedShootPillar(frames, oam, baseY, baseX, 5, 1);
  appendFrames(frames, oam, 1); // AnimationCleanOAM's DelayFrame.
  const cleared = zeroOam();
  return { frames, finalShadow: cleared, finalShown: copyOam(oam) };
}
function expectedShootMany(turn: 0 | 1): Expected {
  const frames: OamFrame[] = [], oam = zeroOam();
  const coords = turn ? data.tables.upwardBallsXEnemyTurn : data.tables.upwardBallsXPlayerTurn;
  const baseY = turn ? 0x28 : 0x50;
  for (const x of coords) {
    if (x === 0xff) break;
    expectedShootPillar(frames, oam, baseY, x, 4, 1);
  }
  appendFrames(frames, oam, 1);
  return { frames, finalShadow: zeroOam(), finalShown: copyOam(oam) };
}

function nextMovementByte(value: number): number {
  const next = (value + 1) & 0xff;
  return (next & 0x7f) === 9 ? (next & 0x80) ^ 0x80 : next;
}
function updateExpectedFalling(entry: BattleOam, movement: number): BattleOam {
  let y = (entry.y + 2) & 0xff;
  if (y >= 112) y = 160;
  let palette = 1;
  if (y >= 40) palette++;
  const left = (movement & 0x80) !== 0, delta = data.tables.fallingObjectsDeltaXs[movement & 0x7f];
  const x = left ? (entry.x - delta) & 0xff : (entry.x + delta) & 0xff;
  if (x >= 88) palette = (palette + 2) & 3;
  return { ...entry, y, x, attributes: palette | (left ? 0x20 : 0) };
}
function expectedFalling(count: 3 | 20, tile: 0x37 | 0x71, petals: boolean): Expected {
  const frames: OamFrame[] = [], oam = zeroOam();
  appendFrames(frames, oam, 10); // InitMultipleObjectsOAM loads tileset 1, 79 tiles.
  let e = 0;
  const movement = data.tables.fallingObjectsInitialMovementData.slice(0, count);
  for (let slot = 0; slot < count; slot++) {
    const next = initialEntry(e, 0, tile);
    oam[slot] = { ...next.entry, x: data.tables.fallingObjectsInitialXCoords[slot] };
    e = next.nextE;
  }
  oam[0] = { ...oam[0], y: 0 }; // AnimationFallingObjects explicitly resets object 0's Y.
  const positions = movement.slice();
  let passes = 0;
  for (;;) {
    for (let slot = 0; slot < count; slot++) {
      positions[slot] = nextMovementByte(positions[slot]);
      oam[slot] = updateExpectedFalling(oam[slot], positions[slot]);
    }
    appendFrames(frames, oam, 3); // Delay3 is after every update pass.
    passes++;
    if (oam[0].y === 104) break;
  }
  expect(passes).toBe(52);
  const lastShown = copyOam(oam), finalShadow = petals ? zeroOam() : copyOam(oam);
  return { frames, finalShadow, finalShown: lastShown };
}

function expectLedger(trace: Trace, expected: Expected): void {
  expect(trace.frames).toHaveLength(expected.frames.length);
  expect(trace.frames).toEqual(expected.frames);
  expect(trace.finalShadow).toEqual(expected.finalShadow);
  expect(trace.finalShown).toEqual(expected.finalShown);
}

describe('checkpoint-05 ASM OAM ledgers', () => {
  it.each([0, 1] as const)('$E2 spiral has 110 exact frames on turn %i, including the half-written final step', turn => {
    const trace = fixture(0x74, turn, 0xe2); run(trace);
    const expected = expectedSpiral(turn);
    expect(trace.frames).toHaveLength(110);
    expectLedger(trace, expected);
    expect(trace.frames[105].shadow.slice(0, 3)).toEqual([19, 20, 20].map(pair => {
      const at = pair * 2, x = (turn ? 80 : 0) + data.tables.spiralBallCoordinates[at + 1];
      return { y: ((turn ? 0xd8 : 0) + data.tables.spiralBallCoordinates[at]) & 0xff, x,
        tile: 0x7a, attributes: x >= 88 ? 3 : 2 };
    }));
    expect(trace.state.hWhoseTurn).toBe(turn);
  });

  it.each([0, 1] as const)('$ED shoot pillar has 21 exact frames on turn %i; counted-off balls keep moving', turn => {
    const trace = fixture(0x64, turn, 0xed); run(trace);
    expect(trace.frames).toHaveLength(21);
    expectLedger(trace, expectedShoot(turn));
    expect(trace.frames.slice(11, 20).some(frame => frame.shadow.slice(0, 5).some(entry => entry.y >= 0xf0))).toBe(true);
    expect(trace.state.hWhoseTurn).toBe(turn);
  });

  it.each([0, 1] as const)('$EC loads all six ROM pillars on turn %i and retains each 10-frame reload pause', turn => {
    const trace = fixture(0xb6, turn, 0xec); run(trace);
    expect(trace.frames).toHaveLength(109);
    expectLedger(trace, expectedShootMany(turn));
    for (let pillar = 1; pillar < 6; pillar++) {
      const firstLoadFrame = pillar * 18;
      expect(trace.frames.slice(firstLoadFrame, firstLoadFrame + 10).map(frame => frame.shadow))
        .toEqual(Array.from({ length: 10 }, () => trace.frames[firstLoadFrame - 1].shadow));
    }
    expect(trace.state.hWhoseTurn).toBe(turn);
  });

  it.each([[0, 0xe7, 3, 0x37, false], [1, 0xe7, 3, 0x37, false],
    [0, 0xe6, 20, 0x71, true], [1, 0xe6, 20, 0x71, true]] as const)
  ('turn %i effect $%i: %i objects, 52 Delay3 passes', (turn, effect, count, tile, petals) => {
    const trace = fixture(effect === 0xe7 ? 0x4b : 0x50, turn, effect); run(trace);
    const expected = expectedFalling(count, tile, petals);
    expect(trace.frames).toHaveLength(166);
    expectLedger(trace, expected);
    expect(trace.state.hWhoseTurn).toBe(turn);
    if (effect === 0xe7) {
      expect(trace.screen.obp0).toBe(0xf0);
      expect(trace.finalShadow.slice(0, 3).map(entry => entry.tile)).toEqual([0x37, 0x37, 0x37]);
    } else {
      expect(trace.finalShadow).toEqual(zeroOam()); // ClearSprites, with no extra frame.
      expect(trace.finalShown.slice(0, 20)).toEqual(trace.frames[165].shown.slice(0, 20));
    }
    if (effect === 0xe6) {
      expect(trace.frames[10].shadow[9].x).toBe(0xc1); // Petal 9 uses ROM DeltaXs[10] = $89.
      expect(trace.frames[10].shadow[10].x).toBe(0x00); // Petal 10 also starts at delta index 10.
      expect(trace.frames[10].shadow.slice(13, 20).every(entry => entry.y === 160)).toBe(true);
      const attrs = new Set(trace.frames.flatMap(frame => frame.shadow.slice(0, 20)
        .filter(entry => entry.tile === 0x71).map(entry => entry.attributes)));
      expect([...attrs].some(value => (value & 0x20) !== 0)).toBe(true);
      expect([...attrs].some(value => (value & 3) === 0)).toBe(true); // add 2, then and 3.
    }
  });

  it('pins the two different palette thresholds and the exact Y=112 clamp boundary', () => {
    const screen = new BattleScreen();
    screen.setOam(0, { y: 0, x: 0, tile: 0x7a, attributes: 0xa1 });
    writeSpiralBallOamEntry(screen, 0, 0, 87, 0, 0);
    expect(screen.shadowOam(0)).toEqual({ y: 0, x: 87, tile: 0x7a, attributes: 0xa2 });
    writeSpiralBallOamEntry(screen, 0, 0, 88, 0, 0);
    expect(screen.shadowOam(0)).toEqual({ y: 0, x: 88, tile: 0x7a, attributes: 0xa3 });

    const state = new BattleState(); state.mem[0xd089] = 1; // movement index 1: +1 X.
    screen.setOam(0, { y: 109, x: 80, tile: 0x37, attributes: 0xff });
    updateFallingObjectOamEntry(state, screen, 0, data.tables.fallingObjectsDeltaXs);
    expect(screen.shadowOam(0)).toEqual({ y: 111, x: 81, tile: 0x37, attributes: 2 });
    screen.setOam(0, { y: 110, x: 87, tile: 0x37, attributes: 0xff });
    updateFallingObjectOamEntry(state, screen, 0, data.tables.fallingObjectsDeltaXs);
    expect(screen.shadowOam(0)).toEqual({ y: 160, x: 88, tile: 0x37, attributes: 0 });
  });

  // Grok §34 gap: wSavedY = wFallingObjectsMovementData = wTempSCX = 00:cd3d (origin/symbols);
  // animations.asm:1782 (ld [wSavedY], a) and :2501 (ld hl, wFallingObjectsMovementData).
  it.each([0, 1] as const)('stores wSavedY and the falling-object movement bytes at $CD3D on turn %i', turn => {
    const many = fixture(0xb6, turn, 0xec); run(many);
    expect(many.state.mem[0xcd3d]).toBe(turn ? 0x28 : 0x50);
    expect(many.state.mem[0xcd3e]).toBe(0);

    const petals = fixture(0x50, turn, 0xe6); run(petals);
    const finalMovement = data.tables.fallingObjectsInitialMovementData.slice(0, 20).map(start => {
      let value = start;
      for (let pass = 0; pass < 52; pass++) {
        const incremented = (value + 1) & 0xff; // FallingObjects_UpdateMovementByte, 2603-2618.
        value = (incremented & 0x7f) === 9 ? (incremented & 0x80) ^ 0x80 : incremented;
      }
      return value;
    });
    expect(Array.from(petals.state.mem.slice(0xcd3d, 0xcd3d + 20))).toEqual(finalMovement);
    expect(petals.state.mem[0xcd3d + 20]).toBe(0);
  });
});

describe('checkpoint-05 real animation rows', () => {
  it.each([0, 1] as const)('Growth, Focus Energy, Teleport, Razor Leaf, Petal Dance and X Attack sum their real commands (turn %i)', turn => {
    const rows: [number, number, string][] = [
      [0x4a, 110, 'Growth: $F0 + $E2 + $FC'],
      [0x74, 110, 'Focus Energy: $E2'],
      [0x64, 46, 'Teleport: SquishMonPic 25 + $ED 21'],
      [0x4b, 217, 'Razor Leaf: $E7 166 + subanimation 68 (34) + subanimation 22 (17)'],
      [0x50, 166, 'Petal Dance: $F0 + $E6 + $FC'],
      [0xae, 110, 'XSTATITEM_ANIM: $F0 + $E2 + $FC'],
    ];
    for (const [id, total, sourceSum] of rows) {
      const trace = fixture(id, turn); run(trace);
      expect(trace.frames, sourceSum).toHaveLength(total);
      expect(trace.state.hWhoseTurn, sourceSum).toBe(turn);
    }
  });

  it('pins every new move/effect row and leaves only the three checkpoint-06 stand-ins', () => {
    const added = [0x3f, 0x4a, 0x4b, 0x50, 0x64, 0x69, 0x6b, 0x74, 0x87, 0x8f, 0xae, 0xaf, 0xb2, 0xb3, 0xb6, 0xb7];
    for (const id of added) {
      const row = data.animations.find(animation => animation.id === id)!;
      expect(row, `animation $${id.toString(16)}`).toBeDefined();
      expect(row.commands.every(command => command.kind !== 'specialEffect' ||
        [0xe2, 0xed, 0xec, 0xe7, 0xe6, 0xe1, 0xfe, 0xfd, 0xfc, 0xf0, 0xf9, 0xf8, 0xfb, 0xfa, 0xf7,
          0xf6, 0xf5, 0xf4, 0xf3, 0xf2, 0xf1, 0xef, 0xee, 0xeb, 0xea, 0xe9, 0xe8, 0xe5, 0xe4, 0xe3,
          0xe0, 0xdf, 0xde, 0xdd, 0xdc, 0xdb, 0xda, 0xd9].includes(command.effect))).toBe(true);
    }
    expect([0x5e, 0x65, 0x95].map(id => data.animations.find(animation => animation.id === id)?.commands.some(command =>
      command.kind === 'specialEffect' && ![0xe2, 0xed, 0xec, 0xe7, 0xe6, 0xe1, 0xfe, 0xfd, 0xfc, 0xf0, 0xf9, 0xf8,
        0xfb, 0xfa, 0xf7, 0xf6, 0xf5, 0xf4, 0xf3, 0xf2, 0xf1, 0xef, 0xee, 0xeb, 0xea, 0xe9, 0xe8, 0xe5,
        0xe4, 0xe3, 0xe0, 0xdf, 0xde, 0xdd, 0xdc, 0xdb, 0xda, 0xd9].includes(command.effect)))).toEqual([true, true, true]);
  });
});
