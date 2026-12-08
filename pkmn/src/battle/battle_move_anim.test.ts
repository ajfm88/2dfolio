import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
vi.mock('../input', () => ({ isHeld: vi.fn(() => false), isPassPressed: vi.fn(() => false), syncJoypadRead: vi.fn() }));
vi.mock('../audio', () => ({ playSFX: vi.fn(), isSoundFinished: vi.fn(() => true) }));
vi.mock('../renderer', () => ({ drawTile: vi.fn(), fillRect: vi.fn(), loadFont: async () => ({ width: 128 }), loadTileset: async () => ({ width: 128 }) }));
import { A, BattleState } from './battle_state';
import { BattleHost } from './battle_host';
import { BattleAudio } from './battle_audio';
import { computePlayableAnimationIds, MOVE_ANIM as M, moveAnimation, PLAYABLE_ANIMATION_IDS, type MoveAnimationHost } from './battle_move_anim';
import { rig, sfxData } from '../test/audio_rig';
import { soundFinished } from '../audio/sound_wait';
import { sfxModifierState } from '../audio/sfx_modifiers';
import { setLowHealthAlarm, setLowHealthAlarmDisabled, setLowHealthChannel5 } from '../audio/low_health_alarm';
import { textBgTransfer } from '../text/bg_transfer';
import { BALL } from './battle_item_ball';
import { battleLedger } from '../test/battle_ledger_rig';
import { createPokemon, loadBattleData } from './data';
import { loadBattleMoveData } from './battle_move_data';
import { loadStatEffectData } from './battle_effects_stats';
import { loadTextPrograms } from '../text/program_data';
import { initTextSystem, setTextSpeed } from '../text/textbox';
import { resetListStateForEmptySlot } from '../list_state';
import { D } from './battle_end_state';
import { installTrainerSpecies } from './battle_trainer_party';
import { loadTrainerSpeciesData } from './battle_trainer_data';
import { loadBattleMonFromParty, loadEnemyMonData } from './battle_loaders';
import { partySlotFromPokemon, writePartySlot } from '../test/party_slot_fixture';
import * as status from './battle_turn_status';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { BattleScreen } from './battle_screen';
import { PORTED_SPECIAL_EFFECTS, type SubanimationHost } from './battle_subanimation';
import type { BattleAnimationData } from '../rom/extractors/battle_animations';
import { MOVE_SFX_FILES } from '../audio/sound_ids';
import { CRY_SFX_START } from '../audio/sfx_modifiers';

const sounds: MoveAnimationHost['sounds'] = {
  damage: { id: 0xa6, data: sfxData('damage') }, superEffective: { id: 0xb0, data: sfxData('super_effective') },
  notVeryEffective: { id: 0xa7, data: sfxData('not_very_effective') },
};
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
/** Checkpoint-07: a real player host over the committed data and a fresh white atlas. */
function subanimation(screen: BattleScreen, audio: SubanimationHost['audio']): SubanimationHost {
  let buffer1 = screen.cells;
  return { screen, audio, moveAnimationTiles, moveAnimationTiles1, moveSoundRows, moveSounds, cries: crySounds, ballPoof, animations,
    ball: { toss: { id: 0x91, data: sfxData('ball_toss') }, tink: { id: 0x8c, data: sfxData('tink') } },
    trade: { machine: { id: 0x98, data: sfxData('trade_machine') }, swap: { id: 0xae, data: sfxData('swap') } },
    renderTiles: { sprites: { width: 128, height: 128, data: new Uint8ClampedArray(128 * 128 * 4).fill(255) } },
    pictures: { screen, renderTiles: { pictures: new Map() }, tileIdLists: animations.tables.tileIdLists,
      monsterSprite: { width: 16, height: 32, data: new Uint8ClampedArray(16 * 32 * 4).fill(255) },
      minimizedMonSprite: animations.minimizedMonSprite, frontPicture: () => 'front/test', backPicture: () => 'back/test' },
    saveScreenTilesToBuffer1() { buffer1 = screen.cells; },
    loadScreenTilesFromBuffer1() { buffer1.forEach((cell, index) => screen.put(index % 20, Math.floor(index / 20), cell)); textBgTransfer.enabled = true; },
  };
}
beforeAll(async () => { await loadBattleData(); await loadTrainerSpeciesData(); await loadBattleMoveData(); await loadStatEffectData(); await loadTextPrograms(); await initTextSystem(); });
beforeEach(() => {
  vi.clearAllMocks(); resetListStateForEmptySlot(); setTextSpeed('fast'); textBgTransfer.enabled = true; textBgTransfer.resetPortion();
  setLowHealthAlarm(0); setLowHealthAlarmDisabled(false); setLowHealthChannel5(0);
  Object.assign(sfxModifierState, { frequency: 0, tempo: 0, savedVolume: 0 });
});
afterEach(() => vi.restoreAllMocks());

