// scripts/CinnabarGym.asm, CinnabarGym_2.asm, CinnabarGym_3.asm and engine/events/hidden_events/cinnabar_gym_quiz.asm:
// the six quiz machines, the seven trainers' and the guide's texts, Blaine with the VOLCANOBADGE and TM38.
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { MapBlock } from '../overworld/map_block_redraw';
import { getItemName } from '../items';
import { meetMusicFor } from '../battle/trainer_flow';
import { playMusic, stopMusic } from '../audio';

export const CINNABAR_GYM = 'CinnabarGym';
/** wCinnabarGymCurScript (scripts/CinnabarGym.asm:57-62). */
export const CINNABAR_GYM_SCRIPT = { DEFAULT: 0, OPPONENT_TEXT: 1, OPEN_GATE: 2, BLAINE_POST_BATTLE: 3 } as const;

/**
 * wOpponentAfterWrongAnswer, BIT 7 of wCinnabarGymQuizWrongAnswer and wTrainerHeaderFlagBit. The next map pass always
 * uses them up, before the player could save, so they are not saved here.
 */
export const gymVars = { opponent: 0, wrongAnswer: false, trainer: 0 };
export function resetCinnabarGymVars(): void {
  gymVars.opponent = 0;
  gymVars.wrongAnswer = false;
  gymVars.trainer = 0;
}

export const gateFlag = (gate: number): string => `EVENT_CINNABAR_GYM_GATE${gate}_UNLOCKED`;
export const trainerFlag = (trainer: number): string => `EVENT_BEAT_CINNABAR_GYM_TRAINER_${trainer}`;

/** CinnabarGymGateCoords, gates 1 to 6: the block's x and y and its closed block. An open gate is $0e. */
const GATES: readonly (readonly [number, number, number])[] =
  [[9, 3, 0x54], [6, 3, 0x54], [6, 6, 0x54], [3, 8, 0x5f], [2, 6, 0x54], [2, 3, 0x54]];
/** UpdateCinnabarGymGateTileBlocks_'s six writes, from gate 6 down to gate 1. */
export function cinnabarGymGateBlocks(hasFlag: (flag: string) => boolean): MapBlock[] {
  return [6, 5, 4, 3, 2, 1].map(gate => {
    const [x, y, closed] = GATES[gate - 1]!;
    return { x, y, block: hasFlag(gateFlag(gate)) ? 0x0e : closed };
  });
}
/** Built when reached, so the gate's event set just before is in the list. */
export function redrawGates(hasFlag: (flag: string) => boolean): ScriptCommand {
  return { type: 'expand', build: () => [{ type: 'redrawBlocks', blocks: cinnabarGymGateBlocks(hasFlag) }] };
}

const print = (program: string): ScriptCommand => ({ type: 'printText', program });

/**
 * CinnabarGymQuiz. The argument is ([hGymGateAnswer] << 4) | [hGymGateIndex]; the answer is the menu item that is
 * right (0 YES, 1 NO, and B is NO). wDoNotWaitForButtonPressAfterDisplayingText: the box closes by itself.
 */
export function cinnabarQuizScript(ctx: TextHandlerContext, argument: number): ScriptCommand[] {
  const gate = argument & 0x0f, rightItem = argument >> 4;
  const onMapLoaded1 = ctx.onMapLoaded1;
  if (!onMapLoaded1) throw new Error('the Cinnabar quiz needs the overworld state');
  const right: ScriptCommand[] = [
    { type: 'callback', fn: onMapLoaded1 }, // BIT_CUR_MAP_LOADED_1 comes before the text: a second redraw follows.
    print('CinnabarGymQuizCorrectText'),
    // The text_asm after the text_promptbutton: a gate that is still locked makes the go_inside sound.
    { type: 'expand', build: () => ctx.hasFlag(gateFlag(gate)) ? []
      : [{ type: 'sound', name: 'go_inside', waitForCurrent: true }] },
    { type: 'setFlag', flag: gateFlag(gate) },
    redrawGates(ctx.hasFlag),
  ];
  const wrong: ScriptCommand[] = [
    { type: 'sound', name: 'denied', waitForCurrent: true },
    print('CinnabarGymQuizIncorrectText'),
    { type: 'callback', fn: () => {
      if (ctx.hasFlag(trainerFlag(gate))) return;
      gymVars.opponent = gate + 2;
      gymVars.wrongAnswer = true;
    } },
  ];
  return displayTextID([
    { type: 'callback', fn: () => { gymVars.opponent = 0; gymVars.wrongAnswer = false; } },
    print(gate === 1 ? 'CinnabarGymQuizIntroText' : 'CinnabarGymQuizShortIntroText'),
    print(`CinnabarQuizQuestionsText${gate}`),
    { type: 'yesNoChoice', yes: rightItem === 0 ? right : wrong, no: rightItem === 1 ? right : wrong },
  ], { outerWait: false });
}

/** Trainers 1 to 7 (text IDs 2 to 8): class and zero-based party (data/maps/objects/CinnabarGym.asm). */
const TRAINERS: readonly (readonly [string, number])[] = [['SUPER_NERD', 8], ['BURGLAR', 3], ['SUPER_NERD', 9],
  ['BURGLAR', 4], ['SUPER_NERD', 10], ['BURGLAR', 5], ['SUPER_NERD', 11]];

/**
 * CinnabarGymSuperNerd1..7. Beaten: the after-battle text. Trainers 2 to 7 with no wrong answer and their gate shut:
 * the hint. Otherwise the battle, with the meet music after the text and before its closing press.
 */
