// scripts/MtMoonB2F.asm: MtMoonB2FSuperNerdText (text 1), MtMoonB2FDefeatedSuperNerdScript (script 3) and
// MtMoonB2FResetScripts (B1 checkpoint-05b, notes/151-b1-plan.md §27.1 and §27.2); the fossil texts 7 and 8, script 4
// (MtMoonB2FMoveSuperNerdScript) and script 5 (MtMoonB2FSuperNerdTakesOtherFossilScript), checkpoint-05c, §27.3.
// Checkpoint-06b: the Jessie and James event's trigger body (EncounterJessieJamesScript), scripts 6–15 and their texts
// 12–14 (jessieJamesTrigger, jessieJamesFrom, jessieJamesWon, jessieJamesFadeOut, jessieJamesFinish), §40.
import type { Direction } from '../core';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';
import { playMusic, stopMusic } from '../audio';
import { meetMusicFor } from '../battle/trainer_flow';
import { clearFlag, hasFlag, setMapScript } from '../events';
import { getItemName } from '../items';
import { setJoyIgnore } from '../input/joy_ignore';
import type { JoyIgnore } from '../input/joy_ignore';
import { TRAINER_SCRIPT } from '../overworld/map_trainers';
import type { NpcWalkMode } from '../overworld/walk_pace';
import { TOGGLE, hideObject } from '../overworld/toggleable_objects';

export const MT_MOON_B2F = 'MtMoonB2F';
/** TEXT_MTMOONB2F_SUPER_NERD = sprite 1 (constants/text_constants.asm and the object list). */
export const SUPER_NERD_TEXT = 1;
/** wMtMoonB2FCurScript's value for MtMoonB2FDefeatedSuperNerdScript (MtMoonB2F.asm, SCRIPT_MTMOONB2F_DEFEATED_SUPER_NERD). */
export const DEFEATED_SUPER_NERD_SCRIPT = 3;
/** SCRIPT_MTMOONB2F_MOVE_SUPER_NERD and SCRIPT_MTMOONB2F_SUPER_NERD_TAKES_OTHER_FOSSIL (MtMoonB2F.asm:59-66). */
export const MOVE_SUPER_NERD_SCRIPT = 4;
export const TAKES_OTHER_FOSSIL_SCRIPT = 5;
/** MTMOONB2F_SUPER_NERD = sprite 1: hSpriteIndex for his MoveSprite. */
export const SUPER_NERD_SPRITE = 1;
/** TEXT_MTMOONB2F_DOME_FOSSIL and TEXT_MTMOONB2F_HELIX_FOSSIL: sprites 7 and 8 (the object list). */
export const DOME_FOSSIL_TEXT = 7;
export const HELIX_FOSSIL_TEXT = 8;

/** EVENT_BEAT_MT_MOON_EXIT_SUPER_NERD ($579) and the two fossil events, all in event byte $AF (§27.1). */
const BEAT_SUPER_NERD = 'BEAT_MT_MOON_EXIT_SUPER_NERD';
const GOT_DOME = 'GOT_DOME_FOSSIL';
const GOT_HELIX = 'GOT_HELIX_FOSSIL';
/** EVENT_57E ($57E, constants/event_constants.asm:561): set by the Jessie and James encounter (checkpoint-06b). */
export const EVENT_57E = 'EVENT_57E';

const OK_ILL_SHARE = 'MtMoonB2FSuperNerdOkIllShareText';
const print = (program: string): ScriptCommand => ({ type: 'printText', program });

/**
 * The battle branch: `.beat_super_nerd`, which is the NOT-beaten branch (the ASM's labels are inverted, §27.1).
 * DisplayTextID's text, then EngageMapTrainer's meet music (PlayTrainerMusic, wGymLeaderNo 0), then script 3, then
 * the battle. Both end texts are OkIllShare (SaveEndBattleTextPointers). partyIndex 1 is set 2 (object_event ... OPP_SUPER_NERD, 2;
 * the trainers.json party is the second row of pret's SuperNerdData, which is 0-based here as the Rocket rows are).
 */
function superNerdBattle(): ScriptCommand[] {
  const music = meetMusicFor('SUPER_NERD');
  return [
    ...displayTextID([
      print('MtMoonB2FSuperNerdTheyreBothMineText'),
      { type: 'callback', fn: () => { stopMusic(); if (music) playMusic(music); } },
      { type: 'setMapScript', map: MT_MOON_B2F, state: DEFEATED_SUPER_NERD_SCRIPT },
    ], { textId: SUPER_NERD_TEXT }),
    { type: 'startBattle', trainerClass: 'SUPER_NERD', partyIndex: 1,
      endBattleLabels: { win: OK_ILL_SHARE, lose: OK_ILL_SHARE } },
  ];
}

