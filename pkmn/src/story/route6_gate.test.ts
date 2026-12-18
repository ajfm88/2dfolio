// C1 checkpoint-02: the Saffron guard at Route 6's gate (story/saffron_gate.ts, ROUTE6_GATE). Command shapes are pinned
// against scripts/Route6Gate.asm and engine/events/saffron_guards.asm; the live dispatch is in overworld/route6.test.ts.
// Route 5's gate and its shared talk are in story/route5_gate.test.ts.
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { Bag } from '../items';
import { getStatusFlags1, isStatusFlag1Set, restoreStatusFlags1, setStatusFlag1 } from '../events';
import type { ScriptCommand } from '../script/types';
import { getTextHandler, type TextHandlerContext } from './text_handlers';
import { BIT_GAVE_SAFFRON_GUARDS_DRINK, ROUTE5_GATE, ROUTE6_GATE, ROUTE7_GATE, ROUTE8_GATE,
  SAFFRON_GATE_DEFAULT, SAFFRON_GATE_PLAYER_MOVING,
  SAFFRON_GATES, saffronGateGuardTalk, saffronGatePlayerMovingEnd, saffronGatePush, saffronGateTrigger } from './saffron_gate';
import './small_text_handlers';

const bagWith = (...items: [string, number][]): Bag => {
  const bag = new Bag();
  for (const [id, count] of items) bag.add(id, count);
  return bag;
};
const ctx = (bag: Bag): TextHandlerContext => ({ hasFlag: () => false, bag, ownedCount: 0, facing: 'up',
  step: { x: 3, y: 2 }, party: [] });
/** A command list with each callback replaced by its name, so the whole shape compares with toEqual. */
const shape = (commands: ScriptCommand[]) => commands.map(c => c.type === 'callback' ? { type: 'callback' } : c);
const open = (textId: number) => ({ type: 'displayOpen', autoBox: true, spriteIndex: textId });
const close = { type: 'displayClose', outerWait: true };
const print = (program: string) => ({ type: 'printText', program });
/** Route6Gate's own push: PLAYER_MOVING, one simulated DOWN press, then the end on the same script. */
const pushDown = [
  { type: 'setMapScript', map: 'Route6Gate', state: SAFFRON_GATE_PLAYER_MOVING },
  { type: 'pushPlayer', direction: 'down' },
  { type: 'wait', frames: 3 },
  { type: 'joyIgnore', mask: 'none' },
  { type: 'setMapScript', map: 'Route6Gate', state: SAFFRON_GATE_DEFAULT },
];
/** The talk's refusal push: always Route5GateMovePlayerUpScript and wRoute5GateCurScript, even from Route 6's gate. */
const armRoute5Up = [
  { type: 'setMapScript', map: 'Route5Gate', state: SAFFRON_GATE_PLAYER_MOVING },
  { type: 'pushPlayer', direction: 'up' },
];
const route5End = [
  { type: 'wait', frames: 3 },
  { type: 'joyIgnore', mask: 'none' },
  { type: 'setMapScript', map: 'Route5Gate', state: SAFFRON_GATE_DEFAULT },
];

beforeEach(() => restoreStatusFlags1(0));

describe('Route 6 gate constants (scripts/Route6Gate.asm)', () => {
  it('has its own squares, facing and push, and the gate list holds both gates', () => {
    expect(ROUTE6_GATE).toMatchObject({ map: 'Route6Gate', triggers: [{ x: 3, y: 2 }, { x: 4, y: 2 }], facing: 'right',
      push: 'down', bitBeforeDrinkText: true });
    expect(ROUTE5_GATE).toMatchObject({ triggers: [{ x: 3, y: 3 }, { x: 4, y: 3 }], facing: 'left', push: 'up',
      bitBeforeDrinkText: false });
    expect(SAFFRON_GATES).toEqual([ROUTE5_GATE, ROUTE6_GATE, ROUTE7_GATE, ROUTE8_GATE]);
  });
});

