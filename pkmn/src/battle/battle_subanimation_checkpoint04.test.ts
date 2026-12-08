// Move-animation checkpoint-04a ledgers, transcribed from animations.asm:993-1004,1226-1321,
// 1428-1552,1647-1702,1808-1868,1870-1957,2020-2062,2153-2213,2254-2353,2415-2468.
import { beforeAll, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { MOVE_SFX_FILES } from '../audio/sound_ids';
import { I } from './battle_item_state';
import type { BattleAudio, BattleSfx } from './battle_audio';
import { BattleScreen, type BattleCell } from './battle_screen';
import type { BattleRenderTiles, RawImage } from './battle_screen_render';
import { BattleState } from './battle_state';
import type { BattleAnimationCommand, BattleAnimationData } from '../rom/extractors/battle_animations';
import { loadBattleData } from './data';
import { installTrainerSpecies } from './battle_trainer_party';
import { loadTrainerSpeciesData } from './battle_trainer_data';
import { PIC_VARIANT } from './battle_pic_variants';
import { callWithTurnFlipped } from './battle_slides';
import { playAnimation, SUBANIM, type SubanimationHost } from './battle_subanimation';
import { BALL_ANIMATION, tossBallAnimation, type BallAnimationHost } from './battle_ball_animation';
import type { Program } from './battle_menu_context';

const ROOT = resolve(__dirname, '../..');
const data: BattleAnimationData = JSON.parse(readFileSync(resolve(ROOT, 'data/battle_animations.json'), 'utf8'));
const png = (file: string): RawImage => PNG.sync.read(readFileSync(resolve(ROOT, 'static', file)));
const tiles0 = png('gfx/battle/move_anim_0.png'), tiles1 = png('gfx/battle/move_anim_1.png');
const soundRows = JSON.parse(readFileSync(resolve(ROOT, 'data/move_sounds.json'), 'utf8')) as
  { index: number; sound: number; pitch: number; tempo: number }[];
const sfx = (id: number): BattleSfx => ({ id, data: {} as never });
const soundMap = new Map<number, BattleSfx>(Object.keys(MOVE_SFX_FILES).map(raw => [Number(raw), sfx(Number(raw))]));
const blankImage = (width: number, height: number): RawImage => ({ width, height, data: new Uint8ClampedArray(width * height * 4).fill(255) });
beforeAll(async () => { await loadBattleData(); await loadTrainerSpeciesData(); });

interface SeenFrame {
  turn: number;
  regions: BattleCell[];
  tilemap: BattleCell[];
  backOwners: (string | undefined)[];
  frontOwners: (string | undefined)[];
  tempPic: number[];
}
interface Trace { state: BattleState; screen: BattleScreen; host: SubanimationHost; frames: SeenFrame[]; final: SeenFrame; sounds: [number, number][]; clock: { value: number } }
function tilemap(screen: BattleScreen): BattleCell[] {
  return Array.from({ length: 18 }, (_, y) => Array.from({ length: 20 }, (_, x) => screen.at(x, y) ?? ' ')).flat();
}

function fixture(id: number, turn: 0 | 1): Trace {
  const state = new BattleState(), screen = new BattleScreen();
  installTrainerSpecies(state);
  state.wAnimationID = id; state.hWhoseTurn = turn;
  state.wBattleMonSpecies = state.wBattleMonSpecies2 = 84;
  state.wEnemyMonSpecies = state.wEnemyMonSpecies2 = 9;
  state.wCurSpecies = state.wCurPartySpecies = 84;
  state.wBattleMonLevel = state.wEnemyMonLevel = 20;
  state.wPlayerHPBarColor = state.wEnemyHPBarColor = 1;
  for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++) screen.put(x, y, ' ');
  const renderTiles: BattleRenderTiles = { sprites: blankImage(128, 128), pictures: new Map(),
    font: blankImage(8, 8), extra: blankImage(8, 8), hud1: blankImage(8, 8), hud2: blankImage(8, 8), hud3: blankImage(8, 8) };
  const pictures = {
    screen, renderTiles, monsterSprite: blankImage(16, 32), minimizedMonSprite: data.minimizedMonSprite,
    tileIdLists: data.tables.tileIdLists,
    frontPicture: (s: BattleState) => `front/${s.wCurPartySpecies}`,
    backPicture: (s: BattleState) => `back/${s.wBattleMonSpecies2}`,
  };
  const sounds: [number, number][] = [];
  const clock = { value: 0 };
  const host: SubanimationHost = {
    screen, pictures, audio: {
      frequencyModifier: 0, tempoModifier: 0,
      play: sound => { sounds.push([clock.value, sound.id]); return true; },
    },
    renderTiles: { sprites: renderTiles.sprites }, moveAnimationTiles: tiles0, moveAnimationTiles1: tiles1,
    moveSoundRows: soundRows, moveSounds: soundMap, cries: new Map(), ballPoof: sfx(0x93), animations: data,
  };
  const observe = (): SeenFrame => ({
    turn: state.hWhoseTurn,
    // Both 9x7 strips include columns 0/8 and 11/19, which the slide routines touch.
    regions: [
      ...Array.from({ length: 7 }, (_, row) => Array.from({ length: 9 }, (_, col) => screen.at(col, 5 + row) ?? ' ')).flat(),
      ...Array.from({ length: 7 }, (_, row) => Array.from({ length: 9 }, (_, col) => screen.at(11 + col, row) ?? ' ')).flat(),
    ],
    tilemap: tilemap(screen),
    backOwners: Array.from({ length: 49 }, (_, i) => screen.backSlot(0x31 + i)?.picture),
    frontOwners: Array.from({ length: 49 }, (_, i) => screen.frontSlot(i)?.picture),
    tempPic: [...state.mem.subarray(PIC_VARIANT.wTempPic, PIC_VARIANT.wTempPic + 784)],
  });
  const frames: SeenFrame[] = [];
  // Starting tilemap values are recognizable, including border columns.
  for (let row = 0; row < 7; row++) for (let col = 0; col < 7; col++) {
    screen.put(1 + col, 5 + row, 0x31 + data.tables.tileIdLists[0].tiles[row * 7 + col]);
    screen.put(12 + col, row, data.tables.tileIdLists[0].tiles[row * 7 + col]);
  }
  return {
    state, screen, host, frames, sounds, clock,
    get final() { return observe(); },
  } as Trace;
}

