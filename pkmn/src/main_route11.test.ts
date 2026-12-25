import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import * as audio from './audio';
import * as input from './input';
import { getCompletedTradeFlags, inGameTradeOffer, loadInGameTrades, restoreCompletedTradeFlags } from './in_game_trades';
import { clearFlag, restoreFlags, setFlag, hasFlag } from './events';
import { getAllItemIds } from './items';
import { setBagSavedMenuItem, setBattleAndStartSavedMenuItem } from './list_state';
import { getActivePalette } from './renderer/renderer';
import { restorePokedex } from './pokedex_state';
import { getActiveScript } from './script/script_controller';
import { host, loadMainBattleRig, resetMainBattleRig, tick, frameNow, world, output, mon } from './test/main_battle_rig';
import { step } from './test/route7_route8_test_helpers';
import { hiddenItemScript } from './overworld/item_pickup';
import { hiddenItemNear } from './overworld/itemfinder';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import type { Direction } from './core';
import { POKEDEX_ORDER } from './battle/battle_state';
import { TextBox } from './text/textbox';
import { TradeMovieProgram } from './battle/trade_movie';

const live = host as typeof host & {
  textBox: { active: boolean; isWaitingForInput: boolean; saveScreen(): { buffer: string[]; border: boolean } };
  renderOverworldScene(camX: number, camY: number): void;
  drawUiLayer(): void;
};
const text = () => live.textBox.active ? live.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const pulse = () => frameNow() % 4 === 0 ? ['a' as const] : [];
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY];
const route11Reachable = (start: readonly [number, number]): Set<string> => {
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const key = (x: number, y: number) => `${x},${y}`;
  const queue: [number, number][] = [[...start]];
  const seen = new Set(host.gameMap.getWarpAt(2 * start[0], 2 * start[1]) ? [] : [key(...start)]);
  const directions = [[0, -1], [0, 1], [-1, 0], [1, 0]] as const;
  for (let index = 0; index < queue.length; index++) {
    const [x, y] = queue[index];
    for (const [dx, dy] of directions) {
      const nx = x + dx, ny = y + dy, next = key(nx, ny);
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || seen.has(next)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      const standing = host.gameMap.getTileAt(2 * x, 2 * y + 1);
      const front = host.gameMap.getTileAt(2 * nx, 2 * ny + 1);
      if (landTilePairCollision(host.gameMap.mapData?.tileset, standing, front)) continue;
      if (host.gameMap.getWarpAt(2 * nx, 2 * ny)) continue;
      seen.add(next); queue.push([nx, ny]);
    }
  }
  return seen;
};
const compactRoute11Reachability = (cells: ReadonlySet<string>): string[] => {
  const rows = new Map<number, number[]>();
  for (const cell of cells) {
    const [x, y] = cell.split(',').map(Number) as [number, number];
    rows.set(y, [...(rows.get(y) ?? []), x]);
  }
  return [...rows].sort(([a], [b]) => a - b).map(([y, xs]) => {
    const sorted = xs.sort((a, b) => a - b), ranges: string[] = [];
    for (let i = 0; i < sorted.length;) {
      const first = sorted[i]!;
      while (i + 1 < sorted.length && sorted[i + 1] === sorted[i]! + 1) i++;
      const last = sorted[i]!; ranges.push(first === last ? `${first}` : `${first}-${last}`); i++;
    }
    return `${y}:${ranges.join(',')}`;
  });
};

beforeAll(async () => { await loadMainBattleRig(); await loadInGameTrades(); });
beforeEach(() => {
  resetMainBattleRig(); restoreCompletedTradeFlags();
  const fetchJson = globalThis.fetch;
  vi.stubGlobal('fetch', async (path: string) => path.endsWith('.tilemap')
    ? new Response(new Uint8Array(readFileSync('static/' + path))) : fetchJson(path));
  restoreFlags(['GOT_STARTER', 'GOT_POKEDEX', 'FOLLOWED_OAK_INTO_LAB', 'BATTLED_RIVAL_IN_OAKS_LAB']);
});
afterEach(() => { host.reset(); restoreCompletedTradeFlags(); vi.restoreAllMocks(); });

function tap(button: 'a' | 'b' | 'up' | 'down' | 'left' | 'right'): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick(); tick(); tick();
}

