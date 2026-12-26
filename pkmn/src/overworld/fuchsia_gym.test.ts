import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import { getTrainerClass } from '../battle';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { D } from '../battle/battle_end_state';
import * as input from '../input';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from '../events';
import { getAllItemIds } from '../items';
import { TextBox } from '../text';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { getTextHandler } from '../story/text_handlers';
import { TRAINER_AI_POINTERS } from '../battle/battle_trainer_ai';
import { TRAINER_MAPS, TRAINER_SCRIPT } from './map_trainers';
import { warpSpawnState } from '../pikachu/pikachu_spawn';
import { loadFieldMoveData } from '../menus/field_move_data';
import { setBattleAndStartSavedMenuItem } from '../list_state';
import { getActiveScript } from '../script/script_controller';
import { loadMainBattleRig, resetMainBattleRig, frameNow, host, mon, tick, until, world } from '../test/main_battle_rig';
import { step } from '../test/route7_route8_test_helpers';
import { joyIgnore } from '../input/joy_ignore';
import { landTilePairCollision } from './tile_pair_collision';
import type { MapData } from '../core';

vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const pulseA = () => frameNow() % 4 === 0 ? ['a' as const] : [];
const printed = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.map(call => (call[0] as { program: string }).program);
const settledGym = () => host.state === 'overworld' && !getMapScript('FuchsiaGym') && joyIgnore() === 'none';
const directions = [[0, -1, 'up'], [0, 1, 'down'], [-1, 0, 'left'], [1, 0, 'right']] as const;

function topology(start: readonly [number, number], goal: readonly [number, number], blocked = new Set<string>()) {
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const key = (x: number, y: number) => `${x},${y}`;
  const queue: [number, number][] = [[...start]];
  const from = new Map<string, [string, typeof directions[number][2]]>();
  const seen = new Set([key(...start)]);
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i]!;
    for (const [dx, dy, dir] of directions) {
      const nx = x + dx, ny = y + dy, next = key(nx, ny);
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || seen.has(next) || blocked.has(next)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      if (landTilePairCollision(host.gameMap.mapData?.tileset,
        host.gameMap.getTileAt(2 * x, 2 * y + 1), host.gameMap.getTileAt(2 * nx, 2 * ny + 1))) continue;
      if (host.gameMap.getWarpAt(2 * nx, 2 * ny)) continue;
      seen.add(next); from.set(next, [key(x, y), dir]); queue.push([nx, ny]);
    }
  }
  const path: typeof directions[number][2][] = [];
  for (let at = key(...goal); at !== key(...start);) {
    const previous = from.get(at);
    if (!previous) return { reached: [...seen].sort(), path: null };
    path.unshift(previous[1]); at = previous[0];
  }
  return { reached: [...seen].sort(), path };
}