function play(trace: Trace): void {
  const program = playAnimation(trace.state, trace.host);
  for (;;) {
    const step = program.next();
    if (step.done) break;
    if (step.value === 'serviced') trace.screen.vblank();
    trace.clock.value++;
    (trace.frames as SeenFrame[]).push({
      turn: trace.state.hWhoseTurn,
      regions: [
        ...Array.from({ length: 7 }, (_, row) => Array.from({ length: 9 }, (_, col) => trace.screen.at(col, 5 + row) ?? ' ')).flat(),
        ...Array.from({ length: 7 }, (_, row) => Array.from({ length: 9 }, (_, col) => trace.screen.at(11 + col, row) ?? ' ')).flat(),
      ],
      tilemap: tilemap(trace.screen),
      backOwners: Array.from({ length: 49 }, (_, i) => trace.screen.backSlot(0x31 + i)?.picture),
      frontOwners: Array.from({ length: 49 }, (_, i) => trace.screen.frontSlot(i)?.picture),
      tempPic: [...trace.state.mem.subarray(PIC_VARIANT.wTempPic, PIC_VARIANT.wTempPic + 784)],
    });
  }
}

function syntheticEffect(effect: number, turn: 0 | 1 = 0): Trace {
  const trace = fixture(0x21, turn);
  const animation = data.animations.find(row => row.id === 0x21)!;
  trace.host.animations = { ...data, animations: [{ ...animation,
    commands: [{ kind: 'specialEffect', effect, sound: 0xff } satisfies BattleAnimationCommand] }] };
  return trace;
}

