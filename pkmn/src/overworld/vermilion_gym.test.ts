import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Direction, MapData } from '../core';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, until } from '../test/main_battle_rig';
import * as audio from '../audio';
import * as input from '../input';
import { clearFlag, EVENT, getFirstLockTrashCanIndex, getMapScript, getSecondLockTrashCanPair, hasFlag,
  restoreSecondLockTrashCanPair, setFirstLockTrashCanIndex, setFlag, setMapScript } from '../events';
import { getActiveScript } from '../script/script_controller';
import { getTrainerClass } from '../battle';
import { getTextHandler } from '../story/text_handlers';
import type { TextHandlerContext } from '../story/text_handlers';
import { getHiddenEventScript, interactionDisplay } from '../story/hidden_events';
import { Bag } from '../items';
import { getAllItemIds } from '../items';
import { TextBox } from '../text';
import { getTextProgramData } from '../text/program_data';
import { getMapPalette } from '../renderer/palettes';
import { warpSpawnState } from '../pikachu/pikachu_spawn';
import { TRAINER_MAPS, TRAINER_SCRIPT } from './map_trainers';
import { VermilionGymDoorRedraw } from './vermilion_gym_door';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { runMapScript } from './overworld_controller';
import { joyIgnore, setJoyIgnore } from '../input/joy_ignore';
import { vermilionGymSurgeAfterBattle } from '../story/vermilion_gym';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const pulse = () => (frameNow() % 8 < 4 ? ['a' as const] : []);
const names = (flow: { type: string; program?: string }[]) => flow.map(c => c.type === 'printText' ? c.program : c.type);
const ctx = (flags: string[] = []): TextHandlerContext => ({ hasFlag: f => flags.includes(f), bag: new Bag(),
  ownedCount: 0, facing: 'up', step: { x: 3, y: 12 }, party: [] });

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig(); setMapScript('VermilionGym', TRAINER_SCRIPT.DEFAULT);
  clearFlag(EVENT.EVENT_1ST_LOCK_OPENED); clearFlag(EVENT.EVENT_2ND_LOCK_OPENED);
  setFirstLockTrashCanIndex(0); restoreSecondLockTrashCanPair([0, 0]);
});
afterEach(() => {
  host.reset();
  for (const flag of ['BADGE_3', EVENT.EVENT_1ST_LOCK_OPENED, EVENT.EVENT_2ND_LOCK_OPENED]) clearFlag(flag);
  setFirstLockTrashCanIndex(0);
  restoreSecondLockTrashCanPair([0, 0]);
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

function textProgram(): string | undefined {
  const command = getActiveScript()?.commands.find(command => command.type === 'printText' && command.program);
  return command?.type === 'printText' ? command.program : undefined;
}

async function pressCan(index: number): Promise<void> {
  const can = host.gameMap.mapData!.hiddenEvents!.find(event => event.scriptId === 'VERMILION_GYM_TRASH' && event.argument === index)!;
  host.player.x = (can.x - 1) * 16;
  host.player.y = can.y * 16;
  host.player.direction = 'right';
  input.setKey('a', false); input.updateInput(); input.readJoypad();
  until(() => host.state === 'script', () => ['a'], 120);
  tick([]);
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

  it('opens both locks from live A presses, then opens the door after the result text', async () => {
    await stand(0, 0, 'up', mon());
    settleEntryDoor();
    setFirstLockTrashCanIndex(0);
    const play = vi.spyOn(audio, 'playSFX');

    await pressCan(0);
    expect(hasFlag(EVENT.EVENT_1ST_LOCK_OPENED)).toBe(true);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'sound', name: 'switch', waitForCurrent: true });
    const pair = getSecondLockTrashCanPair();
    expect(pair.every(index => index === 0xff || (index >= 0 && index < 15))).toBe(true);
    until(() => host.state === 'overworld', pulse, 1600);

    const matchingCan = pair.find(index => index !== 0xff)!;
    let closingSuccessText = false;
    let textClosedFrame: number | undefined;
    const print = TextBox.prototype.print;
    vi.spyOn(TextBox.prototype, 'print').mockImplementation(function(this: TextBox, source, options) {
      if ('program' in source && source.program === 'VermilionGymTrashSuccessText3') closingSuccessText = true;
      return print.call(this, source, options);
    });
    const dismiss = TextBox.prototype.dismiss;
    vi.spyOn(TextBox.prototype, 'dismiss').mockImplementation(function(this: TextBox) {
      if (closingSuccessText) { textClosedFrame = frameNow(); closingSuccessText = false; }
      return dismiss.call(this);
    });
    await pressCan(matchingCan);
    expect(hasFlag(EVENT.EVENT_2ND_LOCK_OPENED)).toBe(true);
    expect(host.ow.curMapLoaded2).toBe(true);
    expect(textProgram()).toBe('VermilionGymTrashSuccessText3');
    expect(getActiveScript()?.commands).toContainEqual({ type: 'sound', name: 'go_inside', waitForCurrent: true });

    let redrawFrames = 0;
    for (let frame = 0; frame < 2400 && !(host.gameMap.getBlock(2, 2) === 0x05 && host.state === 'overworld'); frame++) {
      tick(pulse());
      if (host.state === 'gym_door_redraw') redrawFrames++;
    }
    expect([host.gameMap.getBlock(2, 2), host.state, redrawFrames]).toEqual([0x05, 'overworld', 14]);
    expect(textClosedFrame).toBeDefined();
    expect(frameNow() - textClosedFrame!).toBe(16);
    expect(play.mock.calls.filter(call => call[0] === 'go_inside')).toHaveLength(2);
  });

  it('saves the first-lock event and pair for Continue, defaults an old save, and clears a new game', async () => {
    const previousStorage = globalThis.localStorage;
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); }, removeItem: (key: string) => store.delete(key) });
    try {
      await stand(4, 12);
      setFlag(EVENT.EVENT_1ST_LOCK_OPENED);
      setFirstLockTrashCanIndex(10);
      restoreSecondLockTrashCanPair([3, 8]);
      host.writeSave();
      const saved = JSON.parse(store.get('p151-s')!) as { version: number; firstLockTrashCanIndex: number; secondLockTrashCanPair: number[] };
      expect([saved.version, saved.firstLockTrashCanIndex, saved.secondLockTrashCanPair]).toEqual([2, 10, [3, 8]]);

      host.reset();
      await host.loadSavedGame();
      expect([hasFlag(EVENT.EVENT_1ST_LOCK_OPENED), getFirstLockTrashCanIndex(), getSecondLockTrashCanPair()])
        .toEqual([true, 10, [3, 8]]);

      await host.handleWarpLoad('VermilionCity', 3);
      await host.finishFade(); host.state = 'overworld';
      await host.handleWarpLoad('VermilionGym', 0);
      await host.finishFade(); host.state = 'overworld';
      settleEntryDoor();
      expect([hasFlag(EVENT.EVENT_1ST_LOCK_OPENED), getSecondLockTrashCanPair()]).toEqual([true, [3, 8]]);
      await pressCan(8);
      until(() => host.gameMap.getBlock(2, 2) === 0x05 && !host.ow.curMapLoaded2
        && host.state === 'overworld' && !getActiveScript(), pulse, 1600);
      expect(hasFlag(EVENT.EVENT_2ND_LOCK_OPENED)).toBe(true);

      delete (saved as { secondLockTrashCanPair?: number[] }).secondLockTrashCanPair;
      store.set('p151-s', JSON.stringify(saved));
      host.reset();
      await host.loadSavedGame();
      expect([hasFlag(EVENT.EVENT_1ST_LOCK_OPENED), getSecondLockTrashCanPair()]).toEqual([true, [0, 0]]);

      await host.startNewGame();
      expect([hasFlag(EVENT.EVENT_1ST_LOCK_OPENED), getFirstLockTrashCanIndex(), getSecondLockTrashCanPair()])
        .toEqual([false, 0, [0, 0]]);
    } finally { vi.stubGlobal('localStorage', previousStorage); }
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

  it('Lt. Surge is no longer inert: his text starts gym-leader battle 3', async () => {
    const commands = getTextHandler('VermilionGym', 1)!(ctx());
    expect(commands).toContainEqual({
      type: 'startBattle', trainerClass: 'LT_SURGE', partyIndex: 0, gymLeaderNo: 3,
      endBattleLabels: { win: 'VermilionGymLTSurgeReceivedThunderBadgeText', lose: 'VermilionGymLTSurgeReceivedThunderBadgeText' },
    });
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

  it('does not redraw the door when a menu reloads the map (ReloadMapData sets no map-loaded bit)', async () => {
    await stand(4, 6);
    settleEntryDoor();
    const { trainerCard } = host as unknown as { trainerCard: { update(): boolean } };
    vi.spyOn(trainerCard, 'update').mockReturnValue(true);
    host.state = 'trainer_card';
    tick();
    expect(host.state).toBe('start_menu');
    expect([host.ow.curMapLoaded1, host.ow.curMapLoaded2]).toEqual([true, false]); // LOADED_1 is still the arrival's.
    host.state = 'overworld';
    for (let frame = 0; frame < 20; frame++) {
      tick();
      expect(host.state).toBe('overworld');
    }
    expect(host.gameMap.getBlock(2, 2)).toBe(0x24);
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

  it.each([false, true])('updates the door synchronously on a lost battle (open=%s)', async open => {
    await stand(4, 6);
    settleEntryDoor();
    if (open) setFlag(EVENT.EVENT_2ND_LOCK_OPENED);
    host.ow.curMapLoaded2 = true;
    const sound = vi.spyOn(audio, 'playSFX');
    const action = runMapScript(host.overworldDeps(), host.ow, true, true);
    expect(action).toBeNull();
    expect([host.gameMap.getBlock(2, 2), host.ow.curMapLoaded2]).toEqual([open ? 0x05 : 0x24, false]);
    expect(sound.mock.calls.some(call => call[0] === 'go_inside')).toBe(open);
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

describe('Vermilion Gym with lock two open (Claude\'s check)', () => {
  it('the shut door stops the player and the open one lets them walk up to Lt. Surge', async () => {
    const reached: number[] = [];
    for (const open of [false, true]) {
      if (open) setFlag(EVENT.EVENT_2ND_LOCK_OPENED);
      await stand(4, 7, 'up');
      settleEntryDoor();
      for (let i = 0; i < 300; i++) { tick(['up']); await Promise.resolve(); }
      expect(host.state).toBe('overworld');
      reached.push(host.player.mapStepY);
    }
    expect(reached[0]).toBe(5); // the doorway is row 4
    expect(reached[1]).toBeLessThanOrEqual(2);
  });

  it('all fifteen cans say trash', () => {
    for (let can = 0; can < 15; can++) {
      expect(names(getHiddenEventScript('VERMILION_GYM_TRASH', ctx([EVENT.EVENT_2ND_LOCK_OPENED]), can)!), `can ${can}`)
        .toContain('VermilionGymTrashText');
    }
  });

  it.each([false, true])('a loss to a Gym trainer who spotted the player resets the map script (open=%s)', async open => {
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    await host.handleWarpLoad('VermilionPokecenter', 0, { x: 3, y: 3 });
    await host.finishFade(); host.state = 'overworld';
    host.overworldDeps().onPokecenterHeal?.();
    if (open) setFlag(EVENT.EVENT_2ND_LOCK_OPENED);
    const weak = mon(25, 2); weak.currentHp = 1;
    await stand(1, 8, 'up', weak);
    host.overworldDeps().npcs.find(npc => npc.data.id === 'super_nerd')!.data.defeated = false;
    settleEntryDoor();
    const sound = vi.spyOn(audio, 'playSFX');
    until(() => host.state === 'battle', pulse, 5000);
    expect(getMapScript('VermilionGym')).toBe(TRAINER_SCRIPT.END_BATTLE);
    until(() => host.state !== 'battle', pulse, 16000);
    for (let i = 0; i < 3000 && (host.gameMap.mapData?.name !== 'VermilionCity' || host.state !== 'overworld'); i++) {
      tick(pulse()); await Promise.resolve();
    }
    expect([host.gameMap.mapData?.name, host.state, getMapScript('VermilionGym')])
      .toEqual(['VermilionCity', 'overworld', TRAINER_SCRIPT.DEFAULT]);
    expect(sound.mock.calls.filter(call => call[0] === 'go_inside')).toHaveLength(open ? 1 : 0);
    expect(joyIgnore()).toBe('none');
  });
});

describe('Lt. Surge and the Thunder Badge', () => {
  const END = 'VermilionGymLTSurgeReceivedThunderBadgeText';
  const INFO = 'VermilionGymLTSurgeThunderBadgeInfoText';
  const TM_TEXT = 'VermilionGymLTSurgeReceivedTM24Text';
  const NO_ROOM = 'VermilionGymLTSurgeTM24NoRoomText';
  const ADVICE = 'VermilionGymLTSurgeText.PostBattleAdviceText';
  const live = host as typeof host & { readonly blackout: unknown };
  const printed = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.map(call => (call[0] as { program: string }).program);
  const settled = () => host.state === 'overworld' && !getActiveScript()
    && getMapScript('VermilionGym') === TRAINER_SCRIPT.DEFAULT && joyIgnore() === 'none';
  const settleReward = () => {
    for (let i = 0; i < 8000 && !settled(); i++) tick(pulse());
    expect(settled()).toBe(true);
  };

  beforeEach(() => {
    resetMainBattleRig();
    setMapScript('VermilionGym', TRAINER_SCRIPT.DEFAULT);
    for (const flag of ['BEAT_LT_SURGE', 'GOT_TM24', 'BADGE_3', EVENT.EVENT_1ST_LOCK_OPENED, EVENT.EVENT_2ND_LOCK_OPENED]) clearFlag(flag);
    setFirstLockTrashCanIndex(0); restoreSecondLockTrashCanPair([0, 0]);
  });
  afterEach(() => {
    host.reset();
    for (const flag of ['BEAT_LT_SURGE', 'GOT_TM24', 'BADGE_3', EVENT.EVENT_1ST_LOCK_OPENED, EVENT.EVENT_2ND_LOCK_OPENED]) clearFlag(flag);
    setFirstLockTrashCanIndex(0); restoreSecondLockTrashCanPair([0, 0]); setJoyIgnore('none');
    vi.restoreAllMocks();
  });

  async function enterSurgeRoom(fighter: ReturnType<typeof mon>): Promise<void> {
    setFlag(EVENT.EVENT_2ND_LOCK_OPENED);
    await stand(5, 2, 'up', fighter);
    settleEntryDoor();
    expect(host.gameMap.getBlock(2, 2)).toBe(0x05);
  }

  async function pressSurge(): Promise<void> {
    input.setKey('a', false); input.updateInput(); input.readJoypad();
    until(() => host.state === 'script', () => ['a'], 120);
    tick([]);
  }

  async function startSurgeBattle(fighter = mon(25, 100)): Promise<void> {
    await enterSurgeRoom(fighter);
    await pressSurge();
    until(() => host.state === 'battle', pulse, 3000);
  }

  it('mirrors the source text IDs, leader headers, reward order, branches, and after-battle advice', () => {
    const handler = getTextHandler('VermilionGym', 1)!;
    const prebattle = handler(ctx());
    expect(names(prebattle)).toEqual(['displayOpen', 'VermilionGymLTSurgeText.PreBattleText', 'callback', 'setMapScript', 'displayClose', 'startBattle']);
    expect(prebattle[3]).toEqual({ type: 'setMapScript', map: 'VermilionGym', state: TRAINER_SCRIPT.BROCK_POST_BATTLE });
    expect(prebattle[5]).toEqual({ type: 'startBattle', trainerClass: 'LT_SURGE', partyIndex: 0, gymLeaderNo: 3,
      endBattleLabels: { win: END, lose: END } });

    const reward = vermilionGymSurgeAfterBattle();
    expect(joyIgnore()).toBe('dpad');
    expect(names(reward)).toEqual(['displayOpen', INFO, 'displayClose', 'setFlag', 'giveItem', 'setFlag',
      'setTrainerBeaten', 'setTrainerBeaten', 'setTrainerBeaten', 'joyIgnore', 'setMapScript', 'overworldLoop']);
    expect(reward[0]).toEqual({ type: 'displayOpen', autoBox: true, spriteIndex: 6 });
    expect(reward[1]).toEqual({ type: 'printText', program: INFO, box: 'keep' });
    expect(reward[3]).toEqual({ type: 'setFlag', flag: 'BEAT_LT_SURGE' });
    const give = reward[4];
    if (give.type !== 'giveItem') throw new Error('Expected TM24 giveItem');
    expect(give.itemId).toBe('TM24');
    expect(give.successCommands).toEqual([{ type: 'displayOpen', autoBox: true, spriteIndex: 7 },
      { type: 'printText', program: TM_TEXT, box: 'keep', bindings: { stringBuffer: 'TM24' } },
      { type: 'displayClose', outerWait: true }, { type: 'setFlag', flag: 'GOT_TM24' }]);
    expect(give.failCommands).toEqual([{ type: 'displayOpen', autoBox: true, spriteIndex: 8 },
      { type: 'printText', program: NO_ROOM, box: 'keep' }, { type: 'displayClose', outerWait: true }]);
    expect(reward.slice(5)).toEqual([{ type: 'setFlag', flag: 'BADGE_3' }, { type: 'setTrainerBeaten', npcId: 'gentleman' },
      { type: 'setTrainerBeaten', npcId: 'super_nerd' }, { type: 'setTrainerBeaten', npcId: 'sailor' },
      { type: 'joyIgnore', mask: 'none' }, { type: 'setMapScript', map: 'VermilionGym', state: TRAINER_SCRIPT.DEFAULT },
      { type: 'overworldLoop', resumeInput: true }]);
    expect(names(handler(ctx(['BEAT_LT_SURGE', 'GOT_TM24'])))).toEqual(['displayOpen', ADVICE, 'displayClose']);
    const noTM = handler(ctx(['BEAT_LT_SURGE']));
    expect(noTM[0]).toEqual({ type: 'displayOpen', autoBox: true });
    expect(noTM.find(command => command.type === 'giveItem')).toMatchObject({ itemId: 'TM24' });
    expect(noTM[noTM.length - 1]).toEqual({ type: 'displayClose', outerWait: false, reload: 'full' });
    for (const name of ['VermilionGymLTSurgeText.PreBattleText', ADVICE, END, INFO, TM_TEXT, NO_ROOM]) {
      expect(getTextProgramData().programs[name], name).toBeDefined();
    }
    setJoyIgnore('none');
  });

  it('wins in main: the open-door callback runs once before text 6, then TM24, the badge, and trainer flags', async () => {
    const prints = vi.spyOn(TextBox.prototype, 'print');
    await startSurgeBattle();
    const session = host.session!;
    expect(session.state.wCurOpponent).toBe(getTrainerClass('LT_SURGE')!.id + 200);
    expect(session.state.mem[W_TRAINER_NO]).toBe(1);
    expect(session.state.mem[0xd05b]).toBe(3);
    expect(getMapScript('VermilionGym')).toBe(TRAINER_SCRIPT.BROCK_POST_BATTLE);
    prints.mockClear();
    const sound = vi.spyOn(audio, 'playSFX');
    let defeatTextFrame: number | undefined;
    for (let i = 0; i < 16000 && host.state === 'battle'; i++) {
      tick(pulse());
      if (defeatTextFrame === undefined && session.textLog.some(row => row.label === 'TrainerEndBattleText' && row.complete)) {
        defeatTextFrame = frameNow();
      }
    }
    expect(host.state).not.toBe('battle');
    expect(defeatTextFrame).toBeDefined();
    until(() => printed(prints).includes(INFO), pulse, 1800);
    const infoFrame = frameNow();
    expect(printed(prints).slice(0, 1)).toEqual([INFO]);
    expect(sound.mock.calls.filter(call => call[0] === 'go_inside')).toHaveLength(1);
    expect(infoFrame - defeatTextFrame!).toBe(121);
    settleReward();
    expect(printed(prints)).toEqual([INFO, TM_TEXT]);
    for (const flag of ['BEAT_LT_SURGE', 'GOT_TM24', 'BADGE_3']) expect(hasFlag(flag), flag).toBe(true);
    expect(host.bag.getCount('TM24')).toBe(1);
    for (const id of ['gentleman', 'super_nerd', 'sailor']) {
      expect(host.overworldDeps().npcs.find(npc => npc.data.id === id)!.data.defeated, id).toBe(true);
    }
    expect(host.gameMap.getBlock(2, 2)).toBe(0x05);
    expect(joyIgnore()).toBe('none');
  });

  it('a full bag still grants BADGE_3; a later talk gives TM24, then the advice text', async () => {
    for (const id of getAllItemIds().slice(0, 20)) host.bag.add(id);
    expect(host.bag.items).toHaveLength(20);
    const prints = vi.spyOn(TextBox.prototype, 'print');
    await startSurgeBattle();
    prints.mockClear();
    until(() => host.state !== 'battle', pulse, 16000);
    until(() => printed(prints).includes(INFO), pulse, 1800);
    settleReward();
    expect(printed(prints)).toEqual([INFO, NO_ROOM]);
    expect(hasFlag('BEAT_LT_SURGE')).toBe(true);
    expect(hasFlag('GOT_TM24')).toBe(false);
    expect(hasFlag('BADGE_3')).toBe(true);
    expect(host.bag.getCount('TM24')).toBe(0);

    host.bag.items.pop();
    prints.mockClear();
    await pressSurge();
    until(() => !getActiveScript() && host.state === 'overworld', pulse, 4000);
    expect(printed(prints)).toEqual([INFO, TM_TEXT]);
    expect([hasFlag('BEAT_LT_SURGE'), hasFlag('GOT_TM24'), hasFlag('BADGE_3'), host.bag.getCount('TM24')])
      .toEqual([true, true, true, 1]);

    prints.mockClear();
    await pressSurge();
    until(() => !getActiveScript() && host.state === 'overworld', pulse, 2400);
    expect(printed(prints)).toEqual([ADVICE]);
  });

  it.each([false, true])('a Surge loss returns to the last Pokécenter with lock two open=%s and no reward', async open => {
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    const weak = mon(25, 2); weak.currentHp = 1;
    // The live nurse callback records the Pokécenter destination used by the blackout.
    await host.handleWarpLoad('VermilionPokecenter', 0, { x: 3, y: 3 });
    await host.finishFade(); host.state = 'overworld';
    host.overworldDeps().onPokecenterHeal?.();
    setFlag(EVENT.EVENT_1ST_LOCK_OPENED);
    if (open) setFlag(EVENT.EVENT_2ND_LOCK_OPENED);
    await stand(5, 2, 'up', weak);
    settleEntryDoor();
    const sound = vi.spyOn(audio, 'playSFX');
    await pressSurge();
    until(() => host.state === 'battle', pulse, 3000);
    expect(host.session!.state.mem[0xd05b]).toBe(3);
    until(() => host.state !== 'battle', pulse, 16000);
    for (let i = 0; i < 3000 && (host.gameMap.mapData?.name !== 'VermilionCity' || host.state !== 'overworld'); i++) {
      tick(pulse()); await Promise.resolve();
    }
    expect([host.gameMap.mapData?.name, host.state, getMapScript('VermilionGym')]).toEqual([
      'VermilionCity', 'overworld', TRAINER_SCRIPT.DEFAULT,
    ]);
    expect([hasFlag('BEAT_LT_SURGE'), hasFlag('GOT_TM24'), hasFlag('BADGE_3')]).toEqual([false, false, false]);
    expect([hasFlag(EVENT.EVENT_1ST_LOCK_OPENED), hasFlag(EVENT.EVENT_2ND_LOCK_OPENED)])
      .toEqual([true, open]);
    expect(sound.mock.calls.some(call => call[0] === 'go_inside')).toBe(open);
    expect((live as typeof live & { readonly blackout: unknown }).blackout).toBeNull();
    expect(joyIgnore()).toBe('none');
  });

  it.each([false, true])('a trainer loss runs the Gym door callback synchronously with lock two open=%s', async open => {
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    const weak = mon(25, 2); weak.currentHp = 1;
    await host.handleWarpLoad('VermilionPokecenter', 0, { x: 3, y: 3 });
    await host.finishFade(); host.state = 'overworld';
    host.overworldDeps().onPokecenterHeal?.();
    setFlag(EVENT.EVENT_1ST_LOCK_OPENED);
    if (open) setFlag(EVENT.EVENT_2ND_LOCK_OPENED);
    await stand(4, 6, 'up', weak);
    settleEntryDoor();
    const sound = vi.spyOn(audio, 'playSFX');
    host.startTrainerBattle('BUG_CATCHER', 0, { endBattleLabels: { win: END, lose: END } });
    until(() => host.state === 'battle', pulse, 3000);
    until(() => host.state !== 'battle', pulse, 16000);
    for (let i = 0; i < 3000 && (host.gameMap.mapData?.name !== 'VermilionCity' || host.state !== 'overworld'); i++) {
      tick(pulse()); await Promise.resolve();
    }
    expect([host.gameMap.mapData?.name, host.state]).toEqual(['VermilionCity', 'overworld']);
    expect(sound.mock.calls.some(call => call[0] === 'go_inside')).toBe(open);
    expect([hasFlag('BEAT_LT_SURGE'), hasFlag('BADGE_3'), hasFlag(EVENT.EVENT_1ST_LOCK_OPENED),
      hasFlag(EVENT.EVENT_2ND_LOCK_OPENED)]).toEqual([false, false, true, open]);
    expect(live.blackout).toBeNull();
    expect(joyIgnore()).toBe('none');
  });
});
