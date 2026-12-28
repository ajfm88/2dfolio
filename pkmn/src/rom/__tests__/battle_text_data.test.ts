// A5c1 CP2: the unused battle programs, against ROM operands and the frozen A5b data.
import { beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BinaryReader } from '../binary_reader';
import { extractTextPrograms } from '../extractors/text_programs';
import type { TextOp, TextProgramsFile } from '../extractors/text_programs';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';
import { BOULDER_TEXT_PROGRAMS, LATER_MAP_PROGRAMS, LATER_MAP_TABLES, WARDEN_STRENGTH_PROGRAMS, without } from './fixtures/later_map_text';

const frozen = JSON.parse(readFileSync(resolve(__dirname, 'fixtures/text_programs_a5b_baseline.json'), 'utf8')) as {
  programs: Record<string, string>; textPointers: string;
};
const committed = JSON.parse(readFileSync(resolve(__dirname, '../../../data/text_programs.json'), 'utf8')) as TextProgramsFile;
const machine = ['BootedUpTMText', 'BootedUpHMText', 'TeachMachineMoveText',
  'MonCannotLearnMachineMoveText', 'AlreadyKnowsText', 'PartyMenuUseTMText'].flatMap(label => [label, `_${label}`]);
const fieldPoison = ['PokemonFaintedText', 'PlayerBlackedOutText'].flatMap(label => [label, `_${label}`]);
const trades = ['ConnectCableText', 'TradedForText', ...[1, 2, 3].flatMap(i =>
  ['WannaTrade', 'NoTrade', 'WrongMon', 'Thanks', 'AfterTrade'].map(name => `${name}${i}Text`))]
  .flatMap(label => [label, `_${label}`]);
const tradeMovie = ['TradeWentToText', 'TradeForText', 'TradeSendsText', 'TradeWavesFarewellText', 'TradeTransferredText', 'TradeTakeCareText'].flatMap(label => [label, `_${label}`]);
const vitamin = ['VitaminStatRoseText', '_VitaminStatRoseText', 'VitaminNoEffectText', '_VitaminNoEffectText'];
const refusing = ['RefusingText', '_RefusingText'];
const cut = ['UsedCut.NothingToCutText', '_NothingToCutText', 'UsedCutText', '_UsedCutText'];
const bicycleText = ['GotOnBicycleText', '_GotOnBicycleText1', '_GotOnBicycleText2',
  'GotOffBicycleText', '_GotOffBicycleText1', '_GotOffBicycleText2',
  'NoCyclingAllowedHereText', '_NoCyclingAllowedHereText'];
const coinCase = ['CoinCaseNumCoinsText', '_CoinCaseNumCoinsText'];
const slots = ['_PlaySlotMachineText', '_OutOfCoinsSlotMachineText', '_BetHowManySlotMachineText',
  '_StartSlotMachineText', '_NotEnoughCoinsSlotMachineText', '_OneMoreGoSlotMachineText',
  '_LinedUpText', '_NotThisTimeText', '_YeahText'];
const fishingText = ['NoNibbleText', '_NoNibbleText', 'NothingHereText', '_NothingHereText', 'ItsABiteText', '_ItsABiteText'];
const fieldRepel = ['RepelWoreOffText', '_RepelWoreOffText'];
const route12SuperRodHouse = [
  'Route12SuperRodHouseFishingGuruText.DoYouLikeToFishText', '_Route12SuperRodHouseFishingGuruDoYouLikeToFishText',
  'Route12SuperRodHouseFishingGuruText.ReceivedSuperRodText', '_Route12SuperRodHouseFishingGuruReceivedSuperRodText',
  '_Route12SuperRodHouseFishingGuruFishingWayOfLifeText',
  'Route12SuperRodHouseFishingGuruText.ThatsDisappointingText', '_Route12SuperRodHouseFishingGuruThatsDisappointingText',
  'Route12SuperRodHouseFishingGuruText.TryFishingText', '_Route12SuperRodHouseFishingGuruTryFishingText',
  'Route12SuperRodHouseFishingGuruText.NoRoomText', '_Route12SuperRodHouseFishingGuruNoRoomText',
];
const evolution = ['EvolvedText', 'IntoText', 'StoppedEvolvingText', 'IsEvolvingText',
  '_EvolvedText', '_IntoText', '_StoppedEvolvingText', '_IsEvolvingText'];
