import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core';
import * as audio from '../audio';
import * as input from '../input';
import { clearFlag, hasFlag, getMapScript, setFlag, setMapScript } from '../events';
import { getTrainerClass } from '../battle';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { getActiveScript } from '../script/script_controller';
import { joyIgnore } from '../input/joy_ignore';
import { loadFieldMoveData } from '../menus/field_move_data';
import { loadCutData } from './cut';
import { setBattleAndStartSavedMenuItem } from '../list_state';
import { TextBox } from '../text';
import { MapDialogue } from '../text/map_dialogue';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { getTextHandler } from '../story/text_handlers';
import { warpSpawnState } from '../pikachu/pikachu_spawn';
import { TRAINER_MAPS, TRAINER_SCRIPT } from './map_trainers';
import { loadMainBattleRig, resetMainBattleRig, frameNow, host, mon, tick, until, world } from '../test/main_battle_rig';
import { step, reachable } from '../test/route7_route8_test_helpers';
import { musicIdentity } from '../audio/sound_ids';

const saveStore = vi.hoisted(() => {
  const values = new Map<string, string>();
  const storage = { getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); }, clear: () => values.clear() };
  Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: storage });
  return storage;
});
const defeatedTrainers = (host as typeof host & { defeatedTrainers: Set<string> }).defeatedTrainers;
const clearTrainerData = () => {
  for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = false;
};

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const pulseA = () => frameNow() % 4 === 0 ? ['a' as const] : [];
const printed = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.map(call => (call[0] as { program: string }).program);
const settledGym = () => host.state === 'overworld' && !getActiveScript()
  && getMapScript('CeladonGym') === TRAINER_SCRIPT.DEFAULT && joyIgnore() === 'none';

beforeAll(async () => { await loadMainBattleRig(); await loadFieldMoveData(); await loadCutData(); });
beforeEach(() => { vi.stubGlobal('localStorage', saveStore); saveStore.clear(); defeatedTrainers.clear(); resetMainBattleRig(); clearTrainerData();
  for (const flag of ['BEAT_ERIKA', 'GOT_TM21', 'BADGE_2', 'BADGE_4']) clearFlag(flag);
  setMapScript('CeladonGym', TRAINER_SCRIPT.DEFAULT); });
afterEach(() => { clearTrainerData(); host.reset(); for (const flag of ['BEAT_ERIKA', 'GOT_TM21', 'BADGE_2', 'BADGE_4']) clearFlag(flag);
  defeatedTrainers.clear(); setMapScript('CeladonGym', TRAINER_SCRIPT.DEFAULT); vi.restoreAllMocks(); });

async function faceErika(fighter = mon(25, 100)): Promise<void> {
  await world('CeladonGym', 4, 4, [fighter]);
  host.player.direction = 'up';
  input.setKey('a', false); input.updateInput(); input.readJoypad();
  until(() => host.state === 'script', () => ['a'], 180);
  tick([]);
  until(() => host.state === 'battle', pulseA, 3000);
}

async function pressErikaAgain(): Promise<void> {
  host.player.direction = 'up';
  input.setKey('a', false); input.updateInput(); input.readJoypad();
  until(() => host.state === 'script', () => ['a'], 180);
  tick([]);
  until(() => !getActiveScript() && host.state === 'overworld', pulseA, 4000);
}

async function finishErika(): Promise<boolean> {
  until(() => host.state !== 'battle', pulseA, 18000);
  let itemSoundActive = false;
  until(settledGym, () => { itemSoundActive ||= audio.isSfxPlaying('get_item1'); return pulseA(); }, 9000);
  expect(settledGym()).toBe(true);
  return itemSoundActive;
}

