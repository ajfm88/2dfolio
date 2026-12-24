import { getMove } from '../battle/data';
import { HM_MOVES } from '../battle/learn_move';
import { getDaycareState } from '../daycare_state';
import { isFieldStatusStarter } from '../pokemon_storage';
import { depositMon, learnDaycareMoves, prepareDaycareMon, withdrawMon } from '../pokemon_transfers';
import { setPartyAndBillsSavedMenuItem } from '../list_state';
import { setPikachuSpawnState } from '../pikachu';
import type { ScriptCommand } from '../script/types';
import type { TextBindings } from '../text/text_runner';
import { displayTextID, type TextHandlerContext } from './text_handlers';

const INTRO = '_DaycareGentlemanIntroText';
const WHICH = '_DaycareGentlemanWhichMonText';
const WILL_LOOK_AFTER = '_DaycareGentlemanWillLookAfterMonText';
const COME_SEE = '_DaycareGentlemanComeSeeMeInAWhileText';
const GROWN = '_DaycareGentlemanMonHasGrownText';
const OWE = '_DaycareGentlemanOweMoneyText';
const GOT_BACK = '_DaycareGentlemanGotMonBackText';
const NEEDS_TIME = '_DaycareGentlemanMonNeedsMoreTimeText';
const ALL_RIGHT = 'DaycareGentlemanAllRightThenText';
const COME_AGAIN = '_DaycareGentlemanComeAgainText';
const NO_ROOM = '_DaycareGentlemanNoRoomForMonText';
const ONLY_ONE = '_DaycareGentlemanOnlyHaveOneMonText';
const CANT_ACCEPT_HM = '_DaycareGentlemanCantAcceptMonWithHMText';
const HERES = '_DaycareGentlemanHeresYourMonText';
const NOT_ENOUGH = '_DaycareGentlemanNotEnoughMoneyText';

const print = (program: string, bindings?: TextBindings): ScriptCommand => ({
  type: 'printText', program, ...(bindings ? { bindings } : {}),
});

function knowsHm(mon: TextHandlerContext['party'][number]): boolean {
  return mon.moves.some(move => {
    const id = getMove(move.id)?.id;
    return id !== undefined && (HM_MOVES as readonly number[]).includes(id);
  });
}

function allRightThen(): ScriptCommand[] { return [print(ALL_RIGHT)]; }

function deposit(ctx: TextHandlerContext, slot: number): ScriptCommand[] {
  const mon = ctx.party[slot];
  if (!mon) throw new RangeError(`Daycare party slot ${slot} is empty`);
  if (knowsHm(mon)) return [print(CANT_ACCEPT_HM)];
  const daycare = getDaycareState();
  const starter = isFieldStatusStarter(mon);
  setPartyAndBillsSavedMenuItem(0);
  const commands: ScriptCommand[] = [
    print(WILL_LOOK_AFTER, { nameBuffer: mon.nickname }),
    { type: 'callback', fn: () => {
      daycare.inUse = true;
      daycare.name = mon.nickname;
      daycare.ot = mon.otName;
      daycare.mon = depositMon(mon);
      ctx.party.splice(slot, 1);
    } },
    // RemovePokemon, then the clip or cry, then COME_SEE's PrintText, whose UpdateSprites hides the follower:
    // Pikachu stays on screen through clip 28 (scripts/Daycare.asm:54-69).
    starter ? { type: 'playPikachuClip', number: 28 } : { type: 'playCry', species: mon.species.id },
    { type: 'reconcilePikachuParty' },
    print(COME_SEE),
  ];
  return commands;
}