/**
 * MtMoonB2FSuperNerdText. The same handler runs for a talk and for the (13,8) trigger (MtMoonB2FCheckDefeatedSuperNerd
 * calls DisplayTextID with TEXT_MTMOONB2F_SUPER_NERD).
 */
export function mtMoonB2FSuperNerdText(ctx: TextHandlerContext): ScriptCommand[] {
  if (!ctx.hasFlag(BEAT_SUPER_NERD)) return superNerdBattle();
  // CheckEitherEventSet …, 1 is a plain either-flag test: the third argument only skips reloading `a`, which still
  // holds the byte from the preceding CheckEvent (§27.1).
  if (ctx.hasFlag(GOT_DOME) || ctx.hasFlag(GOT_HELIX)) {
    return displayTextID([print('MtMoonB2FSuperNerdTheresAPokemonLabText')], { textId: SUPER_NERD_TEXT });
  }
  return displayTextID([print('MtMoonB2fSuperNerdEachTakeOneText')], { textId: SUPER_NERD_TEXT });
}

/**
 * MtMoonB2FDefeatedSuperNerdScript's win branch: UpdateSprites, Delay3, SetEvent, wJoyIgnore = 0, script 0. The tail
 * (`tail`) then runs in this same pass, after the event is set, before the joypad read (`overworldLoop`), as
 * MtMoonB2F_Script's tail does after ExecuteCurMapScriptInTable.
 */
export function mtMoonB2FSuperNerdWon(tail: () => void): ScriptCommand[] {
  return [
    { type: 'updateSprites' },
    { type: 'wait', frames: 3 }, // Delay3
    { type: 'setFlag', flag: BEAT_SUPER_NERD },
    { type: 'joyIgnore', mask: 'none' },
    { type: 'setMapScript', map: MT_MOON_B2F, state: TRAINER_SCRIPT.DEFAULT },
    { type: 'callback', fn: tail },
    { type: 'overworldLoop', resumeInput: true },
  ];
}

/**
 * MtMoonB2FResetScripts: the lost-battle branch of script 3. CheckAndResetEvent EVENT_57E, Jessie and James hide only
 * if it was set, then wJoyIgnore = 0 and script 0. It runs no commands, so the blackout pass takes it synchronously.
 */
export function mtMoonB2FResetScripts(): void {
  const jessieEncounter = hasFlag(EVENT_57E);
  clearFlag(EVENT_57E);
  if (jessieEncounter) {
    hideObject(TOGGLE.MT_MOON_B2F_JESSIE);
    hideObject(TOGGLE.MT_MOON_B2F_JAMES);
  }
  setJoyIgnore('none');
  setMapScript(MT_MOON_B2F, TRAINER_SCRIPT.DEFAULT);
}

/** The two fossils' texts differ in the item, the question, the toggle and the event (MtMoonB2FDomeFossilText / HelixFossilText). */
interface FossilSpec { text: number; item: 'DOME_FOSSIL' | 'HELIX_FOSSIL'; question: string; toggle: number; event: string }
const DOME: FossilSpec = { text: DOME_FOSSIL_TEXT, item: 'DOME_FOSSIL', question: 'MtMoonB2FDomeFossilText.YouWantText',
  toggle: TOGGLE.MT_MOON_B2F_FOSSIL_1, event: 'GOT_DOME_FOSSIL' };
const HELIX: FossilSpec = { text: HELIX_FOSSIL_TEXT, item: 'HELIX_FOSSIL', question: 'MtMoonB2FHelixFossilText.YouWantText',
  toggle: TOGGLE.MT_MOON_B2F_FOSSIL_2, event: 'GOT_HELIX_FOSSIL' };

/**
 * MtMoonB2FDomeFossilText / MtMoonB2FHelixFossilText (text_asm). wDoNotWaitForButtonPressAfterDisplayingText is 1 before
 * the question, so every close below skips the button wait (the `displayClose` outerWait false), as the cartridge's
 * DisplayTextID tail does. NO ends at once. YES runs GiveItem: a full bag shows the no-room text and changes nothing;
 * otherwise the received text, then HideObject, SetEvent and script 4. HideObject's own `jp UpdateSprites` is the
 * `updateSprites` after the hide (toggleable_objects.asm:133-139; the port's hideObject leaves it to the caller).
 */
