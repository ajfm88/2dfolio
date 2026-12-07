// Move-animation checkpoint-03 ledgers. Expected frame schedules are transcribed from pret's ASM and animation rows.
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { MOVE_SFX_FILES } from '../audio/sound_ids';
import type { BattleSfx } from './battle_audio';
import { BattleScreen, type BattleCell, type BattleOam } from './battle_screen';
import { renderBattleScreen, type BattleRenderTiles, type RawImage } from './battle_screen_render';
import { BattleState } from './battle_state';
import type { BattleAnimationData, BattleAnimationCommand } from '../rom/extractors/battle_animations';
import { MOVE_ANIM } from './battle_move_anim';
import { animationWaterDroplets, playAnimation, SUBANIM, type SubanimationHost } from './battle_subanimation';

const ROOT = resolve(__dirname, '../..');
const data: BattleAnimationData = JSON.parse(readFileSync(resolve(ROOT, 'data/battle_animations.json'), 'utf8'));
const moveTiles = PNG.sync.read(readFileSync(resolve(ROOT, 'static/gfx/battle/move_anim_0.png')));
const moveTiles1 = PNG.sync.read(readFileSync(resolve(ROOT, 'static/gfx/battle/move_anim_1.png')));
const rows = JSON.parse(readFileSync(resolve(ROOT, 'data/move_sounds.json'), 'utf8')) as
  { index: number; sound: number; pitch: number; tempo: number }[];
const sfx = (name: string, id: number): BattleSfx => ({
  id, data: JSON.parse(readFileSync(resolve(ROOT, `data/audio/sfx/${name}.json`), 'utf8')),
});
const moveSounds = new Map<number, BattleSfx>(Object.entries(MOVE_SFX_FILES).map(([rawId, name]) => {
  const id = Number(rawId); return [id, sfx(name, id)];
}));

interface SoundRequest { at: number; id: number; frequency: number; tempo: number }
interface FrameLedger {
  at: number;
  registers: [number, number, number, number];
  memory: [number, number, number, number];
  oam: BattleOam[];
  oamWrites: [number, BattleOam][];
  bgChanges: [number, number, BattleCell][];
}
interface AnimationRig {
  state: BattleState;
  screen: BattleScreen;
  host: SubanimationHost;
  frames: FrameLedger[];
  requests: SoundRequest[];
  run(): void;
}

function rig(id: number): AnimationRig {
  const state = new BattleState(), screen = new BattleScreen();
  state.wAnimationID = id; state.hWhoseTurn = 0; state.wBattleMonSpecies = 84; state.wEnemyMonSpecies = 9;
  state.mem[MOVE_ANIM.wAnimPalette] = 0xf0;
  screen.obp0 = 0xe4; screen.obp1 = 0x6c; screen.bgp = 0xe4; screen.wx = 7; screen.wy = 0;
  let frame = 0, frequency = 0, tempo = 0;
  const requests: SoundRequest[] = [], frames: FrameLedger[] = [];
  let pendingOam: [number, BattleOam][] = [], pendingBg: [number, number, BattleCell][] = [];
  const setOam = screen.setOam.bind(screen);
  screen.setOam = (slot, entry) => { pendingOam.push([slot, { ...entry }]); setOam(slot, entry); };
  const put = screen.put.bind(screen);
  screen.put = (x, y, cell) => {
    const before = screen.at(x, y); put(x, y, cell); const after = screen.at(x, y);
    if (before !== after) pendingBg.push([x, y, after ?? ' ']);
  };
  const host: SubanimationHost = {
    screen,
    renderTiles: { sprites: { width: 128, height: 128, data: new Uint8ClampedArray(128 * 128 * 4).fill(255) } },
    moveAnimationTiles: moveTiles, moveAnimationTiles1: moveTiles1, moveSoundRows: rows, moveSounds,
    ballPoof: sfx('ball_poof', 0x93), animations: data,
    audio: {
      get frequencyModifier() { return frequency; }, set frequencyModifier(value: number) { frequency = value & 0xff; },
      get tempoModifier() { return tempo; }, set tempoModifier(value: number) { tempo = value & 0xff; },
      play: sound => { requests.push({ at: frame, id: sound.id, frequency, tempo }); return true; },
    },
  };
  return {
    state, screen, host, frames, requests,
    run() {
      const program = playAnimation(state, host);
      for (;;) {
        const step = program.next();
        if (step.done) break;
        expect(step.value).toBe('serviced');
        screen.vblank(); frame++;
        frames.push({ at: frame, registers: [screen.obp0, screen.bgp, screen.wx, screen.wy],
          memory: [state.mem[SUBANIM.wFlashScreenLongCounter], state.mem[SUBANIM.wBaseCoordX],
            state.mem[SUBANIM.wBaseCoordY], state.mem[SUBANIM.wDropletTile]],
          oam: Array.from({ length: 40 }, (_, slot) => screen.oam(slot)),
          oamWrites: pendingOam.splice(0), bgChanges: pendingBg.splice(0) });
      }
    },
  };
}