function pressA(): void {
  for (let attempt = 0; attempt < 16; attempt++) {
    tick(); tick(['a']);
    if (host.textBox.active || getActiveScript()) return;
    tick();
  }
}

function waitForText(contains: string, limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (!host.textBox.active) { tick(); continue; }
    if (host.textBox.isWaitingForInput) {
      tick(); tick(); tick();
      if (text().toLowerCase().includes(contains.toLowerCase())) return;
      tap('a');
    } else tick();
  }
  throw new Error(`text did not show ${contains}; state=${host.state}; text=${text()}`);
}

function closeTextAndScript(): void {
  for (let frame = 0; frame < 5000 && (host.state !== 'overworld' || host.textBox.active); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      tick(); tick(); tick(); tap('a');
    } else tick();
  }
  expect([host.state, host.textBox.active]).toEqual(['overworld', false]);
}

function openFinderList(): void {
  if (!host.bag.getCount('ITEMFINDER')) host.bag.add('ITEMFINDER');
  setBattleAndStartSavedMenuItem(2); setBagSavedMenuItem(0);
  host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick();
  tap('a');
  for (let frame = 0; frame < 16; frame++) tick();
  tap('a');
  expect(host.state).toBe('item_menu');
}

function chooseFinderUse(): void {
  for (let frame = 0; frame < 3; frame++) tick();
  tap('a');
  expect(host.state).toBe('item_menu');
}

function useFinder(): void { openFinderList(); chooseFinderUse(); }

function interactWithYoungster(): void {
  for (let frame = 0; frame < 1000 && host.state !== 'script'; frame++) {
    const npc = host.overworldDeps().npcs.find(candidate => candidate.data.id === 'youngster');
    if (!npc) throw new Error('Route 11 gate youngster is missing');
    host.player.setTilePosition(npc.tileX, npc.tileY + 2);
    host.player.direction = 'up';
    tick(frameNow() % 8 < 4 ? ['a'] : []);
  }
  const npc = host.overworldDeps().npcs.find(candidate => candidate.data.id === 'youngster');
  expect(host.state, `youngster=${npc?.tileX},${npc?.tileY}; player=${host.player.tileX},${host.player.tileY}`).toBe('script');
}

function printedPrograms(spy: ReturnType<typeof vi.spyOn>): string[] {
  return spy.mock.calls.flatMap((args: unknown[]) => {
    const request = args[0];
    return request && typeof request === 'object' && 'program' in request && typeof request.program === 'string'
      ? [request.program] : [];
  });
}

function waitForChoice(limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    const script = getActiveScript();
    if (script?.commands[script.index]?.type === 'yesNoChoice') return;
    tick(pulse());
  }
  throw new Error(`YES/NO choice did not appear: ${text()}`);
}

function topWindowPixelChanges(): number {
  host.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
  const map = output.pixels.slice(0, 96 * 160 * 4);
  host.drawUiLayer();
  const shown = output.pixels.subarray(0, 96 * 160 * 4);
  let changed = 0;
  for (let i = 0; i < map.length; i += 4) if (map[i] !== shown[i]) changed++;
  return changed;
}

it('crosses both Route 11 gate doors and the two stairs through the live map loader', async () => {
  await world('Route11Gate1F', 1, 4, []);
  await step('left');
  expect(at()).toEqual(['Route11', 49, 8]);
  expect(getActivePalette()).toBe('ROUTE');

  await world('Route11Gate1F', 6, 4, []);
  await step('right');
  expect(at()).toEqual(['Route11', 58, 8]);

  await world('Route11Gate1F', 6, 7, []);
  await step('down');
  expect(at()).toEqual(['Route11Gate2F', 7, 7]);
  await world('Route11Gate2F', 6, 7, []);
  await step('right');
  expect(at()).toEqual(['Route11Gate1F', 6, 8]);
});