export function cinnabarTrainerText(textId: number, ctx: TextHandlerContext): ScriptCommand[] {
  const number = textId - 1;
  const name = `CinnabarGymSuperNerd${number}`;
  gymVars.trainer = textId; // CinnabarGymSetTrainerHeader
  if (ctx.hasFlag(trainerFlag(number - 1)))
    return displayTextID([print(`${name}.AfterBattleText`)], { textId });
  if (number > 1 && !gymVars.wrongAnswer && !ctx.hasFlag(gateFlag(number - 1)))
    return displayTextID([print(`CinnabarGymText_${number - 1}`)], { textId });

  const [trainerClass, partyIndex] = TRAINERS[number - 1]!;
  const music = meetMusicFor(trainerClass);
  const npc = ctx.findNpc?.(`super_nerd${number}`);
  if (!npc) throw new Error(`CinnabarGym is missing super_nerd${number}`);
  const end = `${name}.EndBattleText`;
  return [...displayTextID([
    print(`${name}.BattleText`),
    { type: 'callback', fn: () => { stopMusic(); if (music) playMusic(music); } },
    { type: 'setMapScript', map: CINNABAR_GYM, state: CINNABAR_GYM_SCRIPT.OPEN_GATE },
  ], { textId }),
    { type: 'startBattle', trainerClass, partyIndex, endBattleLabels: { win: end, lose: end }, engaged: npc }];
}

/**
 * CinnabarGymReceiveTM38: the badge's explanation, EVENT_BEAT_BLAINE, TM38, then in both outcomes the badge, the seven
 * trainers, BIT_CUR_MAP_LOADED_1 and CinnabarGymResetScripts. Blaine's later talk calls it inside his open box.
 */
function receiveTM38(nested: boolean, onMapLoaded1: () => void): ScriptCommand[] {
  const text = (program: string): ScriptCommand => ({ type: 'printText', program, box: 'keep',
    ...(program === 'CinnabarGymBlaineReceivedTM38Text' ? { bindings: { stringBuffer: getItemName('TM38') } } : {}) });
  const last = (program: string, textId: number): ScriptCommand[] => nested
    ? [{ type: 'displayOpen', autoBox: true, spriteIndex: textId }, text(program), { type: 'displayCloseInPlace', outerWait: true }]
    : displayTextID([text(program)], { textId });
  return [
    { type: 'displayOpen', autoBox: true, spriteIndex: 10, ...(nested ? { windowUp: true } : {}) },
    text('CinnabarGymBlaineVolcanoBadgeInfoText'),
    { type: 'displayClose', outerWait: true },
    { type: 'setFlag', flag: 'BEAT_BLAINE' },
    { type: 'giveItem', itemId: 'TM38',
      successCommands: [...last('CinnabarGymBlaineReceivedTM38Text', 11), { type: 'setFlag', flag: 'GOT_TM38' }],
      failCommands: last('CinnabarGymBlaineTM38NoRoomText', 12) },
    { type: 'setFlag', flag: 'BADGE_7' },
    ...[0, 1, 2, 3, 4, 5, 6].map(n => ({ type: 'setFlag', flag: trainerFlag(n) } as const)),
    { type: 'callback', fn: () => { onMapLoaded1(); gymVars.opponent = 0; } },
    { type: 'joyIgnore', mask: 'none' },
    { type: 'setMapScript', map: CINNABAR_GYM, state: CINNABAR_GYM_SCRIPT.DEFAULT },
  ];
}

/** CinnabarGymBlainePostBattleScript after a win. The caller has set wJoyIgnore to the D-pad. */
export function cinnabarGymBlainePostBattle(onMapLoaded1: () => void): ScriptCommand[] {
  return [...receiveTM38(false, onMapLoaded1), { type: 'overworldLoop', resumeInput: true }];
}

const BLAINE_END_TEXT = 'CinnabarGymBlaineText.ReceivedVolcanoBadgeText';

/** CinnabarGymBlaineText. wGymLeaderNo is 7 before EngageMapTrainer, so there is no meet music. */
export function cinnabarGymBlaineText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('BEAT_BLAINE')) {
    if (ctx.hasFlag('GOT_TM38')) return displayTextID([print('CinnabarGymBlaineText.PostBattleAdviceText')]);
    const onMapLoaded1 = ctx.onMapLoaded1;
    if (!onMapLoaded1) throw new Error('Blaine\'s TM38 needs the overworld state');
    return [{ type: 'displayOpen', autoBox: true }, ...receiveTM38(true, onMapLoaded1),
      { type: 'displayClose', outerWait: false, reload: 'full' }];
  }
  const npc = ctx.findNpc?.('blaine');
  if (!npc) throw new Error('CinnabarGym is missing blaine');
  return [...displayTextID([print('CinnabarGymBlaineText.PreBattleText'),
    { type: 'setMapScript', map: CINNABAR_GYM, state: CINNABAR_GYM_SCRIPT.BLAINE_POST_BATTLE }]),
    { type: 'startBattle', trainerClass: 'BLAINE', partyIndex: 0, gymLeaderNo: 7,
      endBattleLabels: { win: BLAINE_END_TEXT, lose: BLAINE_END_TEXT }, engaged: npc }];
}

/** CinnabarGymGymGuideText → CinnabarGymPrintGymGuideText. */
export function cinnabarGymGuideText(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([print(ctx.hasFlag('BEAT_BLAINE')
    ? 'CinnabarGymPrintGymGuideText.BeatBlaineText' : 'CinnabarGymPrintGymGuideText.ChampInMakingText')]);
}

registerTextHandler(CINNABAR_GYM, 1, cinnabarGymBlaineText);
for (let textId = 2; textId <= 8; textId++)
  registerTextHandler(CINNABAR_GYM, textId, ctx => cinnabarTrainerText(textId, ctx));
registerTextHandler(CINNABAR_GYM, 9, cinnabarGymGuideText);
