// scripts/Route5Gate.asm, scripts/Route6Gate.asm, engine/events/saffron_guards.asm (RemoveGuardDrink),
// data/items/guard_drink_items.asm and text/SaffronGates.asm. The Saffron gate guard refuses the player until a drink is
// handed over. All four Saffron gates share the talk and the drink; their trigger squares, push direction and bit order
// differ (SaffronGate).
import type { Direction } from '../core';
import type { Bag } from '../items';
import { isStatusFlag1Set, setStatusFlag1 } from '../events';
import type { ScriptCommand } from '../script/types';
import { displayTextID, registerTextHandler, type TextHandlerContext } from './text_handlers';

/** BIT_GAVE_SAFFRON_GUARDS_DRINK: wStatusFlags1 bit 6 (constants/ram_constants.asm). */
export const BIT_GAVE_SAFFRON_GUARDS_DRINK = 6;
/** GuardDrinksList (data/items/guard_drink_items.asm): the first of these the bag holds is the one taken. */
export const GUARD_DRINKS: readonly string[] = ['FRESH_WATER', 'SODA_POP', 'LEMONADE'];
/** A gate's resting w<Map>CurScript values (constants/script_constants.asm, SCRIPT_ROUTE5GATE_*, SCRIPT_ROUTE6GATE_*). */
export const SAFFRON_GATE_DEFAULT = 0;
export const SAFFRON_GATE_PLAYER_MOVING = 1;

/** One gate's guard: the trigger squares, the direction the guard turns the player to, and the one simulated press. */
export interface SaffronGate {
  map: string;
  triggers: readonly { x: number; y: number }[];
  facing: Direction;
  push: Direction;
  /** Route6/8 set the drink bit before GiveDrink's text; Route5/7 set it after. */
  bitBeforeDrinkText: boolean;
}

/** Route 5's gate: (3,3) and (4,3) turn the player LEFT, then Route5GateMovePlayerUpScript presses UP once. */
export const ROUTE5_GATE: SaffronGate = {
  map: 'Route5Gate',
  triggers: [{ x: 3, y: 3 }, { x: 4, y: 3 }],
  facing: 'left',
  push: 'up',
  bitBeforeDrinkText: false,
};

/** Route 6's gate: (3,2) and (4,2) turn the player RIGHT, then Route6GateMovePlayerDownScript presses DOWN once. */
export const ROUTE6_GATE: SaffronGate = {
  map: 'Route6Gate',
  triggers: [{ x: 3, y: 2 }, { x: 4, y: 2 }],
  facing: 'right',
  push: 'down',
  bitBeforeDrinkText: true,
};

/** Route 7's gate: trigger squares (3,3)/(3,4), face UP, push LEFT; the drink bit follows its text. */
export const ROUTE7_GATE: SaffronGate = {
  map: 'Route7Gate',
  triggers: [{ x: 3, y: 3 }, { x: 3, y: 4 }],
  facing: 'up',
  push: 'left',
  bitBeforeDrinkText: false,
};

/** Route 8's gate: trigger squares (2,3)/(2,4), face UP, push RIGHT; the drink bit precedes its text. */
export const ROUTE8_GATE: SaffronGate = {
  map: 'Route8Gate',
  triggers: [{ x: 2, y: 3 }, { x: 2, y: 4 }],
  facing: 'up',
  push: 'right',
  bitBeforeDrinkText: true,
};

/** All four gates, for the map script dispatch. */
export const SAFFRON_GATES: readonly SaffronGate[] = [ROUTE5_GATE, ROUTE6_GATE, ROUTE7_GATE, ROUTE8_GATE];

const print = (program: string): ScriptCommand => ({ type: 'printText', program });

/** RemoveGuardDrink's choice: the first GUARD_DRINKS entry the bag holds, or null (hItemToRemoveID stays 0). */
export function guardDrinkToRemove(bag: Bag): string | null {
  return GUARD_DRINKS.find(id => bag.getCount(id) > 0) ?? null;
}

/** The gate's own push: its state becomes PLAYER_MOVING, then one simulated press (Route5GateMovePlayerUpScript,
 *  Route6GateMovePlayerDownScript: the same effect, one simulated press and BIT_SCRIPTED_MOVEMENT_STATE). */
export function saffronGatePushStep(gate: SaffronGate): ScriptCommand[] {
  return [
    { type: 'setMapScript', map: gate.map, state: SAFFRON_GATE_PLAYER_MOVING },
    { type: 'pushPlayer', direction: gate.push },
  ];
}

