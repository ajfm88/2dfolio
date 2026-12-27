// SOFTBOILED out of battle: start_sub_menus.asm:272-311 (the 1/5 refusal and the medicine call) and the
// softboiled branches of ItemUseMedicine (item_effects.asm:903-1373). START's party hosts it (PartyMenu owns
// the chooser and the frames); this file holds the arithmetic and the starter happiness call.

import type { BattlePokemon } from '../battle';
import { modifyPikachuHappiness } from '../pikachu/pikachu_happiness';
import { isFieldStatusStarter } from '../pokemon_storage';

/** Divide(max HP, 5): what the user pays, and what the target gains at most. */
export function softboiledAmount(user: Pick<BattlePokemon, 'maxHp'>): number {
  return Math.floor(user.maxHp / 5);
}

/** `jp nc, .notHealthyEnough`: current HP at or below the 1/5 quotient is refused, so exactly 1/5 is refused. */
export function softboiledRefused(user: Pick<BattlePokemon, 'currentHp' | 'maxHp'>): boolean {
  return softboiledAmount(user) >= user.currentHp;
}

/**
 * ItemUseMedicine's first step for the chosen row (item_effects.asm:941): PIKAHAPPY_USEDITEM counts for a starter
 * Pikachu (IsThisPartyMonStarterPikachu: species, OT ID and OT name), before the self check and before any no-effect.
 */
export function softboiledHappiness(target: Pick<BattlePokemon, 'species' | 'otId' | 'otName' | 'otNameBytes'>): void {
  if (isFieldStatusStarter(target)) modifyPikachuHappiness('USEDITEM');
}

export interface SoftboiledRowHp { oldHp: number; newHp: number; maxHp: number }
export type SoftboiledHeal = { effect: 'heal'; user: SoftboiledRowHp; target: SoftboiledRowHp };
export type SoftboiledOutcome = { effect: 'none' } | SoftboiledHeal;

/**
 * The effect, after the refusal and the self check. A fainted or full target is no effect and nothing changes.
 * Otherwise the user pays first (its HP drops by the quotient), then the target heals by the same amount, capped
 * at its max. The party data holds both new values when this returns; the screen keeps the old pictures.
 */
export function applySoftboiled(user: BattlePokemon, target: BattlePokemon): SoftboiledOutcome {
  if (user === target) throw new Error('SOFTBOILED on the user itself is a new choice, not a heal');
  if (target.currentHp <= 0 || target.currentHp >= target.maxHp) return { effect: 'none' };
  if (softboiledRefused(user)) throw new Error('SOFTBOILED needs the 1/5 refusal checked first');
  const amount = softboiledAmount(user);
  const userOld = user.currentHp;
  user.currentHp = userOld - amount;
  const targetOld = target.currentHp;
  target.currentHp = Math.min(target.maxHp, targetOld + amount);
  return {
    effect: 'heal',
    user: { oldHp: userOld, newHp: user.currentHp, maxHp: user.maxHp },
    target: { oldHp: targetOld, newHp: target.currentHp, maxHp: target.maxHp },
  };
}