describe('the Route 6 gate trigger (Route6GateDefaultScript)', () => {
  it('fires on (3,2) and (4,2) only, not on Route 5\'s squares', () => {
    const bag = bagWith(['FRESH_WATER', 1]);
    for (const [x, y] of [[3, 2], [4, 2]]) expect(saffronGateTrigger(ROUTE6_GATE, ctx(bag), x, y), `${x},${y}`).not.toBeNull();
    for (const [x, y] of [[3, 3], [4, 3], [2, 2], [5, 2], [3, 1], [4, 1]]) {
      expect(saffronGateTrigger(ROUTE6_GATE, ctx(bag), x, y), `${x},${y}`).toBeNull();
    }
  });

  it('without a drink: the guard turns the player RIGHT, says he is thirsty, then one DOWN press and the Delay3', () => {
    const commands = saffronGateTrigger(ROUTE6_GATE, ctx(new Bag()), 3, 2)!;
    expect(shape(commands)).toEqual([
      { type: 'facePlayer', direction: 'right' },
      open(2), print('SaffronGateGuardGeeImThirstyText'), close,
      ...pushDown,
    ]);
    expect(commands.filter(c => c.type === 'pushPlayer')).toEqual([{ type: 'pushPlayer', direction: 'down' }]);
    expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(false);
  });

  it('with a drink: the bit is set BEFORE GiveDrink\'s text (the trigger path only), and no push', () => {
    const bag = bagWith(['SODA_POP', 1], ['FRESH_WATER', 1]);
    const commands = saffronGateTrigger(ROUTE6_GATE, ctx(bag), 4, 2)!;
    expect(shape(commands)).toEqual([
      { type: 'facePlayer', direction: 'right' },
      { type: 'removeItem', itemId: 'FRESH_WATER' },
      { type: 'callback' },
      open(3), print('SaffronGateGuardGiveDrinkText'), close,
    ]);
    expect(commands.some(c => c.type === 'pushPlayer')).toBe(false);
    expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(false);
    (commands[2] as Extract<ScriptCommand, { type: 'callback' }>).fn();
    expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(true);
    expect(saffronGateTrigger(ROUTE6_GATE, ctx(bag), 3, 2)).toBeNull();
  });

  it('does nothing once the bit is set, with or without a drink in the bag', () => {
    setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK);
    expect(saffronGateTrigger(ROUTE6_GATE, ctx(new Bag()), 3, 2)).toBeNull();
    expect(saffronGateTrigger(ROUTE6_GATE, ctx(bagWith(['LEMONADE', 1])), 3, 2)).toBeNull();
  });

  it('pushes with its own DOWN sequence, and its end resets only Route6Gate\'s state', () => {
    expect(shape(saffronGatePush(ROUTE6_GATE))).toEqual(pushDown);
    expect(shape(saffronGatePlayerMovingEnd(ROUTE6_GATE))).toEqual([
      { type: 'wait', frames: 3 }, { type: 'joyIgnore', mask: 'none' },
      { type: 'setMapScript', map: 'Route6Gate', state: SAFFRON_GATE_DEFAULT },
    ]);
  });
});

describe('talking to the Route 6 guard (SaffronGateGuardText, text 1)', () => {
  const talk = (bag: Bag) => getTextHandler('Route6Gate', 1)!(ctx(bag));

  it('is registered on Route6Gate text 1 only', () => {
    expect(getTextHandler('Route6Gate', 1)).toBeDefined();
    expect(getTextHandler('Route6Gate', 2)).toBeUndefined();
  });

  it('refuses without a drink and arms Route 5\'s state with an UP push, with no end of its own (the shared talk quirk)', () => {
    expect(shape(talk(new Bag()))).toEqual([open(1), print('SaffronGateGuardGeeImThirstyText'), close, ...armRoute5Up]);
    expect(shape(saffronGateGuardTalk(ROUTE6_GATE, ctx(new Bag())))).toEqual(shape(talk(new Bag())));
  });

  it('takes the drink, shows GiveDrink and sets the bit after the text', () => {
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

  it('from Route 5\'s gate the same talk ends its own push (the Route 5 talk keeps its end)', () => {
    expect(shape(saffronGateGuardTalk(ROUTE5_GATE, ctx(new Bag())))).toEqual([
      open(1), print('SaffronGateGuardGeeImThirstyText'), close, ...armRoute5Up, ...route5End,
    ]);
  });
});

describe('the saved status byte (events.ts wStatusFlags1)', () => {
  it('the gate reads and writes the same bit 6 as Route 5 (one shared flag, one byte)', () => {
    restoreStatusFlags1(0);
    setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK);
    expect(getStatusFlags1()).toBe(0x40);
    expect(saffronGateTrigger(ROUTE5_GATE, ctx(bagWith(['LEMONADE', 1])), 3, 3)).toBeNull();
    expect(saffronGateTrigger(ROUTE6_GATE, ctx(bagWith(['LEMONADE', 1])), 3, 2)).toBeNull();
  });
});