it('walks Vermilion↔Route 11↔Route 12 at the connected edges and spawns Pikachu below the gate entrant', async () => {
  await world('VermilionCity', 39, 14, []);
  await step('right');
  expect(at()).toEqual(['Route11', 0, 6]);
  await step('left');
  expect(at()).toEqual(['VermilionCity', 39, 14]);

  await world('Route11', 59, 8, []);
  await step('right');
  expect(at()).toEqual(['Route12', 0, 62]);
  await step('left');
  expect(at()).toEqual(['Route11', 59, 8]);

  await world('Route11', 49, 9, [mon()]);
  expect(host.gameMap.getWarpAt(host.player.tileX, host.player.tileY)).toMatchObject({ destMap: 'Route11Gate1F' });
  expect(host.gameMap.isInstantWarpTile(host.player.tileX, host.player.tileY)).toBe(false);
  expect(host.gameMap.isExtraWarpTileInFrontOfPlayer(host.player.tileX, host.player.tileY, 'right')).toBe(true);
  for (let frame = 0; frame < 80 && host.gameMap.mapData?.name === 'Route11'; frame++) {
    tick(['right']); await Promise.resolve();
    if (host.state === 'transition') await host.finishFade();
  }
  expect(at()[0]).toBe('Route11Gate1F');
  expect([host.pikachuFollower.visible, host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY])
    .toEqual([true, host.player.mapStepX, host.player.mapStepY + 1]);
});

it('reaches the same no-Cut Route 11 square set from either connected edge', async () => {
  await world('Route11', 0, 6, []);
  const fromVermilion = route11Reachable([0, 6]);
  await world('Route11', 49, 8, []);
  const fromRoute12 = route11Reachable([49, 8]);
  expect([...fromVermilion].sort()).toEqual([...fromRoute12].sort());
  const cutData = JSON.parse(readFileSync(resolve(__dirname, '../data/cut_tree_blocks.json'), 'utf8')) as {
    swaps: { from: number; to: number }[];
  };
  const replacements = new Map(cutData.swaps.map(row => [row.from, row.to]));
  await world('Route11', 0, 6, []);
  let cuttableBlocks = 0;
  for (let y = 0; y < host.gameMap.height; y++) for (let x = 0; x < host.gameMap.width; x++) {
    const replacement = replacements.get(host.gameMap.getBlock(x, y));
    if (replacement === undefined) continue;
    cuttableBlocks++;
    host.gameMap.replaceBlock(x, y, replacement);
  }
  expect(cuttableBlocks).toBe(92);
  const afterAllCuts = route11Reachable([0, 6]);
  expect([...afterAllCuts].sort()).toEqual([...fromVermilion].sort());
  host.gameMap.clearReplacedBlocks();
  expect(fromVermilion.size).toBe(827);
  expect(compactRoute11Reachability(fromVermilion)).toEqual([
    '0:9-55', '1:9-55', '2:9-55', '3:9-55', '4:9-55', '5:9-47,49-55',
    '6:0-49', '7:0-45', '8:9-48', '9:9-48', '10:9-45,50-55', '11:9-55',
    '12:9-55', '13:9-55', '14:9-55', '15:9-55', '16:10-55', '17:10-55',
  ]);
  for (const approach of ['1,6', '5,6', '48,6', '48,8']) expect(fromVermilion.has(approach), approach).toBe(true);
});

it.each(['gambler3', 'youngster1', 'super_nerd2'])('engages Route 11 %s from its live sight line', async id => {
  const delta: Record<Direction, readonly [number, number]> = {
    up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
  };
  const toward: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };
  await world('Route11', 0, 0, []);
  const trainer = host.overworldDeps().npcs.find(candidate => candidate.data.id === id);
  if (!trainer || !trainer.data.sightRange) throw new Error(`Route 11 trainer missing: ${id}`);
  const [dx, dy] = delta[trainer.direction];
  const outside = [trainer.data.x + dx * (trainer.data.sightRange + 1),
    trainer.data.y + dy * (trainer.data.sightRange + 1)] as const;
  if (!host.gameMap.isWalkable(2 * outside[0], 2 * outside[1])
    || host.gameMap.isGrassTile(2 * outside[0], 2 * outside[1]))
    throw new Error(`Route 11 trainer has no standable non-grass outer approach: ${id}`);
  await world('Route11', outside[0], outside[1], [mon()]);
  host.ow.encounterCooldown = 255;
  await step(toward[trainer.direction]);
  for (let frame = 0; frame < 3000 && host.state !== 'battle'; frame++) tick(pulse());
  expect([host.state, host.ow.engagedNpc?.data.id]).toEqual(['battle', id]);
});

