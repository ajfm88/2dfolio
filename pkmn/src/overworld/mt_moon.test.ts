import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import { host, loadMainBattleRig, resetMainBattleRig, tick, until, world, frameNow, mon } from '../test/main_battle_rig';
import * as audio from '../audio';
import { getWildData } from '../battle';
import { getTrainerClass } from '../battle';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { getMapScript, hasFlag, setFlag } from '../events';
import { getMapPalette } from '../renderer/palettes';
import { getTextProgramData } from '../text/program_data';
import { MapDialogue } from '../text/map_dialogue';
import { TextBox } from '../text';
import { TEXT_PROGRAM_SYMBOLS } from '../rom/text_program_symbols';
import { isDungeonMap } from './battle_transition_choice';
import { TRAINER_MAPS } from './map_trainers';
import { createOverworldState, runMapScript } from './overworld_controller';
import { canUseEscapeRope } from './escape_rope';
import { noBattles, setNoBattles } from './no_battles';
import { warpSpawnState } from '../pikachu/pikachu_spawn';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8'));
const transition = JSON.parse(readFileSync('data/battle_transitions.json', 'utf8'));
const live = host as typeof host & { beginEscapeRope(): void; handleBlackoutWarp(): void };

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => vi.restoreAllMocks());

async function stepWarp(from: string, x: number, y: number, direction: 'up' | 'down', expected: string) {
  await world(from, x, y, []);
  host.player.direction = direction;
  for (let i = 0; i < 100 && host.gameMap.mapData?.name === from; i++) {
    tick([direction]);
    await Promise.resolve();
  }
  for (let i = 0; i < 60 && host.state === 'transition'; i++) {
    tick();
    await Promise.resolve();
  }
  expect(host.gameMap.mapData?.name).toBe(expected);
  expect(host.state).toBe('overworld');
}

