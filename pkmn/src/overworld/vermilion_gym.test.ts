import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Direction, MapData } from '../core';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, until } from '../test/main_battle_rig';
import * as audio from '../audio';
import * as input from '../input';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from '../events';
import { getTrainerClass } from '../battle';
import { getTextHandler } from '../story/text_handlers';
import type { TextHandlerContext } from '../story/text_handlers';
import { getHiddenEventScript, interactionDisplay } from '../story/hidden_events';
import { Bag } from '../items';
import { getMapPalette } from '../renderer/palettes';
import { warpSpawnState } from '../pikachu/pikachu_spawn';
import { TRAINER_MAPS, TRAINER_SCRIPT } from './map_trainers';
import { VermilionGymDoorRedraw } from './vermilion_gym_door';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const pulse = () => (frameNow() % 8 < 4 ? ['a' as const] : []);
const names = (flow: { type: string; program?: string }[]) => flow.map(c => c.type === 'printText' ? c.program : c.type);
const ctx = (flags: string[] = []): TextHandlerContext => ({ hasFlag: f => flags.includes(f), bag: new Bag(),
  ownedCount: 0, facing: 'up', step: { x: 3, y: 12 }, party: [] });

beforeAll(() => loadMainBattleRig());
beforeEach(() => { resetMainBattleRig(); setMapScript('VermilionGym', TRAINER_SCRIPT.DEFAULT); });
afterEach(() => {
  host.reset();
  for (const flag of ['BADGE_3', 'EVENT_2ND_LOCK_OPENED']) clearFlag(flag);
  vi.restoreAllMocks();
});

async function stand(x: number, y: number, direction: Direction = 'up', fighter?: ReturnType<typeof mon>): Promise<void> {
  if (fighter) host.playerParty.push(fighter);
  await host.handleWarpLoad('VermilionGym', 0, { x, y });
  await host.finishFade();
  host.state = 'overworld';
  host.ow.justWarped = false;
  host.ow.doorExitStep = false;
  host.player.direction = direction;
}

function settleEntryDoor(): void {
  until(() => !host.ow.curMapLoaded2 && host.state !== 'gym_door_redraw', () => [], 60);
}