function replaceCommands(r: AnimationRig, commands: BattleAnimationCommand[], table = data.tables.flashScreenLongSGB): void {
  const original = data.animations.find(animation => animation.id === r.state.wAnimationID);
  if (!original) throw new Error(`missing animation ${r.state.wAnimationID}`);
  r.host.animations = { ...data,
    animations: [{ ...original, commands }],
    tables: { ...data.tables, flashScreenLongSGB: [...table] },
  };
}

const zeroOam: BattleOam = { y: 0, x: 0, tile: 0, attributes: 0 };
const oamEmpty = (frame: FrameLedger) => frame.oam.every(entry => JSON.stringify(entry) === JSON.stringify(zeroOam));
const tuples = (r: AnimationRig) => r.requests.map(({ at, id, frequency, tempo }) => [at, id, frequency, tempo]);

function asmDropletCalls(): { entries: BattleOam[]; carryX: number; finalY: number }[] {
  // _AnimationWaterDroplets, animations.asm:1185-1223; byte addition/subtraction and branch limits are explicit.
  let x = 0xf0;
  const calls: { entries: BattleOam[]; carryX: number; finalY: number }[] = [];
  for (let pass = 0; pass < 32; pass++) for (const firstY of [16, 24]) {
    let y = firstY;
    const entries: BattleOam[] = [];
    for (;;) {
      x = (x + 27) & 0xff;
      let palette = 1;
      if (y >= 40) palette++;
      if (x >= 88) palette = (palette + 2) & 3;
      entries.push({ y, x, tile: 0x71, attributes: palette });
      if (x >= 144) {
        x = (x - 168) & 0xff;
        y = (y + 16) & 0xff;
        if (y >= 112) break;
      }
    }
    calls.push({ entries, carryX: x, finalY: y });
  }
  return calls;
}

function image(width: number, height: number, shadeAt: (x: number, y: number) => number): RawImage {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const value = shadeAt(x, y), at = (y * width + x) * 4;
    pixels[at] = pixels[at + 1] = pixels[at + 2] = value; pixels[at + 3] = 255;
  }
  return { width, height, data: pixels };
}

function pixel(pixels: Uint8ClampedArray, x: number, y: number): number[] {
  const at = (y * 160 + x) * 4;
  return [pixels[at], pixels[at + 1], pixels[at + 2], pixels[at + 3]];
}