const fieldPP = ['RaisePPWhichTechniqueText', '_RaisePPWhichTechniqueText',
  'PPMaxedOutText', '_PPMaxedOutText', 'PPIncreasedText', '_PPIncreasedText'];
const surfText = ['SurfingGotOnText', 'SurfingNoPlaceToGetOffText', 'NoSurfingHereText',
  'CurrentTooFastText', 'CyclingIsFunText'].flatMap(label => [label, `_${label}`]);
const aide = ['Hi', 'UhOh', 'ComeBack', 'HereYouGo', 'GotItem', 'NoRoom'].flatMap(label =>
  [`OaksAide${label}Text`, `_OaksAide${label}Text`]);
const digest = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function preservesA5b(file: TextProgramsFile): void {
  expect(Object.keys(frozen.programs)).toHaveLength(633);
  for (const [label, hash] of Object.entries(frozen.programs)) {
    expect(file.programs[label], label).toBeDefined();
    expect(digest(file.programs[label]), label).toBe(hash);
  }
  expect(digest(without(file.textPointers, [...LATER_MAP_TABLES, 'Route12SuperRodHouse_TextPointers', 'SafariZoneGate_TextPointers', 'SafariZoneCenter_TextPointers']))).toBe(frozen.textPointers);
}

it('keeps all 633 committed A5b programs and every map text pointer byte-identical', () => preservesA5b(committed));
it('adds exactly 370 other non-map programs, alongside the evolution text roots', () => {
  // C3 checkpoint-01 and checkpoint-02a each add a Cut far root and child to the prior 366.
  // A5c3d checkpoint-03 adds TrainerEndBattleText and _TrainerNameText to the prior 360; A5c3e checkpoint-02 adds
  // DoYouWantToNicknameText and DontHavePokemonText with their two FAR children.
  // V3 checkpoint-01's 25 map programs are later map text (fixtures/later_map_text.ts), not battle programs.
  // C3 checkpoint-04 adds 17 Vermilion Gym map programs; D2 checkpoint-02 adds 20 Tower programs and checkpoint-03 adds 36 Channeler programs.
  expect(Object.keys(committed.programs)).toHaveLength(999 + LATER_MAP_PROGRAMS.length + route12SuperRodHouse.length + machine.length + aide.length + fieldPoison.length + fieldRepel.length + trades.length + tradeMovie.length + vitamin.length + refusing.length + bicycleText.length + coinCase.length + cut.length + slots.length + fishingText.length + evolution.length + fieldPP.length + WARDEN_STRENGTH_PROGRAMS.length + BOULDER_TEXT_PROGRAMS.length + surfText.length);
  const unclassified = Object.keys(committed.programs).filter(label => !(label in frozen.programs) && !LATER_MAP_PROGRAMS.includes(label) && !route12SuperRodHouse.includes(label) && !machine.includes(label) && !aide.includes(label) && !fieldPoison.includes(label) && !fieldRepel.includes(label) && !trades.includes(label) && !tradeMovie.includes(label) && !vitamin.includes(label) && !refusing.includes(label) && !bicycleText.includes(label) && !coinCase.includes(label) && !slots.includes(label) && !fishingText.includes(label) && !evolution.includes(label) && !fieldPP.includes(label) && !WARDEN_STRENGTH_PROGRAMS.includes(label) && !BOULDER_TEXT_PROGRAMS.includes(label) && !surfText.includes(label));
  expect(unclassified).toHaveLength(370);
  for (const label of ['LinkBattleLostText', '_LinkBattleLostText', 'YouWinText', 'YouLoseText', 'DrawText']) {
    expect(committed.programs).not.toHaveProperty(label);
  }
  for (const label of evolution) expect(committed.programs).toHaveProperty(label);
  expect(committed.programs.RaisePPWhichTechniqueText).toEqual([{ op: 'far', program: '_RaisePPWhichTechniqueText' }]);
  expect(committed.programs._RaisePPWhichTechniqueText).toEqual([{ op: 'text', text: 'Raise PP of which\ntechnique?<DONE>' }]);
  expect(committed.programs.PPMaxedOutText).toEqual([{ op: 'far', program: '_PPMaxedOutText' }]);
  expect(committed.programs._PPMaxedOutText).toEqual([
    { op: 'ram', binding: 'stringBuffer' }, { op: 'text', text: "'s PP\nis maxed out.<PROMPT>" },
  ]);
  expect(committed.programs.PPIncreasedText).toEqual([{ op: 'far', program: '_PPIncreasedText' }]);
  expect(committed.programs._PPIncreasedText).toEqual([
    { op: 'ram', binding: 'stringBuffer' }, { op: 'text', text: "'s PP\nincreased.<PROMPT>" },
  ]);
});

