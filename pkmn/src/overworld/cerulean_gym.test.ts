import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import { host, loadMainBattleRig, resetMainBattleRig, mon, tick, until, frameNow } from '../test/main_battle_rig';
import { getMapScript, hasFlag, setFlag, clearFlag, setMapScript } from '../events';
import { getTextHandler } from '../story/text_handlers';
import { ceruleanGymMistyPostBattle } from '../story/cerulean_gym';
import { interactionDisplay } from '../story/hidden_events';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from '../story/text_handlers';
import { TRAINER_MAPS, TRAINER_SCRIPT } from './map_trainers';
import { getMapPalette } from '../renderer/palettes';
import { warpSpawnState } from '../pikachu/pikachu_spawn';
import { getActiveScript } from '../script/script_controller';
import { joyIgnore, setJoyIgnore } from '../input/joy_ignore';
import { Bag, getAllItemIds } from '../items';
import { TextBox } from '../text';
import * as audio from '../audio';
import { getTrainerClass } from '../battle';
import { runMapScript } from './overworld_controller';
import { BattleState, A, PARTYMON_STRUCT_LENGTH } from '../battle/battle_state';
import { applyBadgeStatBoosts } from '../battle/battle_loaders';
import { checkForDisobedience } from '../battle/battle_obedience';
import { statusRig, collect } from '../test/battle_status_rig';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const ctx = (flags: string[] = []): TextHandlerContext => ({ hasFlag: f => flags.includes(f), bag: new Bag(),
  ownedCount: 0, facing: 'up', step: { x: 3, y: 12 }, party: [] });
const names = (flow: ScriptCommand[]) => flow.map(c => c.type === 'printText' ? c.program : c.type);
const pulse = () => (frameNow() % 8 < 4 ? ['a' as const] : []);

beforeAll(() => loadMainBattleRig());
beforeEach(() => { resetMainBattleRig(); setFlag('BATTLED_RIVAL_IN_OAKS_LAB'); setMapScript('CeruleanGym', 0); });
afterEach(() => { host.reset(); for (const flag of ['BEAT_MISTY', 'GOT_TM11', 'BADGE_2', 'BATTLED_RIVAL_IN_OAKS_LAB']) clearFlag(flag); vi.restoreAllMocks(); });

async function stand(x: number, y: number, direction: 'up' | 'left' | 'right' = 'up', fighter = mon(), trainersBeaten = false) {
  host.playerParty.push(fighter);
  await host.handleWarpLoad('CeruleanGym', 0, { x, y }); await host.finishFade(); host.state = 'overworld';
  host.ow.justWarped = false; host.ow.doorExitStep = false; host.player.direction = direction;
  if (trainersBeaten) for (const npc of host.overworldDeps().npcs) {
    if (npc.data.id === 'cooltrainer_f' || npc.data.id === 'swimmer') npc.data.defeated = true;
  }
}