function fossilText(fossil: FossilSpec): ScriptCommand[] {
  const [open, close] = displayTextID([], { outerWait: false, textId: fossil.text });
  const noRoom: ScriptCommand[] = [print('MtMoonB2FYouHaveNoRoomText.Text'), close];
  const taken: ScriptCommand[] = [
    { type: 'printText', program: 'MtMoonB2FReceivedFossilText.Text', bindings: { stringBuffer: getItemName(fossil.item) } },
    { type: 'hideObject', toggle: fossil.toggle },
    { type: 'updateSprites' },
    { type: 'setFlag', flag: fossil.event },
    { type: 'setMapScript', map: MT_MOON_B2F, state: MOVE_SUPER_NERD_SCRIPT },
    close,
  ];
  return [open, print(fossil.question), { type: 'yesNoChoice', no: [close],
    yes: [{ type: 'giveItem', itemId: fossil.item, count: 1, successCommands: taken, failCommands: noRoom }] }];
}
export const mtMoonB2FDomeFossilText = (): ScriptCommand[] => fossilText(DOME);
export const mtMoonB2FHelixFossilText = (): ScriptCommand[] => fossilText(HELIX);

/**
 * MtMoonB2FMoveSuperNerdScript's match: SetSpriteMovementBytesToFF (already run by the caller, every pass), then
 * `Pikachu helper` (when the player's tile is one of the Pikachu lists), then MoveSprite, then script 5.
 * `path` is RIGHT, UP for the Dome and UP alone for the Helix (MoveRight falls through into MoveUp's bytes).
 * The cartridge's MoveSprite does not block, so the script index is 5 while the walk runs; the port's moveNpc blocks
 * the action, so the index is set first. MoveSprite is the wrapper: SetSpriteMovementBytesToFF, then MoveSprite_
 * (keepStatus), as the Pewter escort's MoveSprite uses it.
 */
export function mtMoonB2FMoveSuperNerdCommands(path: readonly ('right' | 'up')[], pikachu: 'mtMoonDomeFossil' | 'mtMoonHelixFossil' | null): ScriptCommand[] {
  return [
    ...(pikachu ? [{ type: 'tryPikachuMovement', caller: pikachu } as const] : []),
    { type: 'setMapScript', map: MT_MOON_B2F, state: TAKES_OTHER_FOSSIL_SCRIPT },
    { type: 'moveNpc', npcId: 'super_nerd', path: [...path], spriteIndex: SUPER_NERD_SPRITE,
      options: { keepStatus: true, bytesToFF: true } },
  ];
}

/**
 * MtMoonB2FSuperNerdTakesOtherFossilScript (script 5), after its wait. wJoyIgnore = PAD_CTRL_PAD (the D-pad), text 11 with
 * wDoNotWait set, then HideObject of the OTHER fossil with its UpdateSprites, then wJoyIgnore = 0 and script 0.
 * The source's `.got_helix_fossil` label is inverted, as §27.1 says: CheckEvent GOT_HELIX_FOSSIL jumps when the event is
 * CLEAR, so a Dome taker (helix clear) reaches .got_helix_fossil and hides FOSSIL_2, the helix. A Helix taker hides FOSSIL_1.
 */
export function mtMoonB2FTakesOtherFossilCommands(): ScriptCommand[] {
  const toggle = hasFlag('GOT_HELIX_FOSSIL') ? TOGGLE.MT_MOON_B2F_FOSSIL_1 : TOGGLE.MT_MOON_B2F_FOSSIL_2;
  const [open, close] = displayTextID([], { outerWait: false, textId: 11 });
  return [
    { type: 'joyIgnore', mask: 'dpad' },
    open, print('MtMoonB2FSuperNerdThenThisIsMineText'), close,
    { type: 'hideObject', toggle },
    { type: 'updateSprites' },
    { type: 'joyIgnore', mask: 'none' },
    { type: 'setMapScript', map: MT_MOON_B2F, state: TRAINER_SCRIPT.DEFAULT },
  ];
}

// ── B1 checkpoint-06b: the Jessie & James event (MtMoonB2F.asm:225-394, scripts 6–15; notes/151-b1-plan.md §40) ──

