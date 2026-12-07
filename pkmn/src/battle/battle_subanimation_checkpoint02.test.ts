// Move-animation checkpoint-02 frame ledgers. Expected times below come from the ASM delay/effect loops.
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { MOVE_SFX_FILES } from '../audio/sound_ids';
import { CRY_SFX_START, sfxModifierState } from '../audio/sfx_modifiers';
import type { BattleSfx } from './battle_audio';
import { BattleScreen, type BattleCell, type BattleOam } from './battle_screen';
import type { RawImage } from './battle_screen_render';
import { BattleState } from './battle_state';
import type { BattleAnimationData } from '../rom/extractors/battle_animations';
import { MOVE_ANIM } from './battle_move_anim';
import { getMoveSound, playAnimation, SUBANIM, tailWhipAnimationUnused, type SubanimationHost } from './battle_subanimation';

const ROOT = resolve(__dirname, '../..');
const data: BattleAnimationData = JSON.parse(readFileSync(resolve(ROOT, 'data/battle_animations.json'), 'utf8'));
const moveTiles = PNG.sync.read(readFileSync(resolve(ROOT, 'static/gfx/battle/move_anim_0.png')));
const moveTiles1 = PNG.sync.read(readFileSync(resolve(ROOT, 'static/gfx/battle/move_anim_1.png')));
const rows = JSON.parse(readFileSync(resolve(ROOT, 'data/move_sounds.json'), 'utf8')) as { index: number; sound: number; pitch: number; tempo: number }[];
const sfx = (name: string, id: number): BattleSfx => ({ id, data: JSON.parse(readFileSync(resolve(ROOT, `data/audio/sfx/${name}.json`), 'utf8')) });
const moveSounds = new Map<number, BattleSfx>(Object.entries(MOVE_SFX_FILES).map(([rawId, name]) => {
  const id = Number(rawId); return [id, sfx(name, id)];
}));
const cries = new Map<number, BattleSfx>(Array.from({ length: 38 }, (_, base) => {
  const id = CRY_SFX_START + 3 * base; return [id, sfx(`cry${base.toString(16).padStart(2, '0')}`, id)];
}));

interface SoundRequest { at: number; id: number; frequency: number; tempo: number }
interface FrameLedger {
  at: number; registers: [number, number, number, number]; oam: BattleOam[];
  oamWrites: [number, BattleOam][]; bgChanges: [number, number, BattleCell][];
}
interface AnimationRig {
  state: BattleState; screen: BattleScreen; host: SubanimationHost; frames: FrameLedger[];
  requests: SoundRequest[]; tailOamWrites: [number, BattleOam][]; tailBgChanges: [number, number, BattleCell][];
  run(): void;
}
function rig(id: number, turn = 0): AnimationRig {
  const state = new BattleState(), screen = new BattleScreen();
  state.wAnimationID = id; state.hWhoseTurn = turn; state.wBattleMonSpecies = 84; state.wEnemyMonSpecies = 9;
  state.mem[MOVE_ANIM.wAnimPalette] = 0xf0; screen.obp0 = 0xe4; screen.obp1 = 0x6c; screen.bgp = 0xe4; screen.wx = 7; screen.wy = 0;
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
    screen, renderTiles: { sprites: { width: 128, height: 128, data: new Uint8ClampedArray(128 * 128 * 4).fill(255) } },
    moveAnimationTiles: moveTiles, moveAnimationTiles1: moveTiles1, moveSoundRows: rows, moveSounds, cries,
    ballPoof: sfx('ball_poof', 0x93), animations: data,
    audio: {
      get frequencyModifier() { return frequency; }, set frequencyModifier(value: number) { frequency = value & 0xff; },
      get tempoModifier() { return tempo; }, set tempoModifier(value: number) { tempo = value & 0xff; },
      play: sound => { requests.push({ at: frame, id: sound.id, frequency, tempo }); return true; },
    },
  };
  return {
    state, screen, host, frames, requests, tailOamWrites: [], tailBgChanges: [],
    run() {
      const program = playAnimation(state, host);
      for (;;) {
        const step = program.next();
        if (step.done) break;
        expect(step.value).toBe('serviced');
        screen.vblank(); frame++;
        frames.push({ at: frame, registers: [screen.obp0, screen.bgp, screen.wx, screen.wy],
          oam: Array.from({ length: 40 }, (_, slot) => screen.oam(slot)),
          oamWrites: pendingOam.splice(0), bgChanges: pendingBg.splice(0) });
      }
      this.tailOamWrites = pendingOam; this.tailBgChanges = pendingBg;
    },
  };
}

