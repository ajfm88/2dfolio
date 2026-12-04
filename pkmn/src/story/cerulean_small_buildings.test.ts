import { beforeAll, beforeEach, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { frameNow, host, loadMainBattleRig, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import { getActiveScript } from '../script/script_controller';
import { restorePikachuHappiness } from '../pikachu/pikachu_happiness';
import { hasFlag, restoreFlags } from '../events';
import { getTextHandler } from './text_handlers';
import { bikeShopClerkText, melanieText } from './cerulean_small_buildings';
import type { TextHandlerContext } from './text_handlers';
import type { ScriptCommand } from '../script/types';
import { getNoTextDelay } from '../text/text_flags';

beforeAll(() => loadMainBattleRig());
beforeEach(resetMainBattleRig);
const ctx = (flags: string[] = []): TextHandlerContext => ({
  hasFlag: flag => flags.includes(flag), bag: host.bag, ownedCount: 0,
  facing: 'up', step: { x: 0, y: 0 }, party: [],
});
const printed = (flow: ScriptCommand[]) => flow.filter(c => c.type === 'printText').map(c => c.program);

it('keeps the two new door pairs, six bike displays and Bulbasaur toggle in ROM order', () => {
  const city = JSON.parse(readFileSync('data/maps/CeruleanCity.json', 'utf8'));
  const bike = JSON.parse(readFileSync('data/maps/BikeShop.json', 'utf8'));
  const house = JSON.parse(readFileSync('data/maps/CeruleanMelaniesHouse.json', 'utf8'));
  expect([city.warps[1].destMap, city.warps[4].destMap]).toEqual(['CeruleanMelaniesHouse', 'BikeShop']);
  expect(bike.warps.map((w: { destWarpId: number }) => w.destWarpId)).toEqual([4, 4]);
  expect(house.warps.map((w: { destWarpId: number }) => w.destWarpId)).toEqual([1, 1]);
  expect(bike.hiddenEvents.map((e: { x: number; y: number; program: string }) => [e.x, e.y, e.program])).toEqual([
    [1, 0, 'NewBicycleText'], [2, 1, 'NewBicycleText'], [1, 2, 'NewBicycleText'],
    [3, 2, 'NewBicycleText'], [0, 4, 'NewBicycleText'], [1, 5, 'NewBicycleText'],
  ]);
  expect(house.npcs.map((n: { id: string }) => n.id)).toEqual(['melanie', 'bulbasaur', 'oddish', 'sandshrew']);
});

it('clerk uses ROM menu strings and always refuses a purchase, including the maximum money', () => {
  expect(getTextHandler('BikeShop', 1)).toBe(bikeShopClerkText);
  host.money = 999999;
  const flow = bikeShopClerkText(ctx());
  expect(printed(flow)).toEqual(['BikeShopClerkWelcomeText', 'BikeShopClerkDoYouLikeItText']);
  const box = flow.find(c => c.type === 'menuBox');
  expect(box).toMatchObject({ layout: { x: 0, y: 0, width: 17, height: 6, labels: [
    { x: 2, y: 2, text: 'BICYCLE' }, { x: 2, y: 4, text: 'CANCEL' }, { x: 8, y: 3, text: '¥1000000' },
  ] } });
  expect(flow.find(c => c.type === 'printText' && c.program === 'BikeShopClerkDoYouLikeItText'))
    .toMatchObject({ noDelay: true });
  const input = flow.find(c => c.type === 'menuInput');
  if (input?.type !== 'menuInput') throw new Error('menu missing');
  // Yellow resets BIT_NO_TEXT_DELAY before HandleMenuInput: the texts after the menu carry no noDelay.
  const again = { type: 'printText', program: 'BikeShopComeAgainText' };
  expect(input.then(['a'], 0)).toEqual([{ type: 'printText', program: 'BikeShopCantAffordText' }, again]);
  expect(input.then(['a'], 1)).toEqual([again]);
  expect(input.then(['b'], 0)).toEqual([again]);
});

it('voucher exchange checks only the bag, leaves it on a failed add, and sets the flag on success', () => {
  host.bag.add('BIKE_VOUCHER');
  const flow = bikeShopClerkText(ctx());
  expect(printed(flow)).toEqual(['BikeShopClerkOhThatsAVoucherText']);
  const give = flow.find(c => c.type === 'giveItem');
  if (give?.type !== 'giveItem') throw new Error('exchange missing');
  expect(give.itemId).toBe('BICYCLE');
  expect(give.successCommands).toEqual([
    { type: 'removeItem', itemId: 'BIKE_VOUCHER' }, { type: 'setFlag', flag: 'GOT_BICYCLE' },
    { type: 'printText', program: 'BikeShopExchangedVoucherText' },
  ]);
  expect(printed(give.failCommands!)).toEqual(['BikeShopBagFullText']);
  expect(printed(bikeShopClerkText(ctx(['GOT_BICYCLE'])))).toEqual(['BikeShopClerkHowDoYouLikeYourBicycleText']);
});

it('Melanie gates the offer at happiness 147 and ends every branch without an outer wait', () => {
  restorePikachuHappiness(146, 128);
  expect(printed(melanieText(ctx()))).toEqual(['MelanieText1']);
  restorePikachuHappiness(147, 128);
  const flow = melanieText(ctx());
  expect(printed(flow)).toEqual(['MelanieText1', 'MelanieText2']);
  const choice = flow.find(c => c.type === 'yesNoChoice');
  if (choice?.type !== 'yesNoChoice') throw new Error('offer missing');
  expect(printed(choice.no)).toEqual(['MelanieText5']);
  const gift = choice.yes[0];
  if (gift.type !== 'givePokemon') throw new Error('gift missing');
  expect([gift.species, gift.level]).toEqual([0x99, 10]);
  const close = (outerWait: boolean) => ({ type: 'displayClose', outerWait });
  // A full box: GivePokemon's EnableAutoTextBoxDrawing cleared wDoNotWait..., so BoxIsFullText gets the outer wait.
  expect(gift.then({ carry: false, addedToParty: false })).toEqual([close(true)]);
  expect(gift.then({ carry: true, addedToParty: true }).map(c => c.type))
    .toEqual(['printText', 'hideObject', 'setFlag', 'displayClose']);
  expect(gift.then({ carry: true, addedToParty: false }).map(c => c.type))
    .toEqual(['textButtonWait', 'printText', 'hideObject', 'setFlag', 'displayClose']);
  for (const result of [{ carry: true, addedToParty: true }, { carry: true, addedToParty: false }]) {
    const tail = gift.then(result);
    expect(tail[tail.length - 1]).toEqual(close(false));
  }
  expect(choice.no).toEqual([{ type: 'printText', program: 'MelanieText5' }, close(false)]);
  // The offer itself never reaches a close outside its branches.
  expect(flow.filter(c => c.type === 'displayClose')).toEqual([]);
  restorePikachuHappiness(146, 128);
  const story = melanieText(ctx());
  expect(story[story.length - 1]).toEqual(close(false));
  const after = melanieText(ctx(['GOT_BULBASAUR_IN_CERULEAN']));
  expect(after[after.length - 1]).toEqual(close(false));
  restoreFlags([]);
});

it('opens the live clerk menu from the Bike Shop sprite and prints the no-delay question', async () => {
  await world('BikeShop', 6, 3);
  host.player.direction = 'up';
  until(() => host.state === 'script', () => ['a'], 100);
  expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'BikeShopClerkDoYouLikeItText', noDelay: true });
  until(() => getActiveScript()?.commands[getActiveScript()!.index]?.type === 'menuInput',
    () => frameNow() % 4 === 0 ? ['a'] : [], 2000);
  for (let n = 0; n < 6; n++) tick();
  tick(['b']);
  until(() => getActiveScript()?.commands.some(c => c.type === 'printText' && c.program === 'BikeShopComeAgainText') === true,
    () => [], 100);
  expect(getNoTextDelay()).toBe(false);
});