const operandCases: { label: string; relative: number; opcode: number; address: number; expected: TextOp }[] = [
  { label: '_PlayerMonFaintedText', relative: 0, opcode: 1, address: 0xD008, expected: { op: 'ram', binding: 'battleMonNick' } },
  { label: '_WildRanText', relative: 7, opcode: 1, address: 0xCFD9, expected: { op: 'ram', binding: 'enemyMonNick' } },
  { label: '_AIBattleWithdrawText', relative: 0, opcode: 1, address: 0xD049, expected: { op: 'ram', binding: 'trainerName' } },
  { label: '_LearnedMove1Text', relative: 0, opcode: 1, address: 0xD035, expected: { op: 'ram', binding: 'learnMoveMonName' } },
  { label: '_ItemUseBallText07', relative: 0, opcode: 1, address: 0xDE05, expected: { op: 'ram', binding: 'caughtMonNick' } },
  { label: '_GrewLevelText', relative: 20, opcode: 9, address: 0xD126, expected: { op: 'decimal', binding: 'curEnemyLevel', bytes: 1, digits: 3 } },
  { label: '_MultiHitText', relative: 16, opcode: 9, address: 0xD073, expected: { op: 'decimal', binding: 'playerNumHits', bytes: 1, digits: 1 } },
  { label: '_HitXTimesText', relative: 6, opcode: 9, address: 0xCD05, expected: { op: 'decimal', binding: 'enemyNumHits', bytes: 1, digits: 1 } },
  { label: '_ExpPointsText', relative: 0, opcode: 9, address: 0xCF4A, expected: { op: 'decimal', binding: 'expAmountGained', bytes: 2, digits: 4 } },
  { label: '_MoneyForWinningText', relative: 9, opcode: 2, address: 0xD078,
    expected: { op: 'bcd', binding: 'amountMoneyWon', bytes: 3, leadingZeroes: true, leftAlign: true, moneySign: false } },
  { label: '_PickUpPayDayMoneyText', relative: 15, opcode: 2, address: 0xCCE5,
    expected: { op: 'bcd', binding: 'totalPayDayMoney', bytes: 3, leadingZeroes: true, leftAlign: true, moneySign: false } },
];