function fireMon() {
  const fighter = mon(25, 100);
  fighter.moves = [{ id: 'FLAMETHROWER', pp: 15, maxPp: 15 }];
  return fighter;
}
async function walkToKoga(): Promise<string[]> {
  await world('FuchsiaGym', 4, 16, [mon()]);
  const npcs = host.overworldDeps().npcs;
  const sights = npcs.filter(npc => npc.data.trainerClass)
    .map(npc => [npc, npc.data.sightRange] as const);
  sights.forEach(([npc]) => { npc.data.sightRange = 0; });
  const occupied = new Set(npcs.map(npc => `${npc.data.x},${npc.data.y}`));
  const trace: string[] = [];
  try {
    for (let count = 0; count < 120; count++) {
      const at: [number, number] = [host.player.mapStepX, host.player.mapStepY];
      if (at[0] === 4 && at[1] === 11) return trace;
      const route = topology(at, [4, 11], occupied).path;
      if (!route?.length) throw new Error(`no Gym route from ${at.join(',')}; trace=${trace.join(' ')}`);
      const direction = route[0]!;
      await step(direction);
      trace.push(`${at.join(',')}-${direction}->${host.player.mapStepX},${host.player.mapStepY}`);
      if (host.player.mapStepX === at[0] && host.player.mapStepY === at[1])
        throw new Error(`Gym walk hit a collision at ${at.join(',')} heading ${direction}; trace=${trace.join(' ')}`);
    }
    throw new Error(`Gym route exceeded step bound at ${host.player.mapStepX},${host.player.mapStepY}; trace=${trace.join(' ')}`);
  } finally {
    sights.forEach(([npc, sightRange]) => { npc.data.sightRange = sightRange; });
  }
}
async function pressKoga(): Promise<void> {
  host.player.direction = 'up';
  input.setKey('a', false); input.updateInput(); input.readJoypad();
  until(() => host.state === 'script', () => ['a'], 180);
  tick([]);
  until(() => host.state === 'battle', pulseA, 3000);
}
async function finishBattle(): Promise<void> {
  until(() => host.state !== 'battle', pulseA, 18000);
  until(() => host.state === 'overworld' && !getActiveScript() && !host.ow.seenByTrainer, pulseA, 9000);
}
async function finishKogaWin(): Promise<void> {
  until(() => host.state !== 'battle', pulseA, 18000);
  until(settledGym, pulseA, 9000);
}
async function pressKogaAgain(): Promise<void> {
  host.player.direction = 'up';
  input.setKey('a', false); input.updateInput(); input.readJoypad();
  until(() => host.state === 'script', () => ['a'], 180);
  tick([]);
  until(() => host.state === 'overworld' && !getActiveScript(), pulseA, 5000);
}

beforeAll(async () => { await loadMainBattleRig(); await loadFieldMoveData(); });
beforeEach(() => {
  resetMainBattleRig();
  for (const flag of ['BEAT_KOGA', 'GOT_TM06', 'BADGE_5']) clearFlag(flag);
  setMapScript('FuchsiaGym', TRAINER_SCRIPT.DEFAULT);
});
afterEach(() => { host.reset(); for (const flag of ['BEAT_KOGA', 'GOT_TM06', 'BADGE_5']) clearFlag(flag);
  setMapScript('FuchsiaGym', TRAINER_SCRIPT.DEFAULT); vi.restoreAllMocks(); });

