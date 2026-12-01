import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractTextPrograms } from '../extractors/text_programs';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';
import { getTextHandler } from '../../story/text_handlers';
import { magikarpSalesmanText } from '../../story/magikarp_salesman';

const pairs = [
  ['MagikarpSalesman.IGotADealText', 0x3c, 0x61fa, '_MtMoonPokecenterMagikarpSalesmanIGotADealText', 0x28, 0x4f82],
  ['MagikarpSalesman.NoText', 0x3c, 0x61ff, '_MtMoonPokecenterMagikarpSalesmanNoText', 0x28, 0x4ff8],
  ['MagikarpSalesman.NoMoneyText', 0x3c, 0x6204, '_MtMoonPokecenterMagikarpSalesmanNoMoneyText', 0x28, 0x5023],
  ['MagikarpSalesman.NoRefundsText', 0x3c, 0x6209, '_MtMoonPokecenterMagikarpSalesmanNoRefundsText', 0x28, 0x5045],
  ['GotMonText', 0x3d, 0x6795, '_GotMonText', 0x2d, 0x41eb],
  ['SentToBoxText', 0x3d, 0x679b, '_SentToBoxText', 0x2d, 0x41fa],
  ['BoxIsFullText', 0x3d, 0x67a0, '_BoxIsFullText', 0x2d, 0x4241],
] as const;

it('registers the Magikarp salesman handler (live since checkpoint-02b); his map dialogue stays empty', () => {
  expect(getTextHandler('MtMoonPokecenter', 4)).toBe(magikarpSalesmanText);
  const map = JSON.parse(readFileSync('data/maps/MtMoonPokecenter.json', 'utf8'));
  expect(map.npcs.find((npc: { textId: number }) => npc.textId === 4).dialogue).toBe('');
});

describe.skipIf(!process.env.ROM_PATH)('B1 gift and salesman text in the cartridge', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = process.env.ROM_PATH ? new BinaryReader(Uint8Array.from(bytes).buffer) : null;
  const file = process.env.ROM_PATH ? extractTextPrograms(rom!) : null;
  const offset = (bank: number, address: number) => bank * 0x4000 + (address & 0x3fff);

  it('matches every root and child symbol and each root ROM far pointer', () => {
    const sym = execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'],
      { encoding: 'utf8', windowsHide: true });
    for (const [root, bank, address, child, childBank, childAddress] of pairs) {
      expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([root, bank, address, true]);
      expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([child, childBank, childAddress, false]);
      expect(sym).toContain(`${bank.toString(16)}:${address.toString(16)} ${root}`);
      expect(sym).toContain(`${childBank.toString(16)}:${childAddress.toString(16)} ${child}`);
      expect([...bytes.subarray(offset(bank, address), offset(bank, address) + 4)])
        .toEqual([0x17, childAddress & 0xff, childAddress >> 8, childBank]);
      expect(file!.programs[root][0]).toEqual({ op: 'far', program: child });
      expect(file!.programs[child]?.length).toBeGreaterThan(0);
    }
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['AddedPartyMonDummyText', 0x3d, 0x6794, true]);
    expect(sym).toContain('3d:6794 AddedPartyMonDummyText');
    expect(bytes[offset(0x3d, 0x6794)]).toBe(0x50); // bare text_end
    expect(file!.programs.AddedPartyMonDummyText).toEqual([]);
  });

  it('decodes all four salesman strings and the box-full string from pret text', () => {
    const sales = readFileSync('../refs/pokeyellow/text/MtMoonPokecenter.asm', 'utf8');
    const gifts = readFileSync('../refs/pokeyellow/data/text/text_8.asm', 'utf8');
    for (const fragment of ['MAN: Hello, there!', 'for just ¥500!', "No? I'm only", "You'll need more", "give refunds!"])
      expect(sales).toContain(fragment);
    for (const fragment of ["There's no more", 'wBoxMonNicks', 'wStringBuffer', 'Change the BOX at'])
      expect(gifts).toContain(fragment);
    const programs = file!.programs;
    expect(programs._MtMoonPokecenterMagikarpSalesmanIGotADealText).toEqual([{ op: 'text',
      text: "MAN: Hello, there!\nHave I got a deal\njust for you!\fI'll let you have\na swell MAGIKARP\nfor just ¥500!\nWhat do you say?<DONE>" }]);
    expect(programs._MtMoonPokecenterMagikarpSalesmanNoText).toEqual([{ op: 'text', text: "No? I'm only\ndoing this as a\nfavor to you!<DONE>" }]);
    expect(programs._MtMoonPokecenterMagikarpSalesmanNoMoneyText).toEqual([{ op: 'text', text: "You'll need more\nmoney than that!<DONE>" }]);
    expect(programs._MtMoonPokecenterMagikarpSalesmanNoRefundsText).toEqual([{ op: 'text', text: "MAN: Well, I don't\ngive refunds!<DONE>" }]);
    expect(programs._BoxIsFullText).toEqual([{ op: 'text', text:
      "There's no more\nroom for POKéMON!\fThe POKéMON BOX\nis full and can't\naccept any more!\fChange the BOX at\na POKéMON CENTER!<DONE>" }]);
  });

  it('keeps GotMonText sound after the far text and binds wNameBuffer', () => {
    expect([...bytes.subarray(offset(0x3d, 0x6795), offset(0x3d, 0x679b))])
      .toEqual([0x17, 0xeb, 0x41, 0x2d, 0x0b, 0x50]);
    expect(file!.programs.GotMonText).toEqual([
      { op: 'far', program: '_GotMonText' }, { op: 'sound', sound: 'get_item1' },
    ]);
    expect(file!.programs._GotMonText).toEqual([
      { op: 'text', text: '<PLAYER> got\n' }, { op: 'ram', binding: 'nameBuffer' }, { op: 'text', text: '!' },
    ]);
  });

  it('binds SentToBoxText RAM operands in ROM order without changing the caught-mon binding', () => {
    const child = offset(0x2d, 0x41fa);
    expect([...bytes.subarray(child + 0x20, child + 0x23)]).toEqual([0x01, 0x05, 0xde]); // wBoxMonNicks
    expect([...bytes.subarray(child + 0x3b, child + 0x3e)]).toEqual([0x01, 0x4a, 0xcf]); // wStringBuffer
    expect(file!.programs._SentToBoxText).toEqual([
      { op: 'text', text: "There's no more\nroom for POKéMON!\n" },
      { op: 'ram', binding: 'caughtMonNick' },
      { op: 'text', text: ' was\nsent to POKéMON\nBOX ' },
      { op: 'ram', binding: 'stringBuffer' },
      { op: 'text', text: ' on PC!<DONE>' },
    ]);
    expect(file!.programs._ItemUseBallText07).toContainEqual({ op: 'ram', binding: 'caughtMonNick' });
  });

  it('matches the committed data and static mirror', () => {
    expect(JSON.parse(readFileSync('data/text_programs.json', 'utf8'))).toEqual(file);
    expect(JSON.parse(readFileSync('static/text_programs.json', 'utf8'))).toEqual(file);
  });
});
