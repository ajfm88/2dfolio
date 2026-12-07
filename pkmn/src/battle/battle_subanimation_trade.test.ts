import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { BattleState } from './battle_state';
import { BattleScreen } from './battle_screen';
import { BattleUnsupportedState } from './battle_move_data';
import { MOVE_ANIM } from './battle_move_anim';
import { INTRO_SCROLL } from './battle_intro_timing';
import { SUBANIM, playAnimation, type SubanimationHost } from './battle_subanimation';
import type { BattleAnimationData } from '../rom/extractors/battle_animations';
import type { BattleSfx } from './battle_audio';
import type { RawImage } from './battle_screen_render';

const ROOT = resolve(__dirname, '../..');
const animations: BattleAnimationData = JSON.parse(readFileSync(resolve(ROOT, 'data/battle_animations.json'), 'utf8'));
const source: RawImage = PNG.sync.read(readFileSync(resolve(ROOT, 'static/gfx/battle/move_anim_0.png')));
const sound = (name: string, id: number): BattleSfx => ({ id,
  data: JSON.parse(readFileSync(resolve(ROOT, `data/audio/sfx/${name}.json`), 'utf8')) });
const machine = sound('trade_machine', 0x98), swap = sound('swap', 0xae), poof = sound('ball_poof', 0x93);
const ID = { DROP: 0xaa, SHAKE: 0xab, TILT: 0xac, POOF: 0xad } as const;

interface Rig {
  state: BattleState;
  screen: BattleScreen;
  host: SubanimationHost;
  frame: number;
  plays: [number, number][];
}
function rig(id: number, trade = true): Rig {
  const state = new BattleState(), screen = new BattleScreen();
  const r: Rig = { state, screen, frame: 0, plays: [], host: {
    screen, animations, moveAnimationTiles: source, ballPoof: poof,
    renderTiles: { sprites: { width: 128, height: 128, data: new Uint8ClampedArray(128 * 128 * 4).fill(255) } },
    audio: { play: sfx => { r.plays.push([sfx.id, r.frame]); return true; } },
    ...(trade ? { trade: { machine, swap } } : {}),
  } };
  state.wAnimationID = id;
  state.hWhoseTurn = 0;
  state.mem[MOVE_ANIM.wAnimPalette] = 0xf0; // finding 3.1: trade IDs use the CGB SGB branch.
  state.mem[INTRO_SCROLL.hSCX] = 4;
  screen.scx = 4;
  return r;
}
function run(r: Rig, each?: (frame: number) => void): void {
  for (const frame of playAnimation(r.state, r.host)) {
    expect(frame).toBe('serviced');
    // home/vblank.asm copies hSCX to rSCX before OAM DMA. The future movie driver owns this boundary.
    r.screen.scx = r.state.mem[INTRO_SCROLL.hSCX];
    r.screen.vblank();
    each?.(++r.frame);
  }
}
const ys = (screen: BattleScreen, shown = false) => Array.from({ length: 5 }, (_, slot) =>
  (shown ? screen.oam(slot) : screen.shadowOam(slot)).y);

