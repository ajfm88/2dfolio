// Checkpoint-04b ledgers are transcribed from animations.asm:1322-1379,2654-2775,
// home/copy2.asm:41-88, home/tilemap.asm:30-45 and engine/gfx/bg_map_attributes.asm:1-104.
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BattleScreen, type BattleCell } from './battle_screen';
import { renderBattleScreen, type BattleRenderTiles, type RawImage } from './battle_screen_render';
import { BattleState } from './battle_state';
import { battleAnimWriteOamEntry, shakeEnemyHudWritePlayerMonPicOam } from './battle_enemy_hud_shake';
import { playAnimation, SUBANIM, type SubanimationHost } from './battle_subanimation';
import { BATTLE_BG_ATTRIBUTES, BATTLE_BG_ATTRIBUTE_MAP } from './battle_attributes';
import { dmgShadeMapping } from '../renderer/palette_shades';
import { textBgTransfer } from '../text/bg_transfer';
import type { BattleAnimationData } from '../rom/extractors/battle_animations';

const ROOT = resolve(__dirname, '../..');
const data: BattleAnimationData = JSON.parse(readFileSync(resolve(ROOT, 'data/battle_animations.json'), 'utf8'));
const H_SCX = 0xffae, H_WY = 0xffb0, H_AUTO_BG_TRANSFER_DEST = 0xffbc;
const WIDTH = 160, HEIGHT = 144;
const shades = [255, 170, 85, 0];

function image(width: number, height: number, pixel: (x: number, y: number) => number): RawImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const at = (y * width + x) * 4, shade = pixel(x, y);
    data[at] = data[at + 1] = data[at + 2] = shade; data[at + 3] = 255;
  }
  return { width, height, data };
}
const font = image(128, 64, (x, y) => shades[(Math.floor(y / 8) * 16 + Math.floor(x / 8) + x + y * 2) & 3]);
const opaquePicture = image(56, 56, () => 0);
const emptySheet = image(128, 128, () => 255);
const tiles: BattleRenderTiles = {
  font, extra: emptySheet, hud1: emptySheet, hud2: emptySheet, hud3: emptySheet,
  pictures: new Map([['enemy-front', opaquePicture], ['player-back', opaquePicture]]),
  flippedPictures: new Map([['player-back', opaquePicture]]), sprites: emptySheet,
};

function runCopy(program: Generator<void>, screen: BattleScreen): void {
  for (;;) { const step = program.next(); if (step.done) return; screen.vblank(); }
}
function fixture(turn: 0 | 1 = 0) {
  textBgTransfer.enabled = true; textBgTransfer.resetPortion();
  const state = new BattleState(), screen = new BattleScreen();
  state.wAnimationID = 0xa9; state.hWhoseTurn = turn; state.mem[H_WY] = 0; state.mem[H_SCX] = 0;
  state.mem[H_AUTO_BG_TRANSFER_DEST + 1] = 0x9c; state.mem[H_AUTO_BG_TRANSFER_DEST] = 0;
  for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++) screen.put(x, y, 0x80 + ((x + 3 * y) % 96));
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
    screen.put(12 + x, y, data.tables.tileIdLists[0].tiles[y * 7 + x]);
    screen.put(1 + x, 5 + y, 0x31 + data.tables.tileIdLists[0].tiles[y * 7 + x]);
  }
  runCopy(screen.copyFront('enemy-front'), screen);
  runCopy(screen.copyBack('player-back', true), screen);
  for (let y = 25; y < 32; y++) for (let x = 0; x < 20; x++) screen.putBg(x, y, `old-bg-${y}-${x}`);
  screen.transferDestination = 0x98;
  for (let i = 0; i < 3; i++) screen.vblank();
  screen.transferDestination = 0x9c;
  for (let i = 0; i < 3; i++) screen.vblank();
  textBgTransfer.resetPortion();
  let buffer1 = screen.cells;
  const host: SubanimationHost = {
    screen, pictures: {
      screen, renderTiles: { pictures: tiles.pictures }, tileIdLists: data.tables.tileIdLists,
      monsterSprite: emptySheet, minimizedMonSprite: data.minimizedMonSprite,
      frontPicture: () => 'enemy-front', backPicture: () => 'player-back',
    },
    audio: { play: () => true }, renderTiles: { sprites: emptySheet },
    moveAnimationTiles: emptySheet, moveAnimationTiles1: emptySheet, ballPoof: { id: 0x93, data: {} as never }, animations: data,
    saveScreenTilesToBuffer1() { buffer1 = screen.cells; },
    loadScreenTilesFromBuffer1() {
      buffer1.forEach((cell, index) => screen.put(index % 20, Math.floor(index / 20), cell));
      textBgTransfer.enabled = true;
    },
  };
  return { state, screen, host, baseline: renderBattleScreen(screen, tiles) };
}

