// B1 checkpoint-06b: the Jessie and James event through the map-script dispatch (notes/151-b1-plan.md §40.1–40.4), unit
// level. The rig-level run (walks, battle, fade, save) is mt_moon_jessie_james.test.ts.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from '../events';
import { Bag } from '../items';
import type { TextHandlerContext } from '../story/text_handlers';
import { installOverworldRandom } from './overworld_random';
import { TOGGLE, initializeToggleableObjectFlags, isToggledOff } from './toggleable_objects';
import { trainerMapScript } from './map_trainers';
import { mtMoonB2FScript } from './mt_moon_b2f';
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
const run = (x: number, y: number, lost = false) => mtMoonB2FScript(at(x, y), [], sightState(), textFor(x, y), lost);
const commandsOf = (x: number, y: number, lost = false): ScriptCommand[] => {
  const action = run(x, y, lost);
  if (action?.type !== 'script') throw new Error(`expected a script, got ${JSON.stringify(action)}`);
  return action.commands;
};
const types = (commands: ScriptCommand[]) => commands.map(c => c.type);

beforeEach(() => {
  clearFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
  clearFlag('BEAT_MT_MOON_3_JESSIE_JAMES');
  clearFlag('EVENT_57E');
  clearFlag('GOT_DOME_FOSSIL');
  clearFlag('GOT_HELIX_FOSSIL');
  setMapScript('MtMoonB2F', 0);
  initializeToggleableObjectFlags();
  installOverworldRandom({ hRandomAdd: 0, hRandomSub: 0, carry: 0, random: () => { throw new Error('no Random'); } });
  vi.mocked(trainerMapScript).mockClear();
});

