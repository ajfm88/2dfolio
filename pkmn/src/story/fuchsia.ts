// scripts/FuchsiaCity.asm and scripts/FuchsiaGoodRodHouse.asm (pret b452f2ab).
import type { ScriptCommand } from '../script/types';
import { isStatusFlag1Set, setStatusFlag1 } from '../events';
import { getItemName } from '../items';
import { displayTextID, registerTextHandler } from './text_handlers';

export const BIT_GOT_GOOD_ROD = 4;

const print = (program: string, bindings?: Record<string, string>): ScriptCommand =>
  bindings ? { type: 'printText', program, bindings } : { type: 'printText', program };

/** DisplayPokedex's internal species IDs from constants/pokemon_constants.asm. */
const POKEDEX_SIGNS: Readonly<Record<number, { program: string; species: number }>> = {
  19: { program: 'FuchsiaCityChanseySignText.Text', species: 0x28 },
  20: { program: 'FuchsiaCityVoltorbSignText.Text', species: 0x06 },
  21: { program: 'FuchsiaCityKangaskhanSignText.Text', species: 0x02 },
  22: { program: 'FuchsiaCitySlowpokeSignText.Text', species: 0x25 },
  23: { program: 'FuchsiaCityLaprasSignText.Text', species: 0x13 },
};

/** Each Fuchsia City Pokédex sign prints its own text, restores the map, then runs DisplayPokedex. */
export function fuchsiaPokemonSign(textId: number): ScriptCommand[] {
  const sign = POKEDEX_SIGNS[textId];
  if (!sign) throw new RangeError(`Fuchsia City has no Pokédex sign at text ID ${textId}`);
  return displayTextID([
    print(sign.program),
    { type: 'displayHide' },
    { type: 'displayPokedex', species: sign.species },
  ], { outerWait: false }); // DisplayPokedex sets wDoNotWaitForButtonPressAfterDisplayingText.
}

/** FuchsiaCityFossilSignText: preserve Yellow's DOME/OMANYTE and HELIX/KABUTO swap. */
export function fuchsiaFossilSign(ctx: { hasFlag(flag: string): boolean }): ScriptCommand[] {
  if (ctx.hasFlag('GOT_DOME_FOSSIL')) {
    return displayTextID([
      print('FuchsiaCityFossilSignText.OmanyteText'),
      { type: 'displayHide' },
      { type: 'displayPokedex', species: 0x62 }, // OMANYTE
    ], { outerWait: false });
  }
  if (ctx.hasFlag('GOT_HELIX_FOSSIL')) {
    return displayTextID([
      print('FuchsiaCityFossilSignText.KabutoText'),
      { type: 'displayHide' },
      { type: 'displayPokedex', species: 0x5a }, // KABUTO
    ], { outerWait: false });
  }
  return displayTextID([print('FuchsiaCityFossilSignText.UndeterminedText')]);
}

/** FuchsiaGoodRodHouseFishingGuruText, BIT_GOT_GOOD_ROD (wStatusFlags1 bit 4). */
export function fuchsiaGoodRodHouseFishingGuruText(): ScriptCommand[] {
  if (isStatusFlag1Set(BIT_GOT_GOOD_ROD)) {
    return displayTextID([print('FuchsiaGoodRodHouseFishingGuruText.HowAreTheFishText')]);
  }
  return displayTextID([
    print('FuchsiaGoodRodHouseFishingGuruText.Text'),
    { type: 'yesNoChoice',
      no: [print('FuchsiaGoodRodHouseFishingGuruText.ThatsSoDisappointingText')],
      yes: [{ type: 'giveItem', itemId: 'GOOD_ROD', count: 1,
        successCommands: [
          { type: 'callback', fn: () => setStatusFlag1(BIT_GOT_GOOD_ROD) },
          print('FuchsiaGoodRodHouseFishingGuruText.ReceivedGoodRodText', { stringBuffer: getItemName('GOOD_ROD') }),
        ],
        failCommands: [print('FuchsiaGoodRodHouseFishingGuruText.NoRoomText')],
      }],
    },
  ]);
}

for (const textId of Object.keys(POKEDEX_SIGNS).map(Number))
  registerTextHandler('FuchsiaCity', textId, () => fuchsiaPokemonSign(textId));
registerTextHandler('FuchsiaCity', 24, fuchsiaFossilSign);
registerTextHandler('FuchsiaGoodRodHouse', 1, fuchsiaGoodRodHouseFishingGuruText);