describe('Cerulean Gym map and field', () => {
  it('has the cartridge header, two exit tiles, both trainers and two up-facing statues', () => {
    const gym = map('CeruleanGym');
    expect([gym.width, gym.height, gym.tileset, gym.borderBlock]).toEqual([5, 7, 'GYM', 3]);
    expect(gym.warps).toEqual([4, 5].map(x => ({ x, y: 13, destMap: 'CeruleanCity', destWarpId: 3 })));
    expect(map('CeruleanCity').warps[3]).toEqual({ x: 30, y: 19, destMap: 'CeruleanGym', destWarpId: 0 });
    expect(gym.npcs.map(n => n.id)).toEqual(['misty', 'cooltrainer_f', 'swimmer', 'gym_guide']);
    expect(gym.npcs[0].trainerClass).toBeUndefined();
    expect(gym.npcs.slice(1, 3).map(n => [n.trainerClass, n.trainerParty, n.sightRange, n.direction]))
      .toEqual([['JR_TRAINER_F', 0, 3, 'right'], ['SWIMMER', 0, 3, 'left']]);
    expect(gym.hiddenEvents).toEqual([3, 6].map(x => ({ x, y: 11, scriptId: 'CERULEAN_GYM_STATUES', facing: 'up' })));
    expect(TRAINER_MAPS.has('CeruleanGym')).toBe(true);
    expect(getMapPalette('CeruleanGym')).toBe('CERULEAN');
    expect(warpSpawnState('CeruleanCity', 'OVERWORLD', 'CeruleanGym', 'GYM', 'up')).toBe(1);
  });

  it('opens from the city and exits by either Gym tile with gym music', async () => {
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    await host.handleWarpLoad('CeruleanCity', 0, { x: 30, y: 18 }); await host.finishFade(); host.state = 'overworld';
    await host.handleWarpLoad('CeruleanGym', 0); await host.finishFade();
    tick();
    expect(host.gameMap.mapData?.name).toBe('CeruleanGym');
    expect(music.mock.calls.map(c => c[0])).toContain('gym');
    for (const x of [4, 5]) {
      await host.handleWarpLoad('CeruleanCity', 3); await host.finishFade();
      expect(host.gameMap.mapData?.name).toBe('CeruleanCity');
      await host.handleWarpLoad('CeruleanGym', x - 4); await host.finishFade();
    }
  });

  it('trainer sight and statue/guide text follow the extracted room', async () => {
    const music = vi.spyOn(audio, 'playMusic');
    await stand(5, 3, 'left');
    until(() => getMapScript('CeruleanGym') === TRAINER_SCRIPT.START_BATTLE, () => [], 60);
    expect(host.ow.engagedNpc?.data.id).toBe('cooltrainer_f');
    expect(music.mock.calls.map(c => c[0])).toContain('meetfemaletrainer');
    expect(interactionDisplay({ scriptId: 'CERULEAN_GYM_STATUES' }, ctx(), { tileset: 'GYM', tileTwoAbove: 0 }))
      .toContainEqual({ type: 'printText', box: 'keep', program: 'GymStatueText1',
        bindings: { gymCityName: 'CERULEAN CITY', gymLeaderName: 'MISTY' } });
    expect(interactionDisplay({ scriptId: 'CERULEAN_GYM_STATUES' }, ctx(['BADGE_2']), { tileset: 'GYM', tileTwoAbove: 0 }))
      .toContainEqual({ type: 'printText', box: 'keep', program: 'GymStatueText2',
        bindings: { gymCityName: 'CERULEAN CITY', gymLeaderName: 'MISTY' } });
    expect(names(getTextHandler('CeruleanGym', 4)!(ctx()))).toContain('CeruleanGymGymGuideText.ChampInMakingText');
    expect(names(getTextHandler('CeruleanGym', 4)!(ctx(['BEAT_MISTY'])))).toContain('CeruleanGymGymGuideText.BeatMistyText');
  });

  it('the Swimmer spots from three tiles to his left and uses male meet music', async () => {
    const music = vi.spyOn(audio, 'playMusic');
    await stand(5, 7, 'right');
    until(() => getMapScript('CeruleanGym') === TRAINER_SCRIPT.START_BATTLE, () => [], 60);
    expect(host.ow.engagedNpc?.data.id).toBe('swimmer');
    expect(music.mock.calls.map(c => c[0])).toContain('meetmaletrainer');
  });
});