describe('Vermilion Gym extracted map and story', () => {
  it('has the ROM room, open source door block, exits, objects, cans, palette and trainer map script', () => {
    const gym = map('VermilionGym');
    expect([gym.width, gym.height, gym.tileset, gym.borderBlock]).toEqual([5, 9, 'GYM', 3]);
    expect(gym.blocks[2 * gym.width + 2]).toBe(0x05);
    expect(gym.warps).toEqual([4, 5].map(x => ({ x, y: 17, destMap: 'VermilionCity', destWarpId: 3 })));
    expect(map('VermilionCity').warps[3]).toEqual({ x: 12, y: 19, destMap: 'VermilionGym', destWarpId: 0 });
    expect(gym.npcs.map(n => [n.id, n.sprite, n.x, n.y, n.direction])).toEqual([
      ['lt_surge', 'rocker', 5, 1, 'down'], ['gentleman', 'gentleman', 9, 6, 'left'],
      ['super_nerd', 'super_nerd', 3, 8, 'left'], ['sailor', 'sailor', 0, 10, 'right'],
      ['gym_guide', 'gym_guide', 4, 14, 'down'],
    ]);
    expect(gym.npcs[0].trainerClass).toBeUndefined();
    expect(gym.npcs.slice(1, 4).map(n => [n.trainerClass, n.trainerParty, n.sightRange])).toEqual([
      ['GENTLEMAN', 2, 3], ['ROCKER', 0, 2], ['SAILOR', 7, 3],
    ]);
    expect(gym.hiddenEvents?.slice(0, 3)).toEqual([
      { x: 3, y: 14, scriptId: 'VERMILION_GYM_STATUES', facing: 'up' },
      { x: 6, y: 14, scriptId: 'VERMILION_GYM_STATUES', facing: 'up' },
      { x: 6, y: 1, scriptId: 'PRINT_TRASH_TEXT' },
    ]);
    const cans = gym.hiddenEvents?.slice(3) ?? [];
    expect(cans).toHaveLength(15);
    expect(cans.map(e => [e.x, e.y, e.argument])).toEqual([
      [1, 7, 0], [1, 9, 1], [1, 11, 2], [3, 7, 3], [3, 9, 4], [3, 11, 5],
      [5, 7, 6], [5, 9, 7], [5, 11, 8], [7, 7, 9], [7, 9, 10], [7, 11, 11],
      [9, 7, 12], [9, 9, 13], [9, 11, 14],
    ]);
    expect(cans.every(e => e.scriptId === 'VERMILION_GYM_TRASH' && e.facing === undefined)).toBe(true);
    expect(TRAINER_MAPS.has('VermilionGym')).toBe(true);
    expect(getMapPalette('VermilionGym')).toBe('VERMILION');
    expect(warpSpawnState('VermilionCity', 'OVERWORLD', 'VermilionGym', 'GYM', 'up')).toBe(1);
  });

  it('selects the Guide and statue text with BADGE_3, and only the statues require facing up', () => {
    const guide = getTextHandler('VermilionGym', 5)!;
    expect(names(guide(ctx()))).toContain('VermilionGymGymGuideText.ChampInMakingText');
    expect(names(guide(ctx(['BADGE_3'])))).toContain('VermilionGymGymGuideText.BeatLTSurgeText');
    expect(names(guide(ctx(['BADGE_2'])))).toContain('VermilionGymGymGuideText.ChampInMakingText');
    const shelf = { tileset: 'GYM', tileTwoAbove: 0 };
    expect(interactionDisplay({ scriptId: 'VERMILION_GYM_STATUES' }, ctx(), shelf)).toContainEqual({
      type: 'printText', box: 'keep', program: 'GymStatueText1',
      bindings: { gymCityName: 'VERMILION CITY', gymLeaderName: 'LT.SURGE' },
    });
    expect(interactionDisplay({ scriptId: 'VERMILION_GYM_STATUES' }, ctx(['BADGE_3']), shelf)).toContainEqual({
      type: 'printText', box: 'keep', program: 'GymStatueText2',
      bindings: { gymCityName: 'VERMILION CITY', gymLeaderName: 'LT.SURGE' },
    });
    expect(map('VermilionGym').hiddenEvents?.filter(e => e.scriptId === 'VERMILION_GYM_STATUES')
      .every(e => e.facing === 'up')).toBe(true);
  });

  it('routes every puzzle can and the plain can to the cartridge trash text without facing gates', () => {
    for (let index = 0; index < 15; index++) {
      expect(getHiddenEventScript('VERMILION_GYM_TRASH', undefined, index)).toContainEqual({
        type: 'printText', program: 'VermilionGymTrashText',
      });
    }
    expect(getHiddenEventScript('PRINT_TRASH_TEXT')).toContainEqual({ type: 'printText', program: 'VermilionGymTrashText' });
    const events = map('VermilionGym').hiddenEvents ?? [];
    expect(events.filter(e => e.scriptId === 'VERMILION_GYM_TRASH' || e.scriptId === 'PRINT_TRASH_TEXT')
      .every(e => e.facing === undefined)).toBe(true);
  });

  it('finds every one of the fifteen puzzle cans from the left side', async () => {
    await stand(0, 0);
    const cans = host.gameMap.mapData!.hiddenEvents!.filter(e => e.scriptId === 'VERMILION_GYM_TRASH');
    for (const can of cans) {
      host.player.x = (can.x - 1) * 16;
      host.player.y = can.y * 16;
      host.player.direction = 'right';
      input.setKey('a', false); input.updateInput(); input.readJoypad();
      input.setKey('a', true); input.updateInput(); input.readJoypad();
      expect(host.player.checkInteraction(host.gameMap, host.overworldDeps().npcs, hasFlag), `${can.x},${can.y}`)
        .toEqual({ scriptId: 'VERMILION_GYM_TRASH', argument: can.argument });
    }
    const plain = host.gameMap.mapData!.hiddenEvents!.find(e => e.scriptId === 'PRINT_TRASH_TEXT')!;
    host.player.x = (plain.x - 1) * 16; host.player.y = plain.y * 16; host.player.direction = 'right';
    input.setKey('a', false); input.updateInput(); input.readJoypad();
    input.setKey('a', true); input.updateInput(); input.readJoypad();
    expect(host.player.checkInteraction(host.gameMap, host.overworldDeps().npcs, hasFlag)).toEqual({ scriptId: 'PRINT_TRASH_TEXT' });
  });
});

