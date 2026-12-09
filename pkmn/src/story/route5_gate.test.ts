// C1 checkpoint-01: the Saffron guard at Route 5's gate (story/saffron_gate.ts). Command shapes are pinned against
// scripts/Route5Gate.asm and engine/events/saffron_guards.asm; the live dispatch is in overworld/route5.test.ts.
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { Bag } from '../items';
import { getStatusFlags1, isStatusFlag1Set, restoreStatusFlags1, setStatusFlag1 } from '../events';
import type { ScriptCommand } from '../script/types';
import { getTextHandler, type TextHandlerContext } from './text_handlers';
import { BIT_GAVE_SAFFRON_GUARDS_DRINK, GUARD_DRINKS, ROUTE5_GATE, SAFFRON_GATE_DEFAULT, SAFFRON_GATE_PLAYER_MOVING,
  guardDrinkToRemove, saffronGatePush, saffronGateTrigger } from './saffron_gate';
import './small_text_handlers';

const bagWith = (...items: [string, number][]): Bag => {
  const bag = new Bag();
  for (const [id, count] of items) bag.add(id, count);
  return bag;
};
const ctx = (bag: Bag): TextHandlerContext => ({ hasFlag: () => false, bag, ownedCount: 0, facing: 'up',
  step: { x: 3, y: 3 }, party: [] });
/** A command list with each callback replaced by its name, so the whole shape compares with toEqual. */
const shape = (commands: ScriptCommand[]) => commands.map(c => c.type === 'callback' ? { type: 'callback' } : c);
const open = (textId: number) => ({ type: 'displayOpen', autoBox: true, spriteIndex: textId });
const close = { type: 'displayClose', outerWait: true };
const print = (program: string) => ({ type: 'printText', program });
const push = [
  { type: 'setMapScript', map: 'Route5Gate', state: SAFFRON_GATE_PLAYER_MOVING },
  { type: 'pushPlayer', direction: 'up' },
  { type: 'wait', frames: 3 },
  { type: 'joyIgnore', mask: 'none' },
  { type: 'setMapScript', map: 'Route5Gate', state: SAFFRON_GATE_DEFAULT },
];

beforeEach(() => restoreStatusFlags1(0));

describe('RemoveGuardDrink (engine/events/saffron_guards.asm)', () => {
  it('lists the three drinks in GuardDrinksList order, with no other item', () => {
    expect(GUARD_DRINKS).toEqual(['FRESH_WATER', 'SODA_POP', 'LEMONADE']);
    expect(BIT_GAVE_SAFFRON_GUARDS_DRINK).toBe(6);
  });

  it('takes the first listed drink the bag holds, not the first in bag order', () => {
    expect(guardDrinkToRemove(bagWith(['SODA_POP', 1], ['FRESH_WATER', 1]))).toBe('FRESH_WATER');
    expect(guardDrinkToRemove(bagWith(['LEMONADE', 2], ['SODA_POP', 1]))).toBe('SODA_POP');
    expect(guardDrinkToRemove(bagWith(['POTION', 9], ['LEMONADE', 1]))).toBe('LEMONADE');
  });

  it('returns nothing (hItemToRemoveID 0) when the bag has no drink', () => {
    expect(guardDrinkToRemove(bagWith(['POTION', 1], ['RARE_CANDY', 1]))).toBeNull();
    expect(guardDrinkToRemove(new Bag())).toBeNull();
  });
});

