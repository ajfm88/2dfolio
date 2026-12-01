import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { host, loadMainBattleRig, resetMainBattleRig, world, mon, tick, frameNow, until, output } from './test/main_battle_rig';
import { getCompletedTradeFlags, inGameTradeOffer, loadInGameTrades, restoreCompletedTradeFlags } from './in_game_trades';
import { TradeMovieProgram } from './battle/trade_movie';
import { TradeReturnProgram } from './battle/trade_return';
import { TradeFieldDisplay } from './overworld/trade_field';
import { tradeDialogue } from './story/trade_dialogue';
import { getActiveScript } from './script/script_controller';
import { TextBox } from './text/textbox';
import { getOwnedList, getSeenList } from './pokedex_state';
import { loadGame } from './save';
import type { GameButton } from './core';

beforeAll(async () => { await loadMainBattleRig(); await loadInGameTrades(); });
beforeEach(() => {
  resetMainBattleRig(); restoreCompletedTradeFlags();
  const fetchJson = globalThis.fetch;
  vi.stubGlobal('fetch', async (path: string) => path.endsWith('.tilemap')
    ? new Response(new Uint8Array(readFileSync('static/' + path))) : fetchJson(path));
  let saved: string | null = null;
  vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } });
});
afterEach(() => { host.reset(); restoreCompletedTradeFlags(); vi.restoreAllMocks(); });

function interact() {
  const kid = host.overworldDeps().npcs.find(npc => npc.data.id === 'gameboy_kid')!;
  host.player.setTilePosition(kid.tileX, kid.tileY + 2);
  host.player.direction = 'up';
  for (let i = 0; i < 4; i++) tick();
  until(() => host.state === 'script', () => frameNow() % 8 < 4 ? ['a'] : []);
}
function press(): GameButton[] { return frameNow() % 4 === 0 ? ['a'] : []; }
function content(pixels: ArrayLike<number>): number {
  const colors = new Set<number>();
  for (let i = 0; i < pixels.length; i += 4) colors.add(pixels[i] << 16 | pixels[i + 1] << 8 | pixels[i + 2]);
  return colors.size;
}

it.each([0x03ff, 1 << 9])('round-trips trade flags %i through writeSave and Continue', async flags => {
  await world('Route2TradeHouse', 2, 2, [mon(35)]);
  restoreCompletedTradeFlags(flags);
  host.writeSave();
  expect(loadGame()?.completedInGameTradeFlags).toBe(flags);
  restoreCompletedTradeFlags();
  await host.loadSavedGame();
  expect(getCompletedTradeFlags()).toBe(flags);
  for (let index = 0; index < 10; index++)
    expect(inGameTradeOffer(index).text).toBe(flags & (1 << index) ? 'AfterTrade' : 'WannaTrade');
});