describe.skipIf(!process.env.ROM_PATH)('battle text ROM contract', () => {
  let reader: BinaryReader;
  let extracted: TextProgramsFile;
  beforeAll(() => {
    const buffer = readFileSync(process.env.ROM_PATH!);
    reader = new BinaryReader(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
    extracted = extractTextPrograms(reader);
  });
  it('preserves the frozen A5b data in the extractor, independently of setup', () => preservesA5b(extracted));
  it.each(operandCases)('reads $expected.binding from $label at the traced ROM operand', entry => {
    const [, bank, address] = TEXT_PROGRAM_SYMBOLS.find(([label]) => label === entry.label)!;
    const at = (bank === 0 ? address : bank * 0x4000 + (address & 0x3fff)) + entry.relative;
    expect(reader.readByte(at)).toBe(entry.opcode);
    expect(reader.readWord(at + 1)).toBe(entry.address);
    expect(extracted.programs[entry.label]).toContainEqual(entry.expected);
  });
  it('keeps $CF4A as a string for RAM, distinct from the EXP decimal binding', () => {
    expect(extracted.programs._MoveNameText[0]).toEqual({ op: 'ram', binding: 'stringBuffer' });
    expect(extracted.programs._ExpPointsText[0]).toEqual({ op: 'decimal', binding: 'expAmountGained', bytes: 2, digits: 4 });
  });
  it('F2 checkpoint-03 includes the cartridge two-part teeth text and the five WardensHouse pointers', () => {
    const bytes = readFileSync(process.env.ROM_PATH!);
    const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    const at = 0x1d * 0x4000 + (0x499d & 0x3fff);
    expect(Array.from({ length: 10 }, (_, i) => rom.readByte(at + i))).toEqual([
      0x17, 0xf0, 0x46, 0x2c, 0x0b, 0x17, 0x17, 0x47, 0x2c, 0x50,
    ]);
    expect(extracted.programs.WardensHouseWardenGaveTheGoldTeethText).toEqual([
      { op: 'far', program: '_WardensHouseWardenGaveTheGoldTeethText' },
      { op: 'sound', sound: 'get_item1' },
      { op: 'far', program: '_WardensHouseWardenTeethPoppedInHisTeethText' },
    ]);
    expect(extracted.textPointers.WardensHouse_TextPointers).toEqual([
      { call: 'handler' }, { call: 'handler' }, { call: 'text', program: 'BoulderText' },
      { call: 'handler' }, { call: 'handler' },
    ]);
  });
  it('takes all new symbol addresses from pret symbols, without duplicate addresses or labels', () => {
    const root = resolve(__dirname, '../../../..');
    const sym = execFileSync('git', ['-C', 'refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'],
      { cwd: root, encoding: 'utf8', windowsHide: true });
    const symbols = new Map([...sym.matchAll(/^([\da-f]+):([\da-f]+) (\S+)$/gmi)]
      .map(m => [m[3], [parseInt(m[1], 16), parseInt(m[2], 16)]]));
    const rows = TEXT_PROGRAM_SYMBOLS.filter(([label]) => !(label in frozen.programs));
    expect(rows).toHaveLength(366 + cut.length + LATER_MAP_PROGRAMS.length + route12SuperRodHouse.length + machine.length + aide.length + fieldPoison.length + fieldRepel.length + trades.length + tradeMovie.length + vitamin.length + refusing.length + bicycleText.length + coinCase.length + slots.length + fishingText.length + evolution.length + fieldPP.length + WARDEN_STRENGTH_PROGRAMS.length + BOULDER_TEXT_PROGRAMS.length + surfText.length);
    expect(rows.filter(([label]) => LATER_MAP_PROGRAMS.includes(label))).toHaveLength(LATER_MAP_PROGRAMS.length);
    // These pointer roots are named from their source text programs; pret exports the local script labels in its sym file.
    const localSymbolAliases: Record<string, string> = {
      CeladonGymErikaReceivedRainbowBadgeText: 'CeladonGymErikaText.ReceivedRainbowBadgeText',
      CeladonGymErikaPostBattleAdviceText: 'CeladonGymErikaText.PostBattleAdviceText',
      DaycareGentlemanAllRightThenText: 'DaycareGentlemanText.AllRightThenText',
      SafariZoneSecretHouseFishingGuruYouHaveWonText: 'SafariZoneSecretHouseFishingGuruText.YouHaveWonText',
      SafariZoneSecretHouseFishingGuruReceivedHM03Text: 'SafariZoneSecretHouseFishingGuruText.ReceivedHM03Text',
      SafariZoneSecretHouseFishingGuruHM03ExplanationText: 'SafariZoneSecretHouseFishingGuruText.HM03ExplanationText',
      SafariZoneSecretHouseFishingGuruHM03NoRoomText: 'SafariZoneSecretHouseFishingGuruText.HM03NoRoomText',
      Route16FlyHouseBrunetteGirlText: 'Route16FlyHouseBrunetteGirlText.Text',
      Route16FlyHouseBrunetteGirlReceivedHM02Text: 'Route16FlyHouseBrunetteGirlText.ReceivedHM02Text',
      Route16FlyHouseBrunetteGirlHM02ExplanationText: 'Route16FlyHouseBrunetteGirlText.HM02ExplanationText',
      Route16FlyHouseBrunetteGirlHM02NoRoomText: 'Route16FlyHouseBrunetteGirlText.HM02NoRoomText',
      Route16FlyHouseFearowText: 'Route16FlyHouseFearowText.Text',
      WardensHouseWardenGibberish1Text: 'WardensHouseWardenText.Gibberish1Text',
      WardensHouseWardenGibberish2Text: 'WardensHouseWardenText.Gibberish2Text',
      WardensHouseWardenGibberish3Text: 'WardensHouseWardenText.Gibberish3Text',
      WardensHouseWardenGaveTheGoldTeethText: 'WardensHouseWardenText.GaveTheGoldTeethText',
      WardensHouseWardenTeethPoppedInHisTeethText: 'WardensHouseWardenText.PoppedInHisTeethText',
      WardensHouseWardenThanksText: 'WardensHouseWardenText.ThanksText',
      WardensHouseWardenReceivedHM04Text: 'WardensHouseWardenText.ReceivedHM04Text',
      WardensHouseWardenHM04ExplanationText: 'WardensHouseWardenText.HM04ExplanationText',
      WardensHouseWardenHM04NoRoomText: 'WardensHouseWardenText.HM04NoRoomText',
      WardensHouseDisplayPhotosAndFossilsText: 'WardensHouseDisplayText.PhotosAndFossilsText',
      WardensHouseDisplayMerchandiseText: 'WardensHouseDisplayText.MerchandiseText',
    };
    for (const [label, bank, address] of rows)
      expect([bank, address], label).toEqual(symbols.get(localSymbolAliases[label] ?? label));
    expect(new Set(TEXT_PROGRAM_SYMBOLS.map(([label]) => label)).size).toBe(999 + LATER_MAP_PROGRAMS.length + route12SuperRodHouse.length + machine.length + aide.length + fieldPoison.length + fieldRepel.length + trades.length + tradeMovie.length + vitamin.length + refusing.length + bicycleText.length + coinCase.length + cut.length + slots.length + fishingText.length + evolution.length + fieldPP.length + WARDEN_STRENGTH_PROGRAMS.length + BOULDER_TEXT_PROGRAMS.length + surfText.length);
    expect(new Set(TEXT_PROGRAM_SYMBOLS.map(([, bank, address]) => `${bank}:${address}`)).size).toBe(999 + LATER_MAP_PROGRAMS.length + route12SuperRodHouse.length + machine.length + aide.length + fieldPoison.length + fieldRepel.length + trades.length + tradeMovie.length + vitamin.length + refusing.length + bicycleText.length + coinCase.length + cut.length + slots.length + fishingText.length + evolution.length + fieldPP.length + WARDEN_STRENGTH_PROGRAMS.length + BOULDER_TEXT_PROGRAMS.length + surfText.length);
  });
  it.each([
    ['GreatlyRoseText', ['_GreatlyRoseText', '_RoseText']],
    ['GreatlyFellText', ['_GreatlyFellText', '_FellText']],
    ['BoostedText', ['_BoostedText', '_ExpPointsText']],
    ['PoofText', ['_PoofText', '_ForgotAndText']],
  ] as const)('follows the physical source fallthrough from %s', (label, children) => {
    expect(extracted.programs[label].filter(op => op.op === 'far').map(op => op.program)).toEqual(children);
  });
  it('keeps the empty-string fallthrough, battle controls and sound terminators', () => {
    expect(extracted.programs._MoveNameText).toEqual([
      { op: 'ram', binding: 'stringBuffer' }, { op: 'text', text: '' }, { op: 'text', text: '!<DONE>' },
    ]);
    expect(extracted.programs.GrewLevelText).toEqual([
      { op: 'far', program: '_GrewLevelText' }, { op: 'sound', sound: 'get_item1' },
    ]);
    expect(extracted.programs.HurtByPoisonText).toBeDefined();
    expect(extracted.programs._HurtByPoisonText.some(op => op.op === 'text' && op.text.includes('<USER>'))).toBe(true);
    expect(extracted.programs._BurnedText.some(op => op.op === 'text' && op.text.includes('<TARGET>'))).toBe(true);
  });
});
