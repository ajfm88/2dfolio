vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }));
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearFlag, getMapScript, hasFlag, resetMiscFlags } from '../events';
import { loadBattleData } from '../battle/data';
import { POKEDEX_ORDER } from '../battle/battle_state';
import { TOGGLE } from '../overworld/toggleable_objects';
import type { Npc } from '../overworld/npc';
import {
  ARTICUNO, MOLTRES, STANDING_POKEMON, clearStandingBattle, standingBattleAction, standingBattlePending, standingBattleWon,
  standingTalkScript, takeFoughtStandingPokemon,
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
    expect(STANDING_POKEMON).toEqual([ARTICUNO, MOLTRES]);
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

describe('the MOLTRES row (I1 checkpoint-04b)', () => {
  /** MOLTRES' talk command list, and the callback that the box's close runs. */
  function moltresTalk() {
    const commands = standingTalkScript(MOLTRES) as { type: string; [key: string]: unknown }[];
    const callback = commands.find(entry => entry.type === 'callback')?.fn as (() => void) | undefined;
    if (!callback) throw new Error('the talk has no callback');
    return { commands, callback };
  }

  it('is VictoryRoad2F object 6: MOLTRES at level 50 wild, EVENT_BEAT_MOLTRES, toggle $5B, text 6 and result script 2', () => {
    expect(MOLTRES).toEqual({
      mapName: 'VictoryRoad2F', object: 6, species: 'MOLTRES', dex: 146, level: 50, event: 'EVENT_BEAT_MOLTRES',
      toggle: 0x5b, textId: 6, textProgram: 'VictoryRoad2FMoltresBattleText', resultScript: 2,
    });
    expect(MOLTRES.toggle).toBe(TOGGLE.MOLTRES);
  });

  it('the talk prints the before-battle text, plays the cry, then its callback sets script 2 and the pending battle', () => {
    const { commands, callback } = moltresTalk();
    expect(commands).toContainEqual(expect.objectContaining({ type: 'printText', program: 'VictoryRoad2FMoltresBattleText' }));
    expect(commands).toContainEqual(expect.objectContaining({ type: 'playCry', species: POKEDEX_ORDER.indexOf(146) + 1 }));
    expect(standingBattlePending()).toBe(false);
    callback();
    expect([standingBattlePending(), getMapScript('VictoryRoad2F')]).toEqual([true, 2]);
  });

  it('the battle is a wild MOLTRES at level 50 on 2F, and its row is handed out once, by its own map, after the battle', () => {
    moltresTalk().callback();
    expect(standingBattleAction('VictoryRoad1F'), 'another floor does not take it').toBeNull();
    const action = standingBattleAction('VictoryRoad2F');
    expect(action).toMatchObject({ type: 'startBattle', pokemon: { level: 50 } });
    expect(String((action as { pokemon: { species: { name: string } } }).pokemon.species.name).toUpperCase()).toBe('MOLTRES');
    expect(takeFoughtStandingPokemon('VictoryRoad2F')).toBe(MOLTRES);
    expect(takeFoughtStandingPokemon('VictoryRoad2F'), 'the second take finds nothing').toBeUndefined();
  });

  it('a battle that was not a row\'s is handed out as nothing, and a row taken on the wrong map is forgotten', () => {
    expect(takeFoughtStandingPokemon('VictoryRoad2F')).toBeUndefined();
    moltresTalk().callback();
    standingBattleAction('VictoryRoad2F');
    expect(takeFoughtStandingPokemon('VictoryRoad3F'), 'a take for another map gives nothing').toBeUndefined();
    expect(takeFoughtStandingPokemon('VictoryRoad2F'), 'and the row is gone after it').toBeUndefined();
  });

  it('clearStandingBattle forgets a battle that has been started, so a reset leaves no row for the next result', () => {
    moltresTalk().callback();
    standingBattleAction('VictoryRoad2F');
    clearStandingBattle();
    expect(takeFoughtStandingPokemon('VictoryRoad2F')).toBeUndefined();
  });
});