/** EVENT_BEAT_MT_MOON_3_JESSIE_JAMES: set by script 15, and the (3,5) trigger's guard. */
export const BEAT_JESSIE_JAMES = 'BEAT_MT_MOON_3_JESSIE_JAMES';
/** MUSIC_MEET_JESSIE_JAMES (bank $20). Its track was extracted by 06a. */
const JESSIE_JAMES_THEME = 'meetjessiejames';
/** MTMOONB2F_JESSIE = sprite 2 and MTMOONB2F_JAMES = sprite 6: the object order (MtMoonB2F.asm's object list). */
const JESSIE_SPRITE = 2;
const JAMES_SPRITE = 6;
/** TEXT_MTMOONB2F_TEXT12/13/14 (constants/text_constants.asm). */
const TEXT_12 = 12;
const TEXT_13 = 13;
const TEXT_14 = 14;
/** wTrainerNo $2a (42) is OPP_ROCKET's party 41 in the port's zero-based index (the pic override keys on $2a, battle_trainer_party.ts). */
const JESSIE_JAMES_PARTY_INDEX = 41;
const JESSIE_JAMES_END_TEXT = 'MtMoonB2FJessieJamesEndBattleText';

const ignore = (mask: JoyIgnore): ScriptCommand => ({ type: 'joyIgnore', mask });
const setState = (state: number): ScriptCommand => ({ type: 'setMapScript', map: MT_MOON_B2F, state });
const rest = (npcId: 'jessie' | 'james', facing: Direction): ScriptCommand => ({ type: 'restNpc', npcId, facing });
const playTheme = (): ScriptCommand => ({ type: 'callback', fn: () => { stopMusic(); playMusic(JESSIE_JAMES_THEME); } });
/**
 * MoveSprite of LEFT_FAST codes: SetSpriteMovementBytesToFF, then MoveSprite_, which leaves the status alone
 * (`keepStatus`). Every step is fast (Yellow's $04–$07, 2 px a pass).
 */
const fastWalkLeft = (npcId: 'jessie' | 'james', sprite: number, steps: number): ScriptCommand => ({
  type: 'moveNpc', npcId, spriteIndex: sprite,
  path: Array<Direction>(steps).fill('left'), modes: Array<NpcWalkMode>(steps).fill('fast'),
  options: { keepStatus: true, bytesToFF: true },
});

/** MtMoonB2FScript6: after the simulated step, Delay3 and MoveSprite Jessie. The state is 7 while she walks. */
function script6(): ScriptCommand[] {
  return [ignore('all'), { type: 'wait', frames: 3 }, setState(7), fastWalkLeft('jessie', JESSIE_SPRITE, 6)];
}
/** MtMoonB2FScript7: the walk's wait (the moveNpc above). Falls into 8. */
function script7(): ScriptCommand[] {
  return [ignore('all')];
}
/** MtMoonB2FScript8: Jessie rests facing DOWN. Falls into 9. */
function script8(): ScriptCommand[] {
  return [rest('jessie', 'down')];
}
/** MtMoonB2FScript9: MoveSprite James; the state is 10 while he walks. */
function script9(): ScriptCommand[] {
  return [setState(10), fastWalkLeft('james', JAMES_SPRITE, 5), ignore('all')];
}
/** MtMoonB2FScript10: the walk's wait (the moveNpc above). Falls into 11. */
function script10(): ScriptCommand[] {
  return [ignore('all')];
}
/**
 * MtMoonB2FScript11: James rests facing LEFT, Delay3, wJoyIgnore = SELECT|START|PAD_CTRL_PAD (A and B live), and text 13.
 * Its `<PARA>` beep is press_ab under the theme's bank (§38.1). Falls into 12. The state stays 10 during the text.
 */
function script11(): ScriptCommand[] {
  return [
    rest('james', 'left'),
    { type: 'wait', frames: 3 },
    ignore('controls'),
    ...displayTextID([{ type: 'printText', program: 'MtMoonB2FText13' }], { textId: TEXT_13 }),
  ];
}
/**
 * MtMoonB2FScript12: the battle, with no EngageMapTrainer (so no meet music). wJoyIgnore 0, EVENT_57E set, state 13.
 * The end-battle text is the same for both results (SaveEndBattleTextPointers).
 */
function script12(): ScriptCommand[] {
  return [
    ignore('none'),
    { type: 'setFlag', flag: EVENT_57E },
    setState(13),
    {
      type: 'startBattle', trainerClass: 'ROCKET', partyIndex: JESSIE_JAMES_PARTY_INDEX,
      endBattleLabels: { win: JESSIE_JAMES_END_TEXT, lose: JESSIE_JAMES_END_TEXT },
    },
  ];
}