async function cutThroughFieldMenu(): Promise<void> {
  setFlag('BADGE_2');
  setBattleAndStartSavedMenuItem(1);
  const rig = host as typeof host & { openStartMenu(): void };
  rig.openStartMenu();
  for (let i = 0; i < 23; i++) tick();
  tick(['a']);
  for (let i = 0; i < 24; i++) tick();
  expect(host.state).toBe('party_menu');
  tick(['a']);
  for (let i = 0; i < 3; i++) tick();
  for (let i = 0; i < 2; i++) tick();
  tick(['a']);
  expect(host.state).toBe('cut');
  let cutSoundActive = false;
  for (let i = 0; i < 1000 && host.state !== 'overworld'; i++) {
    cutSoundActive ||= audio.isSfxPlaying('cut');
    tick(pulseA());
  }
  expect(host.state).toBe('overworld');
  expect(cutSoundActive).toBe(true);
}

describe('D3 checkpoint-06 Celadon Gym map and field', () => {
  it('pins which Gym trees block the walking route to Erika', async () => {
    const cuts = [[2, 4, 0x3c, 0x35], [7, 5, 0x3d, 0x36], [5, 7, 0x3f, 0x35]] as const;
    const reachableAfter = (mask: number) => {
      for (const [index, [x, y, , to]] of cuts.entries()) {
        if (mask & (1 << index)) host.gameMap.replaceBlock(Math.floor(x / 2), Math.floor(y / 2), to);
      }
      return reachable([4, 16], [4, 4]);
    };
    for (let mask = 0; mask < 8; mask++) {
      await world('CeladonGym', 4, 16, []);
      expect(reachableAfter(mask), `cut mask ${mask.toString(2).padStart(3, '0')}`).toBe(mask !== 0);
    }
  });

  it('opens from Celadon City, returns through either Gym warp, and uses the town palette and Gym song', async () => {
    expect(TRAINER_MAPS.has('CeladonGym')).toBe(true);
    expect(getMapPalette('CeladonGym')).toBe('CELADON');
    expect(getMapMusic('CeladonGym')).toBe('gym');
    expect(warpSpawnState('CeladonCity', 'OVERWORLD', 'CeladonGym', 'GYM', 'up')).toBe(1);
    expect(warpSpawnState('CeladonGym', 'GYM', 'CeladonCity', 'OVERWORLD', 'up')).toBe(3);
    expect(map('CeladonCity').warps.find(warp => warp.x === 12 && warp.y === 27)).toMatchObject({
      destMap: 'CeladonGym', destWarpId: 0,
    });
    const requestedMusic = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    await world('CeladonCity', 12, 28, [mon()]);
    await step('up');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeladonGym', 4, 17]);
    expect([host.pikachuFollower.visible, host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY]).toEqual([true, 5, 17]);
    expect(requestedMusic.mock.calls.map(call => call[0])).toContain('gym');
    for (const x of [4, 5]) {
      await host.handleWarpLoad('CeladonGym', x - 4); await host.finishFade(); host.state = 'overworld';
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeladonGym', x, 17]);
      await step('down');
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY], `exit from ${x},17`)
        .toEqual(['CeladonCity', 12, 28]);
      expect(host.pikachuFollower.visible).toBe(true);
    }
  });

  it('cuts all three GYM $50 trees from the field menu, plays CUT, opens the path and regrows on reload', async () => {
    const swaps = JSON.parse(readFileSync('data/cut_tree_blocks.json', 'utf8')) as { swaps: { from: number; to: number }[] };
    for (const [x, y, from, to] of [[2, 4, 0x3c, 0x35], [7, 5, 0x3d, 0x36], [5, 7, 0x3f, 0x35]] as const) {
      resetMainBattleRig();
      for (const flag of ['BEAT_ERIKA', 'GOT_TM21', 'BADGE_2', 'BADGE_4']) clearFlag(flag);
      const requested = vi.spyOn(audio, 'playSFX');
      const cutter = mon(25, 100); cutter.moves = [{ id: 'CUT', pp: 15, maxPp: 15 }];
      await world('CeladonGym', x, y - 1, [cutter]);
      host.player.direction = 'down';
      const facing = host.player.getFacingTile();
      expect(host.gameMap.getTileAt(facing.tx, facing.ty + 1), `tree ${x},${y}`).toBe(0x50);
      const bx = Math.floor(x / 2), by = Math.floor(y / 2);
      expect(host.gameMap.getBlock(bx, by)).toBe(from);
      expect(swaps.swaps).toContainEqual({ from, to });
      await cutThroughFieldMenu();
      expect(host.gameMap.getBlock(bx, by)).toBe(to);
      expect(host.gameMap.isWalkable(2 * x, 2 * y)).toBe(true);
      expect(reachable([4, 16], [4, 4]), `Erika route after cutting ${x},${y}`).toBe(true);
      expect(requested.mock.calls.map(call => call[0])).toContain('cut');
      await host.handleWarpLoad('CeladonGym', 0, { x, y: y - 1 }); await host.finishFade(); host.state = 'overworld';
      expect(host.gameMap.getBlock(bx, by)).toBe(from);
      expect(reachable([4, 16], [4, 4]), `Erika route after regrowing ${x},${y}`).toBe(false);
    }
  });

  it('the city Gym door becomes reachable after its southern tree is cut with CUT', async () => {
    const cutter = mon(25, 100); cutter.moves = [{ id: 'CUT', pp: 15, maxPp: 15 }];
    await world('CeladonCity', 35, 33, [cutter]);
    expect(reachable([41, 10], [12, 28])).toBe(false);
    host.player.direction = 'up';
    await cutThroughFieldMenu();
    expect(reachable([35, 33], [12, 28])).toBe(true);
  });

  it('walks by held input from the cut city tree to the Gym door and in', async () => {
    const cutter = mon(25, 100); cutter.moves = [{ id: 'CUT', pp: 15, maxPp: 15 }];
    await world('CeladonCity', 35, 33, [cutter]);
    host.player.direction = 'up';
    await cutThroughFieldMenu();
    // Shortest route by the same rules as reachable(), then walked one held step at a time.
    const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
    const from = new Map<string, [string, 'up' | 'down' | 'left' | 'right']>();
    const queue: [number, number][] = [[35, 33]];
    // reachable() ignores people: the Gramps at (11,28) stands beside the door, as on the cartridge.
    const people = new Set((host.gameMap.mapData?.npcs ?? []).map(npc => `${npc.x},${npc.y}`));
    const dirs = [[0, -1, 'up'], [0, 1, 'down'], [-1, 0, 'left'], [1, 0, 'right']] as const;
    for (let i = 0; i < queue.length && !from.has('12,28'); i++) {
      const [x, y] = queue[i]!;
      for (const [dx, dy, dir] of dirs) {
        const nx = x + dx, ny = y + dy, next = `${nx},${ny}`;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height || from.has(next) || next === '35,33') continue;
        if (people.has(next) || !reachable([x, y], [nx, ny]) || host.gameMap.getWarpAt(2 * nx, 2 * ny)) continue;
        from.set(next, [`${x},${y}`, dir]); queue.push([nx, ny]);
      }
    }
    const path: ('up' | 'down' | 'left' | 'right')[] = [];
    for (let k = '12,28'; k !== '35,33';) { const [prev, dir] = from.get(k)!; path.unshift(dir); k = prev; }
    for (const dir of path) await step(dir);
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['CeladonCity', 12, 28]);
    await step('up');
    expect(host.gameMap.mapData?.name).toBe('CeladonGym');
  });
});