describe('checkpoint-03 palette and screen-effect ledgers', () => {
  it('maps every BG shade through BGP $6F on the battle mon base palette', () => {
    const screen = new BattleScreen();
    screen.lcdOn = false;
    screen.copyFront('mon').next(); screen.copyBack('back').next(); screen.loadHudTilePatterns().next();
    screen.lcdOn = true;
    const shades = [255, 170, 85, 0];
    const picture = image(56, 56, (x, y) => x < 8 && y < 8 ? shades[(x & 7) >> 1] : 255);
    const tiles: BattleRenderTiles = {
      font: picture, extra: picture, hud1: picture, hud2: picture, hud3: picture,
      pictures: new Map([['mon', picture], ['back', picture]]), sprites: image(8, 8, () => 255),
    };
    const palette = screen.setPalBattle({ partySpecies: 25, enemySpecies2: 1, playerBar: 0, enemyBar: 0 });
    while (!palette.next().done) { /* source palette setup; only its installed colours matter here */ }
    screen.put(0, 0, 0); screen.bgp = 0x6f;
    screen.vblank();
    const pixels = renderBattleScreen(screen, tiles), mapped = [3, 3, 2, 1];
    for (let raw = 0; raw < 4; raw++) {
      const x = raw * 2;
      expect(pixel(pixels, x, 0)).toEqual([...screen.bgPalette(0)[mapped[raw]], 255]);
    }
  });

  it('Confusion: complete 48-frame FlashScreenLongSGB table and $D089 cycle counter', () => {
    const r = rig(0x5d); r.run();
    const paletteRows = [0xf8, 0xfc, 0xff, 0xfc, 0xf8, 0xe4, 0x90, 0x40, 0x00, 0x40, 0x90, 0xe4];
    expect(data.tables.flashScreenLongSGB).toEqual([...paletteRows, 1]);
    expect(r.frames).toHaveLength(48); // animations.asm:1067-1078; 12 × (2 + 1 + 1) frames.
    expect(r.frames.map(frame => frame.registers)).toEqual(Array.from({ length: 48 }, (_, index) =>
      [0xe4, paletteRows[index < 24 ? Math.floor(index / 2) : (index - 24) % 12], 7, 0]));
    expect(r.frames.map(frame => frame.memory[0])).toEqual([...Array(24).fill(3), ...Array(12).fill(2), ...Array(12).fill(1)]);
    expect(r.frames.every(oamEmpty)).toBe(true);
    expect(r.frames.flatMap(frame => frame.bgChanges)).toEqual([]);
    expect(tuples(r)).toEqual([[0, rows[92].sound, rows[92].pitch, rows[92].tempo]]);
    expect(r.state.mem[SUBANIM.wFlashScreenLongCounter]).toBe(0);
    expect(r.screen.bgp).toBe(0xe4); // the extracted SGB table itself ends at $E4
  });

  it('fails loudly when FlashScreenLongSGB has no $01 terminator', () => {
    const r = rig(0x5d), row = data.animations.find(animation => animation.id === 0x5d)!;
    replaceCommands(r, [{ kind: 'specialEffect', effect: 0xf8, sound: 0xff }], data.tables.flashScreenLongSGB.slice(0, -1));
    expect(() => Array.from(playAnimation(r.state, r.host))).toThrow('FlashScreenLongSGB has no $01 terminator');
    expect(row.name).toBe('CONFUSION');
  });

  it('Leer: dark palette, flashes that restore it, then the reset command', () => {
    const r = rig(0x2b); r.run();
    expect(r.frames).toHaveLength(8); // animations.asm:1080-1097; two four-frame flashes.
    expect(r.frames.map(frame => frame.registers)).toEqual([
      [0xe4, 0x1b, 7, 0], [0xe4, 0x1b, 7, 0], [0xe4, 0x00, 7, 0], [0xe4, 0x00, 7, 0],
      [0xe4, 0x1b, 7, 0], [0xe4, 0x1b, 7, 0], [0xe4, 0x00, 7, 0], [0xe4, 0x00, 7, 0],
    ]);
    expect(r.screen.bgp).toBe(0xe4);
    expect(r.frames.every(oamEmpty)).toBe(true);
    expect(r.frames.flatMap(frame => frame.bgChanges)).toEqual([]);
    expect(tuples(r)).toEqual([
      [0, rows[72].sound, rows[72].pitch, rows[72].tempo],
      [0, rows[42].sound, rows[42].pitch, rows[42].tempo],
      [4, rows[42].sound, rows[42].pitch, rows[42].tempo],
    ]);
  });

  it.each([[0xfd, 0x6f], [0xfc, 0xe4], [0xf0, 0x90], [0xf9, 0xf4]] as const)(
    'SetAnimationBGPalette effect $%s writes its SGB byte without a frame', (effect, expected) => {
      const r = rig(0x2b);
      replaceCommands(r, [{ kind: 'specialEffect', effect, sound: 0xff }]); r.run();
      expect(r.frames).toEqual([]);
      expect(r.screen.bgp).toBe(expected);
    });

  it('Thunderpunch retains the dark palette across its subanimation; a source FE flash restores $6F', () => {
    const r = rig(0x09); r.run();
    expect(r.frames).toHaveLength(116); // 31 frames before $FD; 10 copy + 75 subanimation frames under $6F.
    expect(r.frames.map(frame => frame.registers)).toEqual([
      ...Array.from({ length: 31 }, () => [0xf0, 0xe4, 7, 0] as [number, number, number, number]),
      ...Array.from({ length: 85 }, () => [0xf0, 0x6f, 7, 0] as [number, number, number, number]),
    ]);
    expect(r.screen.bgp).toBe(0xe4);

    // Thunderpunch's extracted row has no $FE command or AnimationIdSpecialEffects row (source finding).
    const flash = rig(0x09);
    replaceCommands(flash, [
      { kind: 'specialEffect', effect: 0xfd, sound: 0xff },
      { kind: 'specialEffect', effect: 0xfe, sound: 0xff },
      { kind: 'specialEffect', effect: 0xfc, sound: 0xff },
    ]);
    flash.run();
    expect(flash.frames.map(frame => frame.registers[1])).toEqual([0x1b, 0x1b, 0, 0]);
    expect(flash.screen.bgp).toBe(0xe4);
  });

  it('Smokescreen uses $F4, switches to $6F, returns to $F4, and resets', () => {
    const r = rig(0x6c); r.run();
    expect(r.frames).toHaveLength(159); // 69 subanimation frames + nine $E1 ten-frame delays.
    expect(r.frames.map(frame => frame.registers)).toEqual([
      ...Array.from({ length: 29 }, () => [0xf0, 0xe4, 7, 0] as [number, number, number, number]),
      ...Array.from({ length: 40 }, () => [0xf0, 0xe4, 7, 0] as [number, number, number, number]),
      ...Array.from({ length: 20 }, () => [0xe4, 0xf4, 7, 0] as [number, number, number, number]),
      ...Array.from({ length: 60 }, () => [0xe4, 0x6f, 7, 0] as [number, number, number, number]),
      ...Array.from({ length: 10 }, () => [0xe4, 0xf4, 7, 0] as [number, number, number, number]),
    ]);
    expect(r.screen.bgp).toBe(0xe4);
    expect(r.frames.flatMap(frame => frame.bgChanges)).toEqual([]);
  });

  it('Light Screen uses $90 throughout both blocks; Agility resets immediately after its $90 store', () => {
    const light = rig(0x71); light.run();
    expect(light.frames).toHaveLength(104); // two six-entry blocks: 10 copy + 6 × (Delay6 + clean Delay1).
    expect(light.frames.map(frame => frame.registers)).toEqual(
      Array.from({ length: 104 }, () => [0xf0, 0x90, 7, 0]));
    expect(light.screen.bgp).toBe(0xe4);
    const agility = rig(0x61); agility.run();
    expect(agility.frames).toEqual([]);
    expect(agility.screen.bgp).toBe(0xe4);
  });

  it('Earthquake: both $FB calls reuse the eight-step horizontal shake and restore WX', () => {
    const r = rig(0x59); r.run();
    expect(r.frames).toHaveLength(144); // PredefShakeScreenHorizontally: 8 × (Delay4 + Delay1 + Delay4), twice.
    const oneShake = [
      ...Array.from({ length: 5 }, () => 15), ...Array.from({ length: 4 }, () => 7),
      ...Array.from({ length: 5 }, () => 7), ...Array.from({ length: 4 }, () => 14),
      ...Array.from({ length: 5 }, () => 7), ...Array.from({ length: 4 }, () => 13),
      ...Array.from({ length: 5 }, () => 7), ...Array.from({ length: 4 }, () => 12),
      ...Array.from({ length: 5 }, () => 7), ...Array.from({ length: 4 }, () => 11),
      ...Array.from({ length: 5 }, () => 7), ...Array.from({ length: 4 }, () => 10),
      ...Array.from({ length: 5 }, () => 7), ...Array.from({ length: 4 }, () => 9),
      ...Array.from({ length: 5 }, () => 7), ...Array.from({ length: 4 }, () => 8),
    ];
    expect(oneShake).toHaveLength(72);
    expect(r.frames.map(frame => frame.registers)).toEqual(Array.from({ length: 2 }, () => oneShake)
      .flat().map(wx => [0xe4, 0xe4, wx, 0]));
    expect(r.frames.every(oamEmpty)).toBe(true);
    expect(r.frames.flatMap(frame => frame.bgChanges)).toEqual([]);
    expect(tuples(r)).toEqual([
      [0, rows[88].sound, rows[88].pitch, rows[88].tempo],
      [72, rows[88].sound, rows[88].pitch, rows[88].tempo],
    ]);
    expect(r.screen.wx).toBe(7);
  });

  it('Surf droplets: hand-derived first two OAM calls, all 64 carries/palettes, OBP0 and 138 frames', () => {
    const r = rig(0x39);
    replaceCommands(r, [{ kind: 'specialEffect', effect: 0xfa, sound: 0xff }]); r.run();
    const calls = asmDropletCalls();
    expect(calls).toHaveLength(64);
    expect(calls[0].entries).toEqual([
      [16, 11, 0x71, 1], [16, 38, 0x71, 1], [16, 65, 0x71, 1], [16, 92, 0x71, 3], [16, 119, 0x71, 3], [16, 146, 0x71, 3],
      [32, 5, 0x71, 1], [32, 32, 0x71, 1], [32, 59, 0x71, 1], [32, 86, 0x71, 1], [32, 113, 0x71, 3], [32, 140, 0x71, 3], [32, 167, 0x71, 3],
      [48, 26, 0x71, 2], [48, 53, 0x71, 2], [48, 80, 0x71, 2], [48, 107, 0x71, 0], [48, 134, 0x71, 0], [48, 161, 0x71, 0],
      [64, 20, 0x71, 2], [64, 47, 0x71, 2], [64, 74, 0x71, 2], [64, 101, 0x71, 0], [64, 128, 0x71, 0], [64, 155, 0x71, 0],
      [80, 14, 0x71, 2], [80, 41, 0x71, 2], [80, 68, 0x71, 2], [80, 95, 0x71, 0], [80, 122, 0x71, 0], [80, 149, 0x71, 0],
      [96, 8, 0x71, 2], [96, 35, 0x71, 2], [96, 62, 0x71, 2], [96, 89, 0x71, 0], [96, 116, 0x71, 0], [96, 143, 0x71, 0], [96, 170, 0x71, 0],
    ].map(([y, x, tile, attributes]) => ({ y, x, tile, attributes })));
    expect(calls[1].entries).toEqual([
      [24, 29, 0x71, 1], [24, 56, 0x71, 1], [24, 83, 0x71, 1], [24, 110, 0x71, 3], [24, 137, 0x71, 3], [24, 164, 0x71, 3],
      [40, 23, 0x71, 2], [40, 50, 0x71, 2], [40, 77, 0x71, 2], [40, 104, 0x71, 0], [40, 131, 0x71, 0], [40, 158, 0x71, 0],
      [56, 17, 0x71, 2], [56, 44, 0x71, 2], [56, 71, 0x71, 2], [56, 98, 0x71, 0], [56, 125, 0x71, 0], [56, 152, 0x71, 0],
      [72, 11, 0x71, 2], [72, 38, 0x71, 2], [72, 65, 0x71, 2], [72, 92, 0x71, 0], [72, 119, 0x71, 0], [72, 146, 0x71, 0],
      [88, 5, 0x71, 2], [88, 32, 0x71, 2], [88, 59, 0x71, 2], [88, 86, 0x71, 2], [88, 113, 0x71, 0], [88, 140, 0x71, 0], [88, 167, 0x71, 0],
      [104, 26, 0x71, 2], [104, 53, 0x71, 2], [104, 80, 0x71, 2], [104, 107, 0x71, 0], [104, 134, 0x71, 0], [104, 161, 0x71, 0],
    ].map(([y, x, tile, attributes]) => ({ y, x, tile, attributes })));
    expect(r.frames).toHaveLength(138); // tileset 0: 10 CopyVideoData frames + 64 × (AnimationCleanOAM Delay1 + DelayFrame).
    expect(r.frames.slice(0, 10).every(frame => frame.oamWrites.length === 0)).toBe(true);
    for (let call = 0; call < 64; call++) {
      const draw = r.frames[10 + call * 2], clean = r.frames[11 + call * 2], expected = calls[call];
      expect(draw.oamWrites.map(([, entry]) => entry), `OAM call ${call}`).toEqual(expected.entries);
      expect(draw.oamWrites.map(([slot]) => slot), `OAM slots ${call}`).toEqual(expected.entries.map((_, slot) => slot));
      expect(draw.memory[1]).toBe(expected.carryX); // X is carried into the following call.
      expect(draw.memory[2]).toBe(expected.finalY);
      expect(draw.memory[3]).toBe(0x71); // wDropletTile aliases wWhichBattleAnimTileset at $D09E.
      expect(clean.oamWrites).toHaveLength(40);
      expect(clean.oamWrites.every(([, entry]) => JSON.stringify(entry) === JSON.stringify(zeroOam))).toBe(true);
    }
    expect(calls.map(call => call.entries.length)).toEqual(Array.from({ length: 64 }, (_, i) => [38, 37, 37][i % 3]));
    expect(calls.map(call => call.carryX)).toEqual(Array.from({ length: 64 }, (_, i) => [2, 249, 240][i % 3]));
    expect(r.frames.every(frame => frame.registers[0] === 0xe4 && frame.registers[1] === 0xe4 &&
      frame.registers[2] === 7 && frame.registers[3] === 0)).toBe(true); // SetAnimationPalette OBP0, not wAnimPalette $F0.
    expect(r.state.mem[SUBANIM.wWhichBattleAnimTileset]).toBe(0x71);
    expect(tuples(r)).toEqual([]);
  });

  it('fails before writing past OAM slot 39 for a forced droplet X start', () => {
    const state = new BattleState(), screen = new BattleScreen();
    state.mem[SUBANIM.wBaseCoordX] = 229; state.mem[SUBANIM.wBaseCoordY] = 0; state.mem[SUBANIM.wDropletTile] = 0x71;
    expect(() => Array.from(animationWaterDroplets(state, screen))).toThrow('water droplets exceed shadow OAM slot 39');
    expect(screen.shadowOam(39)).not.toEqual(zeroOam);
  });
});
