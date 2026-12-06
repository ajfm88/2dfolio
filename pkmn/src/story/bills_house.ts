// scripts/BillsHouse.asm and BillsHouse_2.asm: Bill's house map scripts and text.
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';
import { TOGGLE, hideObject, showObject } from '../overworld/toggleable_objects';
import { clearFlag, getMapScript, hasFlag, isPikachuMapScriptActive, resetRoute25PikachuMapFlags,
  setFlag, setMapScript, setPikachuMapScriptActive } from '../events';
import { disablePikachuFollowing } from '../pikachu/pikachu_following';
import type { Direction } from '../core';
import type { BattlePokemon } from '../battle';
import { getItemName } from '../items';
import type { Bag } from '../items';

export const BILLS_HOUSE = 'BillsHouse';

const print = (suffix: string): ScriptCommand => ({
  type: 'printText', program: 'BillsHousePrintBillPokemonText.' + suffix,
});

export function billPokemonText(): ScriptCommand[] {
  const [open, close] = displayTextID([], { textId: 1 });
  const useMachine: ScriptCommand[] = [print('UseSeparationSystemText'),
    { type: 'setMapScript', map: 'BillsHouse', state: 2 }, close];
  return [open, print('ImNotAPokemonText'), { type: 'yesNoChoice',
    yes: useMachine, no: [print('NoYouGottaHelpText'), ...useMachine] }];
}

registerTextHandler('BillsHouse', 1, billPokemonText);

const billPrint = (suffix: string): ScriptCommand => ({ type: 'printText',
  program: 'BillsHousePrintBillSSTicketText.' + suffix });

/** BillsHouseBillSSTicketText, including GiveItem's retry path and global guard toggles. */
export function billSSTicketText(ctx: TextHandlerContext): ScriptCommand[] {
  const [open, close] = displayTextID([], { textId: 2 });
  if (ctx.hasFlag('GOT_SS_TICKET')) return [open, billPrint('WhyDontYouGoInsteadOfMeText'), close];
  return [open, billPrint('ThankYouText'), { type: 'giveItem', itemId: 'S_S_TICKET', count: 1,
    successCommands: [{ type: 'printText', program: 'BillsHousePrintBillSSTicketText.SSTicketReceivedText',
      bindings: { stringBuffer: getItemName('S_S_TICKET') } }, { type: 'setFlag', flag: 'GOT_SS_TICKET' },
      { type: 'showObject', toggle: TOGGLE.CERULEAN_GUARD_1 },
      { type: 'hideObject', toggle: TOGGLE.CERULEAN_GUARD_2 },
      billPrint('WhyDontYouGoInsteadOfMeText'), close],
    failCommands: [billPrint('SSTicketNoRoomText'), close],
  }];
}

export function billRarePokemonText(): ScriptCommand[] {
  return displayTextID([{ type: 'printText', program: 'BillsHousePrintBillCheckOutMyRarePokemonText.text' }], { textId: 3 });
}

registerTextHandler(BILLS_HOUSE, 2, billSSTicketText);
registerTextHandler(BILLS_HOUSE, 3, billRarePokemonText);

/** BillsHouse_CheckMetBill: the active bit preserves a CONTINUE's saved script. */
export function billsHouseCheckMetBill(): number {
  if (!isPikachuMapScriptActive()) {
    setPikachuMapScriptActive(true);
    setMapScript(BILLS_HOUSE, hasFlag('MET_BILL_2') ? 9 : 0);
  }
  return getMapScript(BILLS_HOUSE);
}

export interface BillsHouseScriptContext {
  facing: Direction;
  starterSpawned: boolean;
  starterStatus: boolean;
  followingDisabled: boolean;
  party: BattlePokemon[];
  text: TextHandlerContext;
}