/** The segments of scripts 6 to 12 in the cartridge's fall-through order, indexed from state 6. */
const JESSIE_JAMES_SEGMENTS: readonly (() => ScriptCommand[])[] = [
  script6, script7, script8, script9, script10, script11, script12,
];

/**
 * Scripts 6–12 from `state` to the battle, in one pass. The cartridge falls through 7→8→9 and 10→11→12 once the walk
 * has ended, and the walks' waits are the moveNpc commands themselves. A dispatch on 7 or 10 checks for the
 * walk first (overworld/mt_moon_b2f.ts).
 */
export function jessieJamesFrom(state: number): ScriptCommand[] {
  return JESSIE_JAMES_SEGMENTS.slice(state - 6).flatMap(segment => segment());
}

/**
 * MtMoonB2FEncounterJessieJamesScript at (3,5): the music, both sprites shown, text 12 with its "!", then the simulated
 * PAD_UP step (the only step; no wild roll, §40.1), then scripts 6–12 from state 6. The step's own wJoyIgnore is `all`.
 */
export function jessieJamesTrigger(): ScriptCommand[] {
  return [
    playTheme(), // StopAllMusic, then PlayMusic of the theme
    ignore('controls'),
    { type: 'showObject', toggle: TOGGLE.MT_MOON_B2F_JESSIE }, { type: 'wait', frames: 3 },
    { type: 'showObject', toggle: TOGGLE.MT_MOON_B2F_JAMES }, { type: 'wait', frames: 3 },
    ...displayTextID([
      { type: 'printText', program: '_MtMoonJessieJamesText1' },
      { type: 'wait', frames: 10 },
      { type: 'facePlayer', direction: 'up' },
      { type: 'emotionBubble', target: 'player' },
      { type: 'wait', frames: 20 },
    ], { outerWait: false, textId: TEXT_12 }),
    setState(6),
    ignore('all'),
    { type: 'pushPlayer', direction: 'up' }, // StartSimulatingJoypadStates: one PAD_UP
    ...jessieJamesFrom(6),
  ];
}

/**
 * MtMoonB2FScript13 after a win (the lost branch is MtMoonB2FResetScripts, in the overworld dispatch). Both sprites rest
 * facing DOWN, text 14 plays over the map's music, then the theme plays again. The state becomes 14.
 */
export function jessieJamesWon(): ScriptCommand[] {
  return [
    ignore('all'),
    rest('jessie', 'down'),
    rest('james', 'down'),
    ignore('controls'),
    ...displayTextID([{ type: 'printText', program: '_MtMoonJessieJamesText4' }, { type: 'wait', frames: 64 }],
      { outerWait: false, textId: TEXT_14 }),
    playTheme(),
    ignore('all'),
    setState(14),
  ];
}

/**
 * MtMoonB2FScript14: GBFadeOutToBlack, both HideObjects (each with its UpdateSprites), UpdateSprites, Delay3 and
 * GBFadeInFromBlack. The state becomes 15.
 */
export function jessieJamesFadeOut(): ScriptCommand[] {
  return [
    ignore('all'),
    { type: 'gbFade', direction: 'out' },
    { type: 'hideObject', toggle: TOGGLE.MT_MOON_B2F_JESSIE }, { type: 'updateSprites' },
    { type: 'hideObject', toggle: TOGGLE.MT_MOON_B2F_JAMES }, { type: 'updateSprites' },
    { type: 'updateSprites' },
    { type: 'wait', frames: 3 },
    { type: 'gbFade', direction: 'in' },
    setState(15),
  ];
}

/** MtMoonB2FScript15: PlayDefaultMusic, wJoyIgnore 0, SetEvent BEAT_…_JESSIE_JAMES, ResetEvent EVENT_57E, script 0. */
export function jessieJamesFinish(): ScriptCommand[] {
  return [
    { type: 'restoreMapMusic' },
    ignore('none'),
    { type: 'setFlag', flag: BEAT_JESSIE_JAMES },
    { type: 'clearFlag', flag: EVENT_57E },
    setState(TRAINER_SCRIPT.DEFAULT),
  ];
}

registerTextHandler(MT_MOON_B2F, SUPER_NERD_TEXT, mtMoonB2FSuperNerdText);
registerTextHandler(MT_MOON_B2F, DOME_FOSSIL_TEXT, mtMoonB2FDomeFossilText);
registerTextHandler(MT_MOON_B2F, HELIX_FOSSIL_TEXT, mtMoonB2FHelixFossilText);
