// MtMoon B2F_Script and MtMoonB2FDefaultScript (scripts/MtMoonB2F.asm), unit level. The rig-level tests stay in mt_moon.test.ts.
// B1 checkpoint-05b, notes/151-b1-plan.md §24.1 and §27.2 item 1.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from '../events';
import { Bag } from '../items';
import type { TextHandlerContext } from '../story/text_handlers';
import { loadBattleData } from '../battle/data';
import { encounterStep, loadWildEncounters } from '../battle/encounter';
import type { EncounterContext } from '../battle/encounter';
import { installOverworldRandom } from './overworld_random';
import { pinOverworldRandom } from '../test/overworld_random_pin';
import { TOGGLE, initializeToggleableObjectFlags, isToggledOff } from './toggleable_objects';
import { trainerMapScript } from './map_trainers';
import { applyFossilAreaNoBattles, mtMoonB2FScript } from './mt_moon_b2f';
import { noBattles, setNoBattles } from './no_battles';
import type { Player } from './player';
import type { Npc } from './npc';
import type { ScriptCommand } from '../script/types';

vi.mock('../audio', () => ({ playMusic: vi.fn(), stopMusic: vi.fn() }));
vi.mock('./map_trainers', async importOriginal => {
  const actual = await importOriginal<typeof import('./map_trainers')>();
  return { ...actual, trainerMapScript: vi.fn(actual.trainerMapScript) };
});

const at = (x: number, y: number) => ({ mapStepX: x, mapStepY: y }) as unknown as Player;
const sightState = () => ({ seenByTrainer: false, engagedNpc: null });
const textFor = (x: number, y: number): TextHandlerContext => ({
  hasFlag: () => false, bag: new Bag(), ownedCount: 0, facing: 'up', step: { x, y }, party: [],
});

beforeEach(() => {
  clearFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
  clearFlag('GOT_DOME_FOSSIL');
  clearFlag('GOT_HELIX_FOSSIL');
  clearFlag('EVENT_57E');
  setNoBattles(false);
  setMapScript('MtMoonB2F', 0);
  initializeToggleableObjectFlags();
  vi.mocked(trainerMapScript).mockClear();
});

describe('(13,8) pin: CheckDefeatedSuperNerd returns before CheckGotAFossil', () => {
  it('the trainer check does not run on (13,8) while the Super Nerd is unbeaten', () => {
    mtMoonB2FScript(at(13, 8), [], sightState(), textFor(13, 8));
    expect(trainerMapScript).not.toHaveBeenCalled();
  });

  it('control: the trainer check does run on the neighbouring tile (13,7), so the spy is live', () => {
    mtMoonB2FScript(at(13, 7), [], sightState(), textFor(13, 7));
    expect(trainerMapScript).toHaveBeenCalledTimes(1);
  });

  it('the blackout pass (a lost battle) holds the trigger back, and the trainer check still does not run (notes/151 §30)', () => {
    expect(run(13, 8, true)).toBeNull();
    expect(trainerMapScript).not.toHaveBeenCalled();
  });
});

const run = (x: number, y: number, lost = false) => mtMoonB2FScript(at(x, y), [], sightState(), textFor(x, y), lost);
const FOSSIL_AREA = [[11, 5], [12, 5], [13, 5], [14, 5], [11, 6], [12, 6], [13, 6], [14, 6],
  [11, 7], [12, 7], [13, 7], [14, 7], [11, 8], [12, 8], [13, 8], [14, 8]] as const;

describe('the outer tail of MtMoonB2F_Script (checkpoint-05b)', () => {
  it('does nothing while the Super Nerd is unbeaten, so a flag left set stays set', () => {
    setNoBattles(true);
    run(12, 6);
    expect(noBattles()).toBe(true);
  });

  it('once beaten, the sixteen fossil-area tiles set BIT_NO_BATTLES and every other tile clears it', () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    for (let x = 9; x <= 16; x++) {
      for (let y = 3; y <= 10; y++) {
        const inArea = FOSSIL_AREA.some(([ax, ay]) => ax === x && ay === y);
        setNoBattles(!inArea);
        run(x, y);
        expect([x, y, noBattles()]).toEqual([x, y, inArea]);
      }
    }
  });

  it('runs after a non-DEFAULT index too: script 13 on a blackout resets (no action), and the tail still applies', () => {
    // Flipped in checkpoint-06b: script 6 was inert here and is now the event's first walk, so the index is 13 (the lost
    // branch, MtMoonB2FResetScripts, which runs no commands).
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    setMapScript('MtMoonB2F', 13);
    expect(run(12, 6, true)).toBeNull();
    expect(noBattles()).toBe(true);
    expect(getMapScript('MtMoonB2F')).toBe(0);
  });

  it('applyFossilAreaNoBattles reads the player position, as ArePlayerCoordsInArray does', () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    applyFossilAreaNoBattles(at(14, 8));
    expect(noBattles()).toBe(true);
    applyFossilAreaNoBattles(at(15, 8));
    expect(noBattles()).toBe(false);
  });
});