function finishWithdrawal(ctx: TextHandlerContext, startLevel: number): ScriptCommand[] {
  const daycare = getDaycareState();
  const boxed = daycare.mon;
  if (!boxed) throw new Error('Daycare is in use without a stored Pokémon');
  daycare.inUse = false;
  const mon = withdrawMon(boxed);
  mon.currentHp = mon.maxHp;
  const learned = learnDaycareMoves(mon, startLevel);
  learned.currentHp = learned.maxHp;
  ctx.party.push(learned);
  if (isFieldStatusStarter(learned)) {
    // scripts/Daycare.asm writes LEFT to wPikachuSpawnState. Its following code loads Bankswitch over HL
    // and never calls SchedulePikachuSpawnForAfterText; GotMonBackText's PrintText UpdateSprites places
    // him one step left of the player instead (note 355 §19-§20).
    setPikachuSpawnState(6);
    return [{ type: 'playPikachuClip', number: 35 }];
  }
  return [{ type: 'playCry', species: learned.species.id }];
}

function restoreBoxLevel(startLevel: number): ScriptCommand {
  return { type: 'callback', fn: () => {
    const mon = getDaycareState().mon;
    if (mon) mon.level = startLevel;
  } };
}

function withdraw(ctx: TextHandlerContext, returnEffect: { commands: ScriptCommand[] }): ScriptCommand[] {
  const daycare = getDaycareState();
  const boxed = daycare.mon;
  if (!boxed) throw new Error('Daycare is in use without a stored Pokémon');
  const startLevel = boxed.level;
  const newLevel = prepareDaycareMon(boxed);
  const levelsGrown = (newLevel - startLevel) & 0xff;
  boxed.level = newLevel; // the source writes BoxLevel before all branches below
  const status = levelsGrown === 0 ? NEEDS_TIME : GROWN;
  const cost = Math.min(9999, (levelsGrown + 1) * 100); // AddBCD saturates the four BCD digits
  const leave = restoreBoxLevel(startLevel);
  const commands: ScriptCommand[] = [print(status, { nameBuffer: daycare.name, dayCareNumLevelsGrown: levelsGrown })];
  if (ctx.party.length >= 6) return [...commands, print(NO_ROOM), leave];

  const payment: Extract<ScriptCommand, { type: 'ifEnoughMoney' }> = {
    type: 'ifEnoughMoney', amount: cost,
    no: [print(NOT_ENOUGH), leave],
    yes: [
      { type: 'subtractMoney', amount: cost },
      { type: 'sound', name: 'purchase', waitForCurrent: true, waitForFinish: false },
      { type: 'moneyBox' },
      print(HERES),
      { type: 'callback', fn: () => { returnEffect.commands = finishWithdrawal(ctx, startLevel); } },
      { type: 'expand', build: () => returnEffect.commands },
      { type: 'reconcilePikachuParty' },
      print(GOT_BACK, { dayCareMonName: daycare.name }),
    ],
  };
  const choice: Extract<ScriptCommand, { type: 'yesNoChoice' }> = {
    type: 'yesNoChoice', no: [...allRightThen(), leave], yes: [payment],
  };
  commands.push(print(OWE, { dayCareTotalCost: cost }), { type: 'moneyBox' }, choice);
  return commands;
}

export function daycareGentlemanText(ctx: TextHandlerContext): ScriptCommand[] {
  const daycare = getDaycareState();
  if (daycare.inUse) {
    const returnEffect = { commands: [] as ScriptCommand[] };
    return displayTextID(withdraw(ctx, returnEffect));
  }
  const fieldChoice: Extract<ScriptCommand, { type: 'fieldPartyChoice' }> = {
    type: 'fieldPartyChoice', party: ctx.party, returnScreen: 'field', then: slot =>
      slot === null ? allRightThen() : deposit(ctx, slot),
  };
  const choice: Extract<ScriptCommand, { type: 'yesNoChoice' }> = {
    type: 'yesNoChoice', no: [print(COME_AGAIN)],
    yes: ctx.party.length === 1 ? [print(ONLY_ONE)] : [print(WHICH), fieldChoice],
  };
  return displayTextID([{ type: 'saveFieldScreen' }, print(INTRO), choice]);
}