const blank = (n: number) => Array<BattleCell>(n).fill(' ');
function clearMap(cells: BattleCell[], x: number, y: number, width: number, height: number): void {
  for (let row = 0; row < height; row++) for (let col = 0; col < width; col++)
    if (x + col < 20) cells[(y + row) * 20 + x + col] = ' ';
}
const playerCells = (cells: readonly BattleCell[]) => Array.from({ length: 7 }, (_, row) =>
  Array.from({ length: 7 }, (_, col) => cells[(5 + row) * 20 + 1 + col])).flat();
const enemyCells = (cells: readonly BattleCell[]) => Array.from({ length: 7 }, (_, row) =>
  Array.from({ length: 7 }, (_, col) => cells[row * 20 + 12 + col])).flat();
const expectedPlayer = () => data.tables.tileIdLists[0].tiles.map(tile => 0x31 + tile);
const expectedEnemy = () => [...data.tables.tileIdLists[0].tiles];
function place(cells: BattleCell[], width: number, height: number, x: number, y: number, base: number, tiles: readonly number[]): void {
  for (let row = 0; row < height; row++) for (let col = 0; col < width; col++)
    cells[(y + row) * 20 + x + col] = base + tiles[row * width + col];
}
function initialBattleMap(): BattleCell[] {
  const cells = blank(20 * 18), tiles = data.tables.tileIdLists[0].tiles;
  place(cells, 7, 7, 1, 5, 0x31, tiles); place(cells, 7, 7, 12, 0, 0, tiles);
  return cells;
}
function erase(cells: BattleCell[], x: number, y: number, width = 7, height = 7): void {
  for (let row = 0; row < height; row++) for (let col = 0; col < width; col++) cells[(y + row) * 20 + x + col] = ' ';
}
function strip(cells: BattleCell[]): BattleCell[] {
  return [
    ...Array.from({ length: 7 }, (_, row) => Array.from({ length: 9 }, (_, col) => cells[(5 + row) * 20 + col])).flat(),
    ...Array.from({ length: 7 }, (_, row) => Array.from({ length: 9 }, (_, col) => cells[row * 20 + 11 + col])).flat(),
  ];
}

