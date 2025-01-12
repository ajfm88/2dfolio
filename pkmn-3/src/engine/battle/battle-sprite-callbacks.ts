/**
 * COMPAT SHIM — the sprite-callbacks section is PHYSICALLY CONSOLIDATED in
 * `src/game/battle_main.ts` (C6, 2026-06-10 — original decomp file:
 * battle_main.c, ~20 battle SpriteCBs). Named re-export. Importers:
 * game mirrors (controllers, pokeball) + path V. To be removed with path V.
 */
export {
  BOUNCE_HEALTHBOX, BOUNCE_MON,
  AnimSetCenterToCornerVecX, SpriteCallbackDummy_2,
  SpriteCB_WildMon, SpriteCB_MoveWildMonToRight, SpriteCB_WildMonShowHealthbox,
  SpriteCB_WildMonAnimate, SpriteCB_Flicker, SpriteCB_ShowAsMoveTarget,
  SpriteCB_BlinkVisible, SpriteCB_HideAsMoveTarget, SpriteCB_OpponentMonFromBall,
  SpriteCB_BattleSpriteStartSlideLeft, SpriteCB_BattleSpriteSlideLeft,
  SpriteCB_Idle, SpriteCB_PlayerMonFromBall, SpriteCB_TrainerThrowObject_Main,
  SpriteCB_TrainerThrowObject, DoBounceEffect, EndBounceEffect,
  SpriteCB_BounceEffect,
} from '../../battle_main';