type FrameRows = { bg0: number[]; bg1: number[] };
interface ExpectedFrame {
  kind: 'serviced' | 'held'; scx: number; hscx: number; wy: number; hwy: number;
  destination: 0x9800 | 0x9b20 | 0x9c00; third: number | null; rows: FrameRows;
  oam: number; spriteSlots: number;
}
const chunks = [[0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11], [12, 13, 14, 15, 16, 17]];
function writtenRows(destination: ExpectedFrame['destination'], third: number | null): FrameRows {
  if (third === null) return { bg0: [], bg1: [] };
  const rows = chunks[third];
  if (destination === 0x9800) return { bg0: rows, bg1: [] };
  if (destination === 0x9c00) return { bg0: [], bg1: rows };
  if (third === 0) return { bg0: [25, 26, 27, 28, 29, 30], bg1: [] };
  if (third === 1) return { bg0: [31], bg1: [0, 1, 2, 3, 4] };
  return { bg0: [], bg1: [5, 6, 7, 8, 9, 10] };
}
function asmLedger(): ExpectedFrame[] {
  const out: ExpectedFrame[] = [];
  let portion = 0;
  const service = (count: number, destination: ExpectedFrame['destination'], wy: number,
    scx: number | readonly number[], oam: number, copied: number | readonly number[], transfer: boolean): void => {
    for (let i = 0; i < count; i++) {
      const third = transfer ? portion : null;
      if (transfer) portion = (portion + 1) % 3;
      out.push({ kind: 'serviced', scx: Array.isArray(scx) ? scx[i] : scx as number,
        hscx: Array.isArray(scx) ? scx[i] : scx as number, wy, hwy: wy, destination, third,
        rows: writtenRows(destination, third), oam, spriteSlots: Array.isArray(copied) ? copied[i] : copied as number });
    }
  };
  const held = (count: number, destination: ExpectedFrame['destination'], wy: number, oam: number, spriteSlots: number): void => {
    for (let i = 0; i < count; i++) out.push({ kind: 'held', scx: 0, hscx: 0, wy, hwy: wy, destination,
      third: null, rows: { bg0: [], bg1: [] }, oam, spriteSlots });
  };
  service(7, 0x9c00, 0, 0, 0, [8, 16, 24, 32, 40, 48, 49], false);
  service(3, 0x9800, 0, 0, 0, 49, true);
  service(3, 0x9b20, 144, 0, 0, 49, true);
  held(2, 0x9b20, 144, 0, 49);
  service(3, 0x9800, 56, 0, 35, 49, true);
  service(3, 0x9800, 56, 0, 35, 49, true);
  service(32, 0x9800, 56, Array.from({ length: 32 }, (_, i) => [2, 2, 254, 254][i % 4]), 35, 49, true);
  service(3, 0x9800, 56, 0, 35, 49, true);
  service(3, 0x9c00, 144, 0, 0, 49, true);
  held(2, 0x9c00, 144, 0, 49);
  service(3, 0x9800, 0, 0, 0, 49, true);
  service(3, 0x9c00, 0, 0, 0, 49, true);
  return out;
}
const oamCount = (screen: BattleScreen): number => Array.from({ length: 40 }, (_, i) => screen.oam(i))
  .filter(entry => entry.y !== 0 || entry.x !== 0 || entry.tile !== 0 || entry.attributes !== 0).length;