interface Options { id?: number; type?: number; multiplier?: number; turn?: number; options?: number; alarm?: boolean; busy?: boolean; bg?: boolean; wy?: number }
function fixture(o: Options = {}) {
  const s = new BattleState(), audio = rig(), bridge = new BattleAudio(audio.sfx, audio.music);
  const driver = new BattleHost(s, undefined, audio.update), screen = driver.video.screen;
  let clock = 0, returnedAt = -1, tosses = 0;
  const waits: { at: number; active: boolean }[] = [], played: { at: number; id: number; frequency: number; tempo: number }[] = [];
  s.wAnimationID = o.id ?? 33; s.wAnimationType = o.type ?? 0; s.wDamageMultipliers = o.multiplier ?? 10;
  s.hWhoseTurn = o.turn ?? 0; s.mem[A.wOptions] = o.options ?? 0x80;
  s.mem[M.hWY] = o.wy ?? 0; screen.wx = 7; screen.wy = o.wy ?? 0;
  for (const address of [M.wSubAnimSubEntryAddr, M.wUnusedMoveAnimByte, M.wSubAnimTransform, M.wAnimSoundID]) s.mem[address] = 0xa5;
  s.mem[M.wSubAnimSubEntryAddr + 1] = 0xb6;
  s.mem[M.hBaseTileID] = 0xa5; // Checkpoint-06 item0: prove both blink base writes replace stale HRAM.
  for (let row = 0; row < 7; row++) for (let col = 0; col < 7; col++) {
    screen.put(12 + col, row, row + 7 * col); screen.put(1 + col, 5 + row, 0x31 + row + 7 * col);
  }
  if (o.alarm) { setLowHealthAlarm(0x80); }
  if (o.busy) bridge.play({ id: 0x90, data: sfxData('press_ab') });
  if (o.bg === false) textBgTransfer.enabled = false;
  const play = bridge.play.bind(bridge);
  vi.spyOn(bridge, 'play').mockImplementation(sound => {
    played.push({ at: clock, id: sound.id, frequency: bridge.frequencyModifier, tempo: bridge.tempoModifier }); return play(sound);
  });
  const host: MoveAnimationHost = { screen, audio: bridge, sounds,
    waitForSound: function* () {
      waits.push({ at: clock, active: !soundFinished(audio.sfx, audio.music, 0) });
      while (!soundFinished(audio.sfx, audio.music, 0)) yield 'serviced';
    }, tossBall: function* () { tosses++; }, subanimation: subanimation(screen, bridge),
  };
  const pic = (x: number, y: number) => Array.from({ length: 49 }, (_, i) => screen.at(x + i % 7, y + Math.floor(i / 7)));
  const observe = () => ({ wy: screen.wy, wx: screen.wx, hold: screen.disableVBlankWYUpdate, turn: s.hWhoseTurn,
    front: pic(12, 0), back: pic(1, 5), obp: [screen.obp0, screen.obp1], bg: Number(textBgTransfer.enabled),
    mutate: [s.mem[M.hMutateWY], s.mem[M.hMutateWX]], cleanup: [s.mem[M.wSubAnimSubEntryAddr], s.mem[M.wUnusedMoveAnimByte], s.mem[M.wSubAnimTransform], s.mem[M.wAnimSoundID]],
    channels: [bridge.channelId(5), bridge.channelId(6), bridge.channelId(8)] });
  const rows: ReturnType<typeof observe>[] = [];
  driver.start((function* () { yield* moveAnimation(s, host); returnedAt = clock; yield 'serviced'; })());
  while (!driver.done && clock < 500) { rows.push(observe()); clock++; driver.step(); }
  expect(driver.done).toBe(true);
  return { s, screen, bridge, audio, host, rows, waits, played, returnedAt, tosses, final: observe(),
    ledger: () => ({ rows: rows.map((r, i) => `${i}:WY${r.wy} WX${r.wx} hold${r.hold} turn${r.turn} OBP${r.obp} BG${r.bg} mutate${r.mutate} clean${r.cleanup} channels${r.channels} front[${r.front}] back[${r.back}]`),
      waits, played, returnedAt, tosses, final: observe(), audio: audio.synth.log.map(w => `${w.u}:${w.m}(${w.a})`) }) };
}
/** One tile's 64 red-channel bytes. */
function tilePixels(image: { width: number; data: ArrayLike<number> }, tile: number): number[] {
  const across = image.width >>> 3, out: number[] = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++)
    out.push(image.data[((Math.floor(tile / across) * 8 + y) * image.width + (tile % across) * 8 + x) * 4]);
  return out;
}
const cells = (s: BattleState) => [0xd07c, 0xd080, 0xd081, 0xd086, 0xd09e, 0xdef4, M.hBaseTileID].map(at => s.mem[at]);
const oamUsed = (screen: BattleScreen) => Array.from({ length: 40 }, (_, i) => screen.oam(i)).filter(e => e.y || e.x || e.tile || e.attributes).length;
function cleanup(r: ReturnType<typeof fixture>) {
  expect([r.s.mem[M.wSubAnimSubEntryAddr], r.s.mem[M.wUnusedMoveAnimByte], r.s.mem[M.wSubAnimTransform], r.s.mem[M.wAnimSoundID]]).toEqual([0, 0, 0, 255]);
  expect(r.s.mem[M.wSubAnimSubEntryAddr + 1]).toBe(0xb6); // LD [D095], A does not clear the high byte.
  expect(r.s.mem[M.wAnimPalette]).toBe(0xf0); // finding 3.1: LoadSGB selects the SGB register value on CGB.
  expect(r.final.obp).toEqual([0xe4, 0x6c]);
  expect(r.waits).toHaveLength([0, 3, 6].includes(r.s.wAnimationType) || [0, 0xc1].includes(r.s.wAnimationID) ? 2 : 3);
}
const numericPic = (base: number) => Array.from({ length: 49 }, (_, i) => base + Math.floor(i / 7) + 7 * (i % 7));