describe('Celadon Gym standard trainers', () => {
  const trainers = [
    { id: 'cooltrainer_f1', cls: 'LASS', party: 16, partyNo: 17, sight: 2, at: [4, 11] as const,
      oneMore: [5, 11] as const, front: [3, 11] as const, playerFacing: 'left' as const,
      after: "Bleaah!\nI hope ERIKA\nwipes you out!" },
    { id: 'beauty1', cls: 'BEAUTY', party: 0, partyNo: 1, sight: 2, at: [5, 10] as const,
      oneMore: [4, 10] as const, front: [6, 10] as const, playerFacing: 'right' as const,
      after: 'Grass-type POK\u00e9MON\nare tough against\nthe water-type!\fThey also have an\nedge on rock and\nground POK\u00e9MON!' },
    { id: 'cooltrainer_f2', cls: 'JR_TRAINER_F', party: 10, partyNo: 11, sight: 4, effectiveSight: 3, at: [9, 8] as const,
      oneMore: [9, 10] as const, headerEdge: [9, 9] as const, front: [9, 6] as const, playerFacing: 'up' as const,
      after: "Oh, you weren't\npeeping? We get a\nlot of gawkers!" },
    { id: 'beauty2', cls: 'BEAUTY', party: 1, partyNo: 2, sight: 4, effectiveSight: 3, at: [1, 8] as const,
      oneMore: [1, 10] as const, headerEdge: [1, 9] as const, front: [1, 6] as const, playerFacing: 'up' as const,
      after: 'We only use grass-\ntype POK\u00e9MON at\nour GYM!\fWe also use them\nfor making flower\narrangements!' },
    { id: 'cooltrainer_f3', cls: 'LASS', party: 17, partyNo: 18, sight: 2, at: [6, 5] as const,
      oneMore: [6, 6] as const, front: [6, 4] as const, playerFacing: 'up' as const,
      after: 'Our LEADER, ERIKA,\nmight be quiet,\nbut she\'s also\nvery skilled!' },
    { id: 'beauty3', cls: 'BEAUTY', party: 2, partyNo: 3, sight: 2, at: [3, 5] as const,
      oneMore: [3, 6] as const, front: [3, 4] as const, playerFacing: 'up' as const,
      after: 'I have a blind\ndate coming up.\nI have to learn\nto be polite.' },
    { id: 'cooltrainer_f4', cls: 'COOLTRAINER_F', party: 0, partyNo: 1, sight: 3, at: [5, 6] as const,
      oneMore: [5, 7] as const, front: [5, 4] as const, playerFacing: 'up' as const,
      after: "I didn't bring my\nbest POK\u00e9MON!\fWait 'til next\ntime!" },
  ] as const;

  it.each(trainers)('$id uses its sight range, class and party, and remains beaten after reload', async trainer => {
    const dialogue = vi.spyOn(MapDialogue.prototype, 'show');
    const isolate = () => {
      for (const npc of host.overworldDeps().npcs) {
        if (npc.data.trainerClass) npc.data.defeated = npc.data.id !== trainer.id;
      }
    };
    const beyond = async (position: readonly [number, number]) => {
      await world('CeladonGym', position[0], position[1], []);
      isolate();
      for (let i = 0; i < 12; i++) tick();
      expect(host.state).not.toBe('battle');
      expect(host.ow.engagedNpc?.data.id).not.toBe(trainer.id);
    };
    await beyond(trainer.oneMore);
    if ('headerEdge' in trainer) {
      // Both sight-4 sprites land at screen Y=$fc when the player is four steps below.
      // TrainerEngage computes 192 pixels with CalcDifference, outside the 64-pixel header.
      resetMainBattleRig(); await beyond(trainer.headerEdge);
    }

    resetMainBattleRig();
    const fighter = mon(6, 100); fighter.moves = [{ id: 'FLAMETHROWER', pp: 15, maxPp: 15 }];
    await world('CeladonGym', trainer.at[0], trainer.at[1], [fighter]);
    isolate();
    until(() => host.state === 'battle', pulseA, 5000);
    const npc = host.overworldDeps().npcs.find(candidate => candidate.data.id === trainer.id)!;
    const session = host.session!;
    expect(host.ow.engagedNpc?.data.id).toBe(trainer.id);
    expect(npc.data.sightRange).toBe(trainer.sight);
    expect(Math.abs(trainer.at[0] - npc.data.x) + Math.abs(trainer.at[1] - npc.data.y))
      .toBe('effectiveSight' in trainer ? trainer.effectiveSight : trainer.sight);
    expect(session.state.wCurOpponent).toBe(getTrainerClass(trainer.cls)!.id + 200);
    expect(session.state.mem[W_TRAINER_NO]).toBe(trainer.partyNo);
    until(() => host.state !== 'battle', pulseA, 18000);
    until(() => host.state === 'overworld' && !getActiveScript() && !host.ow.seenByTrainer, pulseA, 8000);
    expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    expect(npc.data.defeated).toBe(true);
    expect(npc.data.afterBattleText).toBe(trainer.after);

    for (const candidate of host.overworldDeps().npcs) {
      if (candidate.data.trainerClass && candidate.data.id !== trainer.id) candidate.data.defeated = false;
    }
    dialogue.mockClear();
    host.writeSave(); host.reset(); await host.loadSavedGame();
    const restored = host.overworldDeps().npcs.find(candidate => candidate.data.id === trainer.id)!;
    expect(restored.data.defeated).toBe(true);
    await world('CeladonGym', trainer.front[0], trainer.front[1], []);
    host.player.direction = trainer.playerFacing;
    const shown = vi.spyOn((host as typeof host & { textBox: TextBox }).textBox, 'show');
    until(() => shown.mock.calls.length > 0, pulseA, 600);
    expect(shown.mock.calls[shown.mock.calls.length - 1]?.[0]).toBe(trainer.after);
  });

  it('starts the last trainer through TalkToTrainer, passes the class and party to main battle, then persists his defeat', async () => {
    const dialogue = vi.spyOn(MapDialogue.prototype, 'show');
    await world('CeladonGym', 5, 4, [mon(25, 100)]);
    clearTrainerData();
    host.player.direction = 'up';
    input.setKey('a', false); input.updateInput(); input.readJoypad();
    until(() => host.state === 'battle', pulseA, 4000);
    const session = host.session!;
    expect(session.state.wCurOpponent).toBe(getTrainerClass('COOLTRAINER_F')!.id + 200);
    expect(session.state.mem[W_TRAINER_NO]).toBe(1);
    expect(session.state.mem[0xd05b]).toBe(0);
    until(() => host.state !== 'battle', pulseA, 18000);
    until(() => host.state === 'overworld' && !getActiveScript(), pulseA, 6000);
    expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'cooltrainer_f4')?.data.afterBattleText)
      .toBe("I didn't bring my\nbest POK\u00e9MON!\fWait 'til next\ntime!");
    expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'cooltrainer_f4')?.data.defeated).toBe(true);
    dialogue.mockClear();
    host.writeSave(); host.reset(); await host.loadSavedGame();
    expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'cooltrainer_f4')?.data.defeated).toBe(true);
    host.player.direction = 'up';
    until(() => dialogue.mock.calls.length > 0, () => ['a'], 120);
    expect(dialogue.mock.calls[dialogue.mock.calls.length - 1]?.[0]).toBe(host.overworldDeps().npcs.find(npc => npc.data.id === 'cooltrainer_f4')?.data.afterBattleText);
  });
});

