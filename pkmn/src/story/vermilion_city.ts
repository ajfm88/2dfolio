// scripts/VermilionCity.asm (the Gambler1, Sailor1 and Machop texts) and scripts/VermilionCity_2.asm (Officer Jenny).
// The city's map script is overworld/vermilion_city.ts. Its state numbers are the SCRIPT_VERMILIONCITY_* values, in
// the order of VermilionCity_ScriptPointers (def_script_pointers).
import type { ScriptCommand } from '../script/types';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';

export const VERMILION_CITY = 'VermilionCity';
export const VERMILION_DEFAULT = 0;
export const VERMILION_PLAYER_MOVING_UP1 = 1;
export const VERMILION_PLAYER_EXIT_SHIP = 2;
export const VERMILION_PLAYER_MOVING_UP2 = 3;
export const VERMILION_PLAYER_ALLOWED_TO_PASS = 4;

/** TEXT_VERMILIONCITY_* (the map's TextPointers order). */
export const VERMILION_GAMBLER1_TEXT = 2;
export const VERMILION_SAILOR1_TEXT = 3;
export const VERMILION_MACHOP_TEXT = 5;
export const VERMILION_OFFICER_JENNY_TEXT = 7;

/** The S.S. Anne's gangplank guard: SSAnneTicketCheckCoords (dbmapcoord 18, 30). */
export const SSANNE_TICKET_CHECK = { x: 18, y: 30 };

const MACHOP = 0x6a;
const SQUIRTLE = 0xb1;
const SQUIRTLE_LEVEL = 10;

const print = (program: string): ScriptCommand => ({ type: 'printText', program });

/** Sailor1 (VermilionCitySailor1Text). The ASM's test is inverted: `jr nc` jumps to the ticket check when the player
 *  is NOT on (19,29) or (19,31). So a player facing RIGHT, or standing in either square, is only greeted. */
export function sailor1Text(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('SS_ANNE_LEFT')) return displayTextID([print('VermilionCitySailor1Text.ShipSetSailText')]);
  const onSide = (x: number, y: number) => ctx.step.x === x && ctx.step.y === y;
  if (ctx.facing === 'right' || onSide(19, 29) || onSide(19, 31)) {
    return displayTextID([print('VermilionCitySailor1Text.WelcomeToSSAnneText')]);
  }
  if (ctx.bag.getCount('S_S_TICKET') === 0) {
    return displayTextID([print('VermilionCitySailor1Text.DoYouHaveATicketText'), print('VermilionCitySailor1Text.YouNeedATicketText')]);
  }
  return displayTextID([
    print('VermilionCitySailor1Text.DoYouHaveATicketText'),
    print('VermilionCitySailor1Text.FlashedTicketText'),
    { type: 'setMapScript', map: VERMILION_CITY, state: VERMILION_PLAYER_ALLOWED_TO_PASS },
  ]);
}

/** Gambler1 (VermilionCityGambler1Text): the ship's departure is the only branch. */
export function gambler1Text(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([print(ctx.hasFlag('SS_ANNE_LEFT')
    ? 'VermilionCityGambler1Text.SSAnneDepartedText' : 'VermilionCityGambler1Text.DidYouSeeText')]);
}

/** Machop (VermilionCityMachopText): text_far, then PlayCry(MACHOP) and WaitForSoundToFinish, then the second text
 *  in the same box (the handler's `ld hl` return, printed without a new box). */
export function machopText(): ScriptCommand[] {
  return displayTextID([
    print('VermilionCityMachopText'),
    { type: 'playCry', species: MACHOP },
    { type: 'printText', program: 'VermilionCityMachopText.StompingTheLandFlatText', box: 'keep' },
  ]);
}

/** Officer Jenny (VermilionCityPrintOfficerJennyText). Squirtle first; then without BADGE_3 (wBeatGymFlags'
 *  BIT_THUNDERBADGE) Text1; with it Text2 and YES/NO. YES gives Squirtle at level 10: a full party and box sets
 *  nothing; a box deposit waits for a button before Text3, which sets EVENT_GOT_SQUIRTLE_FROM_OFFICER_JENNY.
 *  The success path closes without the outer wait (wDoNotWaitForButtonPressAfterDisplayingText), as Melanie's does. */
export function officerJennyText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_SQUIRTLE_FROM_OFFICER_JENNY')) return displayTextID([print('OfficerJennyText5')]);
  if (!ctx.hasFlag('BADGE_3')) return displayTextID([print('OfficerJennyText1')]);
  const [open] = displayTextID([]);
  const close = (outerWait: boolean): ScriptCommand => ({ type: 'displayClose', outerWait });
  return [open, print('OfficerJennyText2'), {
    type: 'yesNoChoice',
    no: [print('OfficerJennyText4'), close(true)],
    yes: [{ type: 'givePokemon', species: SQUIRTLE, level: SQUIRTLE_LEVEL, then: ({ carry, addedToParty }) => carry
      ? [...(addedToParty ? [] : [{ type: 'textButtonWait' } as ScriptCommand]),
        print('OfficerJennyText3'), { type: 'setFlag', flag: 'GOT_SQUIRTLE_FROM_OFFICER_JENNY' }, close(false)]
      : [close(true)] }],
  }];
}

registerTextHandler(VERMILION_CITY, VERMILION_GAMBLER1_TEXT, gambler1Text);
registerTextHandler(VERMILION_CITY, VERMILION_SAILOR1_TEXT, sailor1Text);
registerTextHandler(VERMILION_CITY, VERMILION_MACHOP_TEXT, machopText);
registerTextHandler(VERMILION_CITY, VERMILION_OFFICER_JENNY_TEXT, officerJennyText);