it('BICYCLE at ¥999999 through the live menu still cannot afford it, and ComeAgain prints with letter delay', async () => {
  host.money = 999999;
  await world('BikeShop', 6, 3);
  host.player.direction = 'up';
  until(() => host.state === 'script', () => ['a'], 100);
  until(() => getActiveScript()?.commands[getActiveScript()!.index]?.type === 'menuInput',
    () => frameNow() % 4 === 0 ? ['a'] : [], 2000);
  for (let n = 0; n < 6; n++) tick();
  tick(['a']);
  const current = () => getActiveScript()?.commands[getActiveScript()!.index];
  until(() => current()?.type === 'printText' && (current() as { program: string }).program === 'BikeShopCantAffordText',
    () => [], 200);
  expect(getNoTextDelay()).toBe(false);
  until(() => host.state === 'overworld', () => frameNow() % 4 === 0 ? ['a'] : [], 4000);
  expect([host.money, host.bag.getCount('BICYCLE'), hasFlag('GOT_BICYCLE')]).toEqual([999999, 0, false]);
});

it('treats a BIKE_VOUCHER stored only in the item PC as absent, through the live game (IsItemInBag)', async () => {
  const previous = globalThis.localStorage;
  let saved: string | null = null;
  globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
    removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
  try {
    host.writeSave();
    const data = JSON.parse(saved!) as { pcItems: { id: string; count: number }[]; bag: { id: string; count: number }[] };
    data.pcItems = [{ id: 'BIKE_VOUCHER', count: 1 }];
    data.bag = data.bag.filter(item => item.id !== 'BIKE_VOUCHER');
    saved = JSON.stringify(data);
    await host.loadSavedGame();
    host.writeSave();
    expect((JSON.parse(saved!) as { pcItems: { id: string }[] }).pcItems).toContainEqual(expect.objectContaining({ id: 'BIKE_VOUCHER' }));
  } finally { globalThis.localStorage = previous; }
  expect(host.bag.getCount('BIKE_VOUCHER')).toBe(0);
  await world('BikeShop', 6, 3);
  host.player.direction = 'up';
  until(() => host.state === 'script', () => ['a'], 100);
  const commands = getActiveScript()?.commands ?? [];
  expect(printed(commands)).toEqual(['BikeShopClerkWelcomeText', 'BikeShopClerkDoYouLikeItText']);
  expect(commands.some(c => c.type === 'giveItem')).toBe(false);
});

