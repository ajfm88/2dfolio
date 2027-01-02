export type { ScriptCommand, ScriptRunner } from './types';
export { createScript, currentCommand, advanceScript } from './engine';
export {
  initScript, updateScript, getActiveScript, cancelRemainingPushPlayerCommandsAfterWarp,
  isScriptBattlePending, clearScriptBattlePending, abandonActiveScript, advanceActiveScript,
  setLastBattleWon, wasLastBattleWon, setLastBattleResult, getLastBattleResult,
  getScriptNpcs, clearScriptNpcs, getScriptFadeAlpha, getScriptGbFade, isScriptGbFadeWhiteHeld, isScriptGbFadeBlackHeld, lookupNpc,
  isScriptMenuFullScreen,
  getElevatorBackgroundScrollY,
  renderHealingMachine, renderScriptExclamation, renderScriptYesNo, renderScriptMenu, renderScriptMenuOverText, renderMenuSession,
} from './script_controller';
export type { ScriptDeps, ScriptAction, ScriptGbFade } from './script_controller';