describe('Erika battle and Rainbow Badge reward', () => {
  const INFO = 'CeladonGymRainbowBadgeInfoText';
  const TM_TEXT = 'CeladonGymReceivedTM21Text';
  const NO_ROOM = 'CeladonGymTM21NoRoomText';
  const ADVICE = 'CeladonGymErikaPostBattleAdviceText';

  it('wins through main: gym-leader battle and victory music, reward text, item sound and all seven trainer flags', async () => {
    const prints = vi.spyOn(TextBox.prototype, 'print');
    const music = vi.spyOn(audio, 'playMusic');
    const battleMusic = vi.spyOn(audio, 'playBattleMusic');
    const victoryMusic = vi.spyOn(audio.getBattleAudioEngines().banks, 'playMusic');
    const sound = vi.spyOn(audio, 'playSFX');
    await faceErika();
    const session = host.session!;
    expect(session.state.wCurOpponent).toBe(getTrainerClass('ERIKA')!.id + 200);
    expect(session.state.mem[W_TRAINER_NO]).toBe(1);
    expect(session.state.mem[0xd05b]).toBe(4);
    expect(music.mock.calls.map(call => call[0])).toContain('meetmaletrainer');
    prints.mockClear();
    const itemSoundActive = await finishErika();
    expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    expect(printed(prints)).toEqual([INFO, TM_TEXT]);
    expect(battleMusic).toHaveBeenCalledWith(expect.objectContaining({ gymLeaderNo: 4 }));
    expect(victoryMusic.mock.calls).toContainEqual([musicIdentity('defeatedgymleader')]);
    expect(sound.mock.calls.map(call => call[0])).toContain('get_item1');
    expect(itemSoundActive).toBe(true);
    expect([hasFlag('BEAT_ERIKA'), hasFlag('GOT_TM21'), hasFlag('BADGE_4'), host.bag.getCount('TM21')])
      .toEqual([true, true, true, 1]);
    expect(host.overworldDeps().npcs.slice(1).every(npc => npc.data.defeated)).toBe(true);
    expect(joyIgnore()).toBe('none');
  });

  it('full bag still gives the badge and all trainers; a retry gives TM21, then Erika gives advice', async () => {
    for (const id of (await import('../items')).getAllItemIds().slice(0, 20)) host.bag.add(id);
    expect(host.bag.items).toHaveLength(20);
    const prints = vi.spyOn(TextBox.prototype, 'print');
    await faceErika();
    prints.mockClear();
    await finishErika();
    expect(printed(prints)).toEqual([INFO, NO_ROOM]);
    expect([hasFlag('BEAT_ERIKA'), hasFlag('GOT_TM21'), hasFlag('BADGE_4'), host.bag.getCount('TM21')])
      .toEqual([true, false, true, 0]);
    expect(host.overworldDeps().npcs.slice(1).every(npc => npc.data.defeated)).toBe(true);

    host.bag.items.pop(); prints.mockClear();
    await pressErikaAgain();
    expect(printed(prints)).toEqual([INFO, TM_TEXT]);
    expect([hasFlag('BEAT_ERIKA'), hasFlag('GOT_TM21'), hasFlag('BADGE_4'), host.bag.getCount('TM21')])
      .toEqual([true, true, true, 1]);
    prints.mockClear(); await pressErikaAgain();
    expect(printed(prints)).toEqual([ADVICE]);
  });

  it('loss sets no Erika or badge flags and clears the map script; the challenge stays available', async () => {
    const weak = mon(25, 2); weak.currentHp = 1;
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    await host.handleWarpLoad('CeladonPokecenter', 0, { x: 3, y: 4 }); await host.finishFade(); host.state = 'overworld';
    host.overworldDeps().onPokecenterHeal?.();
    await faceErika(weak);
    until(() => host.state !== 'battle', pulseA, 18000);
    for (let i = 0; i < 9000 && (host.gameMap.mapData?.name !== 'CeladonCity' || host.state !== 'overworld'); i++) {
      tick(pulseA()); await Promise.resolve();
    }
    expect([host.gameMap.mapData?.name, host.state]).toEqual(['CeladonCity', 'overworld']);
    expect([hasFlag('BEAT_ERIKA'), hasFlag('GOT_TM21'), hasFlag('BADGE_4'), getMapScript('CeladonGym'), joyIgnore()])
      .toEqual([false, false, false, TRAINER_SCRIPT.DEFAULT, 'none']);
    expect(getTextHandler('CeladonGym', 1)!({ hasFlag, bag: host.bag, ownedCount: 1, facing: 'up',
      step: { x: 4, y: 4 }, party: host.playerParty }).map(command => command.type)).toContain('startBattle');
    host.playerParty.splice(0, host.playerParty.length);
    await faceErika(mon(25, 100));
    expect(host.session?.state.mem[0xd05b]).toBe(4);
    expect(hasFlag('BADGE_4')).toBe(false);
  });
});
