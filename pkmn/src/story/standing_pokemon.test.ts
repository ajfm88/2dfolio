vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }));
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearFlag, getMapScript, hasFlag, resetMiscFlags } from '../events';
import { loadBattleData } from '../battle/data';
import { POKEDEX_ORDER } from '../battle/battle_state';
import { TOGGLE } from '../overworld/toggleable_objects';
import type { Npc } from '../overworld/npc';
import {
  ARTICUNO, STANDING_POKEMON, clearStandingBattle, standingBattleAction, standingBattlePending, standingBattleWon, standingTalkScript,
} from './standing_pokemon';

beforeAll(() => loadBattleData());
beforeEach(() => { resetMiscFlags(); clearFlag('EVENT_BEAT_ARTICUNO'); clearStandingBattle(); });
afterEach(() => { clearStandingBattle(); vi.restoreAllMocks(); });

/** A standing Pokemon's talk command list, with the callback that the box's close runs. */
function talkCommands() {
  return standingTalkScript(ARTICUNO) as { type: string; [key: string]: unknown }[];
}

/** The talk's callback command: the music, the result script and the pending battle. */
function talkCallback(): () => void {
  const command = talkCommands().find(entry => entry.type === 'callback');
  if (!command || typeof command.fn !== 'function') throw new Error('the talk has no callback');
  return command.fn as () => void;
}

describe('the ARTICUNO row', () => {
  it('is the Seafoam B4F object 3: ARTICUNO at level 50 wild, its event, its toggle and its text', () => {
    expect(ARTICUNO).toEqual({
      mapName: 'SeafoamIslandsB4F', object: 3, species: 'ARTICUNO', dex: 144, level: 50, event: 'EVENT_BEAT_ARTICUNO',
      toggle: 0xeb, textId: 3, textProgram: 'SeafoamIslandsB4FArticunoBattleText', resultScript: 4,
    });
    expect(ARTICUNO.toggle).toBe(TOGGLE.ARTICUNO);
    expect(STANDING_POKEMON).toEqual([ARTICUNO]);
  });

  it('the talk prints its text, plays its cry and then runs its callback (the music, the script and the pending battle)', () => {
    const commands = talkCommands();
    expect(commands).toContainEqual(expect.objectContaining({ type: 'printText', program: 'SeafoamIslandsB4FArticunoBattleText' }));
    expect(commands).toContainEqual(expect.objectContaining({ type: 'playCry', species: POKEDEX_ORDER.indexOf(144) + 1 }));
    const order = commands.map(command => command.type);
    expect(order.indexOf('printText')).toBeLessThan(order.indexOf('playCry'));
    expect(order.indexOf('playCry')).toBeLessThan(order.indexOf('callback'));
    expect(standingBattlePending(), 'nothing waits before the talk closes').toBe(false);
  });

  it('the callback sets the result script and the pending battle, and the next pass starts the wild ARTICUNO at level 50', () => {
    const callback = talkCallback();
    expect(standingBattleAction('SeafoamIslandsB4F'), 'no battle before the callback').toBeNull();
    callback();
    expect([standingBattlePending(), getMapScript('SeafoamIslandsB4F')]).toEqual([true, 4]);
    expect(standingBattleAction('SeafoamIslandsB3F'), 'another map does not take it').toBeNull();
    const action = standingBattleAction('SeafoamIslandsB4F');
    expect(action?.type).toBe('startBattle');
    expect(action).toMatchObject({ pokemon: { level: 50 } });
    expect(String((action as { pokemon: { species: { name: string } } }).pokemon.species.name).toUpperCase()).toBe('ARTICUNO');
    expect([standingBattlePending(), standingBattleAction('SeafoamIslandsB4F')]).toEqual([false, null]);
  });

  it('a won, caught or run-away result sets the event, hides the sprite and updates the sprites', () => {
    const npc = { data: { objectId: 3 }, hidden: false } as unknown as Npc;
    const other = { data: { objectId: 1 }, hidden: false } as unknown as Npc;
    const updateSprites = vi.fn();
    standingBattleWon(ARTICUNO, [other, npc], updateSprites);
    expect([hasFlag('EVENT_BEAT_ARTICUNO'), npc.hidden, other.hidden, updateSprites.mock.calls.length]).toEqual([true, true, false, 1]);
  });

  it('a battle that has started leaves nothing waiting: a lost one cannot start again, and the row sets no event or hidden sprite', () => {
    const npc = { data: { objectId: 3 }, hidden: false } as unknown as Npc;
    const callback = talkCallback();
    callback();
    expect(standingBattleAction('SeafoamIslandsB4F')?.type).toBe('startBattle');
    expect([standingBattlePending(), standingBattleAction('SeafoamIslandsB4F'), hasFlag('EVENT_BEAT_ARTICUNO'), npc.hidden])
      .toEqual([false, null, false, false]);
  });
});