const ZERO_OAM: BattleOam = { y: 0, x: 0, tile: 0, attributes: 0 };
function blockOam(blockId: number, baseId: number, transform: number): BattleOam[] {
  const block = data.frameBlocks.find(entry => entry.id === blockId)!;
  const base = data.baseCoords.find(entry => entry.id === baseId)!;
  return block.tiles.map(tile => {
    let y: number, x: number, flags: number;
    if (transform === 2) {
      y = (base.y + tile.y + 40) & 255; x = (168 - ((base.x + tile.x) & 255)) & 255; flags = tile.flags ^ 0x20;
    } else if (transform === 1) {
      y = (136 - ((base.y + tile.y) & 255)) & 255; x = (168 - ((base.x + tile.x) & 255)) & 255;
      flags = tile.flags === 0 ? 0x60 : tile.flags === 0x20 ? 0x40 : tile.flags === 0x40 ? 0x20 : 0;
    } else if (transform === 3) {
      y = (((136 - base.y) & 255) + tile.y) & 255; x = (((168 - base.x) & 255) + tile.x) & 255; flags = tile.flags;
    } else { y = (base.y + tile.y) & 255; x = (base.x + tile.x) & 255; flags = tile.flags; }
    return { y, x, tile: (tile.tile + 0x31) & 255, attributes: (x >= 88 ? 3 : 2) | flags };
  });
}
function bgpLedger(frames: number, flashStarts: readonly number[]): number[] {
  return Array.from({ length: frames }, (_, i) => {
    const at = i + 1;
    if (flashStarts.some(start => at === start || at === start + 1)) return 0x1b;
    if (flashStarts.some(start => at === start + 2 || at === start + 3)) return 0;
    return 0xe4;
  });
}
function tilePixels(image: RawImage, tile: number): number[] {
  const across = image.width >>> 3, values: number[] = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++)
    values.push(image.data[((Math.floor(tile / across) * 8 + y) * image.width + (tile % across) * 8 + x) * 4]);
  return values;
}
const requestTuples = (r: AnimationRig) => r.requests.map(({ at, id, frequency, tempo }) => [at, id, frequency, tempo]);