describe('the Jessie and James trigger at (3,5) (checkpoint-06b, §40.1)', () => {
  it('acts only on (3,5), while the event is clear and the pass is not the blackout pass', () => {
    expect(run(3, 5)?.type).toBe('script');
    expect(run(3, 4)).toBeNull();
    expect(run(4, 5)).toBeNull();
    setFlag('BEAT_MT_MOON_3_JESSIE_JAMES');
    expect(run(3, 5)).toBeNull();
    clearFlag('BEAT_MT_MOON_3_JESSIE_JAMES');
    // The blackout pass holds the trigger back (the blackout host takes only a trainer action): nothing starts.
    expect(run(3, 5, true)).toBeNull();
    expect(getMapScript('MtMoonB2F')).toBe(0);
  });

  // §24.2 / review §42 mutation (g): MtMoonB2FDefaultScript calls the Jessie check after the either-fossil branch, not
  // inside it. Taking a fossil and walking out over (3,5) is the main real path, so the trigger must fire with either set.
  it.each(['GOT_DOME_FOSSIL', 'GOT_HELIX_FOSSIL'] as const)('still fires at (3,5) after the Super Nerd and with %s set', fossil => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    setFlag(fossil);
    const commands = commandsOf(3, 5);
    expect(types(commands)).toContain('showObject');
    expect(commands).toContainEqual(expect.objectContaining({ type: 'setMapScript', state: 6 }));
  });

  it("runs the cartridge's order: music, both shows, text 12 with its '!', the simulated PAD_UP, then 6 to 12 in one pass", () => {
    const commands = commandsOf(3, 5);
    expect(types(commands)).toEqual([
      'callback', 'joyIgnore', 'showObject', 'wait', 'showObject', 'wait',
      'displayOpen', 'printText', 'wait', 'facePlayer', 'emotionBubble', 'wait', 'displayClose',
      'setMapScript', 'joyIgnore', 'pushPlayer',
      // script 6: all ignored, Delay3, state 7, MoveSprite Jessie
      'joyIgnore', 'wait', 'setMapScript', 'moveNpc',
      // 7 (its walk's wait, falls through), 8 (Jessie rests DOWN), 9 (state 10, MoveSprite James, all ignored)
      'joyIgnore', 'restNpc', 'setMapScript', 'moveNpc', 'joyIgnore',
      // 10 (its walk's wait, falls through), 11 (James rests LEFT, Delay3, SELECT|START|PAD_CTRL_PAD, text 13)
      'joyIgnore', 'restNpc', 'wait', 'joyIgnore', 'displayOpen', 'printText', 'displayClose',
      // 12 (wJoyIgnore 0, EVENT_57E, state 13, the battle)
      'joyIgnore', 'setFlag', 'setMapScript', 'startBattle',
    ]);
    expect(commands.filter(c => c.type === 'showObject')).toEqual([
      { type: 'showObject', toggle: TOGGLE.MT_MOON_B2F_JESSIE }, { type: 'showObject', toggle: TOGGLE.MT_MOON_B2F_JAMES },
    ]);
    expect(commands.find(c => c.type === 'pushPlayer')).toEqual({ type: 'pushPlayer', direction: 'up' });
    expect(commands.find(c => c.type === 'emotionBubble')).toEqual({ type: 'emotionBubble', target: 'player' });
    expect(commands.find(c => c.type === 'facePlayer')).toEqual({ type: 'facePlayer', direction: 'up' });
    expect(commands.filter(c => c.type === 'printText').map(c => (c as { program: string }).program))
      .toEqual(['_MtMoonJessieJamesText1', 'MtMoonB2FText13']);
  });

  it('Jessie walks LEFT_FAST six times and James five, both fast, keeping their status and clearing their bytes first', () => {
    const moves = commandsOf(3, 5).filter(c => c.type === 'moveNpc') as Array<
      { npcId: string; path: string[]; modes: string[]; options: unknown }>;
    expect(moves.map(m => [m.npcId, m.path.length, [...new Set(m.path)], [...new Set(m.modes)]]))
      .toEqual([['jessie', 6, ['left'], ['fast']], ['james', 5, ['left'], ['fast']]]);
    expect(moves.map(m => m.options)).toEqual([{ keepStatus: true, bytesToFF: true }, { keepStatus: true, bytesToFF: true }]);
  });

  it('the state is 6 when the simulated step begins, then 7, 10 and 13 as the walks and battle start', () => {
    const commands = commandsOf(3, 5);
    expect(commands.filter(c => c.type === 'setMapScript').map(c => (c as { state: number }).state)).toEqual([6, 7, 10, 13]);
    expect(commands.find(c => c.type === 'startBattle')).toEqual({
      type: 'startBattle', trainerClass: 'ROCKET', partyIndex: 41,
      endBattleLabels: { win: 'MtMoonB2FJessieJamesEndBattleText', lose: 'MtMoonB2FJessieJamesEndBattleText' },
    });
  });

  it('the trainer check runs on the trigger pass before the trigger (the trainer check is not skipped)', () => {
    run(3, 5);
    expect(trainerMapScript).toHaveBeenCalledTimes(1);
  });
});

