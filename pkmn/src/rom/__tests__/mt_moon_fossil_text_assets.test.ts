// B1 checkpoint-05a: the Super Nerd and fossil text programs, and the two Pikachu avoidance programs.
// Extraction only. Nothing registers these texts yet (05b/05c), so the live map stays silent; the
// checkpoint-04 census in story/small_text_handlers.test.ts still pins MtMoonB2F texts 1, 7 and 8 as unregistered.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractTextPrograms } from '../extractors/text_programs';
import type { TextPrograms, TextProgramsFile } from '../extractors/text_programs';
import { extractPikachuMovement } from '../extractors/pikachu_movement';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

// [root (bank $12), root address, far child (bank $26), child address]: scripts/MtMoonB2F.asm:525-628.
// A root is a TextPointers entry's .YouWantText or .Text label, or the MtMoonB2fSuperNerdEachTakeOneText
// label (pret keeps its lowercase f).
const pairs = [
  ['MtMoonB2FDomeFossilText.YouWantText', 0x60ae, '_MtMoonB2FDomeFossilYouWantText', 0x4ae5],
  ['MtMoonB2FHelixFossilText.YouWantText', 0x60eb, '_MtMoonB2FHelixFossilYouWantText', 0x4b00],
  ['MtMoonB2FReceivedFossilText.Text', 0x60f6, '_MtMoonB2FReceivedFossilText', 0x4b1c],
  ['MtMoonB2FYouHaveNoRoomText.Text', 0x6106, '_MtMoonB2FYouHaveNoRoomText', 0x4b2f],
  ['MtMoonB2FSuperNerdTheyreBothMineText', 0x610c, '_MtMoonB2FSuperNerdTheyreBothMineText', 0x4b53],
  ['MtMoonB2FSuperNerdOkIllShareText', 0x6111, '_MtMoonB2FSuperNerdOkIllShareText', 0x4b88],
  ['MtMoonB2fSuperNerdEachTakeOneText', 0x6116, '_MtMoonB2fSuperNerdEachTakeOneText', 0x4b98],
  ['MtMoonB2FSuperNerdTheresAPokemonLabText', 0x611b, '_MtMoonB2FSuperNerdTheresAPokemonLabText', 0x4bbe],
] as const;

describe('B1 checkpoint-05a Mt. Moon B2F texts (committed data)', () => {
  const committed = JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as TextProgramsFile;

  it('commits each root and its far child, with the root calling the child first', () => {
    for (const [root, , child] of pairs) {
      expect(committed.programs[root][0]).toEqual({ op: 'far', program: child });
      expect(committed.programs[child].length).toBeGreaterThan(0);
    }
  });

  it('keeps the Super Nerd (text 1) and both fossils (texts 7, 8) as text_asm handlers in the map pointers', () => {
    const table = committed.textPointers.MtMoonB2F_TextPointers;
    for (const index of [0, 6, 7]) expect(table[index]).toEqual({ call: 'handler' });
  });
});