/** PLAYER_MOVING's script (Route5GatePlayerMovingScript, Route6GatePlayerMovingScript) once the press has drained: Delay3,
 *  wJoyIgnore cleared, and the resting state DEFAULT. */
export function saffronGatePlayerMovingEnd(gate: SaffronGate): ScriptCommand[] {
  return [
    { type: 'wait', frames: 3 }, // PLAYER_MOVING's Delay3
    { type: 'joyIgnore', mask: 'none' }, // PLAYER_MOVING clears wJoyIgnore
    { type: 'setMapScript', map: gate.map, state: SAFFRON_GATE_DEFAULT },
  ];
}

/** A trigger's push inside the gate: the step, then PLAYER_MOVING's end on the same script. */
export function saffronGatePush(gate: SaffronGate): ScriptCommand[] {
  return [...saffronGatePushStep(gate), ...saffronGatePlayerMovingEnd(gate)];
}

/** Route5GateDefaultScript / Route6GateDefaultScript on a standing pass: nothing once the drink is given; else the trigger squares. */
export function saffronGateTrigger(gate: SaffronGate, ctx: TextHandlerContext, x: number, y: number): ScriptCommand[] | null {
  if (isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)) return null;
  if (!gate.triggers.some(t => t.x === x && t.y === y)) return null;
  // wPlayerMovingDirection, then hJoyHeld cleared (the port keeps no stored hJoyHeld to clear)
  const face: ScriptCommand = { type: 'facePlayer', direction: gate.facing };
  const drink = guardDrinkToRemove(ctx.bag);
  if (drink === null) {
    return [face, ...displayTextID([print('SaffronGateGuardGeeImThirstyText')], { textId: 2 }), ...saffronGatePush(gate)];
  }
  const setBit: ScriptCommand = { type: 'callback', fn: () => setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK) };
  const giveDrink = displayTextID([print('SaffronGateGuardGiveDrinkText')], { textId: 3 });
  return gate.bitBeforeDrinkText
    ? [face, { type: 'removeItem', itemId: drink }, setBit, ...giveDrink]
    : [face, { type: 'removeItem', itemId: drink }, ...giveDrink, setBit];
}

/** SaffronGateGuardText (text_asm, text 1; the same text in both gates): thanks once the drink is given; else the drink,
 *  or the refusal. The refusal is always Route5GateMovePlayerUpScript and wRoute5GateCurScript, whichever gate the guard
 *  is in. In Route 5's gate PLAYER_MOVING's end runs on the same script; in Route 6's gate Route 5's state stays armed
 *  until Route5Gate's own pass ends it (overworld_controller's gate dispatch). The drink bit is set after the text here. */
export function saffronGateGuardTalk(talkedIn: SaffronGate, ctx: TextHandlerContext): ScriptCommand[] {
  const [open, close] = displayTextID([], { textId: 1 });
  if (isStatusFlag1Set(BIT_GAVE_SAFFRON_GUARDS_DRINK)) return [open, print('SaffronGateGuardThanksForTheDrinkText'), close];
  const drink = guardDrinkToRemove(ctx.bag);
  if (drink === null) {
    const armed = saffronGatePushStep(ROUTE5_GATE);
    return talkedIn === ROUTE5_GATE
      ? [open, print('SaffronGateGuardGeeImThirstyText'), close, ...armed, ...saffronGatePlayerMovingEnd(ROUTE5_GATE)]
      : [open, print('SaffronGateGuardGeeImThirstyText'), close, ...armed];
  }
  return [open, { type: 'removeItem', itemId: drink }, print('SaffronGateGuardGiveDrinkText'),
    { type: 'callback', fn: () => setStatusFlag1(BIT_GAVE_SAFFRON_GUARDS_DRINK) }, close];
}

registerTextHandler(ROUTE5_GATE.map, 1, ctx => saffronGateGuardTalk(ROUTE5_GATE, ctx));
registerTextHandler(ROUTE6_GATE.map, 1, ctx => saffronGateGuardTalk(ROUTE6_GATE, ctx));
registerTextHandler(ROUTE7_GATE.map, 1, ctx => saffronGateGuardTalk(ROUTE7_GATE, ctx));
registerTextHandler(ROUTE8_GATE.map, 1, ctx => saffronGateGuardTalk(ROUTE8_GATE, ctx));
