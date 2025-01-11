/**
 * COMPAT SHIM — the complete gBattleMainFunc machine is PHYSICALLY CONSOLIDATED
 * in `src/game/battle_main.ts` (C7, 2026-06-10 — original decomp file:
 * battle_main.c). Named re-export. Remaining importer:
 * battle-controllers-init (+ the globalThis __battleMainFunctions pattern set by
 * the section in battle_main). To be removed with path V.
 */
export {
  setIntroSlideFlags, getIntroSlideFlags, getBattleMainFunc, setBattleMainFunc,
  setMainInBattle, getMainInBattle, setMainCallback1, getMainCallback1,
  setMainSavedCallback, getMainSavedCallback, setPreBattleCallback1,
  getPreBattleCallback1, setCB2AfterEvolution, getCB2AfterEvolution,
  RunBattleScriptCommands_PopCallbacksStack,
  BeginBattleIntroDummy, BeginBattleIntro, BattleStartClearSetData,
  BattleIntroGetMonsData, BattleIntroPrepareBackgroundSlide,
  BattleIntroDrawTrainersOrMonsSprites, BattleIntroDrawPartySummaryScreens,
  BattleIntroPrintTrainerWantsToBattle, BattleIntroPrintWildMonAttacked,
  BattleIntroPrintOpponentSendsOut, BattleIntroOpponent2SendsOutMonAnimation,
  BattleIntroOpponent1SendsOutMonAnimation, BattleIntroRecordMonsToDex,
  BattleIntroPrintPlayerSendsOut, BattleIntroPlayer2SendsOutMonAnimation,
  BattleIntroPlayer1SendsOutMonAnimation, TryDoEventsBeforeFirstTurn,
  HandleEndTurn_ContinueBattle, HandleEndTurn_BattleWon, HandleEndTurn_BattleLost,
  HandleEndTurn_RanFromBattle, HandleEndTurn_MonFled, HandleEndTurn_FinishBattle,
  FreeResetData_ReturnToOvOrDoEvolutions, TryEvolvePokemon,
  WaitForEvoSceneToFinish, ReturnFromBattleToOverworld,
} from '../../battle_main';
