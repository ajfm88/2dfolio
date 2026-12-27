// scripts/SafariZoneGate*.asm and engine/events/hidden_events/safari_game.asm.
import type { ScriptCommand } from '../script/types';
import { clearFlag, clearSafariEventByte, EVENT_IN_SAFARI_ZONE, EVENT_SAFARI_GAME_OVER, getNextSafariZoneGateScript,
  getNumSafariBalls, getSafariSteps, hasFlag, isSafariStepsFrozen, setMapScript, setNextSafariZoneGateScript,
  setNumSafariBalls, setSafariSteps, setSafariStepsHighByte, setSafariZoneGameOver } from '../events';
import { displayTextID, registerTextHandler, type TextHandlerContext } from './text_handlers';

export const SAFARI_ZONE_GATE = 'SafariZoneGate';
export const SAFARI_ZONE_GATE_SCRIPT = {
  DEFAULT: 0, PLAYER_MOVING_RIGHT: 1, JOIN: 2, PLAYER_MOVING_UP: 3,
  PLAYER_MOVING_DOWN: 4, LEAVING: 5, SET_SCRIPT_AFTER_MOVE: 6,
} as const;

const G = 'SafariZoneGatePrintSafariZoneWorker1WouldYouLikeToJoinText.';
const W2 = 'SafariZoneGatePrintSafariZoneWorker2Text.';
const print = (program: string): ScriptCommand => ({ type: 'printText', program });
// SafariZoneEntranceAutoWalk(2) only queues simulated presses. They run in the overworld loop after
// DisplayTextID has waited for A and closed the box, and after the join script stores
// PAD_BUTTONS | PAD_CTRL_PAD in wJoyIgnore (SafariZoneGate.asm:63-65). A branch records its walk here;
// runQueuedWalk plays it after displayClose. Nothing sets the mask after a walk, so the Center's EnterMap
// leaves wJoyIgnore clear.
let pendingWalk: ScriptCommand[] = [];
const queueWalk = (walk: ScriptCommand[]): ScriptCommand => ({ type: 'callback', fn: () => { pendingWalk = walk; } });
const runQueuedWalk: ScriptCommand = { type: 'expand', build: () => { const walk = pendingWalk; pendingWalk = []; return walk; } };
const push = (direction: 'up' | 'down'): ScriptCommand => ({ type: 'pushPlayer', direction });
const ENTRY_WALK: ScriptCommand = queueWalk([push('up'), push('up'), push('up')]);
const upEntry: ScriptCommand[] = [
  { type: 'setFlag', flag: EVENT_IN_SAFARI_ZONE },
  { type: 'clearFlag', flag: EVENT_SAFARI_GAME_OVER },
  { type: 'callback', fn: () => { setNumSafariBalls(30); setSafariSteps(502); setSafariZoneGameOver(0); } },
  { type: 'setMapScript', map: SAFARI_ZONE_GATE, state: SAFARI_ZONE_GATE_SCRIPT.PLAYER_MOVING_UP },
  ENTRY_WALK,
];

function freeEntry(box: 'new' | 'keep' = 'new'): ScriptCommand[] {
  return [{ type: 'printText', program: 'SafariZoneEntranceGiveOneBallText', box },
    { type: 'callback', fn: () => { setNumSafariBalls(1); setSafariSteps(502); setSafariZoneGameOver(0); } },
    { type: 'setFlag', flag: EVENT_IN_SAFARI_ZONE },
    { type: 'clearFlag', flag: EVENT_SAFARI_GAME_OVER },
    { type: 'setMapScript', map: SAFARI_ZONE_GATE, state: SAFARI_ZONE_GATE_SCRIPT.PLAYER_MOVING_UP },
    ENTRY_WALK];
}

function leaveBackToWorker(): ScriptCommand[] {
  return [
    print(G + 'PleaseComeAgainText'),
    { type: 'setMapScript', map: SAFARI_ZONE_GATE, state: SAFARI_ZONE_GATE_SCRIPT.PLAYER_MOVING_DOWN },
    queueWalk([push('down')]),
  ];
}