describe('checkpoint-02 hand-derived frame ledgers', () => {
  it.each([0, 1])('Pound on turn %i: two nine-tile blocks, transform, palette and sound', turn => {
    const r = rig(0x01, turn); r.run();
    const animation = data.animations.find(entry => entry.id === 1)!;
    const command = animation.commands[0]; expect(command.kind).toBe('subanimation');
    if (command.kind !== 'subanimation') throw new Error('Pound command');
    const sub = data.subanimations.find(entry => entry.id === command.subanimation)!;
    const transform = sub.type === 5 ? (turn ? 0 : 2) : turn ? sub.type : 0;
    const expectedBlocks = sub.entries.map(entry => blockOam(entry.frameBlock, entry.baseCoord, transform));
    const snapshots = [
      ...Array.from({ length: 10 }, () => Array.from({ length: 40 }, () => ({ ...ZERO_OAM }))),
      ...Array.from({ length: 9 }, () => [...expectedBlocks[0], ...Array.from({ length: 31 }, () => ({ ...ZERO_OAM }))]),
      ...Array.from({ length: 9 }, () => [...expectedBlocks[1], ...Array.from({ length: 31 }, () => ({ ...ZERO_OAM }))]),
    ];
    expect(r.frames).toHaveLength(28); // 10 CopyVideoData frames + 2 × (Delay8 + AnimationCleanOAM Delay1).
    expect(r.frames.map(frame => frame.oam)).toEqual(snapshots);
    expect(r.frames.map(frame => frame.registers)).toEqual(Array.from({ length: 28 }, () => [0xf0, 0xe4, 7, 0]));
    expect(r.screen.obp0).toBe(0xe4); // PlayAnimation restores the caller's SetAnimationPalette value after each command.
    expect(r.frames.filter(frame => frame.oamWrites.length).map(frame => [frame.at, frame.oamWrites.length])).toEqual([[11, 9], [20, 49]]);
    expect(r.frames.flatMap(frame => frame.bgChanges)).toEqual([]);
    expect(requestTuples(r)).toEqual([[10, 0xa0, 0, 0x80]]);
    expect(r.tailOamWrites.slice(-40).every(([, value]) => JSON.stringify(value) === JSON.stringify(ZERO_OAM))).toBe(true);
  });

  it('Thunderbolt: both tileset-1 commands, sound rows and counter-24/16/8 flashes', () => {
    const r = rig(0x55); r.run();
    expect(r.frames).toHaveLength(126); // 2 × (10 tile-copy + 41 frame-block + 3 × four-frame flash).
    expect(r.frames.map(frame => frame.registers[1])).toEqual(bgpLedger(126, [20, 35, 50, 83, 98, 113]));
    expect(r.frames.every(frame => frame.registers[0] === 0xf0 && frame.registers[2] === 7 && frame.registers[3] === 0)).toBe(true);
    expect(requestTuples(r)).toEqual([[10, 0xd5, 0x20, 0x80], [73, 0xd5, 0x20, 0x80]]);
    expect(tilePixels(r.host.renderTiles.sprites, 0x31 + 78)).toEqual(tilePixels(moveTiles1, 78));
    expect(r.frames.flatMap(frame => frame.bgChanges)).toEqual([]);
  });

  it.each([[0, 84, 0xee, 0xc1], [1, 9, 0x20, 0x40]] as const)(
    'Growl turn %i uses the attacker cry, adds row $2c modifiers and copies OAM until its last block', (turn, species, frequency, tempo) => {
      Object.assign(sfxModifierState, { frequency: 0, tempo: 0 });
      const r = rig(0x2d, turn); r.run();
      expect(r.frames).toHaveLength(65); // Growl skips per-block clean delays: 10 copy + 9 × Delay6 + final clean Delay1.
      expect(requestTuples(r)).toEqual([[10, 0x41, frequency, tempo]]);
      expect(r.frames.slice(16, 64).every(frame => frame.oam.slice(0, 4).some(entry => entry.y || entry.x || entry.tile) &&
        frame.oam.slice(4, 8).some(entry => entry.y || entry.x || entry.tile))).toBe(true);
      expect(r.frames[64].oam.slice(4, 8)).toEqual(r.frames[64].oam.slice(0, 4));
      expect(r.frames.filter(frame => frame.oamWrites.length).map(frame => [frame.at, frame.oamWrites.length]))
        .toEqual([[11, 4], [17, 8], [23, 8], [29, 8], [35, 8], [41, 8], [47, 8], [53, 8], [59, 8], [65, 4]]);
      expect(r.tailOamWrites).toHaveLength(40);
      expect(r.tailOamWrites.every(([, value]) => JSON.stringify(value) === JSON.stringify(ZERO_OAM))).toBe(true);
      expect(r.frames.map(frame => frame.registers)).toEqual(Array.from({ length: 65 }, () => [0xf0, 0xe4, 7, 0]));
      expect(species).toBe(turn === 0 ? r.state.wBattleMonSpecies : r.state.wEnemyMonSpecies);
    });

  it('Mega Punch flashes after every block and restores BGP; its SFX is the row-4 sound', () => {
    const r = rig(0x05); r.run();
    expect(r.frames).toHaveLength(43); // 10 copy + 3 × (Delay6 + clean Delay1 + flash 2 + 2).
    expect(r.frames.map(frame => frame.registers[1])).toEqual(bgpLedger(43, [18, 29, 40]));
    expect(r.frames.every(frame => frame.registers[0] === 0xf0 && frame.registers[2] === 7 && frame.registers[3] === 0)).toBe(true);
    expect(requestTuples(r)).toEqual([[10, 0xa3, 0, 0x40]]);
    expect(r.frames.flatMap(frame => frame.bgChanges)).toEqual([]);
  });

  it.each([[0, 1, 5], [1, 12, 0]] as const)(
    'Explosion hides only the actor picture on turn %i at counter 1 (49 BG writes, no delay)', (turn, x, y) => {
      const r = rig(0x99, turn);
      for (let row = 0; row < 7; row++) for (let col = 0; col < 7; col++) r.screen.put(x + col, y + row, '@');
      r.run();
      expect(r.frames).toHaveLength(114); // 10 copy + 21 × (Delay3 + clean Delay1) + five four-frame flashes.
      expect(r.frames.map(frame => frame.registers[1])).toEqual(bgpLedger(114, [19, 39, 59, 79, 99]));
      expect(requestTuples(r)).toEqual([[10, 0xe1, 0x10, 0xff]]);
      expect(r.tailBgChanges).toHaveLength(49); // AnimationHideMonPic runs after the last Delay; no extra frame.
      expect(r.tailBgChanges.map(([tx, ty]) => [tx, ty])).toEqual(Array.from({ length: 49 }, (_, i) => [x + i % 7, y + Math.floor(i / 7)]));
      for (let row = 0; row < 7; row++) for (let col = 0; col < 7; col++) expect(r.screen.at(x + col, y + row)).toBe(' ');
      expect(r.frames.flatMap(frame => frame.bgChanges).filter(([, , cell]) => cell === ' ')).toEqual([]);
    });

  it('Rock Slide shakes only at counters 11–8 and flashes at each command counter 1', () => {
    const r = rig(0x9d); r.run();
    expect(r.frames).toHaveLength(178); // 30 tile-copy + 76 frame-block + 4 × 15 shake + 3 × four-frame flash.
    expect(r.frames.map(frame => frame.registers[1])).toEqual(bgpLedger(178, [122, 140, 175]));
    const wx: number[] = Array(178).fill(7), wy: number[] = Array(178).fill(0);
    for (const start of [21, 41, 60, 79]) {
      for (let frame = start; frame < start + 5; frame++) wx[frame - 1] = 8;
      for (let frame = start + 9; frame < start + 12; frame++) wy[frame - 1] = 1;
    }
    expect(r.frames.map(frame => frame.registers[2])).toEqual(wx);
    expect(r.frames.map(frame => frame.registers[3])).toEqual(wy);
    expect(requestTuples(r)).toEqual([[10, 0xe6, 0xf0, 0x20], [135, 0xe6, 0xf0, 0x20], [153, 0xb4, 0x12, 0xff]]);
    expect(r.frames.flatMap(frame => frame.bgChanges)).toEqual([]);
  });

  it('Blizzard flashes at counters 13, 9, 5 and 1 in both 16-entry commands', () => {
    const r = rig(0x3b); r.run();
    expect(r.frames).toHaveLength(188); // 20 tile-copy + 136 source-timed frame blocks + eight four-frame flashes.
    expect(r.frames.map(frame => frame.registers[1])).toEqual(bgpLedger(188, [30, 50, 70, 91, 124, 144, 164, 185]));
    expect(requestTuples(r)).toEqual([[10, rows[58].sound, rows[58].pitch, rows[58].tempo], [104, rows[55].sound, rows[55].pitch, rows[55].tempo]]);
    expect(r.frames.every(frame => frame.registers[0] === 0xf0 && frame.registers[2] === 7 && frame.registers[3] === 0)).toBe(true);
    expect(r.frames.flatMap(frame => frame.bgChanges)).toEqual([]);
  });
});

