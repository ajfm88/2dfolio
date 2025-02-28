/**
 * party_menu.ts — 1:1 mirror of decomp `src/data/party_menu.h` (partial: sTMHMMoves).
 * Formerly `engine/pokemon/tmhm-moves.ts` (unification batch 10): the table lives in the
 * decomp's DATA header (:1129, FOREACH_TM 50 + FOREACH_HM 8) → src/data/ here. Pure leaf
 * (zero imports) — MOVE_* enum identifiers in the exact order (1:1 in meaning: the C enum
 * identifier IS our key, cf. the bag itemKey-string model).
 */

/** 1:1 `sTMHMMoves[]` — byte-identical copy of the order of
 *  `include/constants/tms_hms.h` FOREACH_TM (50) then FOREACH_HM (8).
 *  Values = MOVE_* enum identifiers (1:1 in meaning with `MOVE_##id`). */
export const sTMHMMoves: readonly string[] = [
  // FOREACH_TM (tms_hms.h:4-54) — TM01..TM50
  'MOVE_FOCUS_PUNCH', 'MOVE_DRAGON_CLAW', 'MOVE_WATER_PULSE', 'MOVE_CALM_MIND',
  'MOVE_ROAR', 'MOVE_TOXIC', 'MOVE_HAIL', 'MOVE_BULK_UP', 'MOVE_BULLET_SEED',
  'MOVE_HIDDEN_POWER', 'MOVE_SUNNY_DAY', 'MOVE_TAUNT', 'MOVE_ICE_BEAM',
  'MOVE_BLIZZARD', 'MOVE_HYPER_BEAM', 'MOVE_LIGHT_SCREEN', 'MOVE_PROTECT',
  'MOVE_RAIN_DANCE', 'MOVE_GIGA_DRAIN', 'MOVE_SAFEGUARD', 'MOVE_FRUSTRATION',
  'MOVE_SOLAR_BEAM', 'MOVE_IRON_TAIL', 'MOVE_THUNDERBOLT', 'MOVE_THUNDER',
  'MOVE_EARTHQUAKE', 'MOVE_RETURN', 'MOVE_DIG', 'MOVE_PSYCHIC',
  'MOVE_SHADOW_BALL', 'MOVE_BRICK_BREAK', 'MOVE_DOUBLE_TEAM', 'MOVE_REFLECT',
  'MOVE_SHOCK_WAVE', 'MOVE_FLAMETHROWER', 'MOVE_SLUDGE_BOMB', 'MOVE_SANDSTORM',
  'MOVE_FIRE_BLAST', 'MOVE_ROCK_TOMB', 'MOVE_AERIAL_ACE', 'MOVE_TORMENT',
  'MOVE_FACADE', 'MOVE_SECRET_POWER', 'MOVE_REST', 'MOVE_ATTRACT',
  'MOVE_THIEF', 'MOVE_STEEL_WING', 'MOVE_SKILL_SWAP', 'MOVE_SNATCH',
  'MOVE_OVERHEAT',
  // FOREACH_HM (tms_hms.h:56-64) — HM01..HM08
  'MOVE_CUT', 'MOVE_FLY', 'MOVE_SURF', 'MOVE_STRENGTH', 'MOVE_FLASH',
  'MOVE_ROCK_SMASH', 'MOVE_WATERFALL', 'MOVE_DIVE',
];

