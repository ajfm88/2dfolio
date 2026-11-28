import { afterEach, beforeAll, expect, it } from 'vitest';
import { BattleRandomState } from '../battle/battle_random_state';
import { installOverworldRandom } from '../overworld/overworld_random';
import { getPlayerId, initPlayerId, restorePlayerId, setPlayerName } from './player_state';
import { createPokemon, loadBattleData } from '../battle/data';
import { isFieldStatusStarter, isStarterPikachuBoxed, pokemonToBoxed } from '../pokemon_storage';

beforeAll(loadBattleData);
afterEach(() => { restorePlayerId(); setPlayerName('YELLOW'); installOverworldRandom(new BattleRandomState(() => 0)); });
it('draws high sub then low add with the inherited borrow and no third draw', () => {
  const reads = [1, 2, 3, 4]; let n=0;
  const owner = new BattleRandomState(() => reads[n++]);
  installOverworldRandom(owner); initPlayerId();
  expect(n).toBe(4); expect(getPlayerId()).toBe(0xfe05);
});
it('migrates absent and invalid IDs to zero and identifies a nonzero owner in party and box', () => {
  restorePlayerId(0x1234); setPlayerName('ASH');
  const mon=createPokemon(25, 5)!; mon.otName='ASH'; mon.otId=0x1234;
  expect(isFieldStatusStarter(mon)).toBe(true); expect(isStarterPikachuBoxed(pokemonToBoxed(mon))).toBe(true);
  mon.otId=0x4321; expect(isFieldStatusStarter(mon)).toBe(false);
  const owner = new BattleRandomState(() => { throw new Error('Continue drew Random'); });
  installOverworldRandom(owner); restorePlayerId(0x1234); expect(getPlayerId()).toBe(0x1234);
  restorePlayerId(undefined); expect(getPlayerId()).toBe(0);
  restorePlayerId(65536); expect(getPlayerId()).toBe(0);
});
