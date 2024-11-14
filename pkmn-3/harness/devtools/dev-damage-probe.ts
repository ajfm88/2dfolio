/**
 * dev-damage-probe.ts — DETERMINISTIC test bench for damage calculation (dev, outside 1:1).
 *
 * Why: diagnose "Lv12 Treecko takes a Lv100 Gyarados's Surf" (damage ~15× too
 * low) WITHOUT driving a live battle (the test tab is throttled in the background → 0-10 fps,
 * undrivable). Here we HARD-CODE the scene (attacker/defender from the ?debug party + healthy
 * single-battle globals) and run the REAL pipeline (runDamagecalc → crit/dmgMult → TypecalcImpl
 * → ApplyRandomDmgMultiplier), logging each intermediate value. Verdict:
 *     - result ~correct (~300-400) → the CODE is fine; a real battle's bug = a state VALUE
 *         set wrong DURING the battle (statStage / dmgMultiplier / crit) → to track down on the state side.
 *     - result ~24 with healthy inputs → bug INSIDE the pipeline (visible here, step by step).
 *
 * Console usage (after ?debug boot):
 *     __testDamage(2, 0, 57)   // attacker = party slot 2 (Gyarados), Surf (move 57), target = slot 0 (Treecko)
 */
import { fillBattleMonFromParty } from '../../src/engine/battle/party-storage';
import { runDamagecalc } from '../../src/pokemon';
import { TypecalcImpl, ApplyRandomDmgMultiplier } from '../../src/battle_script_commands';
import {
  gBattleMons, gBattleScripting, gBattleMoveDamage,
  setBattlerAttacker, setBattlerTarget, setCurrentMove, setBattleMoveDamage,
  setCritMultiplier, setBattleTypeFlags, setBattleWeather,
  setDynamicBasePower, setDynamicMoveType,
} from '../../src/engine/battle/state';

interface StatSnap {
  species: number; level: number; hp: number; maxHP: number;
  attack: number; defense: number; spAttack: number; spDefense: number;
  type1: number; type2: number; ability: number; statStages: number[];
}

function _snap(b: number): StatSnap | null {
  const m = gBattleMons[b];
  if (!m) return null;
  return {
    species: m.species, level: m.level, hp: m.hp, maxHP: m.maxHP,
    attack: m.attack, defense: m.defense, spAttack: m.spAttack, spDefense: m.spDefense,
    type1: m.type1, type2: m.type2, ability: m.ability,
    statStages: Array.isArray(m.statStages) ? [...m.statStages] : [],
  };
}

/** Computes a move's damage (attacker/defender = slots of the player's party) without a battle.
 *   Returns the step-by-step detail to localize any abnormal loss. */
function testDamage(atkIdx = 2, defIdx = 0, moveId = 57, typeFlags = 0): Record<string, unknown> {
  // 1. Attacker → battler 0, defender → battler 1 (from gPlayerParty).
  fillBattleMonFromParty(0, 'player', atkIdx);
  fillBattleMonFromParty(1, 'player', defIdx);

  // 2. Healthy scene (no crit, no weather, no dynamic power).
  //       typeFlags = 0 (single) by default; pass 1 (BATTLE_TYPE_DOUBLE) to test the zone.
  setBattlerAttacker(0);
  setBattlerTarget(1);
  setCurrentMove(moveId);
  setCritMultiplier(1);
  setBattleTypeFlags(typeFlags);
  setBattleWeather(0);
  setDynamicBasePower(0);
  setDynamicMoveType(0);
  setBattleMoveDamage(0);
  gBattleScripting.dmgMultiplier = 1;

  const atk = _snap(0);
  const def = _snap(1);

  // 3. Run the REAL pipeline, step by step.
  const base = runDamagecalc(0, 0, 0);                                 // CalculateBaseDamage (pre-crit)
  const afterCritDmgMult = base * 1 /* gCritMultiplier */ * gBattleScripting.dmgMultiplier; // Cmd_damagecalc
  setBattleMoveDamage(afterCritDmgMult);
  TypecalcImpl();                                                       // STAB + type effectiveness
  const afterStabType = gBattleMoveDamage;                             // live binding (state.ts)
  ApplyRandomDmgMultiplier();                                           // ×(100-rand%16)/100
  const final = gBattleMoveDamage;

  const out = {
    atk, def,
    moveId,
    base, afterCritDmgMult, afterStabType, final,
    dmgMultiplier: gBattleScripting.dmgMultiplier,
  };
  console.log('[testDamage]', JSON.stringify(out));
  return out;
}

(globalThis as Record<string, unknown>).__testDamage = testDamage;