describe('checkpoint-05 OFF animation through real host, screen and audio', () => {
  it('ON gate computes every playable ID and keeps non-gate animations at the 30-frame stand-in', () => {
    const computed = computePlayableAnimationIds(animations);
    expect(computed.size).toBe(202);
    expect(PLAYABLE_ANIMATION_IDS(animations)).toEqual(computed);
    const headData = JSON.parse(execFileSync('git', ['show', 'HEAD:game/data/battle_animations.json'], { cwd: resolve(ROOT, '..'), encoding: 'utf8' })) as BattleAnimationData;
    const headWithoutD8 = new Set(headData.animations.filter(animation => animation.commands.every(command =>
      command.kind !== 'specialEffect' || (command.effect !== 0xd8 && PORTED_SPECIAL_EFFECTS.has(command.effect)))).map(animation => animation.id));
    expect(headWithoutD8.size).toBe(199);
    expect([...computed].filter(id => !headWithoutD8.has(id)).sort((a, b) => a - b)).toEqual([0x5e, 0x65, 0x95]);
    const previousEffects = new Set([0xe1, 0xfe, 0xfd, 0xfc, 0xf0, 0xf9, 0xf8, 0xfb, 0xfa]);
    const previousGate = new Set(headData.animations.filter(animation => animation.commands.every(command =>
      command.kind !== 'specialEffect' || previousEffects.has(command.effect))).map(animation => animation.id));
    expect([...computed].filter(id => !previousGate.has(id)).sort((a, b) => a - b)).toEqual([
      0x12, 0x13, 0x21, 0x22, 0x24, 0x26, 0x27, 0x3f, 0x42, 0x43, 0x44, 0x45, 0x46, 0x4a, 0x4b, 0x50,
      0x5b, 0x5e, 0x62, 0x64, 0x65, 0x68, 0x69, 0x6b, 0x6e, 0x74, 0x76, 0x7f, 0x87, 0x8f, 0x90, 0x95, 0x96, 0x97, 0xa4,
      0xa6, 0xa7, 0xa8, 0xa9, 0xae, 0xaf, 0xb2, 0xb3, 0xb6, 0xb7, 0xc0, 0xc8,
    ]);
    for (const animation of animations.animations.filter(entry => computed.has(entry.id)))
        expect(animation.commands.every(command => command.kind !== 'specialEffect' ||
          [0xe2, 0xed, 0xec, 0xe7, 0xe6, 0xe1, 0xfe, 0xfd, 0xfc, 0xf0, 0xf9, 0xf8, 0xfb, 0xfa, 0xf7, 0xf6, 0xf5, 0xf4, 0xf3, 0xf2,
            0xf1, 0xef, 0xee, 0xeb, 0xea, 0xe9, 0xe8, 0xe5, 0xe4, 0xe3, 0xe0, 0xdf, 0xde, 0xdd, 0xdc, 0xdb, 0xda, 0xd9, 0xd8].includes(command.effect))).toBe(true);

    const runOnTurn = (id: number, turn: number, options: number, onWavyEntry?: (screen: BattleScreen) => void): number => {
      const state = new BattleState(), screen = new BattleScreen();
      if (onWavyEntry) {
        const bind = screen.bindWindowRegisters.bind(screen);
        vi.spyOn(screen, 'bindWindowRegisters').mockImplementation(registers => { onWavyEntry(screen); bind(registers); });
      }
      installTrainerSpecies(state);
      const fakeAudio = { frequencyModifier: 0, tempoModifier: 0, play: () => true };
      const sub = subanimation(screen, fakeAudio);
      const host = { screen, audio: fakeAudio, sounds, waitForSound: function* () {}, tossBall: function* () {}, subanimation: sub } as unknown as MoveAnimationHost;
      state.wAnimationID = id; state.wAnimationType = 0; state.hWhoseTurn = turn; state.mem[A.wOptions] = options;
      state.wBattleMonSpecies = 84; state.wEnemyMonSpecies = 9;
      state.wBattleMonSpecies2 = 84; state.wEnemyMonSpecies2 = 9;
      let frames = 0;
      for (const yielded of moveAnimation(state, host)) {
        expect(['serviced', 'held']).toContain(yielded);
        if (yielded === 'serviced') screen.vblank();
        frames++;
      }
      return frames;
    };
    for (const animation of animations.animations.filter(entry => computed.has(entry.id))) {
      for (const turn of [0, 1]) {
        let oamAtWavyEntry: number[] | undefined;
        const inspectWavyEntry = animation.id === 0x5e || animation.id === 0x65 ? (screen: BattleScreen) => {
          const occupied = (shown: boolean) => Array.from({ length: 40 }, (_, index) => shown ? screen.oam(index) : screen.shadowOam(index))
            .filter(entry => entry.y || entry.x || entry.tile || entry.attributes).length;
          oamAtWavyEntry = [occupied(true), occupied(false)];
        } : undefined;
        expect(() => runOnTurn(animation.id, turn, 0, inspectWavyEntry),
          `ON animation ${animation.id} (${animation.name}), turn ${turn}`).not.toThrow();
        if (inspectWavyEntry) expect(oamAtWavyEntry, `Psychic/Night Shade OAM before D8, turn ${turn}`).toEqual([0, 0]);
      }
      if (animation.id !== 0xc1)
        expect(runOnTurn(animation.id, 0, 0x80), `OFF animation ${animation.id} (${animation.name})`).toBe(30);
    }

    const unsupported = animations.animations.filter(entry => !computed.has(entry.id));
    expect(unsupported).toHaveLength(0);
    for (const animation of unsupported) {
      const state = new BattleState(), screen = new BattleScreen();
      state.wAnimationID = animation.id; state.wAnimationType = 0; state.mem[A.wOptions] = 0;
      const host = { screen, waitForSound: function* () {}, tossBall: function* () {}, subanimation: { animations } } as unknown as MoveAnimationHost;
      const program = moveAnimation(state, host);
      let frames = 0;
      for (;;) { const step = program.next(); if (step.done) break; frames++; }
      expect(frames, `animation ${animation.id} (${animation.name})`).toBe(30);
      expect(runOnTurn(animation.id, 0, 0x80), `OFF animation ${animation.id} (${animation.name})`).toBe(30);
    }
    for (const [id, frames] of [[0x5e, 191], [0x65, 191], [0x95, 223]] as const)
      for (const turn of [0, 1]) expect(runOnTurn(id, turn, 0), `animation ${id} turn ${turn}`).toBe(frames);
    // Finding 15.4: MoveAnimation handles TOSS_ANIM before options, so OFF does not use its 30-frame path.
    const tossState = new BattleState(), tossScreen = new BattleScreen(); tossState.wAnimationID = 0xc1; tossState.wOptions = 0x80;
    let tosses = 0;
    const tossHost = { screen: tossScreen, waitForSound: function* () {}, tossBall: function* () { tosses++; } } as unknown as MoveAnimationHost;
    expect(Array.from(moveAnimation(tossState, tossHost))).toEqual([]);
    expect(tosses).toBe(1);
  });

  it('ON marks an injected unported row unplayable and plays the 30-frame stand-in', () => {
    const standInId = 0x1ff;
    const injected: BattleAnimationData = { ...animations, animations: [...animations.animations, {
      id: standInId, name: 'synthetic unported effect', address: 0,
      commands: [{ kind: 'specialEffect', effect: 0xd7, sound: 0xff }],
    }] };
    expect(computePlayableAnimationIds(injected).has(standInId)).toBe(false);

    const state = new BattleState(), screen = new BattleScreen();
    state.wAnimationID = standInId; state.wAnimationType = 0; state.mem[A.wOptions] = 0;
    const host = { screen, waitForSound: function* () {}, tossBall: function* () {},
      subanimation: { animations: injected } } as unknown as MoveAnimationHost;
    expect(Array.from(moveAnimation(state, host))).toEqual(Array(30).fill('serviced'));
  });

  it('SetAnimationPalette takes the CGB SGB branch before ShareMoveAnimations rewrites an ID', () => {
    const cases = [
      [0x21, 0, 0x80, 0x21, 0xe4], // ordinary move
      [0xaa, 0, 0x80, 0xaa, 0xf0], // first trade ID
      [0xad, 0, 0x80, 0xad, 0xf0], // last trade ID
      [0xae, 0, 0x80, 0xae, 0xe4], // immediately after the trade range
      [0x85, 1, 0, 0xbf, 0xe4], // enemy Amnesia becomes CONF_ANIM after the palette write
    ] as const;
    for (const [id, turn, options, finalId, obp0] of cases) {
      const r = fixture({ id, turn, options, multiplier: 0 });
      // Finding 3.1: LoadSGB makes the CGB SetAnimationPalette take the SGB branch.
      expect([r.s.mem[M.wAnimPalette], r.final.obp, r.s.wAnimationID])
        .toEqual([0xf0, [obp0, 0x6c], finalId]);
    }
  });

  it.each([[0, 30], [1, 78], [2, 102], [3, 78], [4, 108], [5, 53], [6, 54]])('type%i: exact applying frames and cleanup (total%i)', (type, total) => {
    // Synthetic nonzero hWY proves the VBlank restore reads its shadow, rather than writing a fixed zero.
    const r = fixture({ type, wy: type === 1 ? 17 : 0 }); cleanup(r);
    expect(r.returnedAt).toBe(total);
    expect(r.rows[0].obp).toEqual([0xe4, 0x6c]);
    expect(r.played).toEqual([0, 3, 6].includes(type) ? [] : [{ at: 30, id: 0xa6, frequency: 0x20, tempo: 0x30 }]);
    expect(r.screen.wx).toBe(7); expect(r.s.hWhoseTurn).toBe(0);
    if (type === 1) {
      const positions = [8, 0, 0, 7, 0, 6, 0, 5, 0, 4, 0, 3, 0, 2, 0, 1];
      expect(r.rows.slice(30, 78).map(row => row.wy)).toEqual(positions.flatMap(n => [n, n, n]));
      expect(r.rows[78].hold).toBe(0); expect(r.rows[78].wy).toBe(1); expect(r.final.wy).toBe(17);
    }
    if (type === 2 || type === 5) {
      const expected: number[] = []; const count = type === 2 ? 8 : 2;
      for (let b = count; b > 0; b--) expected.push(...Array(5).fill(b === count ? b + 7 : 7), ...Array(4).fill(b === count ? 7 : b + 7));
      expect(r.rows.slice(30, 30 + count * 9).map(row => row.wx)).toEqual(expected);
      if (type === 5) {
        expect(r.rows[48].channels[2]).toBe(0xa6); expect(r.rows[48].cleanup).toEqual([0xa5, 0xa5, 0xa5, 0xa5]);
        expect(r.final.channels).toEqual([0, 0, 0]);
      }
    }
    if (type === 3 || type === 6) {
      const b = type === 3 ? 6 : 3;
      const wave = [...Array.from({ length: b }, (_, i) => 8 + i), ...Array.from({ length: b }, (_, i) => 6 + b - i)];
      expect(r.rows.slice(30, 30 + b * 8).map(row => row.wx)).toEqual([...wave, ...wave].flatMap(n => [n, n]));
    }
    if (type === 4) {
      expect(r.s.mem[M.hBaseTileID]).toBe(0);
      for (let cycle = 0; cycle < 6; cycle++) {
        expect(r.rows.slice(30 + cycle * 13, 35 + cycle * 13).map(row => row.front)).toEqual(Array.from({ length: 5 }, () => Array(49).fill(' ')));
        expect(r.rows.slice(35 + cycle * 13, 43 + cycle * 13).map(row => row.front)).toEqual(Array.from({ length: 8 }, () => numericPic(0)));
      }
      expect(r.rows.slice(30, 108).every(row => row.turn === 1 && JSON.stringify(row.back) === JSON.stringify(numericPic(0x31)))).toBe(true);
    }
    expect(r.ledger()).toMatchSnapshot();
  });
  it.each([0, 0xc1])('id%i skips30 and applying animation, but sets palettes and cleans', id => {
    const r = fixture({ id, type: 4 }); cleanup(r); expect(BALL.TOSS_ANIM).toBe(0xc1);
    expect(r.returnedAt).toBe(0); expect(r.tosses).toBe(id === 0xc1 ? 1 : 0); expect(r.played).toEqual([]);
    expect(r.final.front).toEqual(numericPic(0)); expect(r.ledger()).toMatchSnapshot();
  });
  it.each([[0, 0, 0, 0], [0x85, 0xa7, 0x50, 1], [0x8a, 0xa6, 0x20, 0x30], [20, 0xb0, 0xe0, 0xff]])('multiplier%i masks STAB and chooses the sound band', (multiplier, id, frequency, tempo) => {
    const r = fixture({ type: 4, multiplier }); cleanup(r); expect(r.returnedAt).toBe(108);
    expect(r.played).toEqual(id ? [{ at: 30, id, frequency, tempo }] : []); expect(r.ledger()).toMatchSnapshot();
  });
  it('synthetic enemy type4 flips to the player picture and CopyTileIDs re-enables BG transfer', () => {
    const r = fixture({ type: 4, turn: 1, bg: false }); cleanup(r); expect(r.returnedAt).toBe(108);
    expect(r.s.mem[M.hBaseTileID]).toBe(0x31);
    expect(r.rows[30].back).toEqual(Array(49).fill(' ')); expect(r.rows[30].front).toEqual(numericPic(0));
    expect(r.rows[35].back).toEqual(numericPic(0x31)); expect(r.rows[34].bg).toBe(0); expect(r.rows[35].bg).toBe(1);
    expect(r.rows[30].turn).toBe(0); expect(r.s.hWhoseTurn).toBe(1); expect(r.ledger()).toMatchSnapshot();
  });
  it('low-health alarm bit7 makes both sound waits return immediately even with active sound', () => {
    const r = fixture({ id: 0, alarm: true, busy: true }); cleanup(r);
    expect(r.returnedAt).toBe(0); expect(r.bridge.channelId(5)).not.toBe(0); expect(r.ledger()).toMatchSnapshot();
  });
  it('the entry waits for an existing sound before setting the animation palettes', () => {
    const r = fixture({ id: 0, busy: true }); cleanup(r); expect(r.returnedAt).toBeGreaterThan(0);
    expect(r.rows[0].obp).toEqual([0xd0, 0xe0]); expect(r.waits[0].active).toBe(true);
    expect(r.bridge.channelId(5)).toBe(0); expect(r.ledger()).toMatchSnapshot();
  });
  it('ON: ShareMoveAnimations turns enemy Amnesia into CONF_ANIM and runs its newly ported animation', () => {
    const r = fixture({ id: 133, type: 0, turn: 1, options: 0 }); // enemy Amnesia
    expect(r.returnedAt).toBe(56); expect(r.s.wAnimationID).toBe(0xbf); expect(r.ledger()).toMatchSnapshot();
  });

  it('ON: the enemy Rest becomes SLP_ANIM; the player turn rewrites neither, and OFF never runs ShareMoveAnimations', () => {
    const cases = [[0x9c, 1, 0, 0xbd], [0x85, 0, 0, 0x85], [0x9c, 0, 0, 0x9c], [0x85, 1, 0x80, 0x85]] as const;
    expect(cases.map(([id, turn, options]) => {
      const r = fixture({ id, turn, options }); return [r.s.wAnimationID, r.returnedAt];
    })).toEqual([[0xbd, 122], [0x85, 56], [0x9c, 122], [0x85, 30]]);
  });
  it('ON POOF_ANIM on the player side: 40 frames of PlayAnimation, the poof sound, its wait, then the cleanup', () => {
    const r = fixture({ id: 0xc3, turn: 1, options: 0, multiplier: 0 });
    expect([r.returnedAt, r.played, r.waits]).toEqual([40, [{ at: 20, id: 0x93, frequency: 0, tempo: 0 }],
      [{ at: 0, active: false }, { at: 40, active: false }]]);
    // MoveAnimation clears D095 only; PlayAnimation left $6A52 there (note 81 §5.2).
    expect([r.s.mem[M.wSubAnimSubEntryAddr], r.s.mem[M.wSubAnimSubEntryAddr + 1], r.s.mem[M.wUnusedMoveAnimByte],
      r.s.mem[M.wSubAnimTransform], r.s.mem[M.wAnimSoundID]]).toEqual([0, 0x6a, 0, 0, 0xff]);
    expect([r.final.obp, r.rows.every(row => row.wy === 0), oamUsed(r.screen), cells(r.s)])
      .toEqual([[0xe4, 0x6c], true, 0, [79, 0x68, 0x28, 0, 0, 2, 0]]);
    expect(r.rows.map(row => row.obp)).toEqual([
      ...Array.from({ length: 40 }, () => [0xf0, 0x6c]), [0xe4, 0x6c],
    ]); // finding 3.1: F0 for 40 frames, then restore SetAnimationPalette's E4.
    const atlas = r.host.subanimation.renderTiles.sprites;
    for (let n = 0; n < 79; n++) expect(tilePixels(atlas, 0x31 + n)).toEqual(tilePixels(moveAnimationTiles, n));
  });
  it('OFF POOF_ANIM: the 30-frame branch draws nothing, copies no tiles and plays no poof', () => {
    const r = fixture({ id: 0xc3, turn: 1, options: 0x80, multiplier: 0 }); cleanup(r);
    expect([r.returnedAt, r.played, oamUsed(r.screen), cells(r.s)]).toEqual([30, [], 0, [0, 0, 0, 0, 0, 0, 0xa5]]);
    expect(tilePixels(r.host.subanimation.renderTiles.sprites, 0x31)).toEqual(Array(64).fill(255));
  });
  it('ON POOF_ANIM after a stale ANIMATIONTYPE_SHAKE_SCREEN_VERTICALLY: the poof, then the silent shake (multiplier 0)', () => {
    const r = fixture({ id: 0xc3, turn: 1, options: 0, multiplier: 0, type: 1 });
    expect([r.returnedAt, r.played.map(p => [p.at, p.id]), r.waits.map(w => w.at)]).toEqual([88, [[20, 0x93]], [0, 40, 88]]);
    const wy = r.rows.map((row, i) => [i, row.wy]).filter(([, value], k, all) => k === 0 || value !== all[k - 1][1]);
    expect(wy).toEqual([[0, 0], [40, 8], [43, 0], [49, 7], [52, 0], [55, 6], [58, 0], [61, 5], [64, 0], [67, 4], [70, 0],
      [73, 3], [76, 0], [79, 2], [82, 0], [85, 1]]);
  });

  it('real Route1 Tackle through battleLoop: Delay3 + 14 sound-wait frames + 6 picture + 78 blink + 12 refresh =113', () => {
    // The old rig's pre-loop phase is named unexpected; plan its two actual wild-loader DV draws explicitly.
    const r = battleLedger({ playerMove: 33, enemyMove: 33, draws: { unexpected: [0x16, 0x47], crit: [255], range: [255], hit: [0] } });
    const s = r.s; installTrainerSpecies(s);
    const player = createPokemon('PIDGEY', 20, 'LEAD', { atk: 8, def: 8, spd: 8, spc: 8 })!;
    player.moves = [{ id: 'TACKLE', pp: 35, maxPp: 35 }]; player.otName = 'ASH'; player.otId = 0x1234; s.partyMons[0] = player;
    writePartySlot(s, 'player', 0, partySlotFromPokemon(player)); s.wWhichPokemon = s.wPlayerMonNumber = 0;
    s.wBattleMonSpecies2 = 0x24; loadBattleMonFromParty(s);
    s.wCurPartySpecies = s.wEnemyMonSpecies2 = s.wCurOpponent = 0xa5; s.wCurEnemyLevel = 3; s.wIsInBattle = 1; s.wCurMap = 0x0c;
    loadEnemyMonData(s);
    expect(s.wEnemyMonLevel).toBe(3); expect(s.wEnemyMonSpecies).toBe(0xa5);
    expect(s.wEnemyMonBaseExp).toBe(s.species(0xa5).baseExp);
    expect([...s.mem.slice(A.wEnemyMonDVs, A.wEnemyMonDVs + 2)]).toEqual([0x47, 0x16]);
    for (let row = 0; row < 7; row++) for (let col = 0; col < 7; col++) {
      r.screen.put(12 + col, row, row + 7 * col); r.screen.put(1 + col, 5 + row, 0x31 + row + 7 * col);
    }
    r.video.saveScreenTilesToBuffer1();
    let clock = 0; const spans: number[] = [], ports: number[] = [], waits: number[] = [], frames: string[] = [];
    const host: MoveAnimationHost = { screen: r.screen, audio: r.bridge, sounds,
      waitForSound: function* () { const at = clock; yield* r.host.waitForSound(); waits.push(clock - at); },
      tossBall: function* () { throw new Error('unexpected toss'); }, subanimation: subanimation(r.screen, r.bridge) };
    const played: { at: number; id: number; frequency: number; tempo: number }[] = [];
    const priorPlay = vi.mocked(r.bridge.play).getMockImplementation()!;
    vi.mocked(r.bridge.play).mockImplementation(sound => {
      played.push({ at: clock, id: sound.id, frequency: r.bridge.frequencyModifier, tempo: r.bridge.tempoModifier }); return priorPlay(sound);
    });
    const originalStep = r.driver.step.bind(r.driver);
    vi.spyOn(r.driver, 'step').mockImplementation(() => {
      frames.push(`${clock}:WY${r.screen.wy} WX${r.screen.wx} OBP${r.screen.obp0},${r.screen.obp1} turn${s.hWhoseTurn} hold${r.screen.disableVBlankWYUpdate} front[${Array.from({ length: 49 }, (_, i) => r.screen.at(12 + i % 7, Math.floor(i / 7)))}] back[${Array.from({ length: 49 }, (_, i) => r.screen.at(1 + i % 7, 5 + Math.floor(i / 7)))}]`);
      clock++; return originalStep();
    });
    r.ports.animation = function* (state) { const at = clock; yield* moveAnimation(state, host); ports.push(clock - at); };
    const original = status.playMoveAnimation;
    vi.spyOn(status, 'playMoveAnimation').mockImplementation(function* (...args) { const at = clock; yield* original(...args); spans.push(clock - at); });
    expect(r.runBattle()).toBe('end'); expect(s.wBattleResult).toBe(0);
    expect(s.mem[D.wDestinationWarpID]).toBe(255);
    expect(spans).toEqual([113]); expect(ports).toEqual([98]); expect(waits).toEqual([0, 14, 0]);
    expect(played.find(sound => sound.id === 0xa6)).toMatchObject({ frequency: 0x20, tempo: 0x30 });
    expect(r.events.some(e => e.name === 'text:GainedText')).toBe(true);
    // finding 3.1 changes the absolute wAnimPalette byte in this retained route ledger from $E4 to $F0.
    expect({ spans, ports, waits, frames, played, battle: r.ledger() }).toMatchSnapshot();
  });
});
