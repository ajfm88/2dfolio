import { beforeAll, beforeEach, expect, it } from 'vitest';
import { Bag, BAG_ITEM_CAPACITY, getItemName } from '../items';
import { restoreFlags } from '../events';
import type { ScriptCommand } from '../script/types';
import { getTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';
import { getTextProgramData, loadTextPrograms } from '../text/program_data';
import { EVENT_GOT_MASTER_BALL, silphCo11FJessieJamesText } from './silph_co';

const ctx = (...flags: string[]): TextHandlerContext => ({
  hasFlag: flag => flags.includes(flag), bag: new Bag(), ownedCount: 1, facing: 'up', step: { x: 10, y: 2 }, party: [],
});
const all = (commands: ScriptCommand[]): ScriptCommand[] => commands.flatMap(command => [command,
  ...(command.type === 'giveItem' ? [...all(command.successCommands ?? []), ...all(command.failCommands ?? [])] : [])]);
const prints = (commands: ScriptCommand[]) => all(commands).filter(command => command.type === 'printText')
  .map(command => command.type === 'printText' ? [command.program, command.bindings] : []);

beforeAll(async () => { await loadTextPrograms(); });
beforeEach(() => restoreFlags([]));

it('selects each worker text from EVENT_BEAT_SILPH_CO_GIOVANNI', () => {
  const cases = [
    ['SilphCo3F', 'SilphCo3FSilphWorkerMText.WhatShouldIDoText', 'SilphCo3FSilphWorkerMText.YouSavedUsText'],
    ['SilphCo4F', 'SilphCo4FSilphWorkerMText.ImHidingText', 'SilphCo4FSilphWorkerMText.TeamRocketIsGoneText'],
    ['SilphCo5F', 'SilphCo5FSilphWorkerMText.ThatsYouRightText', 'SilphCo5FSilphWorkerMText.YoureOurHeroText'],
  ] as const;
  for (const [map, before, after] of cases) {
    expect(prints(getTextHandler(map, 1)!(ctx()))).toEqual([[before, undefined]]);
    expect(prints(getTextHandler(map, 1)!(ctx('EVENT_BEAT_SILPH_CO_GIOVANNI')))).toEqual([[after, undefined]]);
  }
});

it('uses the exact text ids and paired before/after programs for all ten upper-floor workers', () => {
  const cases = [
    ['SilphCo6F',1,'SilphCo6FSilphWorkerM1Text.TookOverTheBuildingText','SilphCo6FSilphWorkerM1Text.BackToWorkText'],
    ['SilphCo6F',2,'SilphCo6FSilphWorkerM2Text.HelpMePleaseText','SilphCo6FSilphWorkerM2Text.WeGotEngagedText'],
    ['SilphCo6F',3,'SilphCo6FSilphWorkerF1Text.SuchACowardText','SilphCo6FSilphWorkerF1Text.HaveToMarryHimText'],
    ['SilphCo6F',4,'SilphCo6FSilphWorkerF2Text.TeamRocketConquerWorldText','SilphCo6FSilphWorkerF2Text.TeamRocketRanText'],
    ['SilphCo6F',5,'SilphCo6FSilphWorkerM3Text.TargetedSilphText','SilphCo6FSilphWorkerM3Text.WorkForSilphText'],
    ['SilphCo7F',2,'SilphCo7FSilphWorkerM2Text.AfterTheMasterBallText','SilphCo7FSilphWorkerM2Text.CancelledTheMasterBallText'],
    ['SilphCo7F',3,'SilphCo7FSilphWorkerM3Text.ItWouldBeBadText','SilphCo7FSilphWorkerM3Text.YouChasedOffTeamRocketText'],
    ['SilphCo7F',4,'SilphCo7FSilphWorkerM4Text.ItsReallyDangerousHereText','SilphCo7FSilphWorkerM4Text.SafeAtLastText'],
    ['SilphCo8F',1,'SilphCo8FSilphWorkerMText.SilphIsFinishedText','SilphCo8FSilphWorkerMText.ThanksForSavingUsText'],
    ['SilphCo10F',3,'SilphCo10FSilphWorkerFText.ImScaredText','SilphCo10FSilphWorkerFText.QuietAboutMyCryingText'],
  ] as const;
  for (const [map, textId, before, after] of cases) {
    const handler = getTextHandler(map,textId)!;
    const first = handler(ctx());
    expect(first[0],`${map}:${textId} DisplayTextID`).toMatchObject({type:'displayOpen',spriteIndex:textId});
    expect(prints(first)).toEqual([[before,undefined]]);
    expect(first[first.length-1]).toEqual({type:'displayClose',outerWait:true});
    expect(prints(handler(ctx('EVENT_BEAT_SILPH_CO_GIOVANNI')))).toEqual([[after,undefined]]);
  }
});

it('runs the LAPRAS, nurse and rival text commands in their cartridge order', () => {
  const lapras = getTextHandler('SilphCo7F',1)!(ctx());
  expect(lapras.map(command=>command.type)).toEqual(['displayOpen','printText','givePokemon','displayClose']);
  expect(lapras[0]).toMatchObject({type:'displayOpen',spriteIndex:1});
  expect(prints(lapras)).toEqual([['SilphCo7FSilphWorkerM1Text.HaveThisPokemonText',undefined]]);
  const gift = lapras[2];
  if (gift?.type !== 'givePokemon') throw new Error('LAPRAS GivePokemon missing');
  expect([gift.species,gift.level]).toEqual([0x13,15]);
  const partyPath = gift.then({carry:true,addedToParty:true});
  expect(lapras[3]).toEqual({type:'displayClose',outerWait:true}); // the one close, after every path below
  expect(partyPath).toEqual([
    {type:'printText',program:'SilphCo7FSilphWorkerM1Text.LaprasDescriptionText'},
    {type:'setFlag',flag:'GOT_LAPRAS'},
  ]);
  expect(gift.then({carry:true,addedToParty:false})).toEqual([
    {type:'textButtonWait'},
    {type:'printText',program:'SilphCo7FSilphWorkerM1Text.LaprasDescriptionText'},
    {type:'setFlag',flag:'GOT_LAPRAS'},
  ]);
  expect(gift.then({carry:false,addedToParty:false})).toEqual([]);
  expect(prints(getTextHandler('SilphCo7F',1)!(ctx('GOT_LAPRAS')))).toEqual([
    ['SilphCo7FSilphWorkerM1Text.IsOurPresidentOkText',undefined],
  ]);
  expect(prints(getTextHandler('SilphCo7F',1)!(ctx('GOT_LAPRAS','EVENT_BEAT_SILPH_CO_GIOVANNI')))).toEqual([
    ['SilphCo7FSilphWorkerM1Text.SavedText',undefined],
  ]);

  const nurse = getTextHandler('SilphCo9F',1)!(ctx());
  expect(nurse.map(command=>command.type)).toEqual(['displayOpen','printText','healParty','gbFade','wait','gbFade','printText','displayClose']);
  expect(prints(nurse)).toEqual([
    ['SilphCo9FNurseText.YouLookTiredText',undefined],['SilphCo9FNurseText.DontGiveUpText',undefined],
  ]);
  expect(nurse.slice(2,6)).toEqual([
    {type:'healParty',inPass:true},{type:'gbFade',direction:'out',palette:'white'},
    {type:'wait',frames:3,native:true},{type:'gbFade',direction:'in',palette:'white'},
  ]);
  const after = getTextHandler('SilphCo9F',1)!(ctx('EVENT_BEAT_SILPH_CO_GIOVANNI'));
  expect(after.map(command=>command.type)).toEqual(['displayOpen','printText','displayClose']);
  expect(prints(after)).toEqual([['SilphCo9FNurseText.ThankYouText',undefined]]);

  const rival = getTextHandler('SilphCo7F',9)!(ctx());
  expect(rival[0]).toMatchObject({type:'displayOpen',spriteIndex:9});
  expect(prints(rival)).toEqual([['SilphCo7FRivalText.Text',undefined]]);
});

it('offers TM36 once, sets GOT_TM36 before the received text, and leaves a full bag retryable', () => {
  const handler = getTextHandler('SilphCo2F', 1)!;
  const first = handler(ctx());
  const take = first.find(command => command.type === 'giveItem');
  expect(prints(first)).toEqual([['SilphCo2FSilphWorkerFText.PleaseTakeThisText', undefined],
    ['SilphCo2FSilphWorkerFText.ReceivedTM36Text', { stringBuffer: 'TM36' }],
    ['SilphCo2FSilphWorkerFText.TM36NoRoomText', undefined]]);
  expect(take).toMatchObject({ type: 'giveItem', itemId: 'TM36', count: 1 });
  if (take?.type !== 'giveItem') throw new Error('TM36 offer missing');
  expect(take.successCommands).toEqual([
    { type: 'setFlag', flag: 'GOT_TM36' },
    { type: 'printText', program: 'SilphCo2FSilphWorkerFText.ReceivedTM36Text', bindings: { stringBuffer: 'TM36' } },
  ]);
  expect(take.failCommands).toEqual([{ type: 'printText', program: 'SilphCo2FSilphWorkerFText.TM36NoRoomText' }]);
  expect(getTextProgramData().programs['SilphCo2FSilphWorkerFText.ReceivedTM36Text']).toEqual([
    { op: 'far', program: '_SilphCo2FSilphWorkerFReceivedTM36Text' }, { op: 'sound', sound: 'get_item1' },
  ]);
  const please = getTextProgramData().programs['SilphCo2FSilphWorkerFText.PleaseTakeThisText'];
  expect(please).toEqual([{ op: 'far', program: 'SilphCo2FSilphWorkerFPleaseTakeThisText' }]);
  expect(getTextProgramData().programs.SilphCo2FSilphWorkerFPleaseTakeThisText
    .some(op => op.op === 'text' && op.text.endsWith('<PROMPT>'))).toBe(true);

  const full = new Bag(); full.items = Array.from({ length: BAG_ITEM_CAPACITY }, (_, index) => ({ id: `ITEM_${index}`, count: 1 }));
  const fullCommands = getTextHandler('SilphCo2F', 1)!({ ...ctx(), bag: full });
  expect(fullCommands.find(command => command.type === 'giveItem')).toMatchObject({
    type: 'giveItem', failCommands: [{ type: 'printText', program: 'SilphCo2FSilphWorkerFText.TM36NoRoomText' }],
  });
  expect(getTextHandler('SilphCo2F', 1)!(ctx('GOT_TM36')).filter(command => command.type === 'printText'))
    .toEqual([{ type: 'printText', program: 'SilphCo2FSilphWorkerFText.TM36ExplanationText' }]);
});

it('offers the MASTER BALL after the president text, sets its flag after the received text, and retries a full bag', () => {
  const handler = getTextHandler('SilphCo11F', 1)!;
  const first = handler(ctx());
  const gift = first.find(command => command.type === 'giveItem');
  expect(first.map(command => command.type)).toEqual(['displayOpen','printText','giveItem','displayClose']);
  expect(prints(first)).toEqual([['SilphCo11FSilphPresidentText.Text', undefined],
    ['SilphCo11FSilphPresidentText.ReceivedMasterBallText', { stringBuffer: getItemName('MASTER_BALL') }],
    ['SilphCo11FSilphPresidentText.NoRoomText', undefined]]);
  if (gift?.type !== 'giveItem') throw new Error('president MASTER BALL gift missing');
  expect([gift.itemId,gift.count]).toEqual(['MASTER_BALL',1]);
  expect(gift.successCommands).toEqual([
    { type:'printText', program:'SilphCo11FSilphPresidentText.ReceivedMasterBallText',
      bindings:{stringBuffer:getItemName('MASTER_BALL')} },
    { type:'setFlag', flag:EVENT_GOT_MASTER_BALL },
  ]);
  expect(gift.failCommands).toEqual([{ type:'printText', program:'SilphCo11FSilphPresidentText.NoRoomText' }]);
  expect(prints(handler(ctx(EVENT_GOT_MASTER_BALL)))).toEqual([
    ['SilphCo11FSilphPresidentText.MasterBallDescriptionText',undefined],
  ]);
  const full = new Bag();
  full.items = Array.from({length:BAG_ITEM_CAPACITY},(_,index)=>({id:`ITEM_${index}`,count:1}));
  const retry = handler({...ctx(),bag:full});
  expect(retry.find(command=>command.type==='giveItem')).toMatchObject({
    type:'giveItem',itemId:'MASTER_BALL',failCommands:[{type:'printText',program:'SilphCo11FSilphPresidentText.NoRoomText'}],
  });
});

it('opens Giovanni\'s text, and runs the pair\'s text 8 with a closing button wait as texts 4 and 6', () => {
  expect(prints(getTextHandler('SilphCo11F', 3)!(ctx()))).toEqual([['SilphCo11FGiovanniText', undefined]]);
  for (const textId of [4, 6]) {
    const commands = getTextHandler('SilphCo11F', textId)!(ctx());
    expect(commands).toEqual([
      expect.objectContaining({ type: 'displayOpen', spriteIndex: textId }),
      { type: 'printText', program: '_SilphCoJessieJamesText1' },
      { type: 'wait', frames: 10, native: true },
      { type: 'facePlayer', direction: 'down' },
      { type: 'emotionBubble', target: 'player', kind: 'exclamation' },
      { type: 'wait', frames: 20, native: true },
      expect.objectContaining({ type: 'displayClose', outerWait: true }),
    ]);
  }
  expect(silphCo11FJessieJamesText(8, false).slice(-1)[0]).toMatchObject({ type: 'displayClose', outerWait: false });
});
