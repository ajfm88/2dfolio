import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { getMapScript, getAllFlags, restoreFlags, restoreMapScripts, restorePikachuMapScriptFlags,
  setFlag, setMapScript, setPikachuMapScriptActive, isPikachuMapScriptActive } from '../events';
import { getPlayerId, setPlayerName } from '../core/player_state';
import { host, loadMainBattleRig, mon, resetMainBattleRig, world } from '../test/main_battle_rig';
import { enablePikachuFollowing } from '../pikachu/pikachu_following';
import { isPikachuFollowingDisabled } from '../pikachu/pikachu_following';

beforeAll(() => loadMainBattleRig());
beforeEach(resetMainBattleRig);
afterEach(() => { enablePikachuFollowing(); });

it('Continue restores the Bike Voucher, Fan Club flags, saved script 1 and the Pikachu map bit', async () => {
  const pika = mon(25);
  pika.otName = 'ASH'; pika.otId = getPlayerId(); setPlayerName('ASH');
  await world('PokemonFanClub', 2, 6, [pika]);
  host.bag.add('BIKE_VOUCHER');
  setFlag('GOT_BIKE_VOUCHER'); setFlag('LEFT_FANCLUB_AFTER_BIKE_VOUCHER'); setFlag('SEEL_FAN_BOAST');
  setMapScript('PokemonFanClub', 1); setPikachuMapScriptActive(true);

  const previous = globalThis.localStorage;
  let saved: string | null = null;
  globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
    removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
  try {
    host.writeSave();
    restoreFlags([]); restoreMapScripts({}); restorePikachuMapScriptFlags(0); host.bag.items.splice(0);
    await host.loadSavedGame();
  } finally { globalThis.localStorage = previous; }

  expect(host.gameMap.mapData?.name).toBe('PokemonFanClub');
  expect(host.bag.getCount('BIKE_VOUCHER')).toBe(1);
  expect(getAllFlags()).toEqual(expect.arrayContaining(['GOT_BIKE_VOUCHER', 'LEFT_FANCLUB_AFTER_BIKE_VOUCHER', 'SEEL_FAN_BOAST']));
  expect(getMapScript('PokemonFanClub')).toBe(1);
  expect(isPikachuMapScriptActive()).toBe(true);
});

it('loads through the city door and back to city warp 2 with Pikachu following on each map', async () => {
  const pika = mon(25);
  await world('VermilionCity', 9, 14, [pika]);
  expect(host.pikachuFollower.visible).toBe(true);
  expect(isPikachuFollowingDisabled()).toBe(false);

  await host.handleWarpLoad('PokemonFanClub', 0);
  await host.finishFade();
  expect(host.gameMap.mapData?.name).toBe('PokemonFanClub');
  expect(host.pikachuFollower.visible).toBe(true);
  expect(isPikachuFollowingDisabled()).toBe(false);

  await host.handleWarpLoad('VermilionCity', 1);
  await host.finishFade();
  expect(host.gameMap.mapData?.name).toBe('VermilionCity');
  expect(isPikachuFollowingDisabled()).toBe(false);
});