describe('Vermilion Gym warps and Continue', () => {
  it('arrives from the city with Pikachu and Gym music, and both Gym exits return to (12,19)', async () => {
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    host.playerParty.push(mon());
    await host.handleWarpLoad('VermilionCity', 0, { x: 9, y: 14 });
    await host.finishFade(); host.state = 'overworld';
    host.player.direction = 'up';
    await host.handleWarpLoad('VermilionGym', 0);
    await host.finishFade(); host.state = 'overworld';
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.player.direction,
      host.pikachuFollower.visible, getMapPalette('VermilionGym')]).toEqual(['VermilionGym', 4, 17, 'up', true, 'VERMILION']);
    until(() => music.mock.calls.some(call => call[0] === 'gym'), () => [], 300);
    for (const exitWarp of [0, 1]) {
      await host.handleWarpLoad('VermilionCity', 3);
      await host.finishFade(); host.state = 'overworld';
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['VermilionCity', 12, 19]);
      if (exitWarp === 0) {
        await host.handleWarpLoad('VermilionGym', 1);
        await host.finishFade(); host.state = 'overworld';
      }
    }
  });

  it.each([4, 5])('leaves with a real DOWN press on the doormat at x=%i, and LEFT from the left one only walks', async x => {
    await stand(x, 17, 'up', mon());
    host.ow.standingOnWarp = true;
    settleEntryDoor();
    if (x === 4) {
      for (let frame = 0; frame < 40; frame++) tick(frame < 12 ? ['left'] : []);
      expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['VermilionGym', 3, 17]);
      until(() => host.player.mapStepX === 4, () => ['right'], 60);
    }
    for (let frame = 0; frame < 400 && host.gameMap.mapData?.name !== 'VermilionCity'; frame++) {
      tick(['down']);
      await new Promise(resolve => setTimeout(resolve, 1)); // the map load is asynchronous
    }
    expect(host.gameMap.mapData?.name).toBe('VermilionCity');
  });

  it('pressing A on Lt. Surge, reachable only by debug warp until checkpoint-05, does nothing', async () => {
    await stand(5, 2, 'up');
    settleEntryDoor();
    for (let frame = 0; frame < 200; frame++) {
      tick(pulse());
      expect(host.state).toBe('overworld');
    }
  });

  it('closes the open source block on the first map pass after Continue', async () => {
    const previousStorage = globalThis.localStorage;
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); }, removeItem: (key: string) => store.delete(key) });
    try {
      await stand(4, 17);
      host.writeSave();
      host.reset();
      await host.loadSavedGame();
      expect([host.gameMap.mapData?.name, host.gameMap.getBlock(2, 2), host.ow.curMapLoaded2]).toEqual(['VermilionGym', 0x05, true]);
      settleEntryDoor();
      expect([host.gameMap.getBlock(2, 2), host.ow.curMapLoaded2]).toEqual([0x24, false]);
    } finally { vi.stubGlobal('localStorage', previousStorage); }
  });
});

describe('Vermilion Gym door redraw', () => {
  it('closes the open source block on the entrance pass without drawing below the screen', async () => {
    const source = map('VermilionGym');
    await stand(4, 17);
    expect(host.gameMap.getBlock(2, 2)).toBe(0x05);
    until(() => !host.ow.curMapLoaded2, () => [], 20);
    expect([host.state, host.gameMap.getBlock(2, 2), host.ow.curMapLoaded2]).toEqual(['overworld', 0x24, false]);
    expect(host.gameMap.mapData?.blocks[12]).toBe(source.blocks[12]);
  });

  it('does no redraw at y=10, and at y=9 spends five palette frames then copies nine two-row bands', async () => {
    await stand(4, 10);
    const offscreen = new VermilionGymDoorRedraw(host.gameMap, host.player, false);
    expect([offscreen.done, offscreen.framesElapsed, offscreen.copiedRows]).toEqual([true, 0, 0]);

    await stand(4, 9);
    const visible = new VermilionGymDoorRedraw(host.gameMap, host.player, false);
    const rows = [] as number[];
    for (let frame = 1; frame <= 14; frame++) {
      const done = visible.tick();
      rows.push(visible.copiedRows);
      expect(done).toBe(frame === 14);
    }
    expect(rows).toEqual([0, 0, 0, 0, 0, 2, 4, 6, 8, 10, 12, 14, 16, 18]);
    expect(visible.framesElapsed).toBe(14);
  });

  it('keeps the closed block impassable from the Gym side', async () => {
    await stand(4, 6, 'up');
    settleEntryDoor();
    for (let frame = 0; frame < 100; frame++) tick(['up']);
    expect(host.gameMap.getBlock(2, 2)).toBe(0x24);
    expect(host.player.mapStepY).toBe(5);
  });

  it('uses the open event branch and plays GO_INSIDE without mutating cached map JSON', async () => {
    await stand(4, 6);
    const original = [...host.gameMap.mapData!.blocks];
    const sound = vi.spyOn(audio, 'playSFX');
    setFlag('EVENT_2ND_LOCK_OPENED');
    const redraw = new VermilionGymDoorRedraw(host.gameMap, host.player, true);
    for (let i = 0; i < 14; i++) redraw.tick();
    expect(host.gameMap.getBlock(2, 2)).toBe(0x05);
    expect(host.gameMap.mapData!.blocks).toEqual(original);
    expect(sound.mock.calls.map(c => c[0])).toContain('go_inside');
  });

  it('does not read the joypad during the full main.ts redraw, then resumes the waiting pass', async () => {
    await host.handleWarpLoad('VermilionGym', 0, { x: 4, y: 17 });
    await host.finishFade();
    host.state = 'overworld';
    host.ow.doorExitStep = false;
    const read = vi.spyOn(input, 'readJoypad');
    const sync = vi.spyOn(input, 'syncJoypadRead');
    tick();
    expect(host.state).toBe('overworld'); // off-screen entry branch is immediate
    await stand(4, 6);
    read.mockClear(); sync.mockClear();
    tick();
    expect(host.state).toBe('gym_door_redraw');
    for (let frame = 0; frame < 13; frame++) {
      tick();
      expect(host.state).toBe('gym_door_redraw');
      expect([read, sync].map(spy => spy.mock.calls.length)).toEqual([0, 0]);
    }
    tick();
    expect(host.state).not.toBe('gym_door_redraw');
    expect(read).toHaveBeenCalledTimes(1);
  });
});