describe('script 3, MtMoonB2FDefeatedSuperNerdScript (checkpoint-05b, §27.2 item 5)', () => {
  it('a win runs UpdateSprites, Delay3, SetEvent, wJoyIgnore 0, script 0, the tail, then the overworld loop, in that order', () => {
    setMapScript('MtMoonB2F', 3);
    const action = run(13, 8);
    expect(action?.type).toBe('script');
    if (action?.type !== 'script') throw new Error('expected a script');
    const commands = action.commands;
    expect(commands.map(c => c.type)).toEqual(['updateSprites', 'wait', 'setFlag', 'joyIgnore', 'setMapScript', 'callback', 'overworldLoop']);
    expect(commands[1]).toEqual({ type: 'wait', frames: 3 });
    expect(commands[2]).toEqual({ type: 'setFlag', flag: 'BEAT_MT_MOON_EXIT_SUPER_NERD' });
    expect(commands[3]).toEqual({ type: 'joyIgnore', mask: 'none' });
    expect(commands[4]).toEqual({ type: 'setMapScript', map: 'MtMoonB2F', state: 0 });
    expect(commands[6]).toEqual({ type: 'overworldLoop', resumeInput: true });
    // Before the event command runs, the tail sees the unbeaten state and does nothing.
    expect(noBattles()).toBe(false);
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    const tail = commands[5];
    if (tail.type !== 'callback') throw new Error('expected the tail callback');
    tail.fn();
    expect(noBattles()).toBe(true); // (13,8) is in the area: the tail runs after SetEvent, in the same pass
  });

  it('a lost battle resets to script 0 with no commands, and the event stays clear', () => {
    setMapScript('MtMoonB2F', 3);
    expect(run(13, 8, true)).toBeNull();
    expect(getMapScript('MtMoonB2F')).toBe(0);
    expect(hasFlag('BEAT_MT_MOON_EXIT_SUPER_NERD')).toBe(false);
  });

  it('a lost battle hides Jessie and James only when EVENT_57E was set (CheckAndResetEvent, checkpoint-06b sets it)', () => {
    setMapScript('MtMoonB2F', 3);
    const before = isToggledOff(TOGGLE.MT_MOON_B2F_JESSIE);
    run(13, 8, true);
    expect(isToggledOff(TOGGLE.MT_MOON_B2F_JESSIE)).toBe(before);
    setFlag('EVENT_57E');
    setMapScript('MtMoonB2F', 3);
    run(13, 8, true);
    expect(hasFlag('EVENT_57E')).toBe(false);
    expect([isToggledOff(TOGGLE.MT_MOON_B2F_JESSIE), isToggledOff(TOGGLE.MT_MOON_B2F_JAMES)]).toEqual([true, true]);
  });
});

describe('no wild encounter inside the fossil area once beaten (checkpoint-05b, §27.2 item 6)', () => {
  const context = (x: number, y: number): EncounterContext => {
    run(x, y); // the tail, as the pass before the step does
    return { inGrass: true, inWater: false, indoor: true, forest: false, controlled: false, movementBlocked: false,
      onDoorOrWarp: false, outsideMap: false, cooldown: 0, disabled: false, noBattles: noBattles() };
  };

  it('blocks every wild encounter on the fossil area and allows one just outside it', async () => {
    await loadBattleData();
    await loadWildEncounters('MtMoonB2F');
    pinOverworldRandom(0); // hRandomAdd 0 is below the grass rate, so an unblocked step encounters
    installOverworldRandom({ hRandomAdd: 0, hRandomSub: 0, carry: 0, random: () => { throw new Error('no Random'); } });
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    for (const [x, y] of FOSSIL_AREA) expect([x, y, encounterStep(context(x, y), 1)]).toEqual([x, y, null]);
    expect(encounterStep(context(10, 8), 1)).not.toBeNull();
    expect(encounterStep(context(15, 8), 1)).not.toBeNull();
  });
});