describe('checkpoint-04a picture-command ledgers', () => {
  it.each([0, 1] as const)('Tackle 0x21 (F2/F1), sound at frame 0, six exact picture frames (turn %i)', turn => {
    const r = fixture(0x21, turn); play(r);
    expect(r.frames).toHaveLength(6);
    expect(r.sounds[0]).toEqual([0, soundRows[72].sound]);
    expect(r.state.hWhoseTurn).toBe(turn);
    const mon = data.tables.tileIdLists[0].tiles, expectedMove = blank(20 * 18), expectedReset = blank(20 * 18);
    place(expectedMove, 7, 7, 1, 5, 0x31, mon); place(expectedMove, 7, 7, 12, 0, 0, mon);
    place(expectedReset, 7, 7, 1, 5, 0x31, mon); place(expectedReset, 7, 7, 12, 0, 0, mon);
    if (turn === 0) { erase(expectedMove, 1, 5); place(expectedMove, 7, 7, 2, 5, 0x31, mon); erase(expectedReset, 2, 5); }
    else { erase(expectedMove, 12, 0); place(expectedMove, 7, 7, 11, 0, 0, mon); erase(expectedReset, 11, 0); }
    place(expectedReset, 7, 7, turn === 0 ? 1 : 12, turn === 0 ? 5 : 0, turn === 0 ? 0x31 : 0, mon);
    expect(r.frames.slice(0, 3).map(frame => frame.regions)).toEqual(Array.from({ length: 3 }, () => strip(expectedMove)));
    expect(r.frames.slice(3).map(frame => frame.regions)).toEqual(Array.from({ length: 3 }, () => strip(expectedReset)));
    expect(r.frames.every(frame => frame.turn === turn)).toBe(true);
  });

  it.each([[0, 0x37], [1, 0x06]] as const)('synthetic $F7: SlideMonUp wraps/increments the D09E alias on turn %i', (turn, finalCounter) => {
    const r = syntheticEffect(0xf7, turn); play(r);
    expect(r.frames).toHaveLength(14);
    expect(r.frames.every(frame => frame.turn === turn)).toBe(true);
    expect(r.state.mem[SUBANIM.wWhichBattleAnimTileset]).toBe(finalCounter);
    const x = turn === 0 ? 1 : 12, y = turn === 0 ? 5 : 0;
    expect(Array.from({ length: 7 }, (_, col) => r.screen.at(x + col, y + 6))).toEqual(
      Array.from({ length: 7 }, (_, col) => (finalCounter + 7 * col) & 0xff));
  });

  it('BlinkMon 0xF3 has 78 frames; enemy 0xDE runs all frames flipped and restores the saved turn', () => {
    const player = syntheticEffect(0xf3, 0); play(player);
    expect(player.frames).toHaveLength(78);
    for (let cycle = 0; cycle < 6; cycle++) {
      expect(player.frames.slice(cycle * 13, cycle * 13 + 5).map(frame => playerCells(frame.tilemap))).toEqual(Array.from({ length: 5 }, () => blank(49)));
      expect(player.frames.slice(cycle * 13 + 5, cycle * 13 + 13).map(frame => playerCells(frame.tilemap)))
        .toEqual(Array.from({ length: 8 }, () => expectedPlayer()));
    }
    for (const turn of [0, 1] as const) {
      const enemy = syntheticEffect(0xde, turn); play(enemy);
      const opponentCells = turn === 0 ? enemyCells : playerCells;
      const expectedOpponent = turn === 0 ? expectedEnemy() : expectedPlayer();
      const actorCells = turn === 0 ? playerCells : enemyCells;
      const expectedActor = turn === 0 ? expectedPlayer() : expectedEnemy();
      expect(enemy.frames).toHaveLength(78);
      expect(enemy.frames.every(frame => frame.turn === (turn ^ 1))).toBe(true);
      expect(enemy.state.hWhoseTurn).toBe(turn);
      for (let cycle = 0; cycle < 6; cycle++) {
        expect(enemy.frames.slice(cycle * 13, cycle * 13 + 5).map(frame => opponentCells(frame.tilemap)))
          .toEqual(Array.from({ length: 5 }, () => blank(49)));
        expect(enemy.frames.slice(cycle * 13 + 5, cycle * 13 + 13).map(frame => opponentCells(frame.tilemap)))
          .toEqual(Array.from({ length: 8 }, () => expectedOpponent));
      }
      expect(enemy.frames.map(frame => actorCells(frame.tilemap))).toEqual(Array.from({ length: 78 }, () => expectedActor));
    }
  });

  it.each([0, 1] as const)('ShakeBackAndForth 0xDA records 16 six-frame passes and clears at HL twice (turn %i)', turn => {
    const r = syntheticEffect(0xda, turn);
    for (let row = 0; row < 7; row++) {
      r.screen.put(9, 5 + row, 0x70 + row);
      r.screen.put(10, 5 + row, 0x78 + row);
    }
    play(r);
    expect(r.frames).toHaveLength(96);
    expect(r.frames.every(frame => frame.turn === turn)).toBe(true);
    const expected = blank(20 * 18), tiles = data.tables.tileIdLists[0].tiles;
    place(expected, 7, 7, 1, 5, 0x31, tiles); place(expected, 7, 7, 12, 0, 0, tiles);
    for (let row = 0; row < 7; row++) {
      expected[(5 + row) * 20 + 9] = 0x70 + row;
      expected[(5 + row) * 20 + 10] = 0x78 + row;
    }
    const x = turn === 0 ? 0 : 11, y = turn === 0 ? 5 : 0, base = turn === 0 ? 0x31 : 0;
    for (let pass = 0; pass < 16; pass++) {
      place(expected, 7, 7, x, y, base, tiles);
      expect(r.frames.slice(pass * 6, pass * 6 + 3).map(frame => frame.tilemap))
        .toEqual(Array.from({ length: 3 }, () => expected.slice()));
      clearMap(expected, x, y, 9, 7);
      place(expected, 7, 7, x + 2, y, base, tiles);
      expect(r.frames.slice(pass * 6 + 3, pass * 6 + 6).map(frame => frame.tilemap))
        .toEqual(Array.from({ length: 3 }, () => expected.slice()));
      clearMap(expected, x, y, 9, 7); // the cartridge loads HL for both ClearScreenArea calls.
    }
    expect(r.final.tilemap).toEqual(expected);
    for (const frame of [...r.frames, r.final]) for (let row = 0; row < 7; row++) {
      expect(frame.tilemap[(5 + row) * 20 + 9]).toBe(0x70 + row);
      expect(frame.tilemap[(5 + row) * 20 + 10]).toBe(0x78 + row);
    }
  });

  it('Squish 0xEE preserves the dead ld c,2 wait and half-off 0xE5 uses four four-frame steps plus Delay3', () => {
    for (const turn of [0, 1] as const) {
      const squish = syntheticEffect(0xee, turn); play(squish);
      expect(squish.frames).toHaveLength(25);
      expect(squish.state.mem[SUBANIM.wWhichBattleAnimTileset]).toBe(1);
      const actor = turn === 0 ? 0 : 63;
      const expected = blank(126), tiles = data.tables.tileIdLists[0].tiles;
      for (const side of [0, 1] as const) for (let row = 0; row < 7; row++) for (let col = 0; col < 7; col++)
        expected[side * 63 + row * 9 + col + 1] = (side === 0 ? 0x31 : 0) + tiles[row * 7 + col];
      for (let cycle = 0; cycle < 4; cycle++) {
        for (let row = 0; row < 7; row++) {
          const at = actor + row * 9;
          for (let col = 0; col < 3; col++) expected[at + 4 + col] = expected[at + 5 + col];
          expected[at + 7] = ' ';
        }
        expect(squish.frames.slice(cycle * 6, cycle * 6 + 3).map(frame => frame.regions))
          .toEqual(Array.from({ length: 3 }, () => expected.slice()));
        for (let row = 0; row < 7; row++) {
          const at = actor + row * 9;
          for (let col = 3; col >= 1; col--) expected[at + col + 1] = expected[at + col];
          expected[at + 1] = ' ';
        }
        expect(squish.frames.slice(cycle * 6 + 3, cycle * 6 + 6).map(frame => frame.regions))
          .toEqual(Array.from({ length: 3 }, () => expected.slice()));
      }
      for (let row = 0; row < 7; row++) expected.fill(' ', actor + row * 9 + 1, actor + row * 9 + 8);
      expect(squish.frames[24].regions).toEqual(expected);
    }
    const half = syntheticEffect(0xe5, 0); play(half);
    expect(half.frames).toHaveLength(19);
    expect(half.state.mem[SUBANIM.wSubAnimTransform]).toBe(4);
  });

  it('synthetic $EB and $E9 rows: BoundUpAndDown slides and down-and-hide blanks VRAM and tilemap', () => {
    const bound = syntheticEffect(0xeb, 0); play(bound);
    expect(bound.frames).toHaveLength(108);
    expect(bound.frames.slice(105).every(frame => frame.regions.slice(0, 63).some(cell => cell !== ' '))).toBe(true);
    const hide = syntheticEffect(0xe9, 0);
    hide.state.mem.fill(0xa5, PIC_VARIANT.wTempPic, PIC_VARIANT.wTempPic + 784);
    play(hide);
    expect(hide.frames).toHaveLength(23);
    expect(hide.frames.slice(0, 8).every(frame => frame.regions.slice(0, 63).some(cell => cell !== ' '))).toBe(true);
    expect(hide.frames.slice(8, 16).every(frame => frame.regions.slice(0, 63).some(cell => cell !== ' '))).toBe(true);
    const partialRows = (frame: SeenFrame) => Array.from({ length: 7 }, (_, row) =>
      frame.regions.slice(row * 9 + 1, row * 9 + 8));
    expect(partialRows(hide.frames[7])).toEqual([
      blank(7), blank(7), ...data.tables.tileIdLists[1].tiles.reduce<BattleCell[][]>((rows, tile, i) => {
        if (i % 7 === 0) rows.push([]); rows[rows.length - 1].push(0x31 + tile); return rows;
      }, []),
    ]);
    expect(partialRows(hide.frames[15])).toEqual([
      blank(7), blank(7), blank(7), blank(7),
      ...data.tables.tileIdLists[2].tiles.reduce<BattleCell[][]>((rows, tile, i) => {
        if (i % 7 === 0) rows.push([]); rows[rows.length - 1].push(0x31 + tile); return rows;
      }, []),
    ]);
    expect(hide.frames.slice(16).every(frame => frame.regions.slice(0, 63).every(cell => cell === ' '))).toBe(true);
    expect(hide.state.mem.subarray(PIC_VARIANT.wTempPic, PIC_VARIANT.wTempPic + 784).every(value => value === 0)).toBe(true);
    const owner = [...hide.host.pictures!.renderTiles.pictures.keys()][0];
    expect(owner).toMatch(/^wTempPic#/);
    expect(hide.frames[16].backOwners.some(value => value === owner)).toBe(true);
    expect(hide.final.backOwners.every(value => value === owner)).toBe(true);
    expect(hide.final.regions.slice(0, 63).every(cell => cell === ' ')).toBe(true);
  });

  it('CallWithTurnFlipped restores its saved byte; 0xDC delays flipped and 0xDF delays restored', () => {
    const s = new BattleState(); s.hWhoseTurn = 1;
    const observed: number[] = [];
    const changed = function* () { observed.push(s.hWhoseTurn); s.hWhoseTurn = 1; yield 'serviced' as const; };
    const helper = callWithTurnFlipped(s, changed); expect(helper.next().value).toBe('serviced');
    expect(helper.next().done).toBe(true); expect(observed).toEqual([0]); expect(s.hWhoseTurn).toBe(1);
    for (const turn of [0, 1] as const) {
      const show = syntheticEffect(0xdc, turn); play(show);
      expect(show.frames.map(frame => frame.turn)).toEqual(Array(3).fill(turn ^ 1));
      expect(show.state.hWhoseTurn).toBe(turn);
      const shownSide = turn === 0 ? enemyCells : playerCells;
      expect(show.frames.map(frame => shownSide(frame.tilemap))).toEqual(Array.from({ length: 3 }, () => turn === 0 ? expectedEnemy() : expectedPlayer()));
      const hide = syntheticEffect(0xdf, turn); play(hide);
      expect(hide.frames.map(frame => frame.turn)).toEqual(Array(3).fill(turn));
      expect(hide.state.hWhoseTurn).toBe(turn);
      const hiddenSide = turn === 0 ? enemyCells : playerCells;
      const hiddenUnchangedSide = turn === 0 ? playerCells : enemyCells;
      expect(hide.frames.map(frame => hiddenSide(frame.tilemap))).toEqual(Array.from({ length: 3 }, () => blank(49)));
      expect(hide.frames.map(frame => hiddenUnchangedSide(frame.tilemap)))
        .toEqual(Array.from({ length: 3 }, () => turn === 0 ? expectedPlayer() : expectedEnemy()));
    }
  });

  it('synthetic $DB routes enemy slide-off through the saved-turn helper; FlashEnemyMonPic 0xE0 flips its picture owner', () => {
    for (const turn of [0, 1] as const) {
      const slide = syntheticEffect(0xdb, turn); play(slide);
      expect(slide.frames).toHaveLength(24);
      expect(slide.frames.every(frame => frame.turn === (turn ^ 1))).toBe(true);
      expect(slide.state.hWhoseTurn).toBe(turn);
    }
    const flash = syntheticEffect(0xe0, 0); play(flash);
    expect(flash.frames).toHaveLength(12);
    expect(flash.frames.every(frame => frame.turn === 1)).toBe(true);
    expect(flash.state.hWhoseTurn).toBe(0);
    expect(flash.screen.frontSlot(0)?.picture).toBe('front/9');
  });

  it('Quick Attack $62 has a real 58-frame F4/subanimation/DD ledger; Seismic Toss $45 has the full 271-frame turn ledger', () => {
    for (const turn of [0, 1] as const) {
      const quick = fixture(0x62, turn); play(quick);
      expect(quick.frames).toHaveLength(58); // $F4:24, 79-tile load:10, subanimation 4:3*(6+1), $DD:3.
      expect(quick.state.hWhoseTurn).toBe(turn);
      expect(quick.frames.every(frame => frame.turn === turn)).toBe(true);
      expect(quick.sounds).toEqual([[0, soundRows[0x61].sound]]);
      const expected = initialBattleMap(), enemy = turn === 1, x = enemy ? 12 : 0, y = enemy ? 0 : 5;
      for (let step = 0; step < 8; step++) {
        for (let row = 0; row < 7; row++) for (let col = 0; col < 8; col++) {
          const at = (y + row) * 20 + x + col, cell = expected[at];
          const tile = typeof cell === 'number' ? cell : 0x7f;
          const next = (tile + (enemy ? -7 : 7)) & 0xff;
          expected[at] = next < (enemy ? 0x30 : 0x62) ? next : ' ';
        }
        expect(quick.frames.slice(step * 3, step * 3 + 3).map(frame => frame.tilemap))
          .toEqual(Array.from({ length: 3 }, () => expected.slice()));
      }
      expect(quick.frames.slice(24, 55).map(frame => frame.tilemap))
        .toEqual(Array.from({ length: 31 }, () => expected.slice()));
      place(expected, 7, 7, enemy ? 12 : 1, enemy ? 0 : 5, enemy ? 0 : 0x31, data.tables.tileIdLists[0].tiles);
      expect(quick.frames.slice(55).map(frame => frame.tilemap)).toEqual(Array.from({ length: 3 }, () => expected.slice()));

      const toss = fixture(0x45, turn); play(toss);
      expect(toss.frames).toHaveLength(271);
      expect(toss.frames.map(frame => frame.turn)).toEqual([
        ...Array(78).fill(turn ^ 1), ...Array(118).fill(turn), ...Array(3).fill(turn ^ 1), ...Array(72).fill(turn),
      ]);
      expect(toss.state.hWhoseTurn).toBe(turn);
      expect(toss.sounds.length).toBeGreaterThan(0);
      // ASM sequence: $DE 78; sub78 (load10 + delay1); $DF 3; $F4 24;
      // sub79 (load10 + 7*(delay2 + OAM-clean1)); $E1 10 twice; $DD 3;
      // sub80 (load10 + 8*(delay1 + OAM-clean1)); $DC 3; $FB 8*(4+1+4).
      expect(78 + 11 + 3 + 24 + 31 + 10 + 10 + 3 + 26 + 3 + 72).toBe(271);
    }
  });

  it('Double Team $68 runs the real 179-frame row and restores the shaken picture with $DD', () => {
    for (const turn of [0, 1] as const) {
      const team = fixture(0x68, turn); play(team);
      expect(team.frames).toHaveLength(179); // 2*Delay10 + 2*FlashScreen + $DA:96 + $DD:3 + tileset load10 + subanimation 51:42.
      expect(team.frames.every(frame => frame.turn === turn)).toBe(true);
      const initial = initialBattleMap();
      expect(team.frames.slice(0, 28).map(frame => frame.tilemap)).toEqual(Array.from({ length: 28 }, () => initial));
      const shake = syntheticEffect(0xda, turn); play(shake);
      expect(team.frames.slice(28, 124).map(frame => frame.tilemap)).toEqual(shake.frames.map(frame => frame.tilemap));
      expect(team.frames.slice(124).map(frame => frame.tilemap)).toEqual(Array.from({ length: 55 }, () => initial));
      expect(team.sounds).toContainEqual([28, soundRows[0x67].sound]);
    }
  });

  it('Splash $96 runs the real 108-frame five-slide row with exact per-frame tilemaps', () => {
    const splash = fixture(0x96, 0); play(splash);
    expect(splash.frames).toHaveLength(108);
    expect(splash.frames.every(frame => frame.turn === 0)).toBe(true);
    expect(splash.sounds).toEqual([[0, soundRows[0x95].sound]]);
    const expected = initialBattleMap(), tiles = data.tables.tileIdLists[0].tiles;
    for (let cycle = 0; cycle < 5; cycle++) for (let rows = 7; rows > 0; rows--) {
      clearMap(expected, 1, 5, 7, 7);
      place(expected, 7, rows, 1, 5 + 7 - rows, 0x31, tiles);
      const at = cycle * 21 + (7 - rows) * 3;
      expect(splash.frames.slice(at, at + 3).map(frame => frame.tilemap))
        .toEqual(Array.from({ length: 3 }, () => expected.slice()));
      clearMap(expected, 1, 5, 7, 7);
    }
    place(expected, 7, 7, 1, 5, 0x31, tiles);
    expect(splash.frames.slice(105).map(frame => frame.tilemap)).toEqual(Array.from({ length: 3 }, () => expected.slice()));
  });

  it('wild ball HIDEPIC keeps the enemy cells blank through SHAKE/POOF until SHOWPIC redraws them', () => {
    const r = fixture(0xc1, 0), observations: { id: number; turn: number; enemy: BattleCell[]; player: BattleCell[] }[] = [];
    r.host.ball = { toss: sfx(0x91), tink: sfx(0x8c) };
    r.state.wIsInBattle = 1;
    r.state.mem[I.wCurItem] = 4; // Poke Ball
    r.state.mem[I.wPokeBallAnimData] = 0x60; // execute all six cartridge sequence IDs
    const playStage = function* (): Program {
      for (const yielded of playAnimation(r.state, r.host)) yield yielded;
    };
    const ballHost: BallAnimationHost = {
      screen: r.screen, audio: r.host.audio as unknown as BattleAudio, faintThud: sfx(0x90),
      ballSubanimation: () => playStage(), pictureSubanimation: () => playStage(),
    };
    for (const yielded of tossBallAnimation(r.state, ballHost)) {
      if (yielded === 'serviced') r.screen.vblank();
      observations.push({ id: r.state.wAnimationID, turn: r.state.hWhoseTurn,
        enemy: enemyCells(tilemap(r.screen)), player: playerCells(tilemap(r.screen)) });
    }
    const hide = observations.findIndex(frame => frame.id === BALL_ANIMATION.HIDEPIC);
    const show = observations.findIndex(frame => frame.id === BALL_ANIMATION.SHOWPIC);
    expect(hide).toBeGreaterThanOrEqual(0);
    expect(show).toBeGreaterThan(hide);
    const between = observations.slice(hide, show);
    expect(between.some(frame => frame.id === BALL_ANIMATION.SHAKE)).toBe(true);
    expect(between.some(frame => frame.id === BALL_ANIMATION.POOF)).toBe(true);
    expect(between.every(frame => frame.enemy.every(cell => cell === ' '))).toBe(true);
    expect(between.map(frame => frame.player)).toEqual(Array.from({ length: between.length }, () => expectedPlayer()));
    const shown = observations.filter(frame => frame.id === BALL_ANIMATION.SHOWPIC);
    expect(shown).toHaveLength(3);
    expect(shown.map(frame => frame.enemy)).toEqual(Array.from({ length: 3 }, () => expectedEnemy()));
  });

  it('Substitute 0xA4 and Transform 0x90 change the existing picture owners; missing owner throws', () => {
    const substitute = fixture(0xa4, 0);
    for (let row = 0; row < 784; row++) substitute.state.mem[PIC_VARIANT.wTempPic + row] = 0xa5;
    play(substitute);
    expect(substitute.host.pictures!.renderTiles.pictures.size).toBeGreaterThan(0);
    expect(substitute.screen.backSlot(0x31)?.picture).toMatch(/^wTempPic#/);
    const transform = fixture(0x90, 0); play(transform);
    expect(transform.screen.backSlot(0x31)?.picture).toBe('back/9');

    const unsupported = fixture(0x21, 0); unsupported.host.pictures = undefined;
    expect(() => playAnimation(unsupported.state, unsupported.host).next()).toThrow('picture special effect needs the session picture owner');
  });
});
