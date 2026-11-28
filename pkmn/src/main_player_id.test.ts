import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { host, loadMainBattleRig, resetMainBattleRig, mon } from './test/main_battle_rig';
import { saveGame } from './save';
import { Bag } from './items';
import { getPlayerId, restorePlayerId } from './core/player_state';
import { A } from './battle/battle_state';
import { isThisPartyMonStarterPikachu } from './battle/battle_pikachu';
beforeAll(() => loadMainBattleRig());
beforeEach(resetMainBattleRig);
afterEach(() => { host.reset(); restorePlayerId(); vi.restoreAllMocks(); });
it('Continue restores player ID and owned and foreign OT IDs into the real battle input', async () => {
  let saved: string | null = null;
  vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } });
  const owned = mon(25, 5), foreign = mon(25, 5);
  owned.otName = 'ASH'; owned.otId = 0x1234; foreign.otName = 'ASH'; foreign.otId = 0x4321;
  saveGame('Route1', 5, 5, 'down', [owned, foreign], new Bag(), 3000, new Set(), ['GOT_STARTER'], [], 0, 90, 128, [[]], 0, [], [], 'ASH', 'GARY', undefined, undefined, {}, undefined, 3, 0, 0x1234);
  restorePlayerId(0);
  const random = vi.spyOn(host.random, 'random');
  await host.loadSavedGame();
  expect(getPlayerId()).toBe(0x1234); expect(random).not.toHaveBeenCalled();
  host.startBattle(mon(19, 3));
  const state = host.session!.state;
  expect(state.readBE(A.wPlayerID)).toBe(0x1234);
  expect(state.readBE(A.wPartyMons + 12)).toBe(0x1234);
  expect(state.readBE(A.wPartyMons + 44 + 12)).toBe(0x4321);
  state.wWhichPokemon = 0; expect(isThisPartyMonStarterPikachu(state)).toBe(true);
  state.wWhichPokemon = 1; expect(isThisPartyMonStarterPikachu(state)).toBe(false);
});


it('New Game initializes an ID that the real save and Continue retain', async () => {
  let saved: string | null = null;
  vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } });
  host.state = 'main_menu'; host.mainMenu.show(true);
  const menu = vi.spyOn(host.mainMenu, 'update').mockReturnValue('new_game');
  host.random.hRandomAdd = 0x34; host.random.hRandomSub = 0x12;
  vi.spyOn(host.random, 'readDIV').mockReturnValue(0);
  const random = vi.spyOn(host.random, 'random');
  host.gameTick();
  for (let i = 0; i < 20; i++) host.gameTick();
  expect(host.state).toBe('oak_speech');
  const id = getPlayerId(); expect(id).toBe(0x1234);
  host.writeSave();
  expect(JSON.parse(saved!).playerId).toBe(id);
  restorePlayerId(0);
  host.state = 'main_menu'; menu.mockReturnValue('continue'); host.gameTick();
  random.mockClear(); // The menu tick itself runs VBlank; the Continue loader must not draw.
  await host.finishFade();
  await vi.waitFor(() => expect(host.state).toBe('overworld'));
  expect(getPlayerId()).toBe(id); expect(random).not.toHaveBeenCalled();
});
