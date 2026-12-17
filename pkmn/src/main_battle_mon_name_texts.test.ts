// The two battle texts that print wBattleMonNick from a bare PrintText (engine/battle/core.asm: AnyMoveToSelect's
// NoMovesLeftText and PrintGhostText's ScaredText), through the real main loop and the real text runner.
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, row, tick, until, world } from './test/main_battle_rig';
import type { GameButton } from './core';

beforeAll(() => loadMainBattleRig());
beforeEach(resetMainBattleRig);
afterEach(() => { host.reset(); vi.restoreAllMocks(); });
const pulse = (): GameButton[] => frameNow() % 8 < 4 ? ['a'] : [];
const logged = (label: string): boolean => host.session?.textLog.some(entry => entry.label === label) ?? false;

it('a Pokémon with no PP left says so by name, then uses STRUGGLE', async () => {
  const pikachu = mon(25, 20); pikachu.nickname = 'SPARKY';
  pikachu.moves = [{ id: 'TACKLE', pp: 0, maxPp: 35 }];
  await world('Route1', 5, 5, [pikachu]);
  host.startBattle(mon(16, 20));
  until(() => logged('NoMovesLeftText'), pulse, 4000);
  for (let frame = 0; frame < 40; frame++) tick();
  expect([row(14).trim(), row(16).trim()]).toEqual([expect.stringContaining('SPARKY has no'), expect.stringContaining('moves left!')]);
  until(() => host.session?.state.wPlayerMoveNum === 165, pulse, 4000);
});

it('a Pokémon facing a Tower ghost is too scared to move, by name', async () => {
  const pikachu = mon(25, 20); pikachu.nickname = 'SPARKY';
  await world('Route1', 5, 5, [pikachu]);
  host.startBattle(mon(92, 5));
  until(() => host.session !== null, pulse, 4000);
  host.session!.state.wCurMap = 0x90; // POKEMON_TOWER_3F, without the SILPH SCOPE: IsGhostBattle
  until(() => logged('ScaredText'), pulse, 6000);
  for (let frame = 0; frame < 40; frame++) tick();
  expect([row(14).trim(), row(16).trim()]).toEqual([expect.stringContaining('SPARKY is too'), expect.stringContaining('scared to move!')]);
});