describe('checkpoint-02 move sound and special-effect command ledgers', () => {
  it('special-effect $E1 sounds before its ten-frame delay; a synthetic non-$FF byte exercises the source branch', () => {
    const r = rig(0x27), row = data.animations.find(entry => entry.id === 0x27)!;
    r.host.animations = { ...data, animations: [{ ...row, commands: [{ kind: 'specialEffect', effect: 0xe1, sound: 0 }] }] };
    r.run();
    expect(r.frames).toHaveLength(10);
    expect(r.frames.map(frame => frame.registers)).toEqual(Array.from({ length: 10 }, () => [0xe4, 0xe4, 7, 0]));
    expect(r.requests.map(request => [request.at, request.id, request.frequency, request.tempo])).toEqual([[0, 0xa0, 0, 0x80]]);
    expect(r.frames.every(frame => frame.oamWrites.length === 0 && frame.bgChanges.length === 0)).toBe(true);
  });

  it('special-effect $FE sounds before BGP writes; the four-frame flash restores the saved value', () => {
    const r = rig(0x0f), row = data.animations.find(entry => entry.id === 0x0f)!;
    r.host.animations = { ...data, animations: [{ ...row, commands: [{ kind: 'specialEffect', effect: 0xfe, sound: 0x0e }] }] };
    r.run();
    expect(r.frames).toHaveLength(4);
    expect(r.frames.map(frame => frame.registers)).toEqual([[0xe4, 0x1b, 7, 0], [0xe4, 0x1b, 7, 0], [0xe4, 0, 7, 0], [0xe4, 0, 7, 0]]);
    expect(r.requests.map(request => [request.at, request.id, request.frequency, request.tempo]))
      .toEqual([[0, rows[0x0e].sound, rows[0x0e].pitch, rows[0x0e].tempo]]);
    expect(r.frames.every(frame => frame.oamWrites.length === 0 && frame.bgChanges.length === 0)).toBe(true);
    expect(r.screen.bgp).toBe(0xe4);
  });

  it('$FF special-effect sound leaves wAnimSoundID unchanged and issues no request', () => {
    const r = rig(0x22), row = data.animations.find(entry => entry.id === 0x22)!;
    r.state.mem[MOVE_ANIM.wAnimSoundID] = 0x5d;
    r.host.animations = { ...data, animations: [{ ...row, commands: [{ kind: 'specialEffect', effect: 0xfe, sound: 0xff }] }] };
    r.run();
    expect(r.frames.map(frame => frame.registers[1])).toEqual([0x1b, 0x1b, 0, 0]);
    expect(r.state.mem[MOVE_ANIM.wAnimSoundID]).toBe(0x5d);
    expect(r.requests).toEqual([]);
  });

  it('GetMoveSound resolves ordinary and trailing rows through MOVE_SFX_FILES and stores their modifiers', () => {
    const r = rig(0x01);
    for (const [index, sound, pitch, tempo] of [[0, 0xa0, 0, 0x80], [165, 0xa1, 0, 0x80]]) {
      const resolved = getMoveSound(r.state, r.host, index);
      expect(resolved).toBe(moveSounds.get(sound));
      r.host.audio.play(resolved);
      expect(r.requests[r.requests.length - 1]).toEqual({ at: 0, id: sound, frequency: pitch, tempo });
    }
    expect(rows).toHaveLength(166); // NUM_ATTACKS rows plus GetMoveSound's trailing row.
    expect(rows[165]).toEqual({ index: 165, sound: 0xa1, pitch: 0, tempo: 0x80 });
  });

  it.each([
    [0x2d, 44, 0, 84, 0x41, 0xee, 0xc1], [0x2d, 44, 1, 9, 0x41, 0x20, 0x40],
    [0x2e, 45, 0, 84, 0x41, 0xee, 0x41], [0x2e, 45, 1, 9, 0x41, 0x20, 0xc0],
  ] as const)('Growl/Roar $%s turn %i uses the attacker cry plus row modifiers', (move, index, turn, species, cryId, frequency, tempo) => {
    Object.assign(sfxModifierState, { frequency: 0, tempo: 0 });
    const r = rig(move, turn), resolved = getMoveSound(r.state, r.host, index);
    expect(resolved).toBe(cries.get(cryId));
    r.host.audio.play(resolved);
    expect(r.requests).toEqual([{ at: 0, id: cryId, frequency, tempo }]);
    expect(species).toBe(turn === 0 ? r.state.wBattleMonSpecies : r.state.wEnemyMonSpecies);
  });

  it('adds cry and row modifiers modulo 256 after GetCryData writes the cry bytes', () => {
    Object.assign(sfxModifierState, { frequency: 0, tempo: 0 });
    const r = rig(0x2d), alteredRows = rows.map(row => row.index === 44 ? { ...row, pitch: 0x20, tempo: 0xff } : row);
    r.host.moveSoundRows = alteredRows;
    const resolved = getMoveSound(r.state, r.host, 44);
    r.host.audio.play(resolved);
    expect(r.requests).toEqual([{ at: 0, id: 0x41, frequency: 0x0e, tempo: 0 }]);
  });

  it('TailWhipAnimationUnused is a direct 20-frame routine with counter 1', () => {
    const state = new BattleState(); let frames = 0;
    for (const yielded of tailWhipAnimationUnused(state)) { expect(yielded).toBe('serviced'); frames++; }
    expect([frames, state.mem[SUBANIM.wSubAnimCounter]]).toEqual([20, 1]);
  });
});