describe('F1 checkpoint-05 Fuchsia Gym field and leader', () => {
  it('maps the two doors, palette, music and door sounds; the Gym floor reaches Koga', async () => {
    expect(TRAINER_MAPS.has('FuchsiaGym')).toBe(true);
    expect(getMapPalette('FuchsiaGym')).toBe('FUCHSIA');
    expect(getMapMusic('FuchsiaGym')).toBe('gym');
    expect(warpSpawnState('FuchsiaCity', 'OVERWORLD', 'FuchsiaGym', 'GYM', 'up')).toBe(1);
    expect(warpSpawnState('FuchsiaGym', 'GYM', 'FuchsiaCity', 'OVERWORLD', 'up')).toBe(3);
    expect(map('FuchsiaCity').warps.find(warp => warp.x === 5 && warp.y === 27)).toMatchObject({ destMap: 'FuchsiaGym', destWarpId: 0 });
    const sound = vi.spyOn(audio, 'playSFX');
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    await world('FuchsiaCity', 5, 28, [mon()]);
    await step('up');
    expect(host.gameMap.mapData?.name).toBe('FuchsiaGym');
    expect(sound.mock.calls.map(call => call[0])).toContain('go_inside');
    expect(music.mock.calls.map(call => call[0])).toContain('gym');
    for (const x of [4, 5]) {
      await host.handleWarpLoad('FuchsiaGym', x - 4); await host.finishFade(); host.state = 'overworld';
      await step('down');
      expect(host.gameMap.mapData?.name, `exit from ${x},17`).toBe('FuchsiaCity');
      expect(sound.mock.calls.map(call => call[0])).toContain('go_outside');
    }

    resetMainBattleRig();
    await world('FuchsiaGym', 4, 16, []);
    const gymData = map('FuchsiaGym');
    const trainerAvoiding = topology([4, 16], [4, 11], new Set(gymData.npcs.map(npc => `${npc.x},${npc.y}`)));
    const points: [number, number][] = [[4, 16]];
    for (const direction of trainerAvoiding.path ?? []) {
      const [dx, dy] = directions.find(([, , dir]) => dir === direction)!;
      const previous = points[points.length - 1]!; points.push([previous[0] + dx, previous[1] + dy]);
    }
    const crossed = gymData.npcs.filter(npc => npc.trainerClass).filter(npc => points.some(([x, y]) => {
      if (npc.direction === 'up') return x === npc.x && y < npc.y && npc.y - y <= (npc.sightRange ?? 0);
      if (npc.direction === 'down') return x === npc.x && y > npc.y && y - npc.y <= (npc.sightRange ?? 0);
      if (npc.direction === 'left') return y === npc.y && x < npc.x && npc.x - x <= (npc.sightRange ?? 0);
      return y === npc.y && x > npc.x && x - npc.x <= (npc.sightRange ?? 0);
    })).map(npc => npc.id);
    expect(topology([4, 16], [4, 11]).reached).toHaveLength(128);
    expect(trainerAvoiding.path).toHaveLength(43);
    expect(crossed).toEqual(['rocker1', 'rocker2', 'rocker6']);
    resetMainBattleRig();
    const walk = await walkToKoga();
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([4, 11]);
    expect(walk.length).toBe(43);
    expect([walk[0], walk[walk.length - 1]]).toEqual(['4,16-right->5,16', '3,11-right->4,11']);
  });

  it('keeps a floor-looking fake wall blocked through a live main-frame bump', async () => {
    await world('FuchsiaGym', 2, 3, [mon()]);
    host.overworldDeps().npcs.forEach(npc => { npc.hidden = true; });
    expect([host.gameMap.getBlock(1, 1), host.gameMap.getTileAt(4, 5), host.gameMap.isWalkable(4, 4)])
      .toEqual([45, 0x1f, false]);
    await step('up');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([2, 3]);
  });

  it.each([
    { id: 'rocker1', cls: 'JUGGLER', party: 7, sight: 2, at: [8, 14] as const, face: 'up' as const },
    { id: 'rocker2', cls: 'JUGGLER', party: 3, sight: 2, at: [8, 8] as const, face: 'left' as const },
    { id: 'rocker3', cls: 'JUGGLER', party: 8, sight: 4, at: [1, 13] as const, face: 'up' as const },
    { id: 'rocker4', cls: 'TAMER', party: 1, sight: 2, at: [3, 4] as const, face: 'down' as const },
    { id: 'rocker5', cls: 'TAMER', party: 2, sight: 2, at: [8, 3] as const, face: 'up' as const },
    { id: 'rocker6', cls: 'JUGGLER', party: 4, sight: 2, at: [1, 7] as const, face: 'right' as const },
  ])('$id uses the extracted header and standard trainer battle path', async trainer => {
    const prints = vi.spyOn(TextBox.prototype, 'print');
    const meetMusic = vi.spyOn(audio, 'playMusic');
    await world('FuchsiaGym', trainer.at[0], trainer.at[1], [fireMon()]);
    host.player.direction = trainer.face;
    until(() => host.state === 'battle', pulseA, 5000);
    const session = host.session!;
    const cls = getTrainerClass(trainer.cls)!;
    const npc = host.overworldDeps().npcs.find(candidate => candidate.data.id === trainer.id)!;
    expect([session.state.wCurOpponent, session.state.mem[D.wTrainerClass], session.state.mem[W_TRAINER_NO]])
      .toEqual([cls.id + 200, cls.id, trainer.party]);
    expect([npc.data.sightRange, npc.data.textId]).toEqual([trainer.sight, npc.data.objectId]);
    expect(TRAINER_AI_POINTERS.find(row => row.className === trainer.cls)).toEqual({
      className: trainer.cls, count: 3, routine: trainer.cls === 'JUGGLER' ? 'JugglerAI' : 'GenericAI',
    });
    expect(meetMusic.mock.calls.map(call => call[0])).toContain(trainer.cls === 'JUGGLER' ? 'meeteviltrainer' : 'meetmaletrainer');
    await finishBattle();
    expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    expect(npc.data.defeated).toBe(true);
    expect(npc.data.afterBattleText).toBeTruthy();
    prints.mockClear();
    const afterText = vi.spyOn(host.textBox, 'show');
    input.setKey('a', false); input.updateInput(); input.readJoypad();
    until(() => afterText.mock.calls.length > 0, pulseA, 600);
    expect(afterText.mock.calls[afterText.mock.calls.length - 1]?.[0]).toBe(npc.data.afterBattleText);
  });

  it('Koga starts the Gym leader battle, awards TM06 and both Soul Badge meanings, and deactivates all six headers', async () => {
    setFlag('BADGE_5');
    const fighter = fireMon();
    await world('FuchsiaGym', 4, 11, [fighter]);
    const preMusic = vi.spyOn(audio, 'playMusic');
    const battleMusic = vi.spyOn(audio, 'playBattleMusic');
    const sound = vi.spyOn(audio, 'playSFX');
    const prints = vi.spyOn(TextBox.prototype, 'print');
    await pressKoga();
    const session = host.session!;
    expect(printed(prints)).toContain('FuchsiaGymKogaText.BeforeBattleText');
    until(() => session.state.wBattleMonHP > 0, pulseA, 1000);
    const cls = getTrainerClass('KOGA')!;
    expect([session.state.wCurOpponent, session.state.mem[W_TRAINER_NO], session.state.mem[D.wGymLeaderNo]])
      .toEqual([cls.id + 200, 1, 5]);
    expect([session.state.wObtainedBadges, session.state.wBattleMonDefense, session.state.wBattleMonSpeed])
      .toEqual([0x10, fighter.defense, fighter.speed + Math.floor(fighter.speed / 8)]);
    expect(preMusic.mock.calls.map(call => call[0])).toContain('meetmaletrainer');
    prints.mockClear();
    await finishKogaWin();
    expect(battleMusic).toHaveBeenCalledWith(expect.objectContaining({ gymLeaderNo: 5 }));
    expect(printed(prints)).toEqual(['FuchsiaGymKogaSoulBadgeInfoText', 'FuchsiaGymKogaReceivedTM06Text']);
    expect(sound.mock.calls.map(call => call[0])).toContain('get_key_item');
    expect([hasFlag('BEAT_KOGA'), hasFlag('GOT_TM06'), hasFlag('BADGE_5'), host.bag.getCount('TM06')])
      .toEqual([true, true, true, 1]);
    expect(host.overworldDeps().npcs.filter(npc => npc.data.trainerClass).every(npc => npc.data.defeated)).toBe(true);
    expect(settledGym()).toBe(true);
  });

  it('full bag keeps GOT_TM06 clear; Koga re-talk gives TM06 inside the open display then advice', async () => {
    for (const id of getAllItemIds().slice(0, 20)) host.bag.add(id);
    expect(host.bag.items).toHaveLength(20);
    const prints = vi.spyOn(TextBox.prototype, 'print');
    await world('FuchsiaGym', 4, 11, [fireMon()]); await pressKoga(); prints.mockClear(); await finishKogaWin();
    expect(printed(prints)).toEqual(['FuchsiaGymKogaSoulBadgeInfoText', 'FuchsiaGymKogaTM06NoRoomText']);
    expect([hasFlag('BEAT_KOGA'), hasFlag('GOT_TM06'), hasFlag('BADGE_5'), host.bag.getCount('TM06')])
      .toEqual([true, false, true, 0]);
    host.bag.items.pop(); prints.mockClear();
    await pressKogaAgain();
    expect(printed(prints)).toEqual(['FuchsiaGymKogaSoulBadgeInfoText', 'FuchsiaGymKogaReceivedTM06Text']);
    expect([hasFlag('GOT_TM06'), host.bag.getCount('TM06')]).toEqual([true, 1]);
    prints.mockClear(); await pressKogaAgain();
    expect(printed(prints)).toEqual(['FuchsiaGymKogaText.PostBattleAdviceText']);
  });

  it('loss clears Koga script and awards neither badge nor TM', async () => {
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    const weak = mon(19, 1); weak.currentHp = 1;
    // The shared rig starts at a known FlyWarpData city; Fuchsia's blackout destination is a separate field-map seam.
    await host.handleWarpLoad('PalletTown', 0, { x: 5, y: 6 }); await host.finishFade(); host.state = 'overworld';
    await world('FuchsiaGym', 4, 11, [weak]); await pressKoga();
    until(() => host.state !== 'battle', pulseA, 18000);
    for (let i = 0; i < 2000 && !(host.state === 'overworld' && host.gameMap.mapData?.name === 'PalletTown'
      && getMapScript('FuchsiaGym') === TRAINER_SCRIPT.DEFAULT); i++) {
      tick(pulseA()); await Promise.resolve();
    }
    expect([host.state, host.gameMap.mapData?.name, getMapScript('FuchsiaGym')]).toEqual(['overworld', 'PalletTown', TRAINER_SCRIPT.DEFAULT]);
    expect([hasFlag('BEAT_KOGA'), hasFlag('GOT_TM06'), hasFlag('BADGE_5'), getMapScript('FuchsiaGym'), joyIgnore()])
      .toEqual([false, false, false, TRAINER_SCRIPT.DEFAULT, 'none']);
    expect(getTextHandler('FuchsiaGym', 1)!({ hasFlag, bag: host.bag, ownedCount: 1, facing: 'up',
      step: { x: 4, y: 4 }, party: host.playerParty }).some(command => command.type === 'startBattle')).toBe(true);
  });

  it('passes BADGE_5 as the fifth trainer-card badge through the main menu', async () => {
    setFlag('BADGE_5');
    const card = (host as typeof host & { trainerCard: { show: (...args: unknown[]) => Promise<void> } }).trainerCard;
    const show = vi.spyOn(card, 'show').mockResolvedValue();
    setBattleAndStartSavedMenuItem(3);
    await world('FuchsiaGym', 4, 16, []);
    host.openStartMenu();
    for (let i = 0; i < 23; i++) tick();
    tick(['a']); await Promise.resolve();
    expect(host.state).toBe('trainer_card');
    expect(show).toHaveBeenCalledOnce();
    expect(show.mock.calls[0]?.[3]).toEqual([false, false, false, false, true, false, false, false]);
  });

  it.each([false, true])('the guide and both statues print their text through the main loop (BEAT_KOGA/BADGE_5 %s)', async beaten => {
    if (beaten) { setFlag('BEAT_KOGA'); setFlag('BADGE_5'); }
    const prints = vi.spyOn(TextBox.prototype, 'print');
    const press = async (x: number, y: number, program: string) => {
      await world('FuchsiaGym', x, y, [mon()]);
      host.overworldDeps().npcs.filter(npc => npc.data.trainerClass).forEach(npc => { npc.data.sightRange = 0; });
      host.player.direction = 'up';
      prints.mockClear();
      input.setKey('a', false); input.updateInput(); input.readJoypad();
      until(() => printed(prints).includes(program), () => ['a'], 180);
      expect(printed(prints), `A at ${x},${y}`).toContain(program);
      return prints.mock.calls.find(call => (call[0] as { program: string }).program === program)?.[1] as { bindings?: Record<string, string> };
    };
    await press(7, 16, beaten ? 'FuchsiaGymGymGuideText.BeatKogaText' : 'FuchsiaGymGymGuideText.ChampInMakingText');
    for (const x of [3, 6]) {
      const call = await press(x, 16, beaten ? 'GymStatueText2' : 'GymStatueText1');
      expect(call.bindings).toMatchObject({ gymCityName: 'FUCHSIA CITY', gymLeaderName: 'KOGA' });
    }
  });

});
