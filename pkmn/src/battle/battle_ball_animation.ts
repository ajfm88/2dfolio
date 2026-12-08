import type { BattleState } from './battle_state';
import type { BattleScreen } from './battle_screen';
import type { BattleAudio, BattleSfx } from './battle_audio';
import { I } from './battle_item_state';
import { MOVE_ANIM } from './battle_move_anim';
import type { Program } from './battle_menu_context';

/** constants/move_constants.asm, counted after STRUGGLE ($A5). */
export const BALL_ANIMATION = { SHOWPIC: 0xa6, TOSS: 0xc1, SHAKE: 0xc2, POOF: 0xc3,
  BLOCKBALL: 0xc4, GREATTOSS: 0xc5, ULTRATOSS: 0xc6, HIDEPIC: 0xc8 } as const;
export interface BallAnimationHost {
  screen: BattleScreen;
  audio: BattleAudio;
  faintThud: BattleSfx;
  /** PlayAnimation for the toss, shake, poof and block IDs (A5f checkpoint-03: the session's sub-animation player). */
  ballSubanimation(id: number): Program;
  /** PlayAnimation for HIDEPIC/SHOWPIC; kept separate from the toss observer and still uses the same interpreter. */
  pictureSubanimation(): Program;
}

function* playBallAnimation(state: BattleState, host: BallAnimationHost, id: number): Program {
  state.wAnimationID = id;
  state.mem[MOVE_ANIM.hBaseTileID] = state.mem[MOVE_ANIM.wSubAnimTransform] = 0; // hROMBankTemp aliases hBaseTileID.
  if (id === BALL_ANIMATION.HIDEPIC || id === BALL_ANIMATION.SHOWPIC) yield* host.pictureSubanimation();
  else yield* host.ballSubanimation(id);
}

/** pret animations.asm:2777–2833. Keep the toss + c-1 sequence, final id, and Safari's Ultra fallback. */
export function* tossBallAnimation(state: BattleState, host: BallAnimationHost): Program {
  const a = BALL_ANIMATION;
  if (state.wIsInBattle === 2) {
    yield* playBallAnimation(state, host, a.TOSS);
    host.audio.play(host.faintThud);
    yield* playBallAnimation(state, host, a.BLOCKBALL);
    return;
  }
  const data = state.mem[I.wPokeBallAnimData];
  state.mem[I.wNumShakes] = data & 15;
  const item = state.mem[I.wCurItem];
  const toss = item === 4 ? a.TOSS : item === 3 ? a.GREATTOSS : a.ULTRATOSS;
  const sequence = [toss, a.POOF, a.HIDEPIC, a.SHAKE, a.POOF, a.SHOWPIC];
  for (let index = 0, count = data >>> 4; index < count; index++)
    yield* playBallAnimation(state, host, sequence[index]);
}