it('reads the Route 11 sign and Gate 1F guard through live text interactions', async () => {
  await world('Route11', 1, 4, []);
  host.player.direction = 'down'; pressA();
  waitForText("DIGLETT's CAVE");
  expect(text().toLowerCase()).toContain("diglett's cave");
  closeTextAndScript();

  await world('Route11Gate1F', 4, 2, []);
  host.player.direction = 'up'; pressA();
  waitForText('lavender town');
  expect(text().toLowerCase()).toContain('lavender town');
  closeTextAndScript();
});

it.skipIf(!process.env.ROM_PATH)('routes GURIO through text 1 into the real trade movie, then uses the repeat text', async () => {
  const offer = inGameTradeOffer(0);
  const given = mon(POKEDEX_ORDER[offer.row.giveSpecies - 1], 19);
  await world('Route11Gate2F', 4, 3, [given, mon(19)]);
  const printed = vi.spyOn(TextBox.prototype, 'print');
  const movies = vi.spyOn(TradeMovieProgram.prototype, 'advance');
  interactWithYoungster();
  for (let frame = 0; frame < 3000 && !printedPrograms(printed).includes('ConnectCableText'); frame++) tick(pulse());
  expect(printedPrograms(printed)).toContain('WannaTrade1Text');
  expect(getCompletedTradeFlags()).toBe(1);
  for (let frame = 0; frame < 3000 && !host.tradeLoading; frame++) tick(pulse());
  expect(host.tradeLoading).toBe(true);
  for (let frame = 0; frame < 3000 && host.tradeLoading; frame++) { tick(pulse()); await Promise.resolve(); }
  for (let frame = 0; frame < 30000 && host.state !== 'overworld'; frame++) tick(pulse());
  expect(host.state).toBe('overworld');
  expect(movies.mock.calls.length).toBeGreaterThan(95);
  expect(host.playerParty[1]).toMatchObject({ nickname: offer.row.nickname });
  expect(printedPrograms(printed).slice(-2)).toEqual(['TradedForText', 'Thanks1Text']);

  printed.mockClear();
  interactWithYoungster();
  for (let frame = 0; frame < 2000 && !printedPrograms(printed).includes('AfterTrade1Text'); frame++) tick(pulse());
  expect(printedPrograms(printed)).toEqual(['AfterTrade1Text']);
  expect(getCompletedTradeFlags()).toBe(1);
});

it('preserves GURIO decline and wrong-party refusals without setting his trade bit', async () => {
  const textPrint = vi.spyOn(TextBox.prototype, 'print');
  await world('Route11Gate2F', 4, 3, [mon(POKEDEX_ORDER[inGameTradeOffer(0).row.giveSpecies - 1])]);
  interactWithYoungster();
  waitForChoice();
  tap('down'); tap('a');
  for (let frame = 0; frame < 2000 && !printedPrograms(textPrint).includes('NoTrade1Text'); frame++) tick(pulse());
  expect(printedPrograms(textPrint)).toContain('NoTrade1Text');
  expect(getCompletedTradeFlags()).toBe(0);

  host.playerParty.splice(0);
  await world('Route11Gate2F', 4, 3, [mon(25)]);
  textPrint.mockClear(); interactWithYoungster();
  for (let frame = 0; frame < 3000 && !printedPrograms(textPrint).includes('WrongMon1Text'); frame++) tick(pulse());
  expect(printedPrograms(textPrint)).toContain('WrongMon1Text');
  expect(getCompletedTradeFlags()).toBe(0);
});

