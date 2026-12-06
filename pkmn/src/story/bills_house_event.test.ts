import { beforeEach, describe, expect, it } from 'vitest';
import { getMapScript, hasFlag, restoreFlags, restoreMapScripts, restorePikachuMapScriptFlags,
  getPikachuMapScriptFlags, setFlag, setMapScript, setPikachuMapScriptActive } from '../events';
import { Bag, getItemName } from '../items';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { billRarePokemonText, billSSTicketText, billsHouseCheckMetBill, billsHouseMapScript,
  resetBillsEventForDebug } from './bills_house';
import { hideObject, isToggledOff, showObject, TOGGLE } from '../overworld/toggleable_objects';
import { disablePikachuFollowing, enablePikachuFollowing, isPikachuFollowingDisabled } from '../pikachu/pikachu_following';

const context = (facing: 'up' | 'down' = 'up', starterSpawned = true, starterStatus = false) => ({
  facing, starterSpawned, starterStatus, followingDisabled: isPikachuFollowingDisabled(), party: [],
  text: { hasFlag, bag: new Bag(), ownedCount: 0, party: [], facing, step: { x: 2, y: 6 } } as TextHandlerContext,
});
const script = (state: number, facing: 'up' | 'down' = 'up', spawn = true, status = false) => {
  setPikachuMapScriptActive(true);
  setMapScript('BillsHouse', state);
  return billsHouseMapScript(context(facing, spawn, status))!;
};
const commandTypes = (commands: ScriptCommand[]) => commands.map(c => c.type);

beforeEach(() => {
  restoreFlags([]);
  restoreMapScripts({});
  restorePikachuMapScriptFlags(0);
  enablePikachuFollowing();
});