describe('B1 checkpoint-03 Mt. Moon floors', () => {
  it('pins both headers, every ladder, LAST_MAP exit, and the Zubat sign', () => {
    const first = map('MtMoon1F'), basement = map('MtMoonB1F');
    expect([first.width, first.height, first.tileset, first.borderBlock, first.connections])
      .toEqual([20, 18, 'CAVERN', 3, []]);
    expect([basement.width, basement.height, basement.tileset, basement.borderBlock, basement.connections])
      .toEqual([14, 14, 'CAVERN', 3, []]);
    expect(first.warps).toEqual([
      { x: 14, y: 35, destMap: 'Route4', destWarpId: 1 },
      { x: 15, y: 35, destMap: 'Route4', destWarpId: 1 },
      { x: 5, y: 5, destMap: 'MtMoonB1F', destWarpId: 0 },
      { x: 17, y: 11, destMap: 'MtMoonB1F', destWarpId: 2 },
      { x: 25, y: 15, destMap: 'MtMoonB1F', destWarpId: 3 },
    ]);
    expect(basement.warps).toEqual([
      { x: 5, y: 5, destMap: 'MtMoon1F', destWarpId: 2 },
      { x: 17, y: 11, destMap: 'MtMoonB2F', destWarpId: 0 },
      { x: 25, y: 9, destMap: 'MtMoon1F', destWarpId: 3 },
      { x: 25, y: 15, destMap: 'MtMoon1F', destWarpId: 4 },
      { x: 21, y: 17, destMap: 'MtMoonB2F', destWarpId: 1 },
      { x: 13, y: 27, destMap: 'MtMoonB2F', destWarpId: 2 },
      { x: 23, y: 3, destMap: 'MtMoonB2F', destWarpId: 3 },
      { x: 27, y: 3, destMap: 'Route4', destWarpId: 2 },
    ]);
    expect(first.signs).toEqual([{ x: 15, y: 23, textId: 14, text: 'Beware! ZUBAT is\na bloodsucker!' }]);
    expect(basement.signs).toEqual([]);
    expect(basement.npcs).toEqual([]);
  });

  it('pins all seven trainer headers and six balls in cartridge object order', () => {
    const npcs = map('MtMoon1F').npcs;
    expect(npcs.map(n => [n.id, n.trainerClass, n.trainerParty, n.sightRange])).toEqual([
      ['hiker', 'HIKER', 0, 2], ['youngster1', 'YOUNGSTER', 2, 3],
      ['cooltrainer_f1', 'LASS', 4, 3], ['super_nerd', 'SUPER_NERD', 0, 3],
      ['cooltrainer_f2', 'LASS', 5, 3], ['youngster2', 'BUG_CATCHER', 6, 3],
      ['youngster3', 'BUG_CATCHER', 7, 3],
      ['potion1', undefined, undefined, undefined], ['moon_stone', undefined, undefined, undefined],
      ['rare_candy', undefined, undefined, undefined], ['escape_rope', undefined, undefined, undefined],
      ['potion2', undefined, undefined, undefined], ['tm_water_gun', undefined, undefined, undefined],
    ]);
    expect(npcs.slice(7).map(n => [n.x, n.y, n.item, n.object])).toEqual([
      [2, 20, 'POTION', true], [2, 2, 'MOON_STONE', true], [35, 31, 'RARE_CANDY', true],
      [36, 23, 'ESCAPE_ROPE', true], [20, 33, 'POTION', true], [5, 32, 'TM12', true],
    ]);
    for (const npc of npcs.slice(0, 7)) {
      expect(npc.dialogue.length).toBeGreaterThan(0);
      expect(npc.afterBattleText?.length).toBeGreaterThan(0);
      expect(npc.endBattleText?.length).toBeGreaterThan(0);
    }
    expect(TRAINER_MAPS.has('MtMoon1F')).toBe(true);
    expect(TRAINER_MAPS.has('MtMoonB1F')).toBe(false);
  });

  it('binds fourteen 1F text calls and the unused B1F text pointer', () => {
    const calls = getTextProgramData().textPointers;
    expect(calls.MtMoon1F_TextPointers).toEqual([
      ...Array.from({ length: 13 }, () => ({ call: 'handler' })),
      { call: 'text', program: 'MtMoon1FBewareZubatSign' },
    ]);
    expect(calls.MtMoonB1F_TextPointers).toEqual([{ call: 'text', program: 'MtMoonB1FUnusedText' }]);
    expect(getTextProgramData().programs.MtMoonB1FUnusedText).toEqual([
      { op: 'far', program: '_MtMoonB1FUnusedText' },
    ]);
  });

  it.skipIf(!process.env.ROM_PATH)('matches all trainer handlers, headers and far texts to the ROM and sym file', () => {
    const bytes = readFileSync(process.env.ROM_PATH!);
    const sym = execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'],
      { encoding: 'utf8', windowsHide: true });
    const off = (bank: number, addr: number) => bank * 0x4000 + (addr & 0x3fff);
    const word = (at: number) => bytes[at] | (bytes[at + 1] << 8);
    const handlers = [0x59e9, 0x59ef, 0x59f5, 0x59fb, 0x5a01, 0x5a07, 0x5a0d];
    const names = ['Hiker', 'Youngster1', 'CooltrainerF1', 'SuperNerd',
      'CooltrainerF2', 'Youngster2', 'Youngster3'];
    const kinds = ['Battle', 'EndBattle', 'AfterBattle'];
    for (let i = 0; i < 14; i++) {
      const at = off(0x12, 0x5978) + i * 2;
      expect(word(at)).toBe(i < 7 ? handlers[i] : i < 13 ? 0x23ef : 0x5a80);
    }
    expect(word(off(0x14, 0x5a88))).toBe(0x5a8a);
    for (let i = 0; i < 7; i++) {
      const handler = off(0x12, handlers[i]);
      const headerAddr = 0x5994 + i * 12;
      expect([...bytes.subarray(handler, handler + 4)])
        .toEqual([0x08, 0x21, headerAddr & 255, headerAddr >> 8]);
      const header = off(0x12, headerAddr);
      expect(bytes[header + 1] >> 4).toBe(i === 0 ? 2 : 3);
      for (const [kind, field] of [['Battle', 4], ['AfterBattle', 6], ['EndBattle', 8]] as const) {
        const label = `MtMoon1F${names[i]}${kind}Text`;
        const root = TEXT_PROGRAM_SYMBOLS.find(([name]) => name === label)!;
        expect(word(header + field)).toBe(root[2]);
        expect(word(off(0x12, root[2]) + 1)).toBe(TEXT_PROGRAM_SYMBOLS.find(([name]) => name === `_${label}`)![2]);
      }
      expect(word(header + 10)).toBe(word(header + 8));
      for (const kind of kinds) {
        const label = `MtMoon1F${names[i]}${kind}Text`;
        const root = TEXT_PROGRAM_SYMBOLS.find(([name]) => name === label)!;
        const child = TEXT_PROGRAM_SYMBOLS.find(([name]) => name === `_${label}`)!;
        expect(sym).toContain(`12:${root[2].toString(16)} ${label}`);
        expect(sym).toContain(`26:${child[2].toString(16)} _${label}`);
        expect([...bytes.subarray(off(0x12, root[2]), off(0x12, root[2]) + 4)])
          .toEqual([0x17, child[2] & 255, child[2] >> 8, 0x26]);
      }
    }
    for (const [bank, addr, child] of [[0x12, 0x5a80, 0x4a2a], [0x14, 0x5a8a, 0x4a4b]]) {
      expect([...bytes.subarray(off(bank, addr), off(bank, addr) + 5)])
        .toEqual([0x17, child & 255, child >> 8, 0x26, 0x50]);
    }
  });

  it('enters both Route 4 doors and returns through both cave exits', async () => {
    await stepWarp('Route4', 18, 6, 'up', 'MtMoon1F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([14, 35]);
    await stepWarp('MtMoon1F', 14, 34, 'down', 'Route4');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([18, 5]);
    await stepWarp('MtMoon1F', 15, 34, 'down', 'Route4');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([18, 5]);
    await stepWarp('Route4', 24, 6, 'up', 'MtMoonB1F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([27, 3]);
    await stepWarp('MtMoonB1F', 27, 4, 'up', 'Route4');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([24, 5]);
  });

  it('travels down to B1F and back on the paired first ladder', async () => {
    await stepWarp('MtMoon1F', 5, 6, 'up', 'MtMoonB1F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([5, 5]);
    await stepWarp('MtMoonB1F', 5, 6, 'up', 'MtMoon1F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([5, 5]);
  });

  it.each([
    [17, 11, 25, 9], [21, 17, 21, 17], [13, 27, 15, 27], [23, 3, 5, 7],
  ])('travels on B1F ladder (%i,%i) to B2F and back', async (x, y, bx, by) => {
    await stepWarp('MtMoonB1F', x, y + 1, 'up', 'MtMoonB2F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([bx, by]);
    await stepWarp('MtMoonB2F', bx, by + 1, 'up', 'MtMoonB1F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([x, y]);
  });

  it.each([
    ['hiker', 5, 8, 'HIKER', 1],
    ['youngster1', 14, 16, 'YOUNGSTER', 3],
  ] as const)('starts %s from real sight and saves the battle script', async (_id, x, y, cls, party) => {
    await world('MtMoon1F', x, y);
    until(() => host.state === 'battle');
    expect(host.session!.state.mem[0xd058]).toBe(getTrainerClass(cls)!.id + 200);
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(party);
    expect(getMapScript('MtMoon1F')).toBe(2);
  });

  it('marks the Hiker beaten and shows his cartridge after-text', async () => {
    const lead = mon(6, 100);
    lead.moves = [{ id: 'FLAMETHROWER', pp: 15, maxPp: 15 }];
    await world('MtMoon1F', 5, 8, [lead]);
    const hiker = host.overworldDeps().npcs.find(n => n.data.id === 'hiker')!;
    const press = () => frameNow() % 4 === 0 ? ['a' as const] : [];
    until(() => host.state === 'battle', press);
    until(() => host.state !== 'battle', press);
    expect(hiker.data.defeated).toBe(true);
    const shown = vi.spyOn(MapDialogue.prototype, 'show');
    await world('MtMoon1F', 5, 7, []);
    expect(host.overworldDeps().npcs.find(n => n.data.id === 'hiker')?.data.defeated).toBe(true);
    host.player.direction = 'up';
    until(() => shown.mock.calls.some(call => String(call[0]).includes("Kids like you")), press, 300);
  });

  it.each([
    ['potion1', 1, 20, 'POTION'], ['moon_stone', 1, 2, 'MOON_STONE'],
    ['rare_candy', 34, 31, 'RARE_CANDY'], ['escape_rope', 35, 23, 'ESCAPE_ROPE'],
    ['potion2', 19, 33, 'POTION'], ['tm_water_gun', 4, 32, 'TM12'],
  ] as const)('picks up %s through the real map interaction', async (id, x, y, item) => {
    await world('MtMoon1F', x, y, []);
    host.player.direction = 'right';
    until(() => host.bag.getCount(item) === 1, () => ['a'], 1200);
    expect(host.overworldDeps().npcs.find(n => n.data.id === id)?.hidden).toBe(true);
  });

  it('loads dungeon music, CAVE palettes, wild tables, and transition and debug rows', async () => {
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    for (const name of ['MtMoon1F', 'MtMoonB1F']) {
      await world(name, 5, 6, []);
      tick();
      expect(getMapPalette(name)).toBe('CAVE');
      expect(isDungeonMap(transition.mapIds[name], transition)).toBe(true);
      expect((await getWildData(name))?.grassRate).toBeGreaterThan(0);
    }
    expect(music.mock.calls.map(call => call[0])).toContain('dungeon3');
    const debug = readFileSync('src/debug.ts', 'utf8');
    expect(debug).toContain("map: 'MtMoon1F', warpId: 0");
    expect(debug).toContain("map: 'MtMoonB1F', warpId: 7");
    expect(warpSpawnState('MtMoon1F', 'CAVERN', 'Route4', 'OVERWORLD', 'down')).toBe(3);
    expect(canUseEscapeRope({ mapName: 'MtMoonB1F', tileset: 'CAVERN' })).toBe(true);
  });

  it.each(['MtMoon1F', 'MtMoonB1F'])('ropes from %s to the healed Mt. Moon center', async name => {
    await world('MtMoonPokecenter', 3, 5);
    host.overworldDeps().onPokecenterHeal?.();
    await world(name, 5, 6, []);
    live.beginEscapeRope();
    for (let i = 0; i < 750 && host.state !== 'overworld'; i++) {
      tick(); await Promise.resolve();
    }
    expect([host.state, host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['overworld', 'Route4', 11, 6]);
  });

  it('ropes to Pewter when that was the last healed center', async () => {
    await world('PewterPokecenter', 3, 5);
    host.overworldDeps().onPokecenterHeal?.();
    await world('MtMoon1F', 5, 6, []);
    live.beginEscapeRope();
    for (let i = 0; i < 750 && host.state !== 'overworld'; i++) {
      tick(); await Promise.resolve();
    }
    expect([host.state, host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['overworld', 'PewterCity', 13, 26]);
  });

  it('whiteout in B1F returns outside the healed center', async () => {
    await world('MtMoonPokecenter', 3, 5);
    host.overworldDeps().onPokecenterHeal?.();
    await world('MtMoonB1F', 5, 6, []);
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    live.handleBlackoutWarp();
    await host.finishFade();
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['Route4', 11, 6]);
  });
});

describe('B1 checkpoint-04 Mt. Moon B2F', () => {
  it('pins the header, four reciprocal ladders, hidden items and cartridge object order', () => {
    const b2 = map('MtMoonB2F');
    expect([b2.width, b2.height, b2.tileset, b2.borderBlock, b2.connections, b2.signs])
      .toEqual([20, 18, 'CAVERN', 3, [], []]);
    expect(b2.warps).toEqual([
      { x: 25, y: 9, destMap: 'MtMoonB1F', destWarpId: 1 },
      { x: 21, y: 17, destMap: 'MtMoonB1F', destWarpId: 4 },
      { x: 15, y: 27, destMap: 'MtMoonB1F', destWarpId: 5 },
      { x: 5, y: 7, destMap: 'MtMoonB1F', destWarpId: 6 },
    ]);
    expect(b2.hiddenEvents).toEqual([
      { x: 18, y: 12, item: 'MOON_STONE', flag: 'HIDDEN_ITEM_MT_MOON_B2F_MOON_STONE' },
      { x: 33, y: 9, item: 'ETHER', flag: 'HIDDEN_ITEM_MT_MOON_B2F_ETHER' },
    ]);
    expect(b2.npcs.map(n => [n.id, n.x, n.y, n.trainerClass, n.trainerParty, n.sightRange, n.item]))
      .toEqual([
        ['super_nerd', 12, 8, undefined, undefined, undefined, undefined],
        ['jessie', 9, 3, undefined, undefined, undefined, undefined],
        ['rocket1', 15, 22, 'ROCKET', 1, 4, undefined],
        ['rocket2', 29, 11, 'ROCKET', 2, 4, undefined],
        ['rocket3', 29, 17, 'ROCKET', 0, 4, undefined],
        ['james', 9, 4, undefined, undefined, undefined, undefined],
        ['dome_fossil', 12, 6, undefined, undefined, undefined, undefined],
        ['helix_fossil', 13, 6, undefined, undefined, undefined, undefined],
        ['hp_up', 25, 21, undefined, undefined, undefined, 'HP_UP'],
        ['tm_mega_punch', 29, 5, undefined, undefined, undefined, 'TM01'],
      ]);
    expect(TRAINER_MAPS.has('MtMoonB2F')).toBe(true);
  });

  it('binds fourteen text slots and three trainer headers to the ROM, including Rocket2–4 labels', () => {
    const calls = getTextProgramData().textPointers.MtMoonB2F_TextPointers;
    expect(calls).toEqual([
      { call: 'handler' }, { call: 'text', program: 'MtMoonB2FJessieJamesText' },
      { call: 'handler' }, { call: 'handler' }, { call: 'handler' },
      { call: 'text', program: 'MtMoonB2FJessieJamesText' },
      { call: 'handler' }, { call: 'handler' }, { call: 'handler' }, { call: 'handler' },
      { call: 'text', program: 'MtMoonB2FSuperNerdThenThisIsMineText' },
      { call: 'text', program: 'MtMoonB2FText12' },
      { call: 'text', program: 'MtMoonB2FText13' },
      { call: 'text', program: 'MtMoonB2FText14' },
    ]);
    if (!process.env.ROM_PATH) return;
    const bytes = readFileSync(process.env.ROM_PATH);
    const sym = execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'],
      { encoding: 'utf8', windowsHide: true });
    const off = (bank: number, addr: number) => bank * 0x4000 + (addr & 0x3fff);
    const word = (at: number) => bytes[at] | (bytes[at + 1] << 8);
    const handlers = [0x601b, 0x5fdd, 0x6060, 0x6066, 0x606c, 0x5fdd, 0x6076, 0x60b3,
      0x23ef, 0x23ef, 0x6120, 0x5fde, 0x6004, 0x600e];
    handlers.forEach((addr, i) => expect(word(off(0x12, 0x5f9c) + 2 * i)).toBe(addr));
    for (const [addr, label] of [[0x601b, 'MtMoonB2FSuperNerdText'],
      [0x6076, 'MtMoonB2FDomeFossilText'], [0x60b3, 'MtMoonB2FHelixFossilText']] as const) {
      expect(bytes[off(0x12, addr)]).toBe(0x08); // text_asm, not readMapText's fallback
      expect(sym).toContain(`12:${addr.toString(16)} ${label}`);
    }
    for (const addr of [0x6120, 0x5fde, 0x6004, 0x600e])
      expect(bytes[off(0x12, addr)]).toBe(0x17); // deferred text_far
    for (let i = 0; i < 3; i++) {
      const handler = off(0x12, 0x6060 + i * 6);
      expect([...bytes.subarray(handler, handler + 4)]).toEqual([0x08, 0x21, 0xb8 + i * 12, 0x5f]);
      const header = off(0x12, 0x5fb8 + i * 12);
      expect(bytes[header + 1] >> 4).toBe(4);
      for (const [kind, field] of [['Battle', 4], ['AfterBattle', 6], ['EndBattle', 8]] as const) {
        const label = `MtMoonB2FRocket${i + 2}${kind}Text`;
        const root = TEXT_PROGRAM_SYMBOLS.find(([name]) => name === label)!;
        const child = TEXT_PROGRAM_SYMBOLS.find(([name]) => name === `_${label}`)!;
        expect(word(header + field)).toBe(root[2]);
        expect([...bytes.subarray(off(0x12, root[2]), off(0x12, root[2]) + 4)])
          .toEqual([0x17, child[2] & 255, child[2] >> 8, 0x26]);
        expect(sym).toContain(`12:${root[2].toString(16)} ${label}`);
        expect(sym).toContain(`26:${child[2].toString(16)} _${label}`);
      }
      expect(word(header + 10)).toBe(word(header + 8));
    }
  });

  it.each([['rocket1', 15, 25, 2], ['rocket2', 29, 8, 3], ['rocket3', 26, 17, 1]] as const)(
    'starts %s from real sight with its ROM party', async (_id, x, y, party) => {
      await world('MtMoonB2F', x, y);
      until(() => host.state === 'battle', () => frameNow() % 4 === 0 ? ['a'] : []);
      expect(host.session!.state.mem[0xd058]).toBe(getTrainerClass('ROCKET')!.id + 200);
      expect(host.session!.state.mem[W_TRAINER_NO]).toBe(party);
      expect(getMapScript('MtMoonB2F')).toBe(2);
    });

  it.each(['GOT_DOME_FOSSIL', 'GOT_HELIX_FOSSIL'])('%s stops Rocket sight but talking still battles', async flag => {
    setFlag(flag);
    await world('MtMoonB2F', 15, 25, [mon(6, 100)]);
    for (let i = 0; i < 25; i++) tick();
    expect(host.state).toBe('overworld');
    host.player.setTilePosition(30, 46);
    host.player.direction = 'up';
    const rocket = host.overworldDeps().npcs.find(n => n.data.id === 'rocket1')!;
    expect([rocket.hidden, rocket.x / 16, rocket.y / 16, host.player.mapStepX, host.player.mapStepY, host.player.isBusy])
      .toEqual([false, 15, 22, 15, 23, false]);
    for (let i = 0; i < 1000 && host.state !== 'battle'; i++) {
      tick(i % 8 < 4 ? ['a'] : []);
      await Promise.resolve();
    }
    expect(host.state).toBe('battle');
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(2);
  });

  it('plays evil meet music, records a Rocket win, and shows cartridge after-text', async () => {
    const lead = mon(6, 100);
    lead.moves = [{ id: 'FLAMETHROWER', pp: 15, maxPp: 15 }];
    const music = vi.spyOn(audio, 'playMusic');
    await world('MtMoonB2F', 15, 25, [lead]);
    const rocket = host.overworldDeps().npcs.find(n => n.data.id === 'rocket1')!;
    const press = () => frameNow() % 4 === 0 ? ['a' as const] : [];
    until(() => host.state === 'battle', press);
    expect(music.mock.calls.map(call => call[0])).toContain('meeteviltrainer');
    until(() => host.state !== 'battle', press);
    expect(rocket.data.defeated).toBe(true);
    const shown = vi.spyOn(MapDialogue.prototype, 'show');
    await world('MtMoonB2F', 15, 23, []);
    host.player.direction = 'up';
    until(() => shown.mock.calls.some(call => String(call[0]).includes('Darn it all!')), press, 300);
  });

  it('the (13,8) trigger is text 1 as a script, and the Rocket sight check does not run on that pass', async () => {
    // Flipped in checkpoint-05b: the checkpoint-04 stub returned null here. The trigger returns text 1 (§27.2 item 3).
    await world('MtMoonB2F', 13, 8, []);
    const action = runMapScript(host.overworldDeps(), createOverworldState(), true);
    expect(action?.type).toBe('script');
    expect(action?.type === 'script' && action.commands.map(c => c.type === 'printText' ? c.program : c.type))
      .toEqual(['displayOpen', 'MtMoonB2FSuperNerdTheyreBothMineText', 'callback', 'setMapScript', 'displayClose', 'startBattle']);
  });

  it.each([['hp_up', 24, 21, 'HP_UP'], ['tm_mega_punch', 28, 5, 'TM01']] as const)(
    'picks up %s through real interaction', async (id, x, y, item) => {
      await world('MtMoonB2F', x, y, []);
      host.player.direction = 'right';
      until(() => host.bag.getCount(item) === 1, () => ['a'], 1200);
      expect(host.overworldDeps().npcs.find(n => n.data.id === id)?.hidden).toBe(true);
    });

  it.each([['MOON_STONE', 17, 12], ['ETHER', 32, 9]] as const)(
    'finds hidden %s through the real interaction', async (item, x, y) => {
      await world('MtMoonB2F', x, y, []);
      host.player.direction = 'right';
      until(() => host.bag.getCount(item) === 1, () => ['a'], 1200);
      expect(hasFlag(`HIDDEN_ITEM_MT_MOON_B2F_${item}`)).toBe(true);
    });

  it('keeps both hidden-item flags and the ball toggle through save and Continue', async () => {
    let saved: string | null = null;
    vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } });
    const press = () => frameNow() % 8 < 4 ? ['a' as const] : [];
    await world('MtMoonB2F', 17, 12, []);
    host.player.direction = 'right';
    until(() => host.bag.getCount('MOON_STONE') === 1, press, 1200);
    tick([]); tick([]);
    await world('MtMoonB2F', 32, 9, []);
    host.player.direction = 'right';
    until(() => host.bag.getCount('ETHER') === 1, press, 1200);
    tick([]); tick([]);
    await world('MtMoonB2F', 24, 21, []);
    host.player.direction = 'right';
    until(() => host.bag.getCount('HP_UP') === 1, press, 1200);
    host.writeSave();
    await host.loadSavedGame();
    expect(hasFlag('HIDDEN_ITEM_MT_MOON_B2F_MOON_STONE')).toBe(true);
    expect(hasFlag('HIDDEN_ITEM_MT_MOON_B2F_ETHER')).toBe(true);
    expect(host.overworldDeps().npcs.find(n => n.data.id === 'hp_up')?.hidden).toBe(true);
    expect([host.bag.getCount('MOON_STONE'), host.bag.getCount('ETHER'), host.bag.getCount('HP_UP')])
      .toEqual([1, 1, 1]);
    vi.unstubAllGlobals();
  });

  // Flipped in checkpoint-05c (was "keeps %s interaction inert until checkpoint-05c"): the fossils' talk is live, and the
  // question is text 7 or 8 (§27.3 item 1). Each is talked to from the tile below it, facing up (the Helix's
  // (13,5)–(13,6) column has the Dome at (12,6) beside it, so the walk-up tile is the same for both).
  it.each([['dome_fossil', 12, 7, 'MtMoonB2FDomeFossilText.YouWantText'],
    ['helix_fossil', 13, 7, 'MtMoonB2FHelixFossilText.YouWantText']] as const)(
    'talking to %s asks "You want the … FOSSIL?" from (%i,%i)', async (id, x, y, program) => {
      expect(map('MtMoonB2F').npcs.find(n => n.id === id)).toBeDefined();
      await world('MtMoonB2F', x, y, []);
      host.player.direction = 'up';
      const printed = vi.spyOn(TextBox.prototype, 'print');
      until(() => printed.mock.calls.some(c => (c[0] as { program?: string }).program === program),
        () => frameNow() % 8 < 4 ? ['a'] : [], 1200);
    });

  it('(3,5) starts Jessie and James once (checkpoint-06b); the tail clears BIT_NO_BATTLES outside the area', async () => {
    // Flipped in checkpoint-06b: the guard used to read "inert at (3,5)". Now the first standing pass on (3,5) returns the
    // event's script, and the host runs it. The tail is checked on (3,4), outside the fossil area, where no trigger acts.
    await world('MtMoonB2F', 3, 5, []);
    expect(runMapScript(host.overworldDeps(), createOverworldState(), true)?.type).toBe('script');
    expect(host.state).toBe('overworld');
    await world('MtMoonB2F', 3, 4, []);
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    setNoBattles(true);
    expect(runMapScript(host.overworldDeps(), createOverworldState(), true)).toBeNull();
    expect(host.state).toBe('overworld');
    expect(noBattles()).toBe(false);
  });

  it('walks from Route 4 through all three floors and exits at Route 4 east', async () => {
    await stepWarp('Route4', 18, 6, 'up', 'MtMoon1F');
    await stepWarp('MtMoon1F', 5, 6, 'up', 'MtMoonB1F');
    await stepWarp('MtMoonB1F', 17, 12, 'up', 'MtMoonB2F');
    await stepWarp('MtMoonB2F', 21, 18, 'up', 'MtMoonB1F');
    await stepWarp('MtMoonB1F', 27, 4, 'up', 'Route4');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([24, 5]);
  });

  it('has dungeon music, CAVE palette, wild data, escape rope, and debug warp', async () => {
    await world('MtMoonB2F', 5, 8, []);
    expect(getMapPalette('MtMoonB2F')).toBe('CAVE');
    expect(isDungeonMap(transition.mapIds.MtMoonB2F, transition)).toBe(true);
    expect((await getWildData('MtMoonB2F'))?.grassRate).toBeGreaterThan(0);
    expect(canUseEscapeRope({ mapName: 'MtMoonB2F', tileset: 'CAVERN' })).toBe(true);
    expect(readFileSync('src/debug.ts', 'utf8')).toContain("map: 'MtMoonB2F', warpId: 0");
  });

  it('ropes and whites out from B2F to the healed Mt. Moon center', async () => {
    await world('MtMoonPokecenter', 3, 5);
    host.overworldDeps().onPokecenterHeal?.();
    await world('MtMoonB2F', 5, 8, []);
    live.beginEscapeRope();
    for (let i = 0; i < 750 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['Route4', 11, 6]);
    await world('MtMoonB2F', 5, 8, []);
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    live.handleBlackoutWarp();
    await host.finishFade();
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['Route4', 11, 6]);
  });
});