describe('Vermilion Gym trainer headers and battles', () => {
  const trainers = [
    { id: 'gentleman', cls: 'GENTLEMAN', party: 2, sight: 3, at: [6, 6] as const,
      oneMore: [5, 6] as const, partyNo: 3, end: 'VermilionGymGentlemanEndBattleText',
      after: "The door won't\nopen?\fLT.SURGE always\nwas cautious!" },
    { id: 'super_nerd', cls: 'ROCKER', party: 0, sight: 2, at: [1, 8] as const,
      oneMore: [0, 8] as const, partyNo: 1, end: 'VermilionGymSuperNerdEndBattleText',
      after: "OK, I'll talk!\fLT.SURGE said he\nhid door switches\ninside something!" },
    { id: 'sailor', cls: 'SAILOR', party: 7, sight: 3, at: [3, 10] as const,
      oneMore: [5, 10] as const, partyNo: 8, end: 'VermilionGymSailorEndBattleText',
      after: 'LT.SURGE set up\ndouble locks!\nHere\'s a hint!\fWhen you open the\n1st lock, the 2nd\nlock is right\nnext to it!' },
  ] as const;

  it('rearms both EnterMap callbacks after a trainer battle, producing two visible door passes', async () => {
    await stand(6, 6, 'up', mon(25, 100));
    settleEntryDoor();
    until(() => host.state === 'battle', pulse, 5000);
    until(() => host.state !== 'battle', pulse, 16000);
    until(() => host.state === 'gym_door_redraw', pulse, 8000);
    let redraws = 1;
    until(() => host.state !== 'gym_door_redraw', () => [], 30);
    expect(host.ow.curMapLoaded1).toBe(true);
    expect(host.ow.curMapLoaded2).toBe(true);
    until(() => host.state === 'gym_door_redraw', () => [], 20);
    redraws++;
    expect(redraws).toBe(2);
  });

  it.each(trainers)('$id spots at its header range, not one step farther, and wins with its ROM party', async trainer => {
    await stand(trainer.oneMore[0], trainer.oneMore[1], 'up');
    host.overworldDeps().npcs.find(npc => npc.data.id === trainer.id)!.data.defeated = false;
    settleEntryDoor();
    for (let i = 0; i < 10; i++) tick();
    expect(host.state).not.toBe('battle');
    expect(host.ow.engagedNpc?.data.id).not.toBe(trainer.id);

    await stand(trainer.at[0], trainer.at[1], 'up', mon(25, 100));
    host.overworldDeps().npcs.find(npc => npc.data.id === trainer.id)!.data.defeated = false;
    settleEntryDoor();
    until(() => host.state === 'battle', pulse, 5000);
    const session = host.session!;
    expect(host.ow.engagedNpc?.data.id).toBe(trainer.id);
    expect(host.session!.state.wCurOpponent).toBe(getTrainerClass(trainer.cls)!.id + 200);
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(trainer.partyNo);
    until(() => host.state !== 'battle', pulse, 16000);
    until(() => host.state === 'overworld' && !host.ow.seenByTrainer && getMapScript('VermilionGym') === TRAINER_SCRIPT.DEFAULT,
      pulse, 8000);
    expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    const npc = host.overworldDeps().npcs.find(candidate => candidate.data.id === trainer.id)!;
    expect(npc.data.endBattleTextLabels?.win).toBe(trainer.end);
    expect(npc.data.defeated).toBe(true);
    expect(npc.data.afterBattleText).toBe(trainer.after);
    const saved = globalThis.localStorage;
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); }, removeItem: (key: string) => store.delete(key) });
    try {
      host.writeSave();
      host.reset();
      await host.loadSavedGame();
      expect(host.overworldDeps().npcs.find(npc => npc.data.id === trainer.id)?.data.defeated).toBe(true);
    } finally { vi.stubGlobal('localStorage', saved); }
  });

});