function paidEntry(): ScriptCommand[] {
  return [
    { type: 'subtractMoney', amount: 500 },
    { type: 'sound', name: 'purchase', waitForCurrent: true },
    { type: 'moneyBox' },
    { type: 'printText', program: G + 'MakePaymentText', bindings: { money: 500 } },
    ...upEntry,
  ];
}

function lowCostEntry(ctx: TextHandlerContext): ScriptCommand[] {
  const money = Math.max(1, Math.min(499, Math.floor(ctx.getMoney?.() ?? 0)));
  // SafariZoneEntranceCalculateLowCostAdmission: floor(BCD money / 23), then INC and cap at 29.
  const balls = safariZoneLowCostBallCount(Math.floor(money / 23));
  return [
    print(G + 'NotEnoughMoneyText'),
    { type: 'callback', fn: () => { ctx.setMoney?.(0); setNumSafariBalls(balls); setSafariSteps(502); } },
    { type: 'printText', program: 'SafariZoneLowCostText1', box: 'keep' },
    { type: 'moneyBox' },
    print('SafariZoneLowCostText2'),
    { type: 'setFlag', flag: EVENT_IN_SAFARI_ZONE },
    { type: 'clearFlag', flag: EVENT_SAFARI_GAME_OVER },
    { type: 'callback', fn: () => setSafariZoneGameOver(0) },
    { type: 'setMapScript', map: SAFARI_ZONE_GATE, state: SAFARI_ZONE_GATE_SCRIPT.PLAYER_MOVING_UP },
    ENTRY_WALK,
  ];
}

function noMoneyEntry(): ScriptCommand[] {
  const oldCount = (getSafariSteps() >>> 8) & 0xff;
  const refusal = Math.min(oldCount, 3);
  const commands: ScriptCommand[] = [
    { type: 'callback', fn: () => setSafariStepsHighByte(oldCount + 1) },
  ];
  if (oldCount === 3) return [...commands, print('SafariZoneLowCostText8'), ...freeEntry('keep')];
  return [...commands,
    print(`SafariZoneLowCostText${5 + refusal}`),
    { type: 'setMapScript', map: SAFARI_ZONE_GATE, state: SAFARI_ZONE_GATE_SCRIPT.PLAYER_MOVING_DOWN },
    queueWalk([push('down')]),
  ];
}

function joinWorker1(ctx: TextHandlerContext): ScriptCommand[] {
  return [
    { type: 'joyIgnore', mask: 'none' },
    { type: 'updateSprites' },
    ...displayTextID([
    print(G + 'WelcomeText'),
    { type: 'moneyBox' },
    { type: 'yesNoChoice', yes: [{
      type: 'ifEnoughMoney', amount: 500,
      yes: paidEntry(),
      no: (ctx.getMoney?.() ?? 0) > 0 ? lowCostEntry(ctx) : noMoneyEntry(),
    }], no: leaveBackToWorker() },
    ], { textId: 4 }),
    { type: 'joyIgnore', mask: 'all' },
    runQueuedWalk,
  ];
}

function worker2(): ScriptCommand[] {
  return displayTextID([
    print(W2 + 'FirstTimeHereText'),
    { type: 'yesNoChoice', yes: [print(W2 + 'SafariZoneExplanationText')], no: [print(W2 + 'YoureARegularHereText')] },
  ], { textId: 2 });
}