describe('trade special effects on committed animation rows', () => {
  it('uses the four extracted trade animation IDs and their subentries', () => {
    expect([ID.DROP, ID.SHAKE, ID.TILT, ID.POOF].map(id => {
      const command = animations.animations.find(a => a.id === id)?.commands[0];
      return command?.kind === 'subanimation' ? command.subanimation : undefined;
    }))
      .toEqual([72, 73, 74, 75]);
    expect([72, 73, 74].map(id => animations.subanimations.find(s => s.id === id)?.entries.length)).toEqual([6, 4, 1]);
    expect(animations.tilesets.find(t => t.id === 2)?.tiles).toBe(64);
  });

  it('$aa clears only the 7×7 mon region, once at counter 6, after the first frame block', () => {
    const r = rig(ID.DROP);
    for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++) r.screen.put(x, y, '@');
    run(r, frame => {
      if (frame === 16) {
        for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++)
          expect(r.screen.at(x, y)).toBe(x >= 7 && x < 14 && y >= 2 && y < 9 ? ' ' : '@');
        // Repaint one cleared cell; the remaining counters must not clear it again.
        r.screen.put(7, 2, '#');
      }
    });
    expect(r.frame).toBe(45); // 64-tile copy: 9; five mode-4 blocks × 6; last mode-3 block × 6.
    expect(r.screen.at(7, 2)).toBe('#');
    expect(r.state.mem[SUBANIM.wSubAnimCounter]).toBe(0);
    expect(r.plays).toEqual([]);
  });

  it('$ab moves four shadow Y values by -12, -12, -8 over three Delay3 calls, then cleans and sounds', () => {
    const r = rig(ID.SHAKE);
    r.screen.setOam(4, { y: 0xf0, x: 20, tile: 4, attributes: 0 });
    const snapshots = new Map<number, { shadow: number[]; shown: number[] }>();
    run(r, frame => {
      if ([25, 26, 28, 29, 31, 32, 34, 35].includes(frame))
        snapshots.set(frame, { shadow: ys(r.screen), shown: ys(r.screen, true) });
    });
    const base = snapshots.get(25)!.shadow;
    expect([26, 28, 29, 31, 32, 34].map(frame => snapshots.get(frame)!.shadow.slice(0, 4)))
      .toEqual([-12, -12, -24, -24, -32, -32].map(delta => base.slice(0, 4).map(y => (y + delta) & 255)));
    expect(snapshots.get(34)!.shown.slice(0, 4)).toEqual(snapshots.get(34)!.shadow.slice(0, 4));
    expect(snapshots.get(35)!.shown.slice(0, 4)).toEqual(snapshots.get(34)!.shown.slice(0, 4));
    expect(snapshots.get(35)!.shadow.slice(0, 4)).toEqual(snapshots.get(34)!.shadow.slice(0, 4));
    expect(snapshots.get(34)!.shadow[4]).toBe(0xf0);
    expect(r.frame).toBe(35); // 9 copy + four 4-frame blocks + 9 jump frames + AnimationCleanOAM's frame.
    expect(ys(r.screen)).toEqual([0, 0, 0, 0, 0]);
    expect(r.plays).toEqual([[0x98, 35]]);
  });

  it('moves byte Y in shadow OAM before the next DMA, without touching the fifth slot', () => {
    const r = rig(ID.SHAKE), program = playAnimation(r.state, r.host);
    for (let frame = 0; frame < 25; frame++) {
      expect(program.next().value).toBe('serviced');
      r.screen.vblank(); r.frame++;
    }
    const first = r.screen.shadowOam(0), fifth = { y: 0xe3, x: 20, tile: 4, attributes: 0 };
    r.screen.setOam(0, { ...first, y: 5 });
    r.screen.setOam(4, fifth);
    expect(program.next().value).toBe('serviced');
    expect(r.screen.shadowOam(0).y).toBe(249);
    expect(r.screen.oam(0).y).toBe(first.y);
    expect(r.screen.shadowOam(4)).toEqual(fifth);
    r.screen.vblank(); r.frame++;
    expect(r.screen.oam(0).y).toBe(249);
    expect(r.screen.oam(4)).toEqual(fifth);
    while (r.frame < 35) {
      expect(program.next().value).toBe('serviced');
      r.screen.vblank(); r.frame++;
    }
    expect(r.screen.shadowOam(0).y).not.toBe(0);
    expect(r.screen.oam(0).y).toBe(r.screen.shadowOam(0).y);
    expect(program.next().done).toBe(true);
    expect(r.screen.shadowOam(0).y).toBe(0);
    expect(r.plays).toEqual([[0x98, 35]]);
  });

  it('$ac performs eight five-frame jumps, three source-cued swaps, SCX wraps, then ClearScreen/Delay3', () => {
    const r = rig(ID.TILT);
    r.screen.setOam(4, { y: 0xf0, x: 20, tile: 4, attributes: 0 });
    for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++) r.screen.put(x, y, '@');
    const snapshots = new Map<number, { y: number[]; scx: number; hscx: number; cell: string | number | null }>();
    run(r, frame => {
      if ([15, 16, 20, 21, 25, 26, 31, 36, 41, 46, 51, 55, 56, 58].includes(frame))
        snapshots.set(frame, { y: ys(r.screen), scx: r.screen.scx, hscx: r.state.mem[INTRO_SCROLL.hSCX],
          cell: r.screen.at(19, 17) });
    });
    const base = snapshots.get(15)!.y;
    const cumulative = [11, 23, 11, 4, 11, 23, 15, 23];
    for (let step = 0; step < 8; step++) {
      const frame = 16 + step * 5, at = snapshots.get(frame)!;
      expect(at.y.slice(0, 4)).toEqual(base.slice(0, 4).map(y => (y + cumulative[step]) & 255));
      expect(at.y[4]).toBe(0xf0);
      expect(at.scx).toBe((4 - step * 8) & 255);
    }
    expect(snapshots.get(20)!.scx).toBe(4);
    expect(snapshots.get(21)!.scx).toBe(252);
    expect(snapshots.get(55)!.cell).toBe('@');
    expect(snapshots.get(56)!.cell).toBe(' ');
    expect(snapshots.get(58)!.scx).toBe(196);
    expect(r.state.mem[INTRO_SCROLL.hSCX]).toBe(196);
    expect(r.frame).toBe(58); // 9 copy + 6 mode-3 + 8×5 + ClearScreen's 3.
    expect(r.plays).toEqual([[0xae, 15], [0xae, 35], [0xae, 50]]);
    expect(r.screen.shadowOam(4).y).toBe(0xf0); // ClearScreen does not clear OAM.
  });

  it('requires the trade port while poof runs and a move sound request needs its sound map', () => {
    for (const id of [ID.DROP, ID.SHAKE, ID.TILT]) {
      const r = rig(id, false);
      expect(() => run(r)).toThrow(new BattleUnsupportedState('the trade sub-animation port is not bound'));
    }
    const poofRig = rig(ID.POOF, false);
    expect(() => run(poofRig)).not.toThrow();
    expect(poofRig.plays).toEqual([]); // $ad has no special effect, unlike catch POOF $c3.
    const attack = rig(0x05, false);
    const punch = animations.animations.find(a => a.id === 0x05)!;
    attack.host.animations = { ...animations, animations: [{ ...punch, commands: [
      { kind: 'subanimation', tileset: 0, delay: 6, sound: 4, subanimation: 4 },
    ] }] };
    expect(() => run(attack, () => {})).toThrow('MoveSoundTable row 4 is not bound');
    expect(attack.frame).toBeGreaterThan(0); // tile copying reaches the missing sound-map request.
  });
});
