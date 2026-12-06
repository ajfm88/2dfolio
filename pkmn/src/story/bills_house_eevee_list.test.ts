import { describe, expect, it } from 'vitest';
import { POKEDEX_ORDER } from '../battle/battle_state';
import { Bag } from '../items';
import type { ScriptCommand } from '../script/types';
import { buildBillsHousePokemonListScript, getHiddenEventScript } from './hidden_events';
import type { TextHandlerContext } from './text_handlers';

const context = (facing: TextHandlerContext['facing'], flags: string[]): TextHandlerContext => ({
  facing, hasFlag: flag => flags.includes(flag), bag: new Bag(), ownedCount: 0,
  party: [], step: { x: 1, y: 3 },
});

function menu(commands: ScriptCommand[]): Extract<ScriptCommand, { type: 'menuInput' }> {
  const found = commands.find((c): c is Extract<ScriptCommand, { type: 'menuInput' }> => c.type === 'menuInput');
  if (!found) throw new Error('Bill menu input missing');
  return found;
}

describe("Bill's Eevee list", () => {
  it('takes the LEFT branch before the separator branches, only while facing up', () => {
    const flags = ['LEFT_BILLS_HOUSE_AFTER_HELPING', 'USED_CELL_SEPARATOR_ON_BILL',
      'BILL_SAID_USE_CELL_SEPARATOR'];
    const branch = getHiddenEventScript('BILLS_HOUSE_PC', context('up', flags));
    expect(branch?.map(c => c.type)).toEqual(buildBillsHousePokemonListScript().map(c => c.type));
    expect(branch?.[1]).toEqual({ type: 'printText', program: 'BillsHousePokemonListText1' });
    expect(getHiddenEventScript('BILLS_HOUSE_PC', context('down', flags))).toBeNull();
    expect(getHiddenEventScript('BILLS_HOUSE_PC', context('left', flags))).toBeNull();
    expect(getHiddenEventScript('BILLS_HOUSE_PC', context('up', flags.slice(1)))?.[1])
      .toEqual({ type: 'printText', program: 'BillsHouseMonitorText' });
  });

  it('prints Text1 normally, draws the 11 by 12 list, then prints Text2 instantly', () => {
    const commands = buildBillsHousePokemonListScript();
    expect(commands[0]).toEqual({ type: 'displayOpen', autoBox: true });
    expect(commands[1]).toEqual({ type: 'printText', program: 'BillsHousePokemonListText1' });
    expect(commands[2]).toEqual({ type: 'menuBox', layout: {
      x: 0, y: 0, width: 11, height: 12,
      labels: ['EEVEE', 'FLAREON', 'JOLTEON', 'VAPOREON', 'CANCEL']
        .map((text, i) => ({ x: 2, y: 2 + i * 2, text })),
    } });
    expect(commands[3]).toEqual({ type: 'printText', program: 'BillsHousePokemonListText2', noDelay: true });
    expect(commands[4]).toEqual({ type: 'saveScreenBuffer2' });
    expect(menu(commands).menu).toEqual({ watched: ['a', 'b'], maxItem: 4, topX: 1, topY: 2, item: 0 });
    expect(commands[commands.length - 1]).toEqual({ type: 'displayClose', outerWait: false });
  });

  it.each([[0, 0x66, 133], [1, 0x67, 136], [2, 0x68, 135], [3, 0x69, 134]])
  ('item %i displays internal $%i as dex %i and carries the cursor into the redraw', (item, species, dex) => {
    const next = menu(buildBillsHousePokemonListScript()).then(['a'], item);
    expect(next.slice(0, 2)).toEqual([{ type: 'displayPokedex', species }, { type: 'restoreScreenBuffer2' }]);
    expect(POKEDEX_ORDER[species - 1]).toBe(dex);
    expect(next.slice(2, 5).map(c => c.type)).toEqual(['menuBox', 'printText', 'saveScreenBuffer2']);
    expect(menu(next).menu.item).toBe(item);
  });

  it('CANCEL and B restore Buffer2 before the close, without another outer wait', () => {
    const input = menu(buildBillsHousePokemonListScript());
    expect(input.then(['a'], 4)).toEqual([{ type: 'restoreScreenBuffer2' }]);
    for (let item = 0; item <= 4; item++)
      expect(input.then(['b'], item)).toEqual([{ type: 'restoreScreenBuffer2' }]);
    const commands = buildBillsHousePokemonListScript();
    expect(commands[commands.length - 1]).toEqual({ type: 'displayClose', outerWait: false });
  });
});