it('reads both live binocular branches upstairs and leaves the no-auto-box text borderless', async () => {
  await world('Route11Gate2F', 1, 3, []);
  host.player.direction = 'up'; pressA();
  waitForText('big pokémon is asleep');
  expect(live.textBox.saveScreen().border).toBe(false);
  closeTextAndScript();

  await world('Route11Gate2F', 1, 3, []);
  setFlag('EVENT_BEAT_ROUTE12_SNORLAX'); host.player.direction = 'up'; pressA();
  waitForText('beautiful view');
  expect(text().toLowerCase()).toContain('beautiful view');
  expect(live.textBox.saveScreen().border).toBe(false);
  closeTextAndScript();

  await world('Route11Gate2F', 6, 3, []);
  host.player.direction = 'up'; pressA();
  waitForText('cerulean');
  tap('a');
  waitForText('lavender');
  expect(text().toLowerCase()).toContain('lavender');
  expect(live.textBox.saveScreen().border).toBe(false);
  closeTextAndScript();

  await world('Route11Gate2F', 1, 1, []);
  host.player.direction = 'down'; pressA();
  for (let frame = 0; frame < 80; frame++) tick();
  expect([host.textBox.active, host.state]).toEqual([false, 'overworld']);
});

it('covers no, below-30 and exact-30 aide choices, retries a full bag, then explains repeats', async () => {
  await world('Route11Gate2F', 2, 7, []);
  const printed = vi.spyOn(TextBox.prototype, 'print');
  const below = Array.from({ length: 29 }, (_, index) => index + 1);
  restorePokedex(below, below);
  host.player.direction = 'up'; pressA();
  waitForText('least 30 kinds');
  waitForChoice(); tap('down'); tap('a');
  for (let frame = 0; frame < 2000 && !printedPrograms(printed).includes('OaksAideComeBackText'); frame++) tick(pulse());
  expect(printedPrograms(printed)).toContain('OaksAideComeBackText');
  expect([host.bag.getCount('ITEMFINDER'), hasFlag('EVENT_GOT_ITEMFINDER')]).toEqual([0, false]);
  closeTextAndScript();

  await world('Route11Gate2F', 2, 7, []);
  printed.mockClear(); host.player.direction = 'up'; pressA();
  waitForText('least 30 kinds');
  waitForChoice(); tap('up'); tap('a');
  for (let frame = 0; frame < 2000 && !printedPrograms(printed).includes('OaksAideUhOhText'); frame++) tick(pulse());
  expect(printedPrograms(printed)).toContain('OaksAideUhOhText');
  expect([host.bag.getCount('ITEMFINDER'), hasFlag('EVENT_GOT_ITEMFINDER')]).toEqual([0, false]);
  closeTextAndScript();

  await world('Route11Gate2F', 2, 7, []);
  printed.mockClear();
  const owned = Array.from({ length: 30 }, (_, index) => index + 1);
  restorePokedex(owned, owned);
  host.bag.items = getAllItemIds().filter(id => id !== 'ITEMFINDER').slice(0, 20).map(id => ({ id, count: 1 }));
  host.player.direction = 'up'; pressA();
  waitForText('least 30 kinds');
  waitForChoice(); tap('up'); tap('a');
  waitForText('great! you have'); tap('a');
  waitForText("don't have any room");
  expect([host.bag.getCount('ITEMFINDER'), hasFlag('EVENT_GOT_ITEMFINDER')]).toEqual([0, false]);
  closeTextAndScript();

  host.bag.items.pop();
  host.player.direction = 'up'; pressA();
  waitForText('least 30 kinds');
  waitForChoice(); tap('up'); tap('a');
  waitForText('great! you have'); tap('a');
  for (let frame = 0; frame < 3000 && !hasFlag('EVENT_GOT_ITEMFINDER'); frame++) tick(pulse());
  expect(printedPrograms(printed)).toContain('OaksAideGotItemText');
  expect([host.bag.getCount('ITEMFINDER'), hasFlag('EVENT_GOT_ITEMFINDER')]).toEqual([1, true]);
  closeTextAndScript();

  await world('Route11Gate2F', 2, 7, []);
  printed.mockClear();
  host.player.direction = 'up'; pressA();
  for (let frame = 0; frame < 3000 && !printedPrograms(printed).includes('Route11Gate2FOaksAideText.ItemfinderDescriptionText'); frame++) tick(pulse());
  // OaksAideScript's flag-set branch prints only the description: no greeting, no choice.
  expect(printedPrograms(printed)).toEqual(['Route11Gate2FOaksAideText.ItemfinderDescriptionText']);
  expect(host.bag.getCount('ITEMFINDER')).toBe(1);
});

