import { beforeEach, describe, expect, it } from 'vitest';
import { Bag } from '../items';
import { isStatusFlag1Set, restoreStatusFlags1, setStatusFlag1 } from '../events';
import type { ScriptCommand } from '../script/types';
import { getTextHandler, type TextHandlerContext } from './text_handlers';
import { BIT_GAVE_SAFFRON_GUARDS_DRINK, ROUTE5_GATE, ROUTE6_GATE, ROUTE7_GATE, ROUTE8_GATE,
  SAFFRON_GATE_PLAYER_MOVING, SAFFRON_GATES, saffronGateGuardTalk,
  saffronGatePush, saffronGateTrigger } from './saffron_gate';

const context = (bag: Bag): TextHandlerContext => ({ hasFlag: () => false, bag, ownedCount: 0, facing: 'up', step: { x: 3, y: 2 }, party: [] });
const shape = (commands: ScriptCommand[]) => commands.map(c => c.type === 'callback' ? { type: 'callback' } : c);
const open = (textId: number) => ({ type: 'displayOpen', autoBox: true, spriteIndex: textId });
const close = { type: 'displayClose', outerWait: true };
const print = (program: string) => ({ type: 'printText', program });
const route5TalkPush = [
  { type: 'setMapScript', map: 'Route5Gate', state: SAFFRON_GATE_PLAYER_MOVING },
  { type: 'pushPlayer', direction: 'up' },
];

beforeEach(() => restoreStatusFlags1(0));

describe('Route 7 and Route 8 Saffron gate rows (their *DefaultScript and shared text 1)', () => {
  it('adds only their two ASM rows to the four shared gates', () => {
    expect(SAFFRON_GATES).toEqual([ROUTE5_GATE, ROUTE6_GATE, ROUTE7_GATE, ROUTE8_GATE]);
    expect(ROUTE7_GATE).toEqual({ map: 'Route7Gate', triggers: [{ x: 3, y: 3 }, { x: 3, y: 4 }],
      facing: 'up', push: 'left', bitBeforeDrinkText: false });
    expect(ROUTE8_GATE).toEqual({ map: 'Route8Gate', triggers: [{ x: 2, y: 3 }, { x: 2, y: 4 }],
      facing: 'up', push: 'right', bitBeforeDrinkText: true });
  });

  it.each([[ROUTE7_GATE, 3], [ROUTE8_GATE, 2]] as const)(
    '$map refuses on both trigger squares, turns UP and performs its own one-step push', (gate, x) => {
      for (const y of [3, 4]) {
        const commands = saffronGateTrigger(gate, context(new Bag()), x, y)!;
        expect(shape(commands), `${gate.map} ${x},${y}`).toEqual([
          { type: 'facePlayer', direction: 'up' }, open(2), print('SaffronGateGuardGeeImThirstyText'), close,
          ...shape(saffronGatePush(gate)),
        ]);
        expect(shape(commands).filter(c => c.type === 'pushPlayer')).toEqual([{ type: 'pushPlayer', direction: gate.push }]);
      }
      expect(saffronGateTrigger(gate, context(new Bag()), x + 1, 3)).toBeNull();
    },
  );

  it('Route 7 removes the first available drink and sets the shared bit after its text', () => {
    const bag = new Bag(); bag.add('SODA_POP', 1); bag.add('FRESH_WATER', 1);
    const commands = saffronGateTrigger(ROUTE7_GATE, context(bag), 3, 4)!;
    expect(shape(commands)).toEqual([
      { type: 'facePlayer', direction: 'up' }, { type: 'removeItem', itemId: 'FRESH_WATER' },
      open(3), print('SaffronGateGuardGiveDrinkText'), close, { type: 'callback' },
    ]);
    expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(false);
    (commands[commands.length - 1] as Extract<ScriptCommand, { type: 'callback' }>).fn();
    expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(true);
  });

  it('Route 8 removes the first available drink and sets the shared bit before its text', () => {
    const bag = new Bag(); bag.add('SODA_POP', 1); bag.add('FRESH_WATER', 1);
    const commands = saffronGateTrigger(ROUTE8_GATE, context(bag), 2, 3)!;
    expect(shape(commands)).toEqual([
      { type: 'facePlayer', direction: 'up' }, { type: 'removeItem', itemId: 'FRESH_WATER' }, { type: 'callback' },
      open(3), print('SaffronGateGuardGiveDrinkText'), close,
    ]);
    expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(false);
    (commands[2] as Extract<ScriptCommand, { type: 'callback' }>).fn();
    expect(isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)).toBe(true);
  });

  it('registers shared text 1 on both maps, including the refusal talk quirk and thanks line', () => {
    for (const gate of [ROUTE7_GATE, ROUTE8_GATE]) {
      expect(getTextHandler(gate.map, 1)).toBeDefined();
      expect(getTextHandler(gate.map, 2)).toBeUndefined();
      expect(shape(saffronGateGuardTalk(gate, context(new Bag())))).toEqual([
        open(1), print('SaffronGateGuardGeeImThirstyText'), close, ...route5TalkPush,
      ]);
    }
    setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK);
    for (const gate of [ROUTE7_GATE, ROUTE8_GATE]) {
      expect(shape(getTextHandler(gate.map, 1)!(context(new Bag())))).toEqual([
        open(1), print('SaffronGateGuardThanksForTheDrinkText'), close,
      ]);
    }
  });

  it('a drink at Route 7 opens all four gates, and no trigger runs after the shared bit is set', () => {
    const bag = new Bag(); bag.add('LEMONADE', 1);
    const commands = saffronGateTrigger(ROUTE7_GATE, context(bag), 3, 3)!;
    (commands[commands.length - 1] as Extract<ScriptCommand, { type: 'callback' }>).fn();
    for (const gate of SAFFRON_GATES) {
      const { x, y } = gate.triggers[0]!;
      expect(saffronGateTrigger(gate, context(bag), x, y), gate.map).toBeNull();
    }
    expect(getStatus()).toBe(true);
  });
});

function getStatus(): boolean { return isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK); }