// B1 checkpoint-05c: scripts 4 and 5 (notes/151-b1-plan.md §27.3 items 2 and 4), through the dispatch.
const scriptOf = (x: number, y: number, lost = false) => {
  const action = run(x, y, lost);
  return action?.type === 'script' ? action.commands : action;
};
const sawTrainerCheck = () => vi.mocked(trainerMapScript).mock.calls.length > 0;

describe('script 4 (MoveSuperNerd): the tile picks the path, and the Pikachu helper only on its own tiles', () => {
  beforeEach(() => setMapScript('MtMoonB2F', 4));

  it.each([
    [12, 7, ['tryPikachuMovement', 'setMapScript', 'moveNpc'], 'mtMoonDomeFossil', ['right', 'up']],
    [11, 6, ['setMapScript', 'moveNpc'], null, ['right', 'up']],
    [12, 5, ['setMapScript', 'moveNpc'], null, ['right', 'up']],
    [13, 7, ['tryPikachuMovement', 'setMapScript', 'moveNpc'], 'mtMoonHelixFossil', ['up']],
    [14, 6, ['setMapScript', 'moveNpc'], null, ['up']],
    [14, 5, ['setMapScript', 'moveNpc'], null, ['up']],
  ] as const)('(%i,%i): %j, Pikachu %s, path %j', (x, y, sequence, caller, path) => {
    const commands = scriptOf(x, y) as Array<{ type: string; caller?: string; path?: string[] }>;
    expect(commands.map(c => c.type)).toEqual(sequence);
    expect(commands.find(c => c.type === 'tryPikachuMovement')?.caller ?? null).toBe(caller);
    expect(commands.find(c => c.type === 'moveNpc')?.path).toEqual(path);
  });

  it('the no-match fall-through is the trainer check, and the script stays at 4', () => {
    expect(scriptOf(10, 8)).toBeNull();
    expect(sawTrainerCheck()).toBe(true);
    expect(getMapScript('MtMoonB2F')).toBe(4);
  });

  it('the Dome Pikachu tile (12,7) and the Helix Pikachu tile (13,7) each start their own call', () => {
    expect(scriptOf(12, 7)).not.toBeNull();
    expect((scriptOf(13, 7) as { type: string }[]).some(c => c.type === 'moveNpc')).toBe(true);
  });

  it('the blackout pass is held back, with no trainer check, as for text 1 (§30.5)', () => {
    expect(run(12, 7, true)).toBeNull();
    expect(sawTrainerCheck()).toBe(false);
    expect(getMapScript('MtMoonB2F')).toBe(4);
  });
});

describe('script 5 (TakesOtherFossil): waits for the walk, then text 11 and the other fossil', () => {
  beforeEach(() => setMapScript('MtMoonB2F', 5));

  it('returns while scripted NPC movement runs (BIT_SCRIPTED_NPC_MOVEMENT), and stays at 5', () => {
    const walking = { data: { id: 'super_nerd' }, movement: { scripted: true } } as unknown as Npc;
    expect(mtMoonB2FScript(at(13, 7), [walking], sightState(), textFor(13, 7))).toBeNull();
    expect(getMapScript('MtMoonB2F')).toBe(5);
  });

  it('once the walk has read its terminator, the script runs: text 11 and the hide', () => {
    setFlag('GOT_DOME_FOSSIL');
    const commands = scriptOf(13, 7) as ScriptCommand[];
    expect(commands.find(c => c.type === 'hideObject')).toEqual({ type: 'hideObject', toggle: TOGGLE.MT_MOON_B2F_FOSSIL_2 });
    expect(commands.find(c => c.type === 'setMapScript')).toEqual({ type: 'setMapScript', map: 'MtMoonB2F', state: 0 });
  });

  it('the tail runs for script 5 too (the BIT_NO_BATTLES tail keeps running for every index)', () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    setFlag('GOT_DOME_FOSSIL');
    scriptOf(13, 7);
    expect(noBattles()).toBe(true);
  });

  it('the blackout pass is held back', () => {
    expect(run(13, 7, true)).toBeNull();
    expect(getMapScript('MtMoonB2F')).toBe(5);
  });
});
