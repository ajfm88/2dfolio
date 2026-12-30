import { beforeEach, describe, expect, it } from 'vitest';
import { BAG_ITEM_CAPACITY, Bag, getAllItemIds, getItemName } from '../items';
import type { ScriptCommand } from '../script/types';
import { clearFlag } from '../events';
import type { TextHandlerContext } from './text_handlers';
import { getTextHandler } from './text_handlers';
import './copycats_house';

const names = (commands: ScriptCommand[]) => commands.map(command => command.type === 'printText' ? command.program : command.type);
const context = (flags: string[] = [], bag = new Bag(), facing: 'up' | 'down' | 'left' | 'right' = 'up'): TextHandlerContext => ({
  hasFlag: flag => flags.includes(flag), bag, ownedCount: 0, facing, step: { x: 0, y: 0 }, party: [],
});
const clear = () => clearFlag('GOT_TM31');

beforeEach(clear);

describe('Copycat house text commands', () => {
  it('selects the four Copycat paths and keeps their text and closing waits in source order', () => {
    const empty = context();
    const noDoll = getTextHandler('CopycatsHouse2F', 1)!(empty);
    expect(names(noDoll)).toEqual(['displayOpen', 'CopycatsHouse2FCopycatText.DoYouLikePokemonText', 'displayClose']);
    expect(noDoll[noDoll.length - 1]).toEqual({ type: 'displayClose', outerWait: false });

    const twoDolls = new Bag(); twoDolls.add('POKE_DOLL', 2);
    const gift = getTextHandler('CopycatsHouse2F', 1)!(context([], twoDolls));
    expect(names(gift)).toEqual(['displayOpen', 'CopycatsHouse2FCopycatText.DoYouLikePokemonText',
      'CopycatsHouse2FCopycatText.TM31PreReceiveText', 'giveItem', 'displayClose']);
    expect(gift[gift.length - 1]).toEqual({ type: 'displayClose', outerWait: false });
    const give = gift.find(command => command.type === 'giveItem');
    if (give?.type !== 'giveItem') throw new Error('Copycat TM31 giveItem missing');
    expect([give.itemId, give.count]).toEqual(['TM31', 1]);
    expect(give.successCommands).toEqual([
      { type: 'printText', program: 'CopycatsHouse2FCopycatText.ReceivedTM31Text', bindings: { stringBuffer: getItemName('TM31') } },
      { type: 'removeItem', itemId: 'POKE_DOLL', count: 1 }, { type: 'setFlag', flag: 'GOT_TM31' },
    ]);
    expect(give.failCommands).toEqual([{ type: 'printText', program: 'CopycatsHouse2FCopycatText.TM31NoRoomText' }]);

    const fullBag = new Bag();
    const ids = getAllItemIds().filter(id => id !== 'POKE_DOLL').slice(0, BAG_ITEM_CAPACITY - 1);
    for (const id of ids) fullBag.add(id);
    fullBag.add('POKE_DOLL', 2);
    expect(fullBag.items).toHaveLength(BAG_ITEM_CAPACITY);
    const refused = getTextHandler('CopycatsHouse2F', 1)!(context([], fullBag));
    expect(names(refused)).toEqual(['displayOpen', 'CopycatsHouse2FCopycatText.DoYouLikePokemonText',
      'CopycatsHouse2FCopycatText.TM31PreReceiveText', 'giveItem', 'displayClose']);
    const refusedGive = refused.find(command => command.type === 'giveItem');
    if (refusedGive?.type !== 'giveItem') throw new Error('Copycat full-bag giveItem missing');
    expect(refusedGive.failCommands).toEqual([{ type: 'printText', program: 'CopycatsHouse2FCopycatText.TM31NoRoomText' }]);

    const repeat = getTextHandler('CopycatsHouse2F', 1)!(context(['GOT_TM31'], twoDolls));
    expect(names(repeat)).toEqual(['displayOpen', 'CopycatsHouse2FCopycatText.TM31Explanation2Text', 'displayClose']);
    expect(repeat[repeat.length - 1]).toEqual({ type: 'displayClose', outerWait: true });
  });

  it('keeps Chansey text through the cry, routes both PC facings, and reads the shared doll text', () => {
    const chansey = getTextHandler('CopycatsHouse1F', 3)!(context());
    expect(names(chansey)).toEqual(['displayOpen', '_CopycatsHouse1FChanseyText', 'playCry', 'displayClose']);
    expect(chansey[1]).toEqual({ type: 'printText', program: '_CopycatsHouse1FChanseyText', box: 'keep' });
    expect(chansey[2]).toEqual({ type: 'playCry', species: 0x28 });
    expect(chansey[chansey.length - 1]).toEqual({ type: 'displayClose', outerWait: true });
    expect(names(getTextHandler('CopycatsHouse2F', 7)!(context([], new Bag(), 'up'))))
      .toEqual(['displayOpen', 'CopycatsHouse2FPCText.MySecretsText', 'displayClose']);
    expect(names(getTextHandler('CopycatsHouse2F', 7)!(context([], new Bag(), 'left'))))
      .toEqual(['displayOpen', 'CopycatsHouse2FPCText.CantSeeText', 'displayClose']);
  });
});
