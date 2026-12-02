import { host, loadMainBattleRig, resetMainBattleRig, tick, world, until, frameNow, mon } from '../test/main_battle_rig';
// B1 checkpoint-05b: the Super Nerd through the real rig (notes/151-b1-plan.md §27.2 items 3-6). Its own file, so no earlier
// test's vi.unstubAllGlobals() removes the rig's document and window stubs (mt_moon.test.ts has such a test).
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import { getTrainerClass } from '../battle';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { getMapScript, hasFlag, setFlag } from '../events';
import { isNoEncounters } from '../debug';
import { TextBox } from '../text';
import { getActiveScript } from '../script/script_controller';
import { runMapScript } from './overworld_controller';
import type { OverworldAction } from './overworld_controller';
import { noBattles } from './no_battles';

const live = host as typeof host & { handleOverworldAction(action: OverworldAction): void; readonly blackout: unknown };

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => vi.restoreAllMocks());

describe('B1 checkpoint-05b Mt. Moon B2F: the Super Nerd (notes/151-b1-plan.md §27.2)', () => {
  // A on for four frames of eight: the overworld reads the joypad once per standing pass, so a short press can miss it.
  const hold = () => (frameNow() % 8 < 4 ? ['a' as const] : []);
  const pulse = () => (frameNow() % 4 === 0 ? ['a' as const] : []);
  const settled = () => host.state === 'overworld' && !getActiveScript() && getMapScript('MtMoonB2F') === 0;
  const trigger = () => live.handleOverworldAction(runMapScript(host.overworldDeps(), host.ow, true)!);
  /** Every program a TextBox.print call displayed, in order. */
  const printedPrograms = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.map(c => (c[0] as { program?: string }).program);

  it('(13,8): the trigger shows "both mine", plays the meet music and starts his battle as set 2 of SUPER_NERD', async () => {
    const music = vi.spyOn(audio, 'playMusic');
    const printed = vi.spyOn(TextBox.prototype, 'print');
    await world('MtMoonB2F', 13, 8, [mon(6, 100)]);
    trigger();
    until(() => host.state === 'battle', pulse, 3000);
    expect(printedPrograms(printed)).toContain('MtMoonB2FSuperNerdTheyreBothMineText');
    expect(music.mock.calls.map(call => call[0])).toContain('meetmaletrainer');
    expect(host.session!.state.mem[0xd058]).toBe(getTrainerClass('SUPER_NERD')!.id + 200);
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(2);
    expect(getTrainerClass('SUPER_NERD')!.parties[1].map(m => [m.species, m.level])).toEqual([['GRIMER', 12], ['VOLTORB', 12], ['KOFFING', 12]]);
    expect(getMapScript('MtMoonB2F')).toBe(3);
  });

  it('talking to him before the win starts the same battle from (11,8)', async () => {
    const printed = vi.spyOn(TextBox.prototype, 'print');
    await world('MtMoonB2F', 11, 8, [mon(6, 100)]);
    host.player.direction = 'right';
    until(() => host.state === 'battle', hold, 3000);
    expect(printedPrograms(printed)).toContain('MtMoonB2FSuperNerdTheyreBothMineText');
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(2);
  });

  it('talking after the win gives "each take one" and no battle', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    const printed = vi.spyOn(TextBox.prototype, 'print');
    await world('MtMoonB2F', 11, 8, []);
    host.player.direction = 'right';
    until(() => printedPrograms(printed).includes('MtMoonB2fSuperNerdEachTakeOneText'), hold, 1200);
    until(() => settled(), pulse, 3000);
    expect(host.state).not.toBe('battle');
  });

  it('after the win and a fossil taken, talking gives the Cinnabar Lab line', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    setFlag('GOT_HELIX_FOSSIL');
    const printed = vi.spyOn(TextBox.prototype, 'print');
    await world('MtMoonB2F', 11, 8, []);
    host.player.direction = 'right';
    until(() => printedPrograms(printed).includes('MtMoonB2FSuperNerdTheresAPokemonLabText'), hold, 1200);
    until(() => settled(), pulse, 3000);
    expect(host.state).not.toBe('battle');
  });

  it('a loss resets to script 0 with the event clear, and his next trigger battles again', async () => {
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false); // the blackout's audio wait, as in the whiteout test
    const weak = mon(25, 2); weak.currentHp = 1;
    await world('MtMoonB2F', 13, 8, [weak]);
    trigger();
    until(() => host.state === 'battle', pulse, 3000);
    until(() => host.state !== 'battle', pulse, 15000);
    expect(getMapScript('MtMoonB2F')).toBe(0);
    expect(hasFlag('BEAT_MT_MOON_EXIT_SUPER_NERD')).toBe(false);
    // The blackout awaits map loads, so the loop yields to the microtask queue each frame (as the whiteout test does).
    for (let i = 0; i < 2000 && !(host.state === "overworld" && !live.blackout); i++) { tick(); await Promise.resolve(); }
    expect([host.state, !!live.blackout]).toEqual(['overworld', false]);
    await world('MtMoonB2F', 13, 8, []);
    trigger();
    until(() => host.state === 'battle', pulse, 3000);
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(2);
  });

  it('a win sets the event, returns to script 0, and the tail sets BIT_NO_BATTLES on (13,8) in the same pass', async () => {
    await world('MtMoonB2F', 13, 8, [mon(25, 100)]);
    trigger();
    until(() => host.state === 'battle', pulse, 3000);
    until(() => host.state !== 'battle', pulse, 15000);
    until(() => hasFlag('BEAT_MT_MOON_EXIT_SUPER_NERD') && settled(), pulse, 8000);
    expect(getMapScript('MtMoonB2F')).toBe(0);
    expect(noBattles()).toBe(true);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
  });

  it('the flag set in the fossil area survives save and Continue, and the debug toggle is untouched', async () => {
    let saved: string | null = null;
    vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } });
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    await world('MtMoonB2F', 13, 8, []);
    runMapScript(host.overworldDeps(), host.ow, true);
    expect(noBattles()).toBe(true);
    expect(isNoEncounters()).toBe(false);
    host.writeSave();
    await host.loadSavedGame();
    expect(noBattles()).toBe(true);
    expect(hasFlag('BEAT_MT_MOON_EXIT_SUPER_NERD')).toBe(true);
    expect(host.gameMap.mapData?.name).toBe('MtMoonB2F');
    vi.unstubAllGlobals();
  });
});