describe.skipIf(!process.env.ROM_PATH)('B1 checkpoint-05a Mt. Moon B2F texts in the cartridge', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = process.env.ROM_PATH ? new BinaryReader(Uint8Array.from(bytes).buffer) : null;
  const file = process.env.ROM_PATH ? extractTextPrograms(rom!) : null;
  const programs: TextPrograms = file ? file.programs : {};
  const offset = (bank: number, address: number) => bank * 0x4000 + (address & 0x3fff);
  const sym = (): string => execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'],
    { encoding: 'utf8', windowsHide: true });

  it('matches every root and far child to the sym file, the symbol table and the ROM far pointer', () => {
    const symbols = sym();
    for (const [root, address, child, childAddress] of pairs) {
      expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([root, 0x12, address, true]);
      expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([child, 0x26, childAddress, false]);
      expect(symbols).toContain(`12:${address.toString(16)} ${root}`);
      expect(symbols).toContain(`26:${childAddress.toString(16)} ${child}`);
      expect([...bytes.subarray(offset(0x12, address), offset(0x12, address) + 4)])
        .toEqual([0x17, childAddress & 0xff, childAddress >> 8, 0x26]);
      expect(programs[root][0]).toEqual({ op: 'far', program: child });
    }
  });

  it('runs the fossil roots, the received text and the no-room text in pret order', () => {
    expect(programs['MtMoonB2FDomeFossilText.YouWantText']).toEqual([{ op: 'far', program: '_MtMoonB2FDomeFossilYouWantText' }]);
    expect(programs['MtMoonB2FHelixFossilText.YouWantText']).toEqual([{ op: 'far', program: '_MtMoonB2FHelixFossilYouWantText' }]);
    expect(programs['MtMoonB2FReceivedFossilText.Text']).toEqual([
      { op: 'far', program: '_MtMoonB2FReceivedFossilText' }, { op: 'sound', sound: 'get_key_item' }, { op: 'waitButton' },
    ]);
    expect(programs['MtMoonB2FYouHaveNoRoomText.Text']).toEqual([
      { op: 'far', program: '_MtMoonB2FYouHaveNoRoomText' }, { op: 'waitButton' },
    ]);
    expect(programs._MtMoonB2FReceivedFossilText).toEqual([
      { op: 'text', text: '<PLAYER> got the\n' }, { op: 'ram', binding: 'stringBuffer' }, { op: 'text', text: '!' },
    ]);
    // The TX_RAM operand at child offset 12 is `01 4a cf`: wStringBuffer ($cf4a), bound to stringBuffer.
    expect([...bytes.subarray(offset(0x26, 0x4b1c) + 12, offset(0x26, 0x4b1c) + 15)]).toEqual([0x01, 0x4a, 0xcf]);
  });

  it('decodes each string to pret text, with the same terminator the ASM ends it on', () => {
    expect(programs._MtMoonB2FDomeFossilYouWantText).toEqual([{ op: 'text', text: 'You want the\nDOME FOSSIL?<DONE>' }]);
    expect(programs._MtMoonB2FHelixFossilYouWantText).toEqual([{ op: 'text', text: 'You want the\nHELIX FOSSIL?<DONE>' }]);
    expect(programs._MtMoonB2FYouHaveNoRoomText).toEqual([{ op: 'text', text: "Look, you've got\nno room for this." }]);
    expect(programs._MtMoonB2FSuperNerdTheyreBothMineText).toEqual([{ op: 'text',
      text: "Hey, stop!\fI found these\nfossils! They're\nboth mine!<DONE>" }]);
    expect(programs._MtMoonB2FSuperNerdOkIllShareText).toEqual([{ op: 'text', text: "OK!\nI'll share!<PROMPT>" }]);
    expect(programs._MtMoonB2fSuperNerdEachTakeOneText).toEqual([{ op: 'text', text: "We'll each take\none!\nNo being greedy!<DONE>" }]);
    expect(programs._MtMoonB2FSuperNerdTheresAPokemonLabText).toEqual([{ op: 'text',
      text: "Far away, on\nCINNABAR ISLAND,\nthere's a POKéMON\nLAB.\fThey do research\non regenerating\nfossils.<DONE>" }]);
  });

  it('reads each string from the pret text source', () => {
    const asm = readFileSync('../refs/pokeyellow/text/MtMoonB2F.asm', 'utf8');
    for (const fragment of ['You want the', 'DOME FOSSIL?', 'HELIX FOSSIL?', "Look, you've got", 'no room for this.',
      'Hey, stop!', 'I found these', 'both mine!', 'OK!', "I'll share!", "We'll each take", 'No being greedy!',
      'Far away, on', 'CINNABAR ISLAND,', "there's a #MON", 'They do research', 'on regenerating', 'fossils.']) {
      expect(asm).toContain(fragment);
    }
  });

  it('holds the two avoidance programs at their ROM addresses, and the extractor decode guard accepts them', () => {
    const symbols = sym();
    expect(symbols).toContain('12:5dca PikachuMovementData_AvoidDomeFossil');
    expect(symbols).toContain('12:5dd8 PikachuMovementData_AvoidHelixFossil');
    expect([...bytes.subarray(offset(0x12, 0x5dca), offset(0x12, 0x5dca) + 4)]).toEqual([0x00, 0x35, 0x33, 0x3f]);
    expect([...bytes.subarray(offset(0x12, 0x5dd8), offset(0x12, 0x5dd8) + 4)]).toEqual([0x00, 0x35, 0x34, 0x3f]);
    // extractPikachuMovement runs decodePikachuMovementProgram on every program and throws if one is rejected.
    const movement = extractPikachuMovement(rom!);
    expect(movement.programs.mtMoonAvoidDomeFossil).toEqual([0x00, 0x35, 0x33, 0x3f]);
    expect(movement.programs.mtMoonAvoidHelixFossil).toEqual([0x00, 0x35, 0x34, 0x3f]);
  });

  it('matches the committed data and static mirrors', () => {
    expect(JSON.parse(readFileSync('data/text_programs.json', 'utf8'))).toEqual(file);
    expect(JSON.parse(readFileSync('static/text_programs.json', 'utf8'))).toEqual(file);
    const movement = extractPikachuMovement(rom!);
    expect(JSON.parse(readFileSync('data/pikachu_movement.json', 'utf8'))).toEqual(movement);
    expect(JSON.parse(readFileSync('static/pikachu_movement.json', 'utf8'))).toEqual(movement);
  });
});