describe('Misty script', () => {
  it('challenges with the male meet music before setting gymLeaderNo 2', async () => {
    const flow = getTextHandler('CeruleanGym', 1)!(ctx());
    expect(names(flow)).toEqual(['displayOpen', 'CeruleanGymMistyText.PreBattleText', 'callback', 'setMapScript', 'displayClose', 'startBattle']);
    expect(flow[5]).toEqual({ type: 'startBattle', trainerClass: 'MISTY', partyIndex: 0, gymLeaderNo: 2,
      endBattleLabels: { win: 'CeruleanGymMistyReceivedCascadeBadgeText', lose: 'CeruleanGymMistyReceivedCascadeBadgeText' } });
    const music = vi.spyOn(audio, 'playMusic');
    await stand(4, 3, 'up', mon(), true);
    expect([host.player.mapStepX, host.player.mapStepY, host.player.direction, host.player.isBusy,
      host.overworldDeps().npcs.find(n => n.data.id === 'cooltrainer_f')?.data.defeated])
      .toEqual([4, 3, 'up', false, true]);
    expect([host.gameMap.mapData?.name, host.overworldDeps().npcs.find(n => n.data.id === 'misty')?.y])
      .toEqual(['CeruleanGym', 2 * 16]);
    for (let i = 0; i < 20 && host.state === 'overworld'; i++) tick(pulse());
    expect([host.state, host.ow.seenByTrainer, host.ow.interactedNpc?.data.id, joyIgnore()]).toEqual(['script', false, 'misty', 'none']);
    expect(getActiveScript()?.commands.map(c => c.type)).toContain('startBattle');
    until(() => host.state === 'battle', pulse, 3000);
    expect(music.mock.calls.map(c => c[0])).toContain('meetmaletrainer');
    expect(host.session!.state.wCurOpponent).toBe(getTrainerClass('MISTY')!.id + 200);
    expect(host.session!.state.mem[0xd05b]).toBe(2);
  });

  it('win reward orders text 5, TM11 text 6 or no-room text 7, then badge and both trainers', () => {
    const flow = ceruleanGymMistyPostBattle();
    expect(joyIgnore()).toBe('dpad');
    expect(names(flow)).toEqual(['displayOpen', 'CeruleanGymMistyCascadeBadgeInfoText', 'displayClose',
      'setFlag', 'giveItem', 'setFlag', 'setTrainerBeaten', 'setTrainerBeaten', 'joyIgnore', 'setMapScript', 'overworldLoop']);
    const give = flow[4]; if (give.type !== 'giveItem') throw new Error('missing GiveItem');
    expect(give.itemId).toBe('TM11');
    expect(names(give.successCommands ?? [])).toEqual(['displayOpen', 'CeruleanGymMistyReceivedTM11Text', 'displayClose', 'setFlag']);
    expect(names(give.failCommands ?? [])).toEqual(['displayOpen', 'CeruleanGymMistyTM11NoRoomText', 'displayClose']);
    expect(flow.slice(5, 10)).toEqual([{ type: 'setFlag', flag: 'BADGE_2' },
      { type: 'setTrainerBeaten', npcId: 'cooltrainer_f' }, { type: 'setTrainerBeaten', npcId: 'swimmer' },
      { type: 'joyIgnore', mask: 'none' }, { type: 'setMapScript', map: 'CeruleanGym', state: 0 }]);
    setJoyIgnore('none');
  });

  it('full-bag re-talk nests the reward and suppresses the outer wait; obtained TM explains it', () => {
    const retry = getTextHandler('CeruleanGym', 1)!(ctx(['BEAT_MISTY']));
    expect(retry[1]).toEqual({ type: 'displayOpen', autoBox: true, spriteIndex: 5, windowUp: true });
    expect(retry[retry.length - 1]).toEqual({ type: 'displayClose', outerWait: false, reload: 'full' });
    const give = retry.find(c => c.type === 'giveItem'); if (give?.type !== 'giveItem') throw new Error('missing GiveItem');
    expect(give.successCommands?.[2]).toEqual({ type: 'displayCloseInPlace', outerWait: true });
    expect(names(getTextHandler('CeruleanGym', 1)!(ctx(['BEAT_MISTY', 'GOT_TM11']))))
      .toEqual(['displayOpen', 'CeruleanGymMistyText.TM11ExplanationText', 'displayClose']);
  });

  it('loss resets synchronously without reward', async () => {
    await stand(4, 3);
    setMapScript('CeruleanGym', 3); setJoyIgnore('dpad');
    expect(runMapScript(host.overworldDeps(), host.ow, true, true)).toBeNull();
    expect(getMapScript('CeruleanGym')).toBe(0); expect(joyIgnore()).toBe('none');
    expect(hasFlag('BEAT_MISTY')).toBe(false); expect(hasFlag('BADGE_2')).toBe(false);
  });

  it('the live win awards TM11 and both trainers become beaten', async () => {
    const prints = vi.spyOn(TextBox.prototype, 'print');
    await stand(4, 3, 'up', mon(25, 100), true);
    expect([host.player.mapStepX, host.player.mapStepY, host.player.direction]).toEqual([4, 3, 'up']);
    until(() => host.state === 'battle', pulse, 3000);
    until(() => host.state !== 'battle', pulse, 15000);
    until(() => host.state === 'overworld' && !getActiveScript() && getMapScript('CeruleanGym') === 0, pulse, 8000);
    expect(prints.mock.calls.map(c => (c[0] as {program:string}).program)).toContain('CeruleanGymMistyReceivedTM11Text');
    expect(host.bag.getCount('TM11')).toBe(1);
    for (const f of ['BEAT_MISTY', 'GOT_TM11', 'BADGE_2']) expect(hasFlag(f)).toBe(true);
    expect(host.overworldDeps().npcs.filter(n => ['cooltrainer_f', 'swimmer'].includes(n.data.id)).every(n => n.data.defeated)).toBe(true);
  });

  it('a full bag still awards the badge, then re-talk gives TM11 after room is made', async () => {
    for (const id of getAllItemIds().slice(0, 20)) host.bag.add(id);
    const prints = vi.spyOn(TextBox.prototype, 'print');
    await stand(4, 3, 'up', mon(25, 100), true);
    until(() => host.state === 'battle', pulse, 3000);
    until(() => host.state !== 'battle', pulse, 15000);
    until(() => host.state === 'overworld' && !getActiveScript() && getMapScript('CeruleanGym') === 0, pulse, 8000);
    const printed = () => prints.mock.calls.map(c => (c[0] as {program:string}).program);
    expect(printed().slice(-2)).toEqual(['CeruleanGymMistyCascadeBadgeInfoText', 'CeruleanGymMistyTM11NoRoomText']);
    expect([hasFlag('BEAT_MISTY'), hasFlag('BADGE_2'), hasFlag('GOT_TM11'), host.bag.getCount('TM11')])
      .toEqual([true, true, false, 0]);
    expect(host.overworldDeps().npcs.filter(n => ['cooltrainer_f', 'swimmer'].includes(n.data.id)).every(n => n.data.defeated)).toBe(true);
    host.bag.items.pop(); prints.mockClear();
    until(() => host.state === 'script', pulse, 200);
    until(() => host.state === 'overworld' && !getActiveScript(), pulse, 8000);
    expect(printed()).toEqual(['CeruleanGymMistyCascadeBadgeInfoText', 'CeruleanGymMistyReceivedTM11Text']);
    expect([hasFlag('GOT_TM11'), host.bag.getCount('TM11')]).toEqual([true, 1]);
  });

  it('Cascade Badge alone permits level 30 obedience and gives no battle stat boost', () => {
    for (const badges of [0x02, 0x03]) {
      const r = statusRig();
      r.s.wPlayerMonNumber = 1;
      r.s.writeBE(A.wPlayerID, 0x1234);
      r.s.writeBE(A.wPartyMon1OTID + PARTYMON_STRUCT_LENGTH, 0xabcd);
      r.s.wBattleMonLevel = 30;
      r.s.wObtainedBadges = badges;
      expect(collect(checkForDisobedience(r.s, r.host, r.ports)).result).toBe('canUseMove');
    }
    const s = new BattleState();
    for (const badge of [0x02, 0x03]) {
      s.wObtainedBadges = badge;
      s.wBattleMonAttack = 80; s.wBattleMonDefense = 80; s.wBattleMonSpeed = 80; s.wBattleMonSpecial = 80;
      applyBadgeStatBoosts(s);
      expect([s.wBattleMonAttack, s.wBattleMonDefense, s.wBattleMonSpeed, s.wBattleMonSpecial])
        .toEqual(badge === 0x02 ? [80, 80, 80, 80] : [90, 80, 80, 80]);
    }
  });

  it.each([false, true])('Continue restores the Gym win with bag full = %s', async fullBag => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) });
    if (fullBag) for (const id of getAllItemIds().slice(0, 20)) host.bag.add(id);
    await stand(4, 3, 'up', mon(25, 100), true);
    until(() => host.state === 'battle', pulse, 3000);
    until(() => host.state !== 'battle', pulse, 15000);
    until(() => host.state === 'overworld' && !getActiveScript() && getMapScript('CeruleanGym') === 0, pulse, 8000);
    host.writeSave();
    host.reset(); await host.loadSavedGame();
    expect(host.gameMap.mapData?.name).toBe('CeruleanGym');
    expect([hasFlag('BEAT_MISTY'), hasFlag('BADGE_2'), hasFlag('GOT_TM11'), host.bag.getCount('TM11')])
      .toEqual([true, true, !fullBag, fullBag ? 0 : 1]);
    expect(host.overworldDeps().npcs.filter(n => ['cooltrainer_f', 'swimmer'].includes(n.data.id)).every(n => n.data.defeated)).toBe(true);
  });
});