// text_far + text_asm PlayCry entries extract as `call: 'text'`; talking must still reach the registered handler.
// PewterNidoranHouse has the same shape and had silently printed without its cry before 02b's close-out.
it.each([
  ['CeruleanMelaniesHouse', 4, 2, 0x99], ['CeruleanMelaniesHouse', 1, 5, 0xb9],
  ['CeruleanMelaniesHouse', 5, 4, 0x60], ['PewterNidoranHouse', 4, 6, 0x03],
] as const)('%s: talking to the mon above (%i,%i) plays cry %i through the live overworld', async (map, x, y, species) => {
  await world(map, x, y);
  host.player.direction = 'up';
  until(() => host.state !== 'overworld', () => ['a'], 100);
  expect(host.state).toBe('script');
  expect(getActiveScript()?.commands).toContainEqual({ type: 'playCry', species });
});

// Her entry is a text_asm PrintText wrapper (call 'printText') on an auto-text-box map: before the fix the
// talk returned nothing at all.
it('talking to the live Bike Shop woman prints her text', async () => {
  await world('BikeShop', 4, 6);
  host.player.direction = 'right';
  until(() => host.state !== 'overworld', () => ['a'], 100);
  expect(host.state).toBe('script');
  expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'BikeShopMiddleAgedWomanText.Text' });
});

it('starts Melanie through the live NPC at the happiness boundary', async () => {
  restorePikachuHappiness(147, 128);
  await world('CeruleanMelaniesHouse', 3, 2);
  host.player.direction = 'up';
  until(() => host.state === 'script', () => ['a'], 100);
  const commands = getActiveScript()?.commands ?? [];
  expect(printed(commands)).toEqual(['MelanieText1', 'MelanieText2']);
  expect(commands.some(c => c.type === 'yesNoChoice')).toBe(true);
});

it('exchanges a staged voucher through the live clerk and removes it from the bag', async () => {
  host.bag.add('BIKE_VOUCHER');
  await world('BikeShop', 6, 3);
  expect(host.bag.getCount('BIKE_VOUCHER')).toBe(1);
  host.player.direction = 'up';
  until(() => host.state === 'script', () => ['a'], 100);
  expect(printed(getActiveScript()?.commands ?? [])).toContain('BikeShopClerkOhThatsAVoucherText');
  until(() => hasFlag('GOT_BICYCLE'), () => frameNow() % 4 === 0 ? ['a'] : [], 4000);
  expect(host.bag.getCount('BIKE_VOUCHER')).toBe(0);
  expect(host.bag.getCount('BICYCLE')).toBe(1);
});