it('clears the bag and start windows before the live Itemfinder result, then finds and collects the hidden Escape Rope', async () => {
  await world('Route11', 48, 6, []);
  expect([host.player.mapStepX, host.player.mapStepY]).toEqual([48, 6]);
  expect(host.gameMap.mapData?.hiddenEvents).toContainEqual({ x: 48, y: 5, item: 'ESCAPE_ROPE', flag: 'HIDDEN_ITEM_ROUTE_11_ESCAPE_ROPE' });
  expect(hiddenItemNear(host.player.mapStepX, host.player.mapStepY, [{ x: 48, y: 5, item: 'ESCAPE_ROPE',
    flag: 'HIDDEN_ITEM_ROUTE_11_ESCAPE_ROPE' }], hasFlag)).toBe(true);
  vi.spyOn(audio, 'isSoundFinished').mockReturnValue(true);
  const sound = vi.spyOn(audio, 'playSFX');
  openFinderList();
  expect(topWindowPixelChanges()).toBeGreaterThan(1000);
  chooseFinderUse();
  for (let frame = 0; frame < 1200 && sound.mock.calls.filter(([name]) => name === 'healing_machine' || name === 'purchase').length < 8; frame++) tick();
  expect(sound.mock.calls.filter(([name]) => name === 'healing_machine' || name === 'purchase').map(([name]) => name))
    .toEqual(['healing_machine', 'purchase', 'healing_machine', 'purchase', 'healing_machine', 'purchase', 'healing_machine', 'purchase']);
  waitForText('itemfinder indicates');
  expect(topWindowPixelChanges()).toBe(0);
  expect(host.bag.items).toEqual([{ id: 'ITEMFINDER', count: 1 }]);
  closeTextAndScript();

  host.player.direction = 'up';
  const lookup = vi.spyOn(input, 'isPassPressed').mockImplementation(button => button === 'a');
  const interaction = host.player.checkInteraction(host.gameMap, host.overworldDeps().npcs, hasFlag);
  lookup.mockRestore();
  expect(interaction).toEqual({ item: 'ESCAPE_ROPE', flag: 'HIDDEN_ITEM_ROUTE_11_ESCAPE_ROPE' });
  if (!interaction || !('item' in interaction)) throw new Error('Route 11 hidden Escape Rope was not found');
  const pickupPrint = vi.spyOn(TextBox.prototype, 'print');
  host.startScript(hiddenItemScript(interaction.flag, interaction.item));
  for (let frame = 0; frame < 3000 && (!hasFlag('HIDDEN_ITEM_ROUTE_11_ESCAPE_ROPE') || getActiveScript()); frame++) tick(pulse());
  expect(printedPrograms(pickupPrint)).toContain('FoundHiddenItemText');
  expect(hasFlag('HIDDEN_ITEM_ROUTE_11_ESCAPE_ROPE')).toBe(true);
  expect(host.bag.getCount('ESCAPE_ROPE')).toBe(1);
  closeTextAndScript();

  useFinder();
  waitForText("isn't responding");
  expect(sound.mock.calls.filter(([name]) => name === 'healing_machine' || name === 'purchase')).toHaveLength(8);
  expect(host.bag.getCount('ITEMFINDER')).toBe(1);
});

it('uses the Itemfinder against a hidden item on another wired map', async () => {
  clearFlag('HIDDEN_ITEM_CELADON_CITY_PP_UP');
  await world('CeladonCity', 48, 14, []);
  expect(host.gameMap.mapData?.hiddenEvents).toContainEqual({
    x: 48, y: 15, item: 'PP_UP', flag: 'HIDDEN_ITEM_CELADON_CITY_PP_UP',
  });
  vi.spyOn(audio, 'isSoundFinished').mockReturnValue(true);
  const sound = vi.spyOn(audio, 'playSFX');
  useFinder();
  for (let frame = 0; frame < 1200 && sound.mock.calls.filter(([name]) => name === 'healing_machine' || name === 'purchase').length < 8; frame++) tick();
  expect(sound.mock.calls.filter(([name]) => name === 'healing_machine' || name === 'purchase').map(([name]) => name))
    .toEqual(['healing_machine', 'purchase', 'healing_machine', 'purchase', 'healing_machine', 'purchase', 'healing_machine', 'purchase']);
  waitForText('itemfinder indicates');
  expect(host.bag.getCount('ITEMFINDER')).toBe(1);
});