describe('scripts 6 to 15 through the dispatch (checkpoint-06b, §40.2–40.4)', () => {
  it('script 7 and script 10 return while scripted NPC movement runs, and stay where they are', () => {
    const walking = { data: { id: 'jessie' }, movement: { scripted: true } } as unknown as Npc;
    for (const state of [7, 10]) {
      setMapScript('MtMoonB2F', state);
      expect(mtMoonB2FScript(at(3, 5), [walking], sightState(), textFor(3, 5))).toBeNull();
      expect(getMapScript('MtMoonB2F')).toBe(state);
    }
  });

  it('script 7 with the walk finished falls through 8, 9, 10, 11 and 12 in one pass, ending at the battle', () => {
    setMapScript('MtMoonB2F', 7);
    expect(types(commandsOf(3, 5))).toEqual([
      'joyIgnore',                                                          // 7
      'restNpc',                                                            // 8: Jessie DOWN
      'setMapScript', 'moveNpc', 'joyIgnore',                               // 9: state 10, James walks
      'joyIgnore',                                                          // 10
      'restNpc', 'wait', 'joyIgnore', 'displayOpen', 'printText', 'displayClose', // 11: James LEFT, text 13
      'joyIgnore', 'setFlag', 'setMapScript', 'startBattle',                // 12
    ]);
  });

  it('script 13 after a win: both rest DOWN, text 14 over the map music, the theme, then state 14', () => {
    setMapScript('MtMoonB2F', 13);
    const commands = commandsOf(3, 5);
    expect(types(commands)).toEqual([
      'joyIgnore', 'restNpc', 'restNpc', 'joyIgnore', 'displayOpen', 'printText', 'wait', 'displayClose',
      'callback', 'joyIgnore', 'setMapScript',
    ]);
    expect(commands.filter(c => c.type === 'restNpc')).toEqual([
      { type: 'restNpc', npcId: 'jessie', facing: 'down' }, { type: 'restNpc', npcId: 'james', facing: 'down' },
    ]);
    expect(commands.find(c => c.type === 'printText')).toEqual({ type: 'printText', program: '_MtMoonJessieJamesText4' });
    expect(commands.find(c => c.type === 'wait')).toEqual({ type: 'wait', frames: 64 });
    expect(commands[commands.length - 1]).toEqual({ type: 'setMapScript', map: 'MtMoonB2F', state: 14 });
  });

  it('script 13 after a lost battle resets with no action: EVENT_57E clear, both hidden, script 0', () => {
    setFlag('EVENT_57E');
    setMapScript('MtMoonB2F', 13);
    expect(run(3, 4, true)).toBeNull();
    expect(getMapScript('MtMoonB2F')).toBe(0);
    expect(hasFlag('EVENT_57E')).toBe(false);
    expect([isToggledOff(TOGGLE.MT_MOON_B2F_JESSIE), isToggledOff(TOGGLE.MT_MOON_B2F_JAMES)]).toEqual([true, true]);
  });

  it('script 14 is GBFadeOutToBlack, both hides (each with UpdateSprites), UpdateSprites, Delay3 and GBFadeInFromBlack', () => {
    setMapScript('MtMoonB2F', 14);
    const commands = commandsOf(3, 4);
    expect(types(commands)).toEqual([
      'joyIgnore', 'gbFade', 'hideObject', 'updateSprites', 'hideObject', 'updateSprites', 'updateSprites', 'wait', 'gbFade', 'setMapScript',
    ]);
    expect(commands.filter(c => c.type === 'gbFade')).toEqual([{ type: 'gbFade', direction: 'out' }, { type: 'gbFade', direction: 'in' }]);
    expect(commands.filter(c => c.type === 'hideObject')).toEqual([
      { type: 'hideObject', toggle: TOGGLE.MT_MOON_B2F_JESSIE }, { type: 'hideObject', toggle: TOGGLE.MT_MOON_B2F_JAMES },
    ]);
    expect(commands[commands.length - 1]).toEqual({ type: 'setMapScript', map: 'MtMoonB2F', state: 15 });
  });

  it('script 15 is PlayDefaultMusic, the unignored joypad, the event set, EVENT_57E reset, and script 0', () => {
    setMapScript('MtMoonB2F', 15);
    expect(commandsOf(3, 4)).toEqual([
      { type: 'restoreMapMusic' },
      { type: 'joyIgnore', mask: 'none' },
      { type: 'setFlag', flag: 'BEAT_MT_MOON_3_JESSIE_JAMES' },
      { type: 'clearFlag', flag: 'EVENT_57E' },
      { type: 'setMapScript', map: 'MtMoonB2F', state: 0 },
    ]);
  });

  it('after the event, (3,5) does nothing', () => {
    setFlag('BEAT_MT_MOON_3_JESSIE_JAMES');
    expect(run(3, 5)).toBeNull();
    expect(getMapScript('MtMoonB2F')).toBe(0);
  });
});