describe('the gate trigger (Route5GateDefaultScript)', () => {
  it('fires on (3,3) and (4,3) only', () => {
    const bag = bagWith(['FRESH_WATER', 1]);
    for (const [x, y] of [[3, 3], [4, 3]]) expect(saffronGateTrigger(ROUTE5_GATE, ctx(bag), x, y), `${x},${y}`).not.toBeNull();
    for (const [x, y] of [[2, 3], [5, 3], [3, 2], [4, 2], [3, 4], [4, 4]]) {
      expect(saffronGateTrigger(ROUTE5_GATE, ctx(bag), x, y), `${x},${y}`).toBeNull();
    }
  });

  it('without a drink: the guard turns the player LEFT, says he is thirsty, then one UP press and the Delay3', () => {
    const commands = saffronGateTrigger(ROUTE5_GATE, ctx(new Bag()), 3, 3)!;
    expect(shape(commands)).toEqual([
      { type: 'facePlayer', direction: 'left' },
      open(2), print('SaffronGateGuardGeeImThirstyText'), close,
      ...push,
    ]);
    expect(commands.filter(c => c.type === 'pushPlayer')).toHaveLength(1);
    expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(false);
  });

  it('with a drink: the first listed drink leaves the bag, GiveDrink is shown, and the bit is set after it', () => {
    const bag = bagWith(['SODA_POP', 1], ['FRESH_WATER', 1]);
    const commands = saffronGateTrigger(ROUTE5_GATE, ctx(bag), 4, 3)!;
    expect(shape(commands)).toEqual([
      { type: 'facePlayer', direction: 'left' },
      { type: 'removeItem', itemId: 'FRESH_WATER' },
      open(3), print('SaffronGateGuardGiveDrinkText'), close,
      { type: 'callback' },
    ]);
    expect(commands.some(c => c.type === 'pushPlayer')).toBe(false);
    expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(false);
    (commands[commands.length - 1] as Extract<ScriptCommand, { type: 'callback' }>).fn();
    expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(true);
    expect(saffronGateTrigger(ROUTE5_GATE, ctx(bag), 3, 3)).toBeNull();
  });

  it('does nothing once the bit is set, with or without a drink in the bag', () => {
    setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK);
    expect(saffronGateTrigger(ROUTE5_GATE, ctx(new Bag()), 3, 3)).toBeNull();
    expect(saffronGateTrigger(ROUTE5_GATE, ctx(bagWith(['LEMONADE', 1])), 3, 3)).toBeNull();
  });

  it('pushes with the shared Route 5 sequence', () => {
    expect(shape(saffronGatePush(ROUTE5_GATE))).toEqual(push);
  });
});

describe('talking to the guard (SaffronGateGuardText, text 1)', () => {
  const talk = (bag: Bag) => getTextHandler('Route5Gate', 1)!(ctx(bag));

  it('is registered on Route5Gate text 1', () => {
    expect(getTextHandler('Route5Gate', 1)).toBeDefined();
    expect(getTextHandler('Route5Gate', 2)).toBeUndefined();
  });

  it('refuses without a drink and pushes the player up once the text closes', () => {
    expect(shape(talk(new Bag()))).toEqual([open(1), print('SaffronGateGuardGeeImThirstyText'), close, ...push]);
  });

  it('takes the drink, shows GiveDrink and sets the bit', () => {
    const bag = bagWith(['FRESH_WATER', 2]);
    const commands = talk(bag);
    expect(shape(commands)).toEqual([open(1), { type: 'removeItem', itemId: 'FRESH_WATER' },
      print('SaffronGateGuardGiveDrinkText'), { type: 'callback' }, close]);
    expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(false);
    (commands[3] as Extract<ScriptCommand, { type: 'callback' }>).fn();
    expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(true);
  });

  it('thanks the player after the drink, with no push and no second drink taken', () => {
    setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK);
    expect(shape(talk(bagWith(['SODA_POP', 1])))).toEqual([open(1), print('SaffronGateGuardThanksForTheDrinkText'), close]);
  });
});

describe('the saved status byte (events.ts wStatusFlags1)', () => {
  it('holds the drink bit as bit 6 of one byte, and keeps the other bits as they are', () => {
    restoreStatusFlags1(0x08);
    setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK);
    expect(getStatusFlags1()).toBe(0x48);
    expect(isStatusFlag1Set(3)).toBe(true);
    restoreStatusFlags1(0x1ff);
    expect(getStatusFlags1()).toBe(0xff);
  });
});