function leavingEarly(): ScriptCommand[] {
  const yes: ScriptCommand[] = [
    print('_SafariZoneGateSafariZoneWorker1ReturnSafariBallsText'),
    { type: 'facePlayer', direction: 'down' },
    { type: 'clearFlag', flag: EVENT_SAFARI_GAME_OVER },
    { type: 'clearFlag', flag: EVENT_IN_SAFARI_ZONE },
    { type: 'callback', fn: () => setNextSafariZoneGateScript(SAFARI_ZONE_GATE_SCRIPT.DEFAULT) },
    { type: 'setMapScript', map: SAFARI_ZONE_GATE, state: SAFARI_ZONE_GATE_SCRIPT.SET_SCRIPT_AFTER_MOVE },
    queueWalk([push('down'), push('down'), push('down'),
      { type: 'wait', frames: 3, native: true },
      { type: 'callback', fn: () => setMapScript(SAFARI_ZONE_GATE, getNextSafariZoneGateScript()) }]),
  ];
  const no: ScriptCommand[] = [
    print('_SafariZoneGateSafariZoneWorker1GoodLuckText'),
    { type: 'facePlayer', direction: 'up' },
    { type: 'callback', fn: () => setNextSafariZoneGateScript(SAFARI_ZONE_GATE_SCRIPT.LEAVING) },
    { type: 'setMapScript', map: SAFARI_ZONE_GATE, state: SAFARI_ZONE_GATE_SCRIPT.SET_SCRIPT_AFTER_MOVE },
    queueWalk([push('up')]),
  ];
  return [...displayTextID([
    print('_SafariZoneGateSafariZoneWorker1LeavingEarlyText'),
    { type: 'yesNoChoice', yes, no },
  ], { textId: 5, playerFacing: 'down' }), runQueuedWalk];
}

export function safariGateWorker1Join(ctx: TextHandlerContext): ScriptCommand[] { return joinWorker1(ctx); }
export function safariGateWorker2(): ScriptCommand[] { return worker2(); }
export function safariGateWorker1Leaving(): ScriptCommand[] { return leavingEarly(); }

/** Seven SafariZoneGate script states and the 1-based coordinate-index branch. */
export function safariZoneGateMapScript(state: number, x: number, y: number, ctx: TextHandlerContext): ScriptCommand[] | null {
  switch (state) {
    case SAFARI_ZONE_GATE_SCRIPT.DEFAULT:
      if (y !== 2 || (x !== 3 && x !== 4)) return null;
      return [
        ...displayTextID([print('SafariZoneGateSafariZoneWorker1Text')], { textId: 3 }),
        { type: 'joyIgnore', mask: 'all' }, { type: 'facePlayer', direction: 'right' },
        { type: 'callback', fn: () => setMapScript(SAFARI_ZONE_GATE,
          x === 3 ? SAFARI_ZONE_GATE_SCRIPT.PLAYER_MOVING_RIGHT : SAFARI_ZONE_GATE_SCRIPT.JOIN) },
        ...(x === 3 ? [
          { type: 'joyIgnore', mask: 'dpad' } as ScriptCommand,
          { type: 'pushPlayer', direction: 'right' } as ScriptCommand,
        ] : []),
      ];
    case SAFARI_ZONE_GATE_SCRIPT.PLAYER_MOVING_RIGHT:
    case SAFARI_ZONE_GATE_SCRIPT.JOIN:
      return joinWorker1(ctx);
    case SAFARI_ZONE_GATE_SCRIPT.PLAYER_MOVING_UP:
      setMapScript(SAFARI_ZONE_GATE, SAFARI_ZONE_GATE_SCRIPT.LEAVING);
      return null;
    case SAFARI_ZONE_GATE_SCRIPT.PLAYER_MOVING_DOWN:
      return [
        { type: 'joyIgnore', mask: 'none' },
        { type: 'callback', fn: () => setMapScript(SAFARI_ZONE_GATE, SAFARI_ZONE_GATE_SCRIPT.DEFAULT) },
      ];
    case SAFARI_ZONE_GATE_SCRIPT.LEAVING:
      if (hasFlag(EVENT_SAFARI_GAME_OVER)) {
        return displayTextID([
          { type: 'clearFlag', flag: EVENT_SAFARI_GAME_OVER },
          { type: 'clearFlag', flag: EVENT_IN_SAFARI_ZONE },
          { type: 'callback', fn: () => {
            setNumSafariBalls(0);
            setSafariStepsHighByte(0); // source writes wSafariSteps twice at the same address
            setSafariStepsHighByte(0);
          } },
          print('SafariZoneGateSafariZoneWorker1GoodHaulComeAgainText'),
          { type: 'setMapScript', map: SAFARI_ZONE_GATE, state: SAFARI_ZONE_GATE_SCRIPT.PLAYER_MOVING_DOWN },
        ], { textId: 6, playerFacing: 'down' }).concat([push('down'), push('down'), push('down'),
          { type: 'setMapScript', map: SAFARI_ZONE_GATE, state: SAFARI_ZONE_GATE_SCRIPT.DEFAULT }]);
      }
      return leavingEarly();
    case SAFARI_ZONE_GATE_SCRIPT.SET_SCRIPT_AFTER_MOVE:
      return [{ type: 'wait', frames: 3, native: true },
        { type: 'callback', fn: () => setMapScript(SAFARI_ZONE_GATE, getNextSafariZoneGateScript()) }];
    default: return null;
  }
}

