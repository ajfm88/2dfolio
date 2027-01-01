// Scripted hidden events, on the DisplayTextID session (A5b6).
//
// Assembly references:
//   engine/events/hidden_events/school_notebooks.asm — PrintNotebookText, ViridianSchoolNotebook
//   engine/events/hidden_events/school_blackboard.asm — ViridianSchoolBlackboard
//   engine/events/hidden_events/town_map.asm — TownMapText (a bookshelf predef)
//   engine/events/hidden_events/museum_fossils.asm — AerodactylFossil, KabutopsFossil
//   engine/events/hidden_events/gym_statues.asm — GymStatues

import type { ScriptCommand } from '../script';
import type { MenuBoxLayout, MonPopupPicture } from '../script/types';
import { copyFrames } from '../overworld/sprite_sets';
import { displayTextID, getTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';
import { gameCornerHiddenEventScript } from './game_corner';
import { vermilionGymTrashCanText } from './vermilion_gym_trash';
import { MANSION_SWITCHES, mansionSwitchScript } from './pokemon_mansion';
import { cinnabarQuizScript } from './cinnabar_gym';
import { POKEDEX_ORDER } from '../battle/battle_state';

const print = (program: string): ScriptCommand => ({ type: 'printText', program });

/** TurnPageSchoolNotebook: PrintText TurnPageText (done), then YesNoChoice; NO ends the reading. */
function turnPage(next: ScriptCommand[]): ScriptCommand[] {
  return [print('TurnPageText'), { type: 'yesNoChoice', yes: next, no: [] }];
}

/**
 * PrintNotebookText sets wDoNotWaitForButtonPressAfterDisplayingText, so DisplayTextID goes
 * straight to HoldTextDisplayOpen after the handler's TextScriptEnd: no outer wait.
 * ViridianSchoolNotebook: four pages, each a new PrintText; Text5 (the girl) ends in
 * text_waitbutton inside its own program.
 */
export function buildSchoolNotebookScript(): ScriptCommand[] {
  return displayTextID([
    print('ViridianSchoolNotebookText1'),
    ...turnPage([
      print('ViridianSchoolNotebookText2'),
      ...turnPage([
        print('ViridianSchoolNotebookText3'),
        ...turnPage([print('ViridianSchoolNotebookText4'), print('ViridianSchoolNotebookText5')]),
      ]),
    ]),
  ], { outerWait: false });
}

// ViridianSchoolBlackboard (school_blackboard.asm): TextBoxBorder at (0,0) with a 6×10
// interior, StatusAilmentText1 at (1,2) and StatusAilmentText2 at (6,2), `next` = 2 rows.
const BLACKBOARD_BOX: MenuBoxLayout = {
  x: 0, y: 0, width: 12, height: 8,
  labels: [
    { x: 1, y: 2, text: ' SLP' }, { x: 1, y: 4, text: ' PSN' }, { x: 1, y: 6, text: ' PAR' },
    { x: 6, y: 2, text: ' BRN' }, { x: 6, y: 4, text: ' FRZ' }, { x: 6, y: 6, text: ' QUIT' },
  ],
};
/** ViridianBlackboardStatusPointers, by wCurrentMenuItem + wMenuItemOffset; 5 is QUIT. */
const BLACKBOARD_STATUS_TEXTS = ['ViridianBlackboardSleepText', 'ViridianBlackboardPoisonText',
  'ViridianBlackboardPrlzText', 'ViridianBlackboardBurnText', 'ViridianBlackboardFrozenText'];

/**
 * .blackboardLoop: redraw the box and labels, PrintText Text2 with BIT_NO_TEXT_DELAY, then
 * HandleMenuInput (LEFT/RIGHT/A/B watched, max 2, top y 2). B exits; RIGHT and LEFT run the
 * loop again in that column with the same item, even from that column; QUIT exits; any other
 * A prints its heading with letter delays and runs the loop again.
 */
function blackboardLoop(column: 0 | 1, item: number): ScriptCommand[] {
  const exit: ScriptCommand[] = [{ type: 'restoreSavedScreen' }];
  return [
    { type: 'menuBox', layout: BLACKBOARD_BOX },
    { type: 'printText', program: 'ViridianSchoolBlackboardText2', noDelay: true },
    {
      type: 'menuInput',
      menu: { watched: ['left', 'right', 'a', 'b'], maxItem: 2, topX: column === 1 ? 6 : 1, topY: 2, item },
      then: (keys, current) => {
        if (keys.includes('b')) return exit;
        if (keys.includes('right')) return blackboardLoop(1, current);
        if (keys.includes('left')) return blackboardLoop(0, current);
        const index = current + (column === 1 ? 3 : 0);
        if (index === 5) return exit;
        return [print(BLACKBOARD_STATUS_TEXTS[index]), ...blackboardLoop(column, current)];
      },
    },
  ];
}

/**
 * PrintBlackboardLinkCableText sets wDoNotWaitForButtonPressAfterDisplayingText: after the
 * handler's TextScriptEnd, DisplayTextID holds and closes with no outer wait. The handler
 * saves the screen with the empty box, prints Text1 (prompt), then loops; on exit
 * LoadScreenTilesFromBuffer1 restores that empty box and removes the menu.
 */
export function buildSchoolBlackboardScript(): ScriptCommand[] {
  return displayTextID([print('ViridianSchoolBlackboardText1'), ...blackboardLoop(0, 0)], { outerWait: false });
}

// LinkCableHelp (engine/events/hidden_events/school_blackboard.asm): the four single-column
// entries are two rows apart, and the selected cursor survives each returned information text.
const MANSION_BLACKBOARD_BOX: MenuBoxLayout = {
  x: 0, y: 0, width: 15, height: 10,
  labels: [
    { x: 2, y: 2, text: 'HOW TO LINK' }, { x: 2, y: 4, text: 'COLOSSEUM' },
    { x: 2, y: 6, text: 'TRADE CENTER' }, { x: 2, y: 8, text: 'STOP READING' },
  ],
};

function mansionBlackboardLoop(item: number): ScriptCommand[] {
  const exit: ScriptCommand[] = [{ type: 'restoreSavedScreen' }];
  return [
    { type: 'menuBox', layout: MANSION_BLACKBOARD_BOX },
    { type: 'printText', program: 'LinkCableHelpText2', noDelay: true },
    { type: 'menuInput', menu: { watched: ['a', 'b'], maxItem: 3, topX: 1, topY: 2, item },
      then: (keys, current) => keys.includes('b') || current === 3
        ? exit
        : [print(`LinkCableInfoText${current + 1}`), ...mansionBlackboardLoop(current)] },
  ];
}

export function buildCeladonMansionBlackboardScript(): ScriptCommand[] {
  return displayTextID([print('LinkCableHelpText1'), ...mansionBlackboardLoop(0)], { outerWait: false });
}

/** TMNotebook contains its own text_waitbutton; the predef sets the no-outer-wait flag. */
export function buildCeladonMansionNotebookScript(): ScriptCommand[] {
  return displayTextID([print('TMNotebook')], { outerWait: false });
}

// BillsHousePokemonList: internal species order $66-$69, distinct from Pokédex order.
const BILLS_LIST_BOX: MenuBoxLayout = {
  x: 0, y: 0, width: 11, height: 12,
  labels: ['EEVEE', 'FLAREON', 'JOLTEON', 'VAPOREON', 'CANCEL']
    .map((text, i) => ({ x: 2, y: 2 + i * 2, text })),
};

function billsPokemonLoop(item: number): ScriptCommand[] {
  return [
    { type: 'menuBox', layout: BILLS_LIST_BOX },
    { type: 'printText', program: 'BillsHousePokemonListText2', noDelay: true },
    { type: 'saveScreenBuffer2' },
    { type: 'menuInput', menu: { watched: ['a', 'b'], maxItem: 4, topX: 1, topY: 2, item },
      then: (keys, current) => keys.includes('b') || current === 4
        ? [{ type: 'restoreScreenBuffer2' }]
        : [{ type: 'displayPokedex', species: 0x66 + current },
          { type: 'restoreScreenBuffer2' }, ...billsPokemonLoop(current)],
    },
  ];
}

export function buildBillsHousePokemonListScript(): ScriptCommand[] {
  return displayTextID([
    print('BillsHousePokemonListText1'),
    ...billsPokemonLoop(0),
  ], { outerWait: false });
}

/**
 * TownMapText (engine/events/hidden_events/town_map.asm), a bookshelf predef: PrintBookshelfText
 * enables the automatic box, DisplayTextID prints "A TOWN MAP." directly, then
 * text_promptbutton (▼, no ProtectedDelay3) and text_asm:
 * - wDoNotWaitForButtonPressAfterDisplayingText = 1; GBPalWhiteOutWithDelay3;
 * - LoadFontTilePatterns with the LCD on: CopyVideoDataDouble of the 128 font tiles;
 * - DisplayTownMap (the existing screen; its own internals wait for a Town Map audit);
 * - `jp CloseTextDisplay` with the font still loaded. The screen is still the one ExitTownMap
 *   cleared until that close's LoadCurrentMapView and UpdateSprites.
 * TextScriptEnd then returns into DisplayTextID, which holds and closes a second time, now
 * with BIT_FONT_LOADED clear: the full sprite reload (overworld/sprite_sets.ts).
 */
export function buildTownMapSignScript(): ScriptCommand[] {
  return [
    { type: 'displayOpen' },
    { type: 'printText', program: 'TownMapText', box: 'keep' },
    { type: 'whiteOut', on: true },
    { type: 'wait', frames: 3 },
    { type: 'wait', frames: copyFrames(128) },
    { type: 'whiteOut', on: false },
    { type: 'townMap' },
    { type: 'whiteOut', on: true },
    { type: 'displayCloseInPlace' },
    { type: 'whiteOut', on: false },
    { type: 'displayClose', outerWait: false, reload: 'full' },
  ];
}

/** DisplayMonFrontSpriteInBox, then a predef text in that box with its outer wait. */
function buildMonPopupScript(picture: MonPopupPicture, program: string): ScriptCommand[] {
  return [{ type: 'monSpritePopup', picture }, ...displayTextID([{ type: 'printText', program, box: 'keep' }], { autoBox: true })];
}

/** AerodactylFossil / KabutopsFossil also re-enable automatic box drawing. */
function buildFossilScript(picture: MonPopupPicture, program: string): ScriptCommand[] {
  return buildMonPopupScript(picture, program);
}

/** Route15GateLeftBinoculars (route_15_binoculars.asm): close the text, play ARTICUNO's cry, show the pop-up, then clear hAutoBGTransferEnabled. */
function buildRoute15GateLeftBinocularsScript(): ScriptCommand[] {
  const articuno = POKEDEX_ORDER.indexOf(144) + 1;
  if (articuno === 0) throw new Error('ARTICUNO is missing from the Pokédex order');
  return [
    ...displayTextID([
      { type: 'printText', program: 'Route15UpstairsBinocularsText', box: 'keep' },
    ], { autoBox: true }),
    { type: 'playCry', species: articuno },
    { type: 'monSpritePopup', picture: { url: '/gfx/sprites/front/144.png', dimensions: 0x77 } },
    { type: 'setAutoBGTransfer', enabled: false },
  ];
}

/** Build script commands for scripted hidden events. Returns null if no script. */
export function getHiddenEventScript(scriptId: string, ctx?: TextHandlerContext, argument?: number): ScriptCommand[] | null {
  if (scriptId === 'HIDDEN_COINS' || scriptId === 'START_SLOT_MACHINE')
    return gameCornerHiddenEventScript(scriptId, ctx, argument);
  if (MANSION_SWITCHES.has(scriptId)) {
    if (!ctx) throw new Error(`${scriptId} needs the text context`);
    return mansionSwitchScript(scriptId, ctx);
  }
  if (scriptId === 'CINNABAR_QUIZ') {
    if (!ctx || argument === undefined) throw new Error('the Cinnabar quiz needs the text context and its argument');
    return cinnabarQuizScript(ctx, argument);
  }
  if (scriptId === 'BILLS_HOUSE_PC') {
    if (!ctx || ctx.facing !== 'up') return null;
    if (ctx.hasFlag('LEFT_BILLS_HOUSE_AFTER_HELPING')) return buildBillsHousePokemonListScript();
    if (ctx.hasFlag('USED_CELL_SEPARATOR_ON_BILL'))
      return displayTextID([print('BillsHouseMonitorText')]);
    if (ctx.hasFlag('BILL_SAID_USE_CELL_SEPARATOR')) return displayTextID([
      print('BillsHouseInitiatedText'),
      { type: 'stopAllMusic' }, { type: 'wait', frames: 16 },
      { type: 'sound', name: 'switch' }, { type: 'wait', frames: 60 },
      { type: 'wait', frames: 32 }, { type: 'sound', name: 'tink' },
      { type: 'wait', frames: 80 }, { type: 'sound', name: 'shrink' },
      { type: 'wait', frames: 48 }, { type: 'sound', name: 'tink' },
      { type: 'wait', frames: 32 }, { type: 'sound', name: 'get_item1' },
      { type: 'restoreMapMusic' },
      { type: 'setFlag', flag: 'USED_CELL_SEPARATOR_ON_BILL' },
    ], { outerWait: false });
    return displayTextID([print('BillsHouseMonitorText')]);
  }
  if (scriptId === 'RED_PC') return displayTextID([{ type: 'pc', mode: 'direct' }], { outerWait: false });
  if (scriptId === 'POKECENTER_PC') return displayTextID([{ type: 'pc', mode: 'generic' }], { autoBox: false, outerWait: false });
  if (scriptId === 'VIRIDIAN_SCHOOL_NOTEBOOK') return buildSchoolNotebookScript();
  if (scriptId === 'VIRIDIAN_SCHOOL_BLACKBOARD') return buildSchoolBlackboardScript();
  if (scriptId === 'CELADON_MANSION_BLACKBOARD') return buildCeladonMansionBlackboardScript();
  if (scriptId === 'CELADON_MANSION_NOTEBOOK') return buildCeladonMansionNotebookScript();
  if (scriptId === 'TOWN_MAP_TEXT') return buildTownMapSignScript();
  if (scriptId === 'PRINT_TRASH_TEXT') return displayTextID([print('VermilionGymTrashText')]);
  if (scriptId === 'VERMILION_GYM_TRASH') {
    if (argument === undefined || argument < 0 || argument > 14) throw new Error(`invalid Vermilion Gym trash index: ${argument}`);
    if (ctx) return vermilionGymTrashCanText(ctx, argument);
    return displayTextID([print('VermilionGymTrashText')]);
  }
  if (scriptId === 'AERODACTYL_FOSSIL') return buildFossilScript({ url: '/gfx/sprites/front/fossilaerodactyl.png', dimensions: 0x77 }, 'AerodactylFossilText');
  if (scriptId === 'KABUTOPS_FOSSIL') return buildFossilScript({ url: '/gfx/sprites/front/fossilkabutops.png', dimensions: 0x66 }, 'KabutopsFossilText');
  if (scriptId === 'ROUTE15_GATE_LEFT_BINOCULARS') return buildRoute15GateLeftBinocularsScript();
  if (scriptId === 'FAN_CLUB_PICTURE_1') return buildMonPopupScript({ url: '/gfx/sprites/front/78.png', dimensions: 0x77 }, 'FanClubPicture1Text');
  if (scriptId === 'FAN_CLUB_PICTURE_2') return buildMonPopupScript({ url: '/gfx/sprites/front/22.png', dimensions: 0x77 }, 'FanClubPicture2Text');
  return null;
}

/** Screen (8,6): the background tile two above the player's step. */
export interface BookshelfContext {
  tileset: string;
  tileTwoAbove: number;
}

export function bookshelfContext(
  player: { tileX: number; tileY: number },
  gameMap: { mapData: { tileset: string } | null; getTileAt(tx: number, ty: number): number },
): BookshelfContext {
  return {
    tileset: gameMap.mapData?.tileset ?? '',
    tileTwoAbove: gameMap.getTileAt(player.tileX, player.tileY - 2),
  };
}

/**
 * One DisplayTextID for a hidden event or a bookshelf. Plain predefs keep the
 * automatic border (first glyph +20). BookOrSculptureText and IndigoPlateauStatues
 * are text_asm and PrintText into a new box (first glyph +23).
 */
export function interactionDisplay(
  interaction: { scriptId: string; argument?: number; eventIndex?: number } | { program: string },
  ctx: TextHandlerContext,
  shelf: BookshelfContext,
): ScriptCommand[] | null {
  if ('program' in interaction) {
    return displayTextID([{ type: 'printText', program: interaction.program, box: 'keep' }]);
  }
  switch (interaction.scriptId) {
    case 'PEWTER_GYM_STATUES':
      // GymStatues: the facing is the event's own (data), the badge picks the predef. wBeatGymFlags matches wObtainedBadges.
      return displayTextID([{ type: 'printText', box: 'keep', program: ctx.hasFlag('BADGE_1') ? 'GymStatueText2' : 'GymStatueText1',
        bindings: { gymCityName: 'PEWTER CITY', gymLeaderName: 'BROCK' } }]); // PewterGym_Script's LoadGymLeaderAndCityName
    case 'CERULEAN_GYM_STATUES':
      return displayTextID([{ type: 'printText', box: 'keep', program: ctx.hasFlag('BADGE_2') ? 'GymStatueText2' : 'GymStatueText1',
        bindings: { gymCityName: 'CERULEAN CITY', gymLeaderName: 'MISTY' } }]);
    case 'VERMILION_GYM_STATUES':
      return displayTextID([{ type: 'printText', box: 'keep', program: ctx.hasFlag('BADGE_3') ? 'GymStatueText2' : 'GymStatueText1',
        bindings: { gymCityName: 'VERMILION CITY', gymLeaderName: 'LT.SURGE' } }]);
    case 'CELADON_GYM_STATUES':
      return displayTextID([{ type: 'printText', box: 'keep', program: ctx.hasFlag('BADGE_4') ? 'GymStatueText2' : 'GymStatueText1',
        bindings: { gymCityName: 'CELADON CITY', gymLeaderName: 'ERIKA' } }]);
    case 'FUCHSIA_GYM_STATUES':
      return displayTextID([{ type: 'printText', box: 'keep', program: ctx.hasFlag('BADGE_5') ? 'GymStatueText2' : 'GymStatueText1',
        bindings: { gymCityName: 'FUCHSIA CITY', gymLeaderName: 'KOGA' } }]);
    case 'SAFFRON_GYM_STATUES':
      return displayTextID([{ type: 'printText', box: 'keep', program: ctx.hasFlag('BADGE_6') ? 'GymStatueText2' : 'GymStatueText1',
        bindings: { gymCityName: 'SAFFRON CITY', gymLeaderName: 'SABRINA' } }]);
    case 'OAKS_LAB_RIGHT_POSTER':
      // CountSetBits(wPokedexOwned); cp 2; jr c keeps SaveOptionText.
      return displayTextID([{ type: 'printText', box: 'keep',
        program: ctx.ownedCount < 2 ? 'SaveOptionText' : 'StrengthsAndWeaknessesText' }]);
    case 'BOOK_OR_SCULPTURE':
      return displayTextID([{ type: 'printText', box: 'new',
        program: shelf.tileset === 'MANSION' && shelf.tileTwoAbove === 0x38
          ? 'DiglettSculptureText' : 'PokemonBooksText' }]);
    case 'CINNABAR_GYM_STATUES':
      return displayTextID([{ type: 'printText', box: 'keep', program: ctx.hasFlag('BADGE_7') ? 'GymStatueText2' : 'GymStatueText1',
        bindings: { gymCityName: 'CINNABAR ISLAND', gymLeaderName: 'BLAINE' } }]);
    case 'VIRIDIAN_GYM_STATUES':
      return displayTextID([{ type: 'printText', box: 'keep', program: ctx.hasFlag('BADGE_8') ? 'GymStatueText2' : 'GymStatueText1',
        bindings: { gymCityName: 'VIRIDIAN CITY', gymLeaderName: 'GIOVANNI' } }]);
    case 'INDIGO_PLATEAU_STATUES':
      // bit 0 of wXCoord: odd prints Text2, even prints Text3.
      return displayTextID([
        { type: 'printText', program: 'IndigoPlateauStatuesText1', box: 'new' },
        { type: 'printText', box: 'new',
          program: (ctx.step.x & 1) === 1 ? 'IndigoPlateauStatuesText2' : 'IndigoPlateauStatuesText3' },
      ]);
    case 'SAFFRON_POKECENTER_BENCH_GUY':
      return displayTextID([{
        type: 'printText', box: 'new',
        program: ctx.hasFlag('EVENT_BEAT_SILPH_CO_GIOVANNI')
          ? 'SaffronCityPokecenterBenchGuyText2' : 'SaffronCityPokecenterBenchGuyText1',
      }]);
    case 'REDSHOUSE1F_TV': {
      const handler = getTextHandler('RedsHouse1F', 2);
      return handler ? handler(ctx) : null;
    }
    default:
      return getHiddenEventScript(interaction.scriptId, ctx, interaction.argument);
  }
}