describe("Bill's event scripts", () => {
  it('initializes only once and preserves the saved state while the active bit is set', () => {
    setMapScript('BillsHouse', 4);
    expect(billsHouseCheckMetBill()).toBe(0);
    expect(getPikachuMapScriptFlags() & 0x80).toBe(0x80);
    setMapScript('BillsHouse', 5);
    expect(billsHouseCheckMetBill()).toBe(5);
    restorePikachuMapScriptFlags(0);
    setFlag('MET_BILL_2');
    expect(billsHouseCheckMetBill()).toBe(9);
  });

  it('script 0 keeps state 0 through the question and face, then restores input', () => {
    const commands = script(0);
    expect(commandTypes(commands)).toEqual(['joyIgnore', 'stopPlayer', 'updateSprites', 'updateSprites',
      'applyPikachuMovement', 'emotionBubble', 'callback', 'pikachuEmotion', 'joyIgnore', 'setMapScript']);
    // No text box is open: the plain UpdateSprites, which also draws Bill-Pokémon (player gate 2026-12-04).
    expect(commands[2]).toEqual({ type: 'updateSprites', fontLoaded: false });
    expect(commands[3]).toEqual({ type: 'updateSprites', fontLoaded: false });
    expect(commands[4]).toEqual({ type: 'applyPikachuMovement', program: 'billsHouseConfused' });
    expect(commands[5]).toEqual({ type: 'emotionBubble', target: 'pikachu', kind: 'question' });
    expect(getMapScript('BillsHouse')).toBe(0);
    if (commands[6].type !== 'callback') throw new Error('missing disable-following call');
    commands[6].fn();
    expect(isPikachuFollowingDisabled()).toBe(true);
    expect(getMapScript('BillsHouse')).toBe(0);
    expect(commands.slice(-2)[0]).toEqual({ type: 'joyIgnore', mask: 'none' });
    expect(commands.slice(-1)[0]).toEqual({ type: 'setMapScript', map: 'BillsHouse', state: 1 });
    expect(commandTypes(script(0, 'up', true, true))).toEqual(['joyIgnore', 'setMapScript']);
    expect(commandTypes(script(0, 'up', false))).toEqual(['joyIgnore', 'setMapScript']);
  });

  it('script 2 uses Bill’s two routes and watches only when down and following', () => {
    const down = script(2, 'down');
    expect(down.slice(1, 3)).toEqual([
      { type: 'tryPikachuMovement', caller: 'billsHouseWatchPlayer1' },
      { type: 'tryPikachuMovement', caller: 'billsHouseWatchPlayer2' },
    ]);
    expect(down[3]).toEqual({ type: 'moveNpc', npcId: 'bill_pokemon',
      path: ['right', 'up', 'up', 'left', 'up'] });
    expect(script(2, 'up')[1]).toEqual({ type: 'moveNpc', npcId: 'bill_pokemon', path: ['up', 'up', 'up'] });
    disablePikachuFollowing();
    expect(script(2, 'down')[1]).toEqual(down[3]);
  });

  it('script 3 reverses the separator names and keeps state 3 through face 32', () => {
    disablePikachuFollowing();
    const down = script(3, 'down');
    expect(down.slice(0, 3)).toEqual([
      { type: 'hideObject', toggle: expect.any(Number) },
      { type: 'applyPikachuMovement', program: 'billsHouseEnterSeparatorNotDown' },
      { type: 'pikachuEmotion' },
    ]);
    expect(script(3, 'up')[1]).toEqual({ type: 'applyPikachuMovement', program: 'billsHouseEnterSeparatorDown' });
    expect(getMapScript('BillsHouse')).toBe(3);
    expect(down.slice(-3)).toEqual([{ type: 'joyIgnore', mask: 'none' },
      { type: 'setFlag', flag: 'BILL_SAID_USE_CELL_SEPARATOR' },
      { type: 'setMapScript', map: 'BillsHouse', state: 4 }]);
    enablePikachuFollowing();
    expect(commandTypes(script(3))).toEqual(['hideObject', 'joyIgnore', 'setFlag', 'setMapScript']);
  });

  it('scripts 4–9 wait for the PC, reappear at (1,2), and walk to Bill’s ticket text', () => {
    expect(script(4)).toBeNull();
    setFlag('USED_CELL_SEPARATOR_ON_BILL');
    expect(script(4)).toEqual([{ type: 'joyIgnore', mask: 'controls' },
      { type: 'setMapScript', map: 'BillsHouse', state: 5 }]);
    disablePikachuFollowing();
    const five = script(5);
    expect(five.slice(0, 3)).toEqual([
      { type: 'setSpritePosition1', npcId: 'bill1', mapStep: { x: 1, y: 2 } },
      { type: 'showObject', toggle: expect.any(Number) }, { type: 'wait', frames: 8 },
    ]);
    expect(five.slice(3, 8)).toEqual([
      { type: 'faceNpc', npcId: 'bill1', direction: 'down' }, { type: 'wait', frames: 6 },
      { type: 'applyPikachuMovement', program: 'billsHouseExitSeparator' },
      { type: 'emotionBubble', target: 'pikachu', kind: 'exclamation' }, { type: 'pikachuEmotion' },
    ]);
    expect(five.slice(-2)[0]).toEqual({ type: 'moveNpc', npcId: 'bill1', path: ['down', 'right', 'right', 'right', 'down'] });
    expect(getMapScript('BillsHouse')).toBe(5);
    expect(script(6)).toEqual([{ type: 'setFlag', flag: 'MET_BILL_2' }, { type: 'setFlag', flag: 'MET_BILL' },
      { type: 'setMapScript', map: 'BillsHouse', state: 7 }]);
    expect(script(7).filter(c => c.type === 'pushPlayer')).toEqual(Array(3).fill({ type: 'pushPlayer', direction: 'right' }));
    const eight = script(8);
    expect(eight.slice(0, 5)).toEqual([{ type: 'stopPlayer' }, { type: 'facePlayer', direction: 'up' },
      { type: 'faceNpc', npcId: 'bill1', direction: 'down' }, { type: 'wait', frames: 6 },
      { type: 'joyIgnore', mask: 'none' }]);
    expect(eight.slice(-1)[0]).toEqual({ type: 'setMapScript', map: 'BillsHouse', state: 9 });
    expect(billRarePokemonText()).toContainEqual({ type: 'printText',
      program: 'BillsHousePrintBillCheckOutMyRarePokemonText.text' });
    expect(script(9)).toBeNull();
  });

  it('ticket paths preserve the ASM text order, give result, and global guard swap', () => {
    const commands = billSSTicketText(context().text);
    expect(commandTypes(commands)).toEqual(['displayOpen', 'printText', 'giveItem']);
    const give = commands[2];
    if (give.type !== 'giveItem') throw new Error('missing GiveItem');
    expect(give.itemId).toBe('S_S_TICKET');
    expect(give.successCommands?.[0]).toMatchObject({ type: 'printText',
      program: 'BillsHousePrintBillSSTicketText.SSTicketReceivedText',
      bindings: { stringBuffer: getItemName('S_S_TICKET') } });
    expect(give.successCommands?.map(c => c.type === 'printText' ? c.program : c.type)).toEqual([
      'BillsHousePrintBillSSTicketText.SSTicketReceivedText', 'setFlag', 'showObject', 'hideObject',
      'BillsHousePrintBillSSTicketText.WhyDontYouGoInsteadOfMeText', 'displayClose']);
    expect(give.failCommands?.map(c => c.type === 'printText' ? c.program : c.type)).toEqual([
      'BillsHousePrintBillSSTicketText.SSTicketNoRoomText', 'displayClose']);
    setFlag('GOT_SS_TICKET');
    expect(billSSTicketText(context().text).map(c => c.type === 'printText' ? c.program : c.type))
      .toEqual(['displayOpen', 'BillsHousePrintBillSSTicketText.WhyDontYouGoInsteadOfMeText', 'displayClose']);
  });

  it('debug reset removes every ticket and respects the Rocket’s independent guard swap', () => {
    const bag = new Bag();
    bag.add('S_S_TICKET', 2);
    for (const flag of ['MET_BILL', 'MET_BILL_2', 'BILL_SAID_USE_CELL_SEPARATOR',
      'USED_CELL_SEPARATOR_ON_BILL', 'GOT_SS_TICKET', 'LEFT_BILLS_HOUSE_AFTER_HELPING']) setFlag(flag);
    hideObject(TOGGLE.BILL_POKEMON);
    showObject(TOGGLE.BILL_1);
    showObject(TOGGLE.BILL_2);
    hideObject(TOGGLE.NUGGET_BRIDGE_GUY);
    showObject(TOGGLE.CERULEAN_GUARD_1);
    hideObject(TOGGLE.CERULEAN_GUARD_2);
    setMapScript('BillsHouse', 9);
    setPikachuMapScriptActive(true);
    resetBillsEventForDebug(bag);
    expect(bag.getCount('S_S_TICKET')).toBe(0);
    expect(getMapScript('BillsHouse')).toBe(0);
    expect(getPikachuMapScriptFlags() & 0x80).toBe(0);
    expect(['MET_BILL', 'MET_BILL_2', 'BILL_SAID_USE_CELL_SEPARATOR',
      'USED_CELL_SEPARATOR_ON_BILL', 'GOT_SS_TICKET', 'LEFT_BILLS_HOUSE_AFTER_HELPING'].map(hasFlag))
      .toEqual([false, false, false, false, false, false]);
    expect([TOGGLE.BILL_POKEMON, TOGGLE.BILL_1, TOGGLE.BILL_2, TOGGLE.NUGGET_BRIDGE_GUY,
      TOGGLE.CERULEAN_GUARD_1, TOGGLE.CERULEAN_GUARD_2].map(isToggledOff))
      .toEqual([false, true, true, false, true, false]);
    setFlag('BEAT_CERULEAN_ROCKET_THIEF');
    showObject(TOGGLE.CERULEAN_GUARD_1);
    hideObject(TOGGLE.CERULEAN_GUARD_2);
    resetBillsEventForDebug(bag);
    expect([isToggledOff(TOGGLE.CERULEAN_GUARD_1), isToggledOff(TOGGLE.CERULEAN_GUARD_2)])
      .toEqual([false, true]);
  });
});
