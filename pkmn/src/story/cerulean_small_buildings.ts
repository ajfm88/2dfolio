// scripts/BikeShop.asm and scripts/CeruleanMelaniesHouse.asm (pret b452f2ab).
import type { ScriptCommand } from '../script/types';
import { getTextProgramData } from '../text/program_data';
import { getPikachuHappiness } from '../pikachu/pikachu_happiness';
import { TOGGLE } from '../overworld/toggleable_objects';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';

const print = (program: string): ScriptCommand => ({ type: 'printText', program });

export function bikeShopClerkText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_BICYCLE')) return displayTextID([print('BikeShopClerkHowDoYouLikeYourBicycleText')]);
  if (ctx.bag.getCount('BIKE_VOUCHER') > 0) return displayTextID([
    print('BikeShopClerkOhThatsAVoucherText'),
    { type: 'giveItem', itemId: 'BICYCLE', successCommands: [
      { type: 'removeItem', itemId: 'BIKE_VOUCHER' }, { type: 'setFlag', flag: 'GOT_BICYCLE' },
      print('BikeShopExchangedVoucherText'),
    ], failCommands: [print('BikeShopBagFullText')] },
  ]);

  const menu = getTextProgramData().bikeShopMenu;
  if (!menu || menu.choices.length !== 2) throw new Error('Bike Shop ROM menu data missing');
  const again = print('BikeShopComeAgainText');
  return displayTextID([
    print('BikeShopClerkWelcomeText'),
    { type: 'menuBox', layout: { x: 0, y: 0, width: 17, height: 6, labels: [
      { x: 2, y: 2, text: menu.choices[0] }, { x: 2, y: 4, text: menu.choices[1] },
      { x: 8, y: 3, text: menu.price },
    ] } },
    { type: 'printText', program: 'BikeShopClerkDoYouLikeItText', noDelay: true },
    { type: 'menuInput', menu: { watched: ['a', 'b'], maxItem: 1, topX: 1, topY: 2, item: 0 },
      then: (keys, item) => keys.includes('b') || item === 1
        ? [again] : [print('BikeShopCantAffordText'), again] },
  ]);
}

/**
 * CeruleanMelaniesHouseMelanieText sets wDoNotWaitForButtonPressAfterDisplayingText first, so its closes skip
 * DisplayTextID's outer wait. GivePokemon's EnableAutoTextBoxDrawing clears that flag again: the success paths
 * set it back before MelanieText3, but a full box (carry clear) returns with it clear, so that close waits for a
 * button after BoxIsFullText (give_pokemon.asm, home/window.asm AutoTextBoxDrawingCommon).
 */
export function melanieText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_BULBASAUR_IN_CERULEAN')) return displayTextID([print('MelanieText4')], { outerWait: false });
  const [open] = displayTextID([]);
  const close = (outerWait: boolean): ScriptCommand => ({ type: 'displayClose', outerWait });
  if (getPikachuHappiness() < 147) return [open, print('MelanieText1'), close(false)];
  return [open, print('MelanieText1'), print('MelanieText2'), {
    type: 'yesNoChoice',
    no: [print('MelanieText5'), close(false)],
    yes: [{ type: 'givePokemon', species: 0x99, level: 10, then: ({ carry, addedToParty }) => carry
      ? [...(addedToParty ? [] : [{ type: 'textButtonWait' } as ScriptCommand]),
        print('MelanieText3'), { type: 'hideObject', toggle: TOGGLE.CERULEAN_BULBASAUR },
        { type: 'setFlag', flag: 'GOT_BULBASAUR_IN_CERULEAN' }, close(false)]
      : [close(true)] }],
  }];
}

registerTextHandler('BikeShop', 1, bikeShopClerkText);
registerTextHandler('BikeShop', 2, () => displayTextID([print('BikeShopMiddleAgedWomanText.Text')]));
registerTextHandler('BikeShop', 3, ctx => displayTextID([
  print(ctx.hasFlag('GOT_BICYCLE') ? 'BikeShopYoungsterText.CoolBikeText' : 'BikeShopYoungsterText.TheseBikesAreExpensiveText'),
]));
registerTextHandler('CeruleanMelaniesHouse', 1, melanieText);
registerTextHandler('CeruleanMelaniesHouse', 2, () => displayTextID([
  { type: 'printText', program: 'CeruleanMelaniesHouseBulbasaurText', box: 'keep' }, { type: 'playCry', species: 0x99 },
]));
registerTextHandler('CeruleanMelaniesHouse', 3, () => displayTextID([
  { type: 'printText', program: 'CeruleanMelaniesHouseOddishText', box: 'keep' }, { type: 'playCry', species: 0xb9 },
]));
registerTextHandler('CeruleanMelaniesHouse', 4, () => displayTextID([
  { type: 'printText', program: 'CeruleanMelaniesHouseSandshrewText', box: 'keep' }, { type: 'playCry', species: 0x60 },
]));
