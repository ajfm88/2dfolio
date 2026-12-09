// scripts/VermilionCity.asm: the per-pass map script. Each pass, in the ASM's order: the Pikachu flag is cleared; the
// BIT_CUR_MAP_LOADED_2 callback runs if the bit was set; the BIT_CUR_MAP_LOADED_1 trash roll runs if that bit was set;
// the five-state table runs; then .checkLeftFanClubAfterBikeVoucher.
import type { Player } from './player';
import type { OverworldAction, OverworldState } from './overworld_controller';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from '../story/text_handlers';
import { getMapScript, hasFlag, setFirstLockTrashCanIndex, setFlag, setMapScript, setPikachuMapScriptActive } from '../events';
import { overworldRandom, overworldRandomBytes, overworldRandomCarry } from './overworld_random';
import {
  SSANNE_TICKET_CHECK, VERMILION_CITY, VERMILION_DEFAULT, VERMILION_PLAYER_ALLOWED_TO_PASS, VERMILION_PLAYER_EXIT_SHIP,
  VERMILION_PLAYER_MOVING_UP1, VERMILION_PLAYER_MOVING_UP2, sailor1Text,
} from '../story/vermilion_city';

const action = (commands: ScriptCommand[]): OverworldAction => ({ type: 'script', commands });
const on = (player: Player, x: number, y: number) => player.mapStepX === x && player.mapStepY === y;
const onTicketCheck = (player: Player) => on(player, SSANNE_TICKET_CHECK.x, SSANNE_TICKET_CHECK.y);

/** .setFirstLockTrashCanIndex: Random, then `(hRandomAdd + hRandomSub + carry) & $0E`. The carry entering Random_ is
 *  zero on every path: EnableAutoTextBoxDrawing's `xor a` is the last carry write before the call, and the bit, res
 *  and set instructions in between leave carry alone. The carry out is Random_'s SBC borrow (overworld_random.ts). */
export function rollFirstLockTrashCanIndex(): number {
  overworldRandom(0);
  const { hRandomAdd, hRandomSub } = overworldRandomBytes();
  return (hRandomAdd + hRandomSub + overworldRandomCarry()) & 0x0e;
}

/** VermilionCityLeftSSAnneCallbackScript: once the S.S. Anne has left, the first load of the city walks the player out. */
function leftSSAnneCallback(): void {
  if (!hasFlag('SS_ANNE_LEFT')) return;
  const walkedPast = hasFlag('WALKED_PAST_GUARD_AFTER_SS_ANNE_LEFT');
  setFlag('WALKED_PAST_GUARD_AFTER_SS_ANNE_LEFT');
  if (walkedPast) return;
  setMapScript(VERMILION_CITY, VERMILION_PLAYER_EXIT_SHIP);
}

/** .checkLeftFanClubAfterBikeVoucher: the Fan Club's flag once the bike voucher is in hand (checkpoint-05 reads it). */
function checkLeftFanClubAfterBikeVoucher(): void {
  if (hasFlag('LEFT_FANCLUB_AFTER_BIKE_VOUCHER') || !hasFlag('GOT_BIKE_VOUCHER')) return;
  setFlag('LEFT_FANCLUB_AFTER_BIKE_VOUCHER');
}

/** The sailor's DEFAULT: facing DOWN on the ticket square, DisplayTextID(Sailor1). Then, if the ship has left or the
 *  player has no S.S. TICKET, the player is pushed UP one step. A ticket holder stays in PLAYER_ALLOWED_TO_PASS. */
function defaultScript(player: Player, text: TextHandlerContext): OverworldAction | null {
  if (player.direction !== 'down' || !onTicketCheck(player)) return null;
  return action([
    ...sailor1Text(text),
    { type: 'expand', build: (): ScriptCommand[] => hasFlag('SS_ANNE_LEFT') || text.bag.getCount('S_S_TICKET') === 0
      ? [{ type: 'setMapScript', map: VERMILION_CITY, state: VERMILION_PLAYER_MOVING_UP1 },
        { type: 'pushPlayer', direction: 'up' }]
      : [] },
  ]);
}

function stateTable(player: Player, text: TextHandlerContext): OverworldAction | null {
  switch (getMapScript(VERMILION_CITY)) {
    case VERMILION_DEFAULT:
      return defaultScript(player, text);
    case VERMILION_PLAYER_MOVING_UP1:
      // The push has drained by the time the pass runs; DelayFrames 10, then DEFAULT.
      return action([{ type: 'wait', frames: 10 }, { type: 'setMapScript', map: VERMILION_CITY, state: VERMILION_DEFAULT }]);
    case VERMILION_PLAYER_EXIT_SHIP:
      // wJoyIgnore = all buttons, then two simulated UP presses.
      return action([
        { type: 'joyIgnore', mask: 'all' },
        { type: 'setMapScript', map: VERMILION_CITY, state: VERMILION_PLAYER_MOVING_UP2 },
        { type: 'pushPlayer', direction: 'up' }, { type: 'pushPlayer', direction: 'up' },
      ]);
    case VERMILION_PLAYER_MOVING_UP2:
      return action([{ type: 'joyIgnore', mask: 'none' }, { type: 'setMapScript', map: VERMILION_CITY, state: VERMILION_DEFAULT }]);
    case VERMILION_PLAYER_ALLOWED_TO_PASS:
      // Stays while the player stands on the ticket square; once they step off, DEFAULT again.
      if (!onTicketCheck(player)) setMapScript(VERMILION_CITY, VERMILION_DEFAULT);
      return null;
    default:
      return null;
  }
}

export function vermilionCityScript(player: Player, ow: OverworldState, text: TextHandlerContext): OverworldAction | null {
  setPikachuMapScriptActive(false);
  if (ow.curMapLoaded2) {
    ow.curMapLoaded2 = false;
    leftSSAnneCallback();
  }
  if (ow.curMapLoaded1) {
    ow.curMapLoaded1 = false;
    setFirstLockTrashCanIndex(rollFirstLockTrashCanIndex());
  }
  const result = stateTable(player, text);
  checkLeftFanClubAfterBikeVoucher();
  return result;
}
