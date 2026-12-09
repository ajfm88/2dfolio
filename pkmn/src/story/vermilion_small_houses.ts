// scripts/VermilionPidgeyHouse.asm and scripts/VermilionOldRodHouse.asm (pret b452f2ab). The trade house's gentleman
// is plain text (TeachingHMsText, shared), so it has no handler: Yellow's house has no trade.
import type { ScriptCommand } from '../script/types';
import { isStatusFlag1Set, setStatusFlag1 } from '../events';
import { getItemName } from '../items';
import { displayTextID, registerTextHandler } from './text_handlers';

export const VERMILION_PIDGEY_HOUSE = 'VermilionPidgeyHouse';
export const VERMILION_OLD_ROD_HOUSE = 'VermilionOldRodHouse';

/** TEXT_VERMILIONPIDGEYHOUSE_PIDGEY (the map's TextPointers order: youngster 1, Pidgey 2, letter 3). */
export const VERMILION_PIDGEY_HOUSE_PIDGEY_TEXT = 2;
/** TEXT_VERMILIONOLDRODHOUSE_FISHING_GURU. */
export const VERMILION_OLD_ROD_HOUSE_GURU_TEXT = 1;

/** BIT_GOT_OLD_ROD (constants/ram_constants.asm), in wStatusFlags1 (events.ts). */
export const BIT_GOT_OLD_ROD = 3;
/** The internal species id of PIDGEY ($24 in constants/pokemon_constants.asm). */
const PIDGEY = 0x24;

const print = (program: string, bindings?: Record<string, string>): ScriptCommand =>
  bindings ? { type: 'printText', program, bindings } : { type: 'printText', program };

/**
 * VermilionPidgeyHousePidgeyText (text_far, then text_asm): the Pidgey's text, then `ld a, PIDGEY`, PlayCry and
 * WaitForSoundToFinish (playCry waits for the cry to end), then TextScriptEnd. There is no second text.
 */
export function vermilionPidgeyHousePidgeyText(): ScriptCommand[] {
  return displayTextID([
    print('VermilionPidgeyHousePidgeyText'),
    { type: 'playCry', species: PIDGEY },
  ]);
}

/**
 * VermilionOldRodHouseFishingGuruText (text_asm). With BIT_GOT_OLD_ROD set: HowAreTheFishBiting. Otherwise
 * DoYouLikeToFish and YES/NO. NO: ThatsSoDisappointing. YES: GiveItem(OLD_ROD, 1). A full bag: NoRoom, and the bit
 * stays clear. Otherwise the bit is set BEFORE TakeThis, which holds the sound_get_item_1 between its two texts
 * (the text runner plays it inline). The bag's item name goes in stringBuffer for "<PLAYER> received an OLD ROD!".
 */
export function vermilionOldRodHouseFishingGuruText(): ScriptCommand[] {
  if (isStatusFlag1Set(BIT_GOT_OLD_ROD)) {
    return displayTextID([print('VermilionOldRodHouseFishingGuruText.HowAreTheFishBitingText')]);
  }
  return displayTextID([
    print('VermilionOldRodHouseFishingGuruText.DoYouLikeToFishText'),
    { type: 'yesNoChoice',
      no: [print('VermilionOldRodHouseFishingGuruText.ThatsSoDisappointingText')],
      yes: [{ type: 'giveItem', itemId: 'OLD_ROD', count: 1,
        successCommands: [
          { type: 'callback', fn: () => setStatusFlag1(BIT_GOT_OLD_ROD) },
          print('VermilionOldRodHouseFishingGuruText.TakeThisText', { stringBuffer: getItemName('OLD_ROD') }),
        ],
        failCommands: [print('VermilionOldRodHouseFishingGuruText.NoRoomText')] }],
    },
  ]);
}

registerTextHandler(VERMILION_PIDGEY_HOUSE, VERMILION_PIDGEY_HOUSE_PIDGEY_TEXT, vermilionPidgeyHousePidgeyText);
registerTextHandler(VERMILION_OLD_ROD_HOUSE, VERMILION_OLD_ROD_HOUSE_GURU_TEXT, vermilionOldRodHouseFishingGuruText);
