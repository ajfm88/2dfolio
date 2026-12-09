import { afterEach, beforeAll, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
vi.mock('../input', () => ({ isHeld: vi.fn(() => false), isPassPressed: vi.fn(() => false), syncJoypadRead: vi.fn() }));
vi.mock('../audio', () => ({ playSFX: vi.fn(), isSoundFinished: vi.fn(() => true) }));
vi.mock('../renderer', () => ({ drawTile: vi.fn(), fillRect: vi.fn(), loadFont: async () => ({ width: 128 }), loadTileset: async () => ({ width: 128 }) }));

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { A, BattleState } from './battle_state';
import { BattleScreen } from './battle_screen';
import { MOVE_ANIM as M, moveAnimation, PLAYABLE_ANIMATION_IDS, type MoveAnimationHost } from './battle_move_anim';
import { playAnimation, type SubanimationHost } from './battle_subanimation';
import { tossBallAnimation } from './battle_ball_animation';
import { I } from './battle_item_state';
import { installTrainerSpecies } from './battle_trainer_party';
import { loadTrainerSpeciesData } from './battle_trainer_data';
import type { BattleAnimationData } from '../rom/extractors/battle_animations';
import { MOVE_SFX_FILES } from '../audio/sound_ids';
import { CRY_SFX_START } from '../audio/sfx_modifiers';
import { sfxData } from '../test/audio_rig';
import { textBgTransfer } from '../text/bg_transfer';

const ROOT = resolve(__dirname, '../..');
const animations: BattleAnimationData = JSON.parse(readFileSync(resolve(ROOT, 'data/battle_animations.json'), 'utf8'));
const moveAnimationTiles = PNG.sync.read(readFileSync(resolve(ROOT, 'static/gfx/battle/move_anim_0.png')));
const moveAnimationTiles1 = PNG.sync.read(readFileSync(resolve(ROOT, 'static/gfx/battle/move_anim_1.png')));
const moveSoundRows = JSON.parse(readFileSync(resolve(ROOT, 'data/move_sounds.json'), 'utf8')) as { index: number; sound: number; pitch: number; tempo: number }[];
const moveSounds = new Map<number, { id: number; data: ReturnType<typeof sfxData> }>(Object.entries(MOVE_SFX_FILES).map(([rawId, name]) => {
  const id = Number(rawId); return [id, { id, data: sfxData(name) }];
}));
const crySounds = new Map<number, { id: number; data: ReturnType<typeof sfxData> }>(Array.from({ length: 38 }, (_, base) => {
  const id = CRY_SFX_START + 3 * base; return [id, { id, data: sfxData(`cry${base.toString(16).padStart(2, '0')}`) }];
}));
const ballPoof = { id: 0x93, data: sfxData('ball_poof') };
const H_SCX = 0xffae;
const EXCEPTION_TABLE = [
  { id: 0x12, name: 'WHIRLWIND', residual: 'the affected mon slides off pending its switch', asm: 'animations.asm:1460-1462, 1524-1551' },
  { id: 0x4b, name: 'RAZOR_LEAF', residual: 'OBP0 remains the leaf animation palette $F0', asm: 'animations.asm:2472-2480' },
  { id: 0x64, name: 'TELEPORT', residual: 'the actor picture is hidden after the squish', asm: 'animations.asm:1647-1676, 2254-2280' },
  { id: 0x6b, name: 'MINIMIZE', residual: 'the actor picture stays minimized', asm: 'animations.asm:1808-1830' },
  { id: 0x78, name: 'SELFDESTRUCT', residual: 'the actor picture stays hidden for the follow-up', asm: 'animations.asm:852-858, 2254-2280' },
  { id: 0x90, name: 'TRANSFORM', residual: 'the actor picture stays transformed', asm: 'animations.asm:2165-2200' },
  { id: 0x97, name: 'ACID_ARMOR', residual: 'the actor picture slides down and stays hidden', asm: 'animations.asm:1843-1862' },
  { id: 0x99, name: 'EXPLOSION', residual: 'the actor picture stays hidden for the follow-up', asm: 'animations.asm:852-858, 2254-2280' },
  { id: 0xa4, name: 'SUBSTITUTE', residual: 'the actor picture becomes the substitute', asm: 'animations.asm:2020-2057' },
  { id: 0xaa, name: 'TRADE_BALL_DROP_ANIM', residual: 'the trade picture is hidden before the next trade cue', asm: 'animations.asm:884-890' },
  { id: 0xac, name: 'TRADE_BALL_TILT_ANIM', residual: 'the trade board clears, OAM remains, and hSCX moves left', asm: 'animations.asm:926-959' },
  { id: 0xc0, name: 'SLIDE_DOWN_ANIM', residual: 'the actor picture slides out through the bottom', asm: 'animations.asm:1242-1257' },
  { id: 0xc2, name: 'SHAKE_ANIM', residual: 'ball OAM remains until the next ball cue', asm: 'animations.asm:779-811' },
  { id: 0xc8, name: 'HIDEPIC_ANIM', residual: 'the target picture stays hidden until the next ball cue', asm: 'animations.asm:2204-2212' },
] as const;

function subanimation(screen: BattleScreen, audio: SubanimationHost['audio']): SubanimationHost {
  let buffer1 = screen.cells;
  const host: SubanimationHost = {
    screen, audio, moveAnimationTiles, moveAnimationTiles1, moveSoundRows, moveSounds, cries: crySounds, ballPoof, animations,
    ball: { toss: { id: 0x91, data: sfxData('ball_toss') }, tink: { id: 0x8c, data: sfxData('tink') } },
    trade: { machine: { id: 0x98, data: sfxData('trade_machine') }, swap: { id: 0xae, data: sfxData('swap') } },
    renderTiles: { sprites: { width: 128, height: 128, data: new Uint8ClampedArray(128 * 128 * 4).fill(255) } },
    pictures: { screen, renderTiles: { pictures: new Map() }, tileIdLists: animations.tables.tileIdLists,
      monsterSprite: { width: 16, height: 32, data: new Uint8ClampedArray(16 * 32 * 4).fill(255) },
      minimizedMonSprite: animations.minimizedMonSprite, frontPicture: () => 'front/test', backPicture: () => 'back/test' },
    saveScreenTilesToBuffer1() { buffer1 = screen.cells; },
    loadScreenTilesFromBuffer1() { buffer1.forEach((cell, index) => screen.put(index % 20, Math.floor(index / 20), cell)); textBgTransfer.enabled = true; },
  };
  return host;
}

function picture(screen: BattleScreen, x: number, y: number): string[] {
  return Array.from({ length: 49 }, (_, i) => String(screen.at(x + i % 7, y + Math.floor(i / 7))));
}
function occupiedOam(screen: BattleScreen): number {
  return Array.from({ length: 40 }, (_, i) => [screen.oam(i), screen.shadowOam(i)])
    .flat().filter(e => e.y || e.x || e.tile || e.attributes).length;
}
function pictureClass(cells: string[], original: string[]): string {
  if (JSON.stringify(cells) === JSON.stringify(original)) return 'entry';
  if (cells.every(cell => cell === ' ')) return 'hidden';
  return 'changed';
}

afterEach(() => { textBgTransfer.enabled = true; textBgTransfer.resetPortion(); });
beforeAll(async () => { await loadTrainerSpeciesData(); });

it('sweeps all 202 animation IDs on both turns through the battle host without dirtying shared registers', () => {
  const ids = animations.animations.map(animation => animation.id);
  expect(ids).toHaveLength(202);
  expect(new Set(ids).size).toBe(202);
  expect(PLAYABLE_ANIMATION_IDS(animations).size).toBe(202);
  expect([...PLAYABLE_ANIMATION_IDS(animations)].sort((a, b) => a - b)).toEqual([...ids].sort((a, b) => a - b));

  const pictureLoads: (number | string | null)[][] = [];
  const residues: { id: number; turn: number; front: string; back: string; oam: number; mapChanged: number }[] = [];
  for (const animation of animations.animations) for (const turn of [0, 1]) {
    textBgTransfer.enabled = true; textBgTransfer.resetPortion();
    const state = new BattleState(), screen = new BattleScreen();
    installTrainerSpecies(state);
    state.wAnimationID = animation.id; state.wAnimationType = 0; state.wDamageMultipliers = 10;
    state.hWhoseTurn = turn; state.mem[A.wOptions] = 0;
    state.wBattleMonSpecies = 84; state.wEnemyMonSpecies = 9;
    state.wBattleMonSpecies2 = 84; state.wEnemyMonSpecies2 = 9;
    state.mem[I.wNumShakes] = 1; // A standalone SHAKE_ANIM follows a real toss with at least one shake.
    state.mem[H_SCX] = 0; state.mem[M.hWY] = 0; state.mem[M.hAutoBGTransferEnabled] = 1;
    state.mem[M.wDisableVBlankWYUpdate] = 0;
    if (animation.id === 0xc1) {
      state.wIsInBattle = 1; state.mem[I.wCurItem] = 4; state.mem[I.wPokeBallAnimData] = 0x11;
    }
    for (let row = 0; row < 7; row++) for (let col = 0; col < 7; col++) {
      screen.put(12 + col, row, row + 7 * col); screen.put(1 + col, 5 + row, 0x31 + row + 7 * col);
    }
    screen.scx = 0; screen.wy = 0; screen.bgp = 0xe4;
    screen.obp0 = animation.id >= 0xaa && animation.id <= 0xad ? 0xf0 : 0xe4; screen.obp1 = 0x6c;
    const originalFront = picture(screen, 12, 0), originalBack = picture(screen, 1, 5), originalMap = [...screen.cells];
    const audio = { frequencyModifier: 0, tempoModifier: 0, play: (_sound: { id: number }) => true };
    const sub = subanimation(screen, audio);
    const host: MoveAnimationHost = { screen, audio: audio as unknown as MoveAnimationHost['audio'], sounds: {
      damage: { id: 0xa6, data: sfxData('damage') }, superEffective: { id: 0xb0, data: sfxData('super_effective') },
      notVeryEffective: { id: 0xa7, data: sfxData('not_very_effective') },
    }, waitForSound: function* () {}, subanimation: sub,
    tossBall: s => tossBallAnimation(s, { screen, audio: audio as unknown as MoveAnimationHost['audio'],
      faintThud: { id: 0x8d, data: sfxData('damage') },
      ballSubanimation: function* () { yield* playAnimation(s, sub); },
      pictureSubanimation: function* () { yield* playAnimation(s, sub); } }) };
    const program = moveAnimation(state, host);
    let frames = 0;
    try {
      for (;;) {
        const step = program.next();
        if (step.done) break;
        frames++;
        if (frames > 2000) throw new Error('frame cap 2000 exceeded');
        if (step.value === 'serviced') screen.vblank();
      }
    } catch (error) {
      throw new Error(`animation $${animation.id.toString(16).padStart(2, '0')} ${animation.name}, turn ${turn}: ${String(error)}`);
    }
    const label = `animation $${animation.id.toString(16).padStart(2, '0')} ${animation.name}, turn ${turn}`;
    expect.soft(state.mem[H_SCX], `${label}: hSCX`).toBe(animation.id === 0xac ? 0xc0 : 0);
    if (animation.id !== 0xac) expect.soft(screen.scx, `${label}: rSCX`).toBe(0);
    expect.soft(state.mem[M.hWY], `${label}: hWY`).toBe(0);
    expect.soft(screen.wy, `${label}: rWY`).toBe(0);
    expect.soft(state.mem[M.hAutoBGTransferEnabled], `${label}: $FFBA`).toBe(1);
    expect.soft(textBgTransfer.enabled, `${label}: textBgTransfer.enabled`).toBe(true);
    expect.soft(screen.scxLines, `${label}: split SCX lines`).toBeNull();
    const expectedObp0 = animation.id === 0x4b ? 0xf0 : animation.id >= 0xaa && animation.id <= 0xad ? 0xf0 : 0xe4;
    expect.soft([screen.bgp, screen.obp0, screen.obp1], `${label}: palettes`).toEqual([0xe4, expectedObp0, 0x6c]);
    expect.soft(() => screen.vblank(), `${label}: next VBlank`).not.toThrow();
    const front = pictureClass(picture(screen, 12, 0), originalFront);
    const back = pictureClass(picture(screen, 1, 5), originalBack);
    const oam = occupiedOam(screen);
    const mapChanged = screen.cells.reduce<number>((count, cell, index) => count + Number(cell !== originalMap[index]), 0);
    // The tile-ID grid cannot see a graphics replace (vFrontPic/vBackPic), so the picture VRAM is pinned separately.
    const vram = [screen.frontSlot(0)?.picture ?? null, screen.backSlot(0x31)?.picture ?? null]
      .map(key => key?.replace(/#\d+$/, '') ?? null);
    if (vram.some(key => key !== null)) pictureLoads.push([animation.id, turn, ...vram]);
    if (front !== 'entry' || back !== 'entry' || oam !== 0 || mapChanged !== 0)
      residues.push({ id: animation.id, turn, front, back, oam, mapChanged });
    expect.soft(frames, `${label}: total serviced/held frames`).toBeLessThanOrEqual(2000);
  }

  // Minimize composes wTempPic (animations.asm:1808-1830), Acid Armor clears it (1863-1867), Substitute
  // composes it (2020-2057); Transform and $A8's AnimationFlashMonPic go through ChangeMonPic (2165-2200, 1451-1457).
  expect.soft(pictureLoads).toEqual([
    [0x6b, 0, null, 'wTempPic'], [0x6b, 1, 'wTempPic', null],
    [0x90, 0, null, 'back/test'], [0x90, 1, 'front/test', null],
    [0x97, 0, null, 'wTempPic'], [0x97, 1, 'wTempPic', null],
    [0xa4, 0, null, 'wTempPic'], [0xa4, 1, 'wTempPic', null],
    [0xa8, 0, null, 'back/test'], [0xa8, 1, 'front/test', null],
  ]);
  // This is deliberately hand-written: the ROM retains these states for the caller's next command.
  expect.soft(EXCEPTION_TABLE.map(row => row.id)).toEqual([0x12, 0x4b, 0x64, 0x6b, 0x78, 0x90, 0x97, 0x99, 0xa4, 0xaa, 0xac, 0xc0, 0xc2, 0xc8]);
  // Growl skips PlaySubanimation's general clean, then DoGrowlSpecialEffects calls AnimationCleanOAM
  // when its last subentry ends (animations.asm:968-975); it has no completed-animation OAM residue.
  expect.soft(residues.map(row => [row.id, row.turn, row.front, row.back, row.oam, row.mapChanged])).toEqual([
    [0x12, 0, 'hidden', 'entry', 0, 49], [0x12, 1, 'entry', 'hidden', 0, 49],
    [0x64, 0, 'entry', 'hidden', 0, 49], [0x64, 1, 'hidden', 'entry', 0, 49],
    [0x78, 0, 'entry', 'hidden', 0, 49], [0x78, 1, 'hidden', 'entry', 0, 49],
    [0x97, 0, 'entry', 'hidden', 0, 49], [0x97, 1, 'hidden', 'entry', 0, 49],
    [0x99, 0, 'entry', 'hidden', 0, 49], [0x99, 1, 'hidden', 'entry', 0, 49],
    [0xaa, 0, 'changed', 'changed', 8, 14], [0xaa, 1, 'changed', 'changed', 8, 14],
    [0xac, 0, 'hidden', 'hidden', 8, 98], [0xac, 1, 'hidden', 'hidden', 8, 98],
    [0xc0, 0, 'entry', 'hidden', 0, 49], [0xc0, 1, 'hidden', 'entry', 0, 49],
    [0xc2, 0, 'entry', 'entry', 8, 0], [0xc2, 1, 'entry', 'entry', 8, 0],
    [0xc8, 0, 'hidden', 'entry', 0, 49], [0xc8, 1, 'entry', 'hidden', 0, 49],
  ]);
});
