import { host, loadMainBattleRig, resetMainBattleRig, tick, world, until, frameNow, mon } from '../test/main_battle_rig';
// B1 checkpoint-06b: the Jessie and James event through the real rig (notes/151-b1-plan.md §40.6, §40.7). Its own file, so
// no earlier test's vi.unstubAllGlobals() removes the rig's document and window stubs (as mt_moon_super_nerd.test.ts).
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import * as encounter from '../battle/encounter';
import { loadWildEncounters } from '../battle/encounter';
import { getTrainerClass } from '../battle';
import { trainerPictureFile } from '../battle/battle_pictures';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { getMapScript, hasFlag } from '../events';
import { getActiveScript, getScriptGbFade } from '../script';
import { TextBox } from '../text';
import { pinOverworldRandom, unpinOverworldRandom } from '../test/overworld_random_pin';
import { runMapScript } from './overworld_controller';
import type { OverworldAction } from './overworld_controller';
import { TOGGLE, isToggledOff } from './toggleable_objects';

const live = host as typeof host & { handleOverworldAction(action: OverworldAction): void; readonly blackout: unknown };

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => { unpinOverworldRandom(); vi.restoreAllMocks(); });

// A on for one frame in four: the overworld reads the joypad once per standing pass, and the text needs A to scroll.
const pulse = () => (frameNow() % 4 === 0 ? ['a' as const] : []);
const settled = () => host.state === 'overworld' && !getActiveScript() && getMapScript('MtMoonB2F') === 0;
const trigger = () => live.handleOverworldAction(runMapScript(host.overworldDeps(), host.ow, true)!);
const printedPrograms = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.map(c => (c[0] as { program?: string }).program);
const npc = (id: string) => host.overworldDeps().npcs.find(n => n.data.id === id)!;
const ROCKET_TOGGLES = () => [isToggledOff(TOGGLE.MT_MOON_B2F_JESSIE), isToggledOff(TOGGLE.MT_MOON_B2F_JAMES)];

