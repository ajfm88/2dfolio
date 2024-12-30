/**
 * include/menu_specialized.ts — 1:1 "header" surface of
 * `decomp/include/menu_specialized.h` (partial).
 * Re-export of the ported public functions (level-up stats window block).
 */
export {
  DrawLevelUpWindowPg1, DrawLevelUpWindowPg2, GetMonLevelUpWindowStats,
  sLvlUpStatStrings, type LevelUpStatMon,
} from '../src/menu_specialized';