it.each([false, true])('runs the real movie, field return and retained result text (forced evolution %s)', async forced => {
  const given = mon(forced ? 104 : 35, 19);
  given.nickname = 'BUD'; given.otName = 'BLUE'; given.otId = 0x1234;
  await world('Route2TradeHouse', 2, 2, [given, mon(19)]);
  const texts = vi.spyOn(TextBox.prototype, 'print');
  const movies = vi.spyOn(TradeMovieProgram.prototype, 'advance');
  const returns = vi.spyOn(TradeReturnProgram.prototype, 'advance');
  const reload = vi.spyOn(TradeFieldDisplay.prototype, 'loadScreenTilesFromBuffer2');
  const status = () => texts.mock.calls.flatMap(([request]) => 'program' in request ? [request.program] : []);
  const original = [...host.playerParty], dex = [getOwnedList(), getSeenList()];
  if (forced) host.startScript(tradeDialogue(9, host.playerParty));
  else interact();

  until(() => status().includes('ConnectCableText'), press);
  expect(getCompletedTradeFlags()).toBe(forced ? 512 : 2);
  until(() => host.tradeLoading, press);
  await vi.waitFor(() => expect(host.tradeLoading).toBe(false));
  until(() => movies.mock.calls.length > 95, press);
  const movie = movies.mock.instances[0] as TradeMovieProgram;
  expect(movie.input.playerMon).toMatchObject({ name: forced ? 'CUBONE' : 'CLEFAIRY', otName: 'BLUE', otId: 0x1234 });
  expect(movie.input.enemyMon).toMatchObject({ name: forced ? 'MACHOKE' : 'MR.MIME', otName: 'TRAINER' });
  host.renderTrade();
  expect(Array.from(output.pixels)).toEqual(Array.from(movie.surface.render()));
  expect(content(output.pixels)).toBeGreaterThan(2);
  until(() => movie.functionIndex === 14, press);
  expect(host.playerParty).toEqual(original);
  expect([getOwnedList(), getSeenList()]).toEqual(dex);
  expect(returns).not.toHaveBeenCalled();
  until(() => returns.mock.instances.length > 0, press);
  expect(new Set(movies.mock.instances).size).toBe(1);
  expect(host.playerParty[0]).toBe(original[1]);
  expect(host.playerParty[1]).toMatchObject({ nickname: forced ? 'RICKY' : 'MILES',
    otId: movie.input.enemyMon.otId, level: 19, otName: 'TRAINER' });
  const ret = returns.mock.instances[0] as TradeReturnProgram;
  if (forced) {
    expect(ret.phase).toBe('forced-evolution');
    expect(host.playerParty[1].species.id).toBe(67);
    await new Promise(resolve => setTimeout(resolve, 0)); // allow the existing evolution sprite loader to finish
    until(() => ret.phase !== 'forced-evolution', () => frameNow() % 2 ? ['b','a'] : []);
    expect(host.playerParty[1].species.id).toBe(68);
  }
  until(() => ret.phase === 'restore-whiteout');
  host.renderTrade(); expect(content(output.pixels)).toBe(1);
  until(() => ret.phase === 'restore-normal-palette-delay');
  host.renderTrade(); expect(content(output.pixels)).toBeGreaterThan(2);
  const retainedWindow = Array.from(output.pixels.slice(96 * 160 * 4));
  until(() => ret.phase === 'redraw-map-view' && ret.frameCount > 0);
  let redrawFrames = 0;
  while (host.state === 'trade' && ret.phase === 'redraw-map-view') {
    host.renderTrade();
    expect(Array.from(output.pixels.slice(96 * 160 * 4))).toEqual(retainedWindow);
    tick();
    redrawFrames++;
  }
  expect(redrawFrames).toBeGreaterThanOrEqual(8);
  expect(reload.mock.calls).toHaveLength(4);
  expect(reload.mock.calls.every(([snapshot]) => snapshot.every((cell, i) => cell === reload.mock.calls[0][0][i]))).toBe(true);
  expect(reload.mock.calls[0][0].slice(12 * 20, 13 * 20)).toEqual(['┌', ...Array(18).fill('─'), '┐']);
  until(() => host.state === 'overworld', press);
  expect(status().slice(-2)).toEqual(['TradedForText', forced ? 'Thanks3Text' : 'Thanks1Text']);
  expect(getOwnedList()).toContain(forced ? 68 : 122);
  expect(getActiveScript()).toBeNull();

  if (!forced) {
    host.writeSave(); restoreCompletedTradeFlags();
    expect(loadGame()?.completedInGameTradeFlags).toBe(2);
    await host.loadSavedGame();
    expect(getCompletedTradeFlags()).toBe(2);
    expect(host.playerParty[1]).toMatchObject({ nickname: 'MILES', otId: movie.input.enemyMon.otId, otName: 'TRAINER' });
    texts.mockClear(); interact(); until(() => host.state === 'overworld', press);
    expect(status()).toEqual(['AfterTrade1Text']);
    expect(new Set(returns.mock.instances).size).toBe(1);
  }
});