/** SafariZoneEntranceCalculateLowCostAdmission increments the BCD quotient and caps balls at 29. */
export function safariZoneLowCostBallCount(quotient: number): number {
  return Math.min(29, Math.floor(quotient) + 1);
}

/** Step/frame game-over sequence; DisplayTextID omits TimesUpText when balls ran out first. */
export function safariZoneGameOverScript(): ScriptCommand[] {
  const hadBalls = getNumSafariBalls() !== 0;
  return [
    { type: 'stopAllMusic' },
    { type: 'safariZonePA' },
    ...displayTextID([
      ...(hadBalls ? [print('TimesUpText')] : []),
      print('GameOverText'),
    ], { textId: 0 }),
    { type: 'setMapScript', map: SAFARI_ZONE_GATE, state: SAFARI_ZONE_GATE_SCRIPT.LEAVING },
    { type: 'setFlag', flag: EVENT_SAFARI_GAME_OVER },
    { type: 'callback', fn: () => setSafariZoneGameOver(1) },
    { type: 'warp', map: SAFARI_ZONE_GATE, warpId: 3 },
  ];
}

/** SafariZoneCheck runs after JoypadOverworld on each standing frame. */
export function safariZoneCheckFrame(): boolean {
  if (!hasFlag(EVENT_IN_SAFARI_ZONE) || getNumSafariBalls() !== 0) {
    setSafariZoneGameOver(0);
    return false;
  }
  return true;
}

/** SafariZoneCheckSteps: zero is tested before decrement, also on each simulated press. */
export function safariZoneCheckStep(): boolean {
  if (!hasFlag(EVENT_IN_SAFARI_ZONE)) return false;
  if (isSafariStepsFrozen()) return false; // debug panel only
  const steps = getSafariSteps();
  if (steps === 0) return true;
  setSafariSteps(steps - 1);
  setSafariZoneGameOver(0);
  return false;
}

/** ItemUseEscapeRope / ItemUseFieldMove reset fields after eligibility has passed. */
export function resetSafariForFieldWarp(): void {
  setNumSafariBalls(0);
  clearSafariZoneEntry();
  setMapScript(SAFARI_ZONE_GATE, SAFARI_ZONE_GATE_SCRIPT.DEFAULT);
}

function clearSafariZoneEntry(): void {
  // ItemUseFieldMove resets only EVENT_IN_SAFARI_ZONE (the adjacent game-over bit survives).
  clearFlag(EVENT_IN_SAFARI_ZONE);
}

export function safariZoneBlackoutReset(): void {
  if (!hasFlag(EVENT_IN_SAFARI_ZONE)) return;
  setNumSafariBalls(0);
  setSafariSteps(0);
  // EventFlagAddressA zeros the full $49 event byte, including both Safari bits.
  clearSafariEventByte();
  setNextSafariZoneGateScript(0);
  setMapScript(SAFARI_ZONE_GATE, 0);
}

registerTextHandler(SAFARI_ZONE_GATE, 2, () => worker2());
registerTextHandler(SAFARI_ZONE_GATE, 4, ctx => joinWorker1(ctx));
registerTextHandler(SAFARI_ZONE_GATE, 5, () => leavingEarly());