/** BillsHouse_Script dispatch. Movement commands block this host; the saved state changes after each return. */
export function billsHouseMapScript(ctx: BillsHouseScriptContext): ScriptCommand[] | null {
  const state = billsHouseCheckMetBill();
  switch (state) {
    case 0:
      return [
        ...(ctx.starterSpawned && !ctx.starterStatus ? [
          { type: 'joyIgnore', mask: 'all' }, { type: 'stopPlayer' },
          // BillsHousePikachuConfused's two UpdateSprites run with no text box: the plain
          // home UpdateSprites over every sprite, which first draws Bill-Pokémon on entry.
          { type: 'updateSprites', fontLoaded: false }, { type: 'updateSprites', fontLoaded: false },
          { type: 'applyPikachuMovement', program: 'billsHouseConfused' },
          { type: 'emotionBubble', target: 'pikachu', kind: 'question' },
          { type: 'callback', fn: disablePikachuFollowing },
          { type: 'pikachuEmotion' },
        ] as ScriptCommand[] : []),
        { type: 'joyIgnore', mask: 'none' }, { type: 'setMapScript', map: BILLS_HOUSE, state: 1 },
      ];
    case 1: case 9: return null;
    case 2:
      return [{ type: 'joyIgnore', mask: 'all' },
        ...(ctx.facing === 'down' && !ctx.followingDisabled ? [
          { type: 'tryPikachuMovement', caller: 'billsHouseWatchPlayer1' },
          { type: 'tryPikachuMovement', caller: 'billsHouseWatchPlayer2' },
        ] as ScriptCommand[] : []),
        { type: 'moveNpc', npcId: 'bill_pokemon', path: ctx.facing === 'down'
          ? ['right', 'up', 'up', 'left', 'up'] : ['up', 'up', 'up'] },
        { type: 'setMapScript', map: BILLS_HOUSE, state: 3 }];
    case 3:
      return [{ type: 'hideObject', toggle: TOGGLE.BILL_POKEMON },
        ...(ctx.followingDisabled ? [
          { type: 'applyPikachuMovement', program: ctx.facing === 'down'
            ? 'billsHouseEnterSeparatorNotDown' : 'billsHouseEnterSeparatorDown' },
          { type: 'pikachuEmotion' },
        ] as ScriptCommand[] : []),
        { type: 'joyIgnore', mask: 'none' }, { type: 'setFlag', flag: 'BILL_SAID_USE_CELL_SEPARATOR' },
        { type: 'setMapScript', map: BILLS_HOUSE, state: 4 }];
    case 4:
      return hasFlag('USED_CELL_SEPARATOR_ON_BILL') ?
        [{ type: 'joyIgnore', mask: 'controls' }, { type: 'setMapScript', map: BILLS_HOUSE, state: 5 }] : null;
    case 5:
      return [{ type: 'setSpritePosition1', npcId: 'bill1', mapStep: { x: 1, y: 2 } },
        { type: 'showObject', toggle: TOGGLE.BILL_1 }, { type: 'wait', frames: 8 },
        ...(ctx.starterSpawned && ctx.followingDisabled ? [
          { type: 'faceNpc', npcId: 'bill1', direction: 'down' }, { type: 'wait', frames: 6 },
          { type: 'applyPikachuMovement', program: 'billsHouseExitSeparator' },
          { type: 'emotionBubble', target: 'pikachu', kind: 'exclamation' },
          { type: 'pikachuEmotion' },
        ] as ScriptCommand[] : []),
        { type: 'moveNpc', npcId: 'bill1', path: ['down', 'right', 'right', 'right', 'down'] },
        { type: 'setMapScript', map: BILLS_HOUSE, state: 6 }];
    case 6:
      return [{ type: 'setFlag', flag: 'MET_BILL_2' }, { type: 'setFlag', flag: 'MET_BILL' },
        { type: 'setMapScript', map: BILLS_HOUSE, state: 7 }];
    case 7:
      return [{ type: 'stopPlayer' }, { type: 'facePlayer', direction: 'up' },
        { type: 'joyIgnore', mask: 'controls' },
        { type: 'pushPlayer', direction: 'right' }, { type: 'pushPlayer', direction: 'right' },
        { type: 'pushPlayer', direction: 'right' },
        { type: 'setMapScript', map: BILLS_HOUSE, state: 8 }];
    case 8:
      return [{ type: 'stopPlayer' }, { type: 'facePlayer', direction: 'up' },
        { type: 'faceNpc', npcId: 'bill1', direction: 'down' }, { type: 'wait', frames: 6 },
        { type: 'joyIgnore', mask: 'none' }, ...billSSTicketText(ctx.text),
        { type: 'setMapScript', map: BILLS_HOUSE, state: 9 }];
    default: throw new Error(`BillsHouse script ${state}`);
  }
}

/** Called after Route 25's trainer table on *every* map-script run. */
export function route25ToggleBillsScript(loaded2: boolean): void {
  resetRoute25PikachuMapFlags();
  setMapScript(BILLS_HOUSE, 0);
  if (!loaded2 || hasFlag('LEFT_BILLS_HOUSE_AFTER_HELPING')) return;
  if (!hasFlag('MET_BILL_2')) {
    clearFlag('BILL_SAID_USE_CELL_SEPARATOR');
    showObject(TOGGLE.BILL_POKEMON);
    return;
  }
  if (!hasFlag('GOT_SS_TICKET')) return;
  setFlag('LEFT_BILLS_HOUSE_AFTER_HELPING');
  hideObject(TOGGLE.NUGGET_BRIDGE_GUY);
  hideObject(TOGGLE.BILL_1);
  showObject(TOGGLE.BILL_2);
}

/** Developer reset; the Rocket's independent guard swap still wins if its event is complete. */
export function resetBillsEventForDebug(bag: Bag | null): void {
  for (const flag of ['MET_BILL', 'MET_BILL_2', 'BILL_SAID_USE_CELL_SEPARATOR',
    'USED_CELL_SEPARATOR_ON_BILL', 'GOT_SS_TICKET', 'LEFT_BILLS_HOUSE_AFTER_HELPING']) clearFlag(flag);
  while (bag?.remove('S_S_TICKET')) { /* remove all copies */ }
  showObject(TOGGLE.BILL_POKEMON);
  hideObject(TOGGLE.BILL_1);
  hideObject(TOGGLE.BILL_2);
  showObject(TOGGLE.NUGGET_BRIDGE_GUY);
  if (!hasFlag('BEAT_CERULEAN_ROCKET_THIEF')) {
    hideObject(TOGGLE.CERULEAN_GUARD_1);
    showObject(TOGGLE.CERULEAN_GUARD_2);
  }
  setMapScript(BILLS_HOUSE, 0);
  setPikachuMapScriptActive(false);
}
