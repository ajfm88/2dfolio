/**
 * include/battle_main.ts — 1:1 mirror of `include/battle_main.h` (header constants).
 *
 * Source of truth: `refs/pokeemeraude/include/battle_main.h`.
 * LEAF with no imports (anti-cycle/TDZ, the include/window.ts pattern, batch 23).
 *
 * Layout of `gTypeEffectiveness` (u8[336]; the table lives in the home file
 * src/battle_main.ts = bm.c:335-449): flat triplets, decomp access through macros
 * TYPE_EFFECT_ATK_TYPE(i)=[i+0] · TYPE_EFFECT_DEF_TYPE(i)=[i+1] ·
 * TYPE_EFFECT_MULTIPLIER(i)=[i+2] (battle_main.h:26-28 — the ports index
 * directly, macros not transcribed).
 */

// 1:1 decomp battle_main.h:31-34 — gTypeEffectiveness multipliers.
export const TYPE_MUL_NO_EFFECT       = 0;
export const TYPE_MUL_NOT_EFFECTIVE   = 5;
export const TYPE_MUL_NORMAL          = 10;
export const TYPE_MUL_SUPER_EFFECTIVE = 20;

// 1:1 decomp battle_main.h:37-38 — special ids of the type table.
export const TYPE_FORESIGHT = 0xFE;
export const TYPE_ENDTABLE  = 0xFF;