describe('B1 checkpoint-06b: the Jessie and James event through the real rig', () => {
  it('(3,5): the theme, both shown, text 12 and the step up, the walks, text 13, then the Rocket battle with no meet music', async () => {
    const music = vi.spyOn(audio, 'playMusic');
    const printed = vi.spyOn(TextBox.prototype, 'print');
    const sfx = vi.spyOn(audio, 'playSFX');
    await world('MtMoonB2F', 3, 5, [mon(25, 100)]);
    trigger();
    until(() => host.state === 'battle', pulse, 4000);
    expect(printedPrograms(printed)).toEqual(expect.arrayContaining(['_MtMoonJessieJamesText1', 'MtMoonB2FText13']));
    // Text 13's <PARA> scroll plays press_ab (its bank is the theme's, §38.1). It is the only SFX the event makes.
    expect(sfx.mock.calls.map(c => c[0])).toContain('press_ab');
    expect(music.mock.calls.map(c => c[0])).toEqual(expect.arrayContaining(['meetjessiejames']));
    expect(music.mock.calls.map(c => c[0])).not.toContain('meetmaletrainer');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([3, 4]); // the simulated PAD_UP
    expect([npc('jessie').mapStepX, npc('jessie').mapStepY]).toEqual([3, 3]); // six LEFT_FAST from (9,3)
    expect([npc('james').mapStepX, npc('james').mapStepY]).toEqual([4, 4]); // five LEFT_FAST from (9,4)
    expect([npc('jessie').direction, npc('james').direction]).toEqual(['down', 'left']);
    expect(getMapScript('MtMoonB2F')).toBe(13);
    expect(hasFlag('EVENT_57E')).toBe(true);
    const rocket = getTrainerClass('ROCKET')!;
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(42);
    expect(host.session!.state.mem[0xd058]).toBe(rocket.id + 200);
    expect(rocket.parties[41].map(m => [m.species, m.level])).toEqual([['EKANS', 14], ['MEOWTH', 14], ['KOFFING', 14]]);
    expect(trainerPictureFile(rocket.id, 42)).toBe('jessiejames.png');
  });

  it('the simulated PAD_UP step off (3,5) rolls no wild encounter, with B2F wild data and Random pinned so that a roll would hit', async () => {
    await loadWildEncounters('MtMoonB2F');
    pinOverworldRandom(0); // an unblocked step would encounter (grass rate 10, notes/151 §37.7 item 4)
    const rolls = vi.spyOn(encounter, 'encounterStep');
    await world('MtMoonB2F', 3, 5, [mon(25, 100)]);
    trigger();
    until(() => host.state === 'battle', pulse, 4000);
    expect(rolls).not.toHaveBeenCalled(); // no encounter check at all during the event (the walk's own pass never asks)
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(42);
  });

  it('control: the same pinned Random does roll a wild encounter on an ordinary step in B2F, so the spy is live', async () => {
    await loadWildEncounters('MtMoonB2F');
    pinOverworldRandom(0);
    const rolls = vi.spyOn(encounter, 'encounterStep');
    await world('MtMoonB2F', 5, 8, [mon(25, 100)]);
    until(() => host.state !== 'overworld', () => ['left'], 600);
    expect(rolls).toHaveBeenCalled();
    expect(host.state).not.toBe('overworld');
  });

  it('a win: "A brat beat us?", the theme, text 14, the fade to black and back, both gone, the cave music, and (3,5) does nothing after', async () => {
    const music = vi.spyOn(audio, 'playMusic');
    const defaultMusic = vi.spyOn(audio, 'playDefaultMusic');
    const printed = vi.spyOn(TextBox.prototype, 'print');
    const fades: string[] = [];
    await world('MtMoonB2F', 3, 5, [mon(25, 100)]);
    trigger();
    until(() => host.state === 'battle', pulse, 4000);
    // The end-battle text is the battle session's own (PrintEndBattleText's TrainerEndBattleText), not the overworld box.
    const battleLabels = new Set<string>();
    for (let i = 0; i < 15000 && host.state === 'battle'; i++) {
      for (const entry of host.session?.textLog ?? []) battleLabels.add(entry.label);
      tick(pulse());
    }
    for (let i = 0; i < 6000 && !(hasFlag('BEAT_MT_MOON_3_JESSIE_JAMES') && settled()); i++) {
      const fade = getScriptGbFade();
      if (fade && fades[fades.length - 1] !== fade.direction) fades.push(fade.direction);
      tick(pulse());
      await Promise.resolve();
    }
    expect([...battleLabels]).toContain('TrainerEndBattleText');
    expect(printedPrograms(printed)).toEqual(expect.arrayContaining(['_MtMoonJessieJamesText4']));
    expect(fades).toEqual(['out', 'in']);
    expect(getMapScript('MtMoonB2F')).toBe(0);
    expect(hasFlag('BEAT_MT_MOON_3_JESSIE_JAMES')).toBe(true);
    expect(hasFlag('EVENT_57E')).toBe(false);
    expect(ROCKET_TOGGLES()).toEqual([true, true]);
    const tracks = music.mock.calls.map(c => c[0]);
    expect(tracks.filter(t => t === 'meetjessiejames')).toHaveLength(2); // the trigger's, and script 13's after the battle
    expect(defaultMusic).toHaveBeenLastCalledWith('dungeon3'); // PlayDefaultMusic (script 15): MtMoonB2F's own track
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
  });

  it('a loss: both hidden, script 0, EVENT_57E clear, and (3,5) starts the event again', async () => {
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false); // the blackout's audio wait, as in the Super Nerd's loss test
    const weak = mon(25, 2);
    weak.currentHp = 1;
    await world('MtMoonB2F', 3, 5, [weak]);
    trigger();
    until(() => host.state === 'battle', pulse, 4000);
    until(() => host.state !== 'battle', pulse, 15000);
    // The blackout awaits map loads, so the loop yields to the microtask queue each frame (as the whiteout test does).
    for (let i = 0; i < 2000 && !(host.state === 'overworld' && !live.blackout); i++) { tick(); await Promise.resolve(); }
    expect(getMapScript('MtMoonB2F')).toBe(0);
    expect(hasFlag('EVENT_57E')).toBe(false);
    expect(hasFlag('BEAT_MT_MOON_3_JESSIE_JAMES')).toBe(false);
    expect(ROCKET_TOGGLES()).toEqual([true, true]);
    await world('MtMoonB2F', 3, 5, []);
    trigger();
    until(() => host.state === 'battle', pulse, 4000);
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(42);
  });

  it('a win survives save and Continue: the event, both hidden, and (3,5) stays inert', async () => {
    let saved: string | null = null;
    vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } });
    await world('MtMoonB2F', 3, 5, [mon(25, 100)]);
    trigger();
    until(() => host.state === 'battle', pulse, 4000);
    until(() => host.state !== 'battle', pulse, 15000);
    until(() => hasFlag('BEAT_MT_MOON_3_JESSIE_JAMES') && settled(), pulse, 8000);
    host.writeSave();
    await host.loadSavedGame();
    expect(hasFlag('BEAT_MT_MOON_3_JESSIE_JAMES')).toBe(true);
    expect(hasFlag('EVENT_57E')).toBe(false);
    expect(ROCKET_TOGGLES()).toEqual([true, true]);
    expect(host.gameMap.mapData?.name).toBe('MtMoonB2F');
    await world('MtMoonB2F', 3, 5, []);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    vi.unstubAllGlobals();
  });
});