const copyCount = (screen: BattleScreen): number => Array.from({ length: 49 }, (_, i) => screen.spriteSlot(i)).filter(Boolean).length;
const row = (cells: readonly BattleCell[], y: number): BattleCell[] => cells.slice(y * 20, (y + 1) * 20) as BattleCell[];
const bgRow = (screen: BattleScreen, y: number): BattleCell[] => Array.from({ length: 20 }, (_, x) => screen.bgAt(x, y)!);
const visibleRow = (screen: BattleScreen, y: number): BattleCell[] => Array.from({ length: 20 }, (_, x) => screen.visibleAt(x, y)!);

describe('checkpoint-04b AnimationShakeEnemyHUD', () => {
  it('plays the real $A9 row in the ASM-derived 67-frame ledger', () => {
    const r = fixture(0), expected = asmLedger();
    expect(data.animations.find(animation => animation.id === 0xa9)?.commands).toEqual([
      { kind: 'specialEffect', effect: 0xe4, sound: 0xff },
    ]);
    expect(expected).toHaveLength(67);
    const records: { yielded: string; third: number | null; pixel?: Uint8ClampedArray;
      oam?: ReturnType<typeof r.screen.oam>[] }[] = [];
    const program = playAnimation(r.state, r.host);
    for (let frame = 0; frame < expected.length; frame++) {
      const step = program.next();
      expect(step.done, `frame ${frame}`).toBe(false);
      const want = expected[frame];
      expect(step.value).toBe(want.kind);
      const beforeBg = Array.from({ length: 32 }, (_, y) => bgRow(r.screen, y));
      const beforeWindow = Array.from({ length: 18 }, (_, y) => visibleRow(r.screen, y));
      const third = step.value === 'serviced' ? r.screen.vblank() : null;
      expect(third).toBe(want.third);
      const destination = r.screen.transferDestination === 0x98 ? 0x9800 : r.screen.transferDestination === 0x9c
        ? 0x9c00 : 0x9b20;
      expect({
        frame, yielded: step.value, scx: r.screen.scx, hscx: r.state.mem[H_SCX],
        wy: r.screen.wy, hwy: r.state.mem[H_WY], destination, third,
        oam: oamCount(r.screen), spriteSlots: copyCount(r.screen), rows: want.rows,
      }).toEqual({
        frame, yielded: want.kind, scx: want.scx, hscx: want.hscx, wy: want.wy, hwy: want.hwy,
        destination: want.destination, third: want.third, oam: want.oam, spriteSlots: want.spriteSlots, rows: want.rows,
      });

      for (let y = 0; y < 32; y++) {
        const expectedSourceRow = want.destination === 0x9b20 ? y - 25 : y;
        if (want.rows.bg0.includes(y)) expect(bgRow(r.screen, y)).toEqual(row(r.screen.cells, expectedSourceRow));
        else expect(bgRow(r.screen, y)).toEqual(beforeBg[y]);
      }
      for (let y = 0; y < 18; y++) {
        const sourceRow = want.destination === 0x9b20 ? y + 7 : y;
        if (want.rows.bg1.includes(y)) expect(visibleRow(r.screen, y)).toEqual(row(r.screen.cells, sourceRow));
        else expect(visibleRow(r.screen, y)).toEqual(beforeWindow[y]);
      }
      for (let i = 0; i < want.spriteSlots; i++) {
        expect(r.screen.spriteSlot(i)).toEqual({ picture: 'player-back', tile: i });
        expect(r.screen.pictureFlipped(i, true)).toBe(true);
      }
      if (frame === 13) {
        for (let i = 0; i < 576; i++) {
          expect(r.screen.bgAttributeAt(0, i % 32, Math.floor(i / 32))).toBe(data.tables.bgMapAttributes.shakeEnemyHud.bg0[i]);
          expect(r.screen.bgAttributeAt(1, i % 32, Math.floor(i / 32))).toBe(data.tables.bgMapAttributes.shakeEnemyHud.bg1[i]);
        }
      }
      if (frame === 20) records.push({ yielded: step.value!, third, pixel: renderBattleScreen(r.screen, tiles),
        oam: Array.from({ length: 35 }, (_, i) => r.screen.oam(i)) });
      else if (frame === 21) {
        records.push({ yielded: step.value!, third, pixel: renderBattleScreen(r.screen, tiles),
          oam: Array.from({ length: 35 }, (_, i) => r.screen.oam(i)) });
      }
      if (frame >= 15 && frame <= 17) {
        const expectedOam = Array.from({ length: 35 }, (_, i) => ({
          y: 56 + (i % 5) * 8, x: 16 + Math.floor(i / 5) * 8,
          tile: Math.floor(i / 5) * 7 + (i % 5), attributes: 2,
        }));
        expect(Array.from({ length: 35 }, (_, i) => r.screen.oam(i))).toEqual(expectedOam);
        expect(Array.from({ length: 5 }, (_, i) => r.screen.oam(35 + i))).toEqual(Array.from({ length: 5 }, () => ({ y: 0, x: 0, tile: 0, attributes: 0 })));
      }
    }
    expect(program.next().done).toBe(true);
    expect(records).toHaveLength(2);
    const beforeShake = records[0].pixel!, duringShake = records[1].pixel!;
    for (let y = 0; y < 56; y++) for (let x = 0; x < WIDTH - 2; x++) {
      if (y >= 40 && x >= 6 && x < 64) continue; // the fixed OAM back-pic copy overlays this BG0 strip, plus its 2 px sample edge.
      for (let c = 0; c < 4; c++) {
        const after = (y * WIDTH + x) * 4 + c, shifted = (y * WIDTH + x + 2) * 4 + c;
        expect(duringShake[after], `SCX pixel ${x},${y},${c}`).toBe(beforeShake[shifted]);
      }
    }
    for (let y = 56; y < HEIGHT; y++) {
      const start = y * WIDTH * 4, end = start + WIDTH * 4;
      expect(duringShake.slice(start, end)).toEqual(beforeShake.slice(start, end));
    }
    expect(records[0].oam).toEqual(records[1].oam);
    for (let y = 40; y < 80; y++) for (let x = 8; x < 64; x++) {
      const at = (y * WIDTH + x) * 4, end = at + 4;
      expect(duringShake.slice(at, end), `OAM pixel ${x},${y}`).toEqual(beforeShake.slice(at, end));
    }
    expect(renderBattleScreen(r.screen, tiles)).toEqual(r.baseline);
    expect(r.screen.transferDestination).toBe(0x9c);
    expect([r.screen.wy, r.screen.scx, r.state.mem[H_WY], r.state.mem[H_SCX]]).toEqual([0, 0, 0, 0]);
    expect(oamCount(r.screen)).toBe(0);
    for (let i = 0; i < 576; i++) {
      expect(r.screen.bgAttributeAt(0, i % 32, Math.floor(i / 32))).toBe(data.tables.bgMapAttributes.battle.bg0[i]);
      expect(r.screen.bgAttributeAt(1, i % 32, Math.floor(i / 32))).toBe(data.tables.bgMapAttributes.battle.bg1[i]);
    }
    expect(Array.from({ length: 14 }, (_, y) => Array.from({ length: 32 }, (_, x) => r.screen.bgAttributeAt(0, x, y + 18)))
      .flat().every(value => value === 0)).toBe(true);
  });

  it('uses the BG1 attribute map for the window and keeps default maps pixel-compatible', () => {
    const screen = new BattleScreen();
    expect(BATTLE_BG_ATTRIBUTE_MAP.slice(0, BATTLE_BG_ATTRIBUTES.length)).toEqual(BATTLE_BG_ATTRIBUTES);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      expect(screen.bgAttributeAt(0, x, y)).toBe(BATTLE_BG_ATTRIBUTE_MAP[y * 32 + x]);
      expect(screen.bgAttributeAt(1, x, y)).toBe(BATTLE_BG_ATTRIBUTE_MAP[y * 32 + x]);
    }
    screen.put(0, 0, 0x80); screen.putBg(0, 0, 0x80); screen.transferDestination = 0x9c;
    textBgTransfer.resetPortion(); screen.vblank();
    const palette = screen.setPalBattle({ partySpecies: 25, enemySpecies2: 1, playerBar: 0, enemyBar: 2 });
    for (const frame of palette) if (frame === 'serviced') screen.vblank();
    const halves = { bg0: Array<number>(576).fill(0), bg1: Array<number>(576).fill(1) };
    const load = screen.loadBgMapAttributes(halves);
    expect(load.next().value).toBe('held'); expect(load.next().value).toBe('held'); expect(load.next().done).toBe(true);
    expect(screen.bgAttributeAt(0, 0, 0)).toBe(0);
    expect(screen.bgAttributeAt(1, 0, 0)).toBe(1);
    const mapping = dmgShadeMapping(screen.bgp), palette0 = screen.bgPalette(0), palette1 = screen.bgPalette(1);
    let sample: { x: number; y: number; index: number } | undefined;
    for (let y = 0; y < 8 && !sample; y++) for (let x = 0; x < 8 && !sample; x++) {
      const gray = font.data[(y * font.width + x) * 4];
      const shade = gray >= 192 ? 0 : gray >= 128 ? 1 : gray >= 64 ? 2 : 3;
      const index = mapping[shade];
      if (!palette0[index].every((channel, i) => channel === palette1[index][i])) sample = { x, y, index };
    }
    expect(sample).toBeDefined();
    const pixels = renderBattleScreen(screen, tiles), at = (sample!.y * WIDTH + sample!.x) * 4;
    expect([...pixels.slice(at, at + 4)]).toEqual([...palette1[sample!.index], 255]);
  });

  it('uses the BG1 attribute map for an unaligned window (per-pixel path), not BG0 (Grok §30 gap)', () => {
    const screen = new BattleScreen();
    screen.put(0, 0, 0x80); screen.putBg(0, 0, 0x80); screen.transferDestination = 0x9c;
    textBgTransfer.resetPortion(); screen.vblank();
    const palette = screen.setPalBattle({ partySpecies: 25, enemySpecies2: 1, playerBar: 0, enemyBar: 2 });
    for (const frame of palette) if (frame === 'serviced') screen.vblank();
    const load = screen.loadBgMapAttributes({ bg0: Array<number>(576).fill(0), bg1: Array<number>(576).fill(1) });
    while (!load.next().done) { /* two held frames */ }
    // rWX 8: the window's left edge is x = 1, so (1 & 7) !== 0 forces the per-pixel renderer path.
    screen.wx = 8; screen.wy = 0;
    const mapping = dmgShadeMapping(screen.bgp), palette0 = screen.bgPalette(0), palette1 = screen.bgPalette(1);
    let sample: { x: number; y: number; index: number } | undefined;
    for (let y = 0; y < 8 && !sample; y++) for (let x = 0; x < 7 && !sample; x++) {
      const gray = font.data[(y * font.width + x) * 4];
      const shade = gray >= 192 ? 0 : gray >= 128 ? 1 : gray >= 64 ? 2 : 3;
      const index = mapping[shade];
      if (!palette0[index].every((channel, i) => channel === palette1[index][i])) sample = { x, y, index };
    }
    expect(sample).toBeDefined();
    const pixels = renderBattleScreen(screen, tiles), at = (sample!.y * WIDTH + sample!.x + 1) * 4;
    expect([...pixels.slice(at, at + 4)]).toEqual([...palette1[sample!.index], 255]);
  });

  it('does not latch hSCX or run VBlank work during the two BG-attribute held frames', () => {
    const screen = new BattleScreen(), state = new BattleState();
    screen.bindWindowRegisters({ get wy() { return state.mem[H_WY]; }, get disabled() { return 0; }, get scx() { return state.mem[H_SCX]; } });
    state.mem[H_SCX] = 2; state.mem[H_WY] = 56;
    const packet = screen.loadBgMapAttributes(data.tables.bgMapAttributes.shakeEnemyHud);
    expect(packet.next().value).toBe('held');
    expect([screen.scx, screen.wy]).toEqual([0, 0]);
    expect(() => screen.vblank()).toThrow('LoadBGMapAttributes hold');
    expect([screen.scx, screen.wy]).toEqual([0, 0]);
    expect(packet.next().value).toBe('held');
    expect([screen.scx, screen.wy]).toEqual([0, 0]);
    expect(packet.next().done).toBe(true);
    screen.vblank();
    expect([screen.scx, screen.wy]).toEqual([2, 56]);
  });

  it('writes all 35 top-five OAM cells, pre-increments Y and exercises both coordinate palette branches', () => {
    const state = new BattleState(), screen = new BattleScreen();
    shakeEnemyHudWritePlayerMonPicOam(state, screen);
    screen.vblank();
    expect(Array.from({ length: 35 }, (_, i) => screen.oam(i))).toEqual(Array.from({ length: 35 }, (_, i) => ({
      y: 56 + (i % 5) * 8, x: 16 + Math.floor(i / 5) * 8,
      tile: Math.floor(i / 5) * 7 + (i % 5), attributes: 2,
    })));
    expect(Array.from({ length: 5 }, (_, i) => screen.oam(35 + i))).toEqual(Array.from({ length: 5 }, () => ({ y: 0, x: 0, tile: 0, attributes: 0 })));
    const cases = [
      { e: 24, x: 80, y: 32, attributes: 1 }, { e: 32, x: 80, y: 40, attributes: 2 },
      { e: 24, x: 88, y: 32, attributes: 3 }, { e: 32, x: 88, y: 40, attributes: 4 },
    ];
    cases.forEach(({ e, x, y, attributes }, index) => {
      state.mem[SUBANIM.wBaseCoordX] = x;
      battleAnimWriteOamEntry(state, screen, index, e, 0x40 + index);
      expect(screen.shadowOam(index)).toEqual({ y, x, tile: 0x40 + index, attributes });
    });
  });

  it('runs on the enemy turn and hides the enemy picture without flipping the turn', () => {
    const r = fixture(1), expectedMon = data.tables.tileIdLists[0].tiles;
    const program = playAnimation(r.state, r.host), frames: BattleCell[][] = [];
    for (;;) {
      const step = program.next(); if (step.done) break;
      if (step.value === 'serviced') r.screen.vblank();
      if (frames.length >= 18 && frames.length < 21)
        frames.push(Array.from({ length: 49 }, (_, i) => r.screen.at(12 + i % 7, Math.floor(i / 7))!));
      else frames.push([]);
    }
    expect(frames).toHaveLength(67);
    expect(frames.slice(18, 21)).toEqual(Array.from({ length: 3 }, () => Array<BattleCell>(49).fill(' ')));
    expect(Array.from({ length: 49 }, (_, i) => r.screen.at(12 + i % 7, Math.floor(i / 7)))
      .map(value => (value as number))).toEqual(expectedMon);
    expect(r.state.hWhoseTurn).toBe(1);
  });
});
