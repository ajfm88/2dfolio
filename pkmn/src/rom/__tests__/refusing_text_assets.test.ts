import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractTextPrograms, type TextProgramsFile } from '../extractors/text_programs';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';
import { TextScreen, TEXT_B } from '../../text/text_printer';
import { TextProgramRunner } from '../../text/text_runner';

const committed = JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as TextProgramsFile;
const offset = (bank: number, address: number) => bank * 0x4000 + (address & 0x3fff);

describe('B1 checkpoint-07b1 committed RefusingText', () => {
  it('adds exactly the far root and the nameBuffer child with a prompt', () => {
    expect(Object.keys(committed.programs)).toHaveLength(1777); // C1 checkpoint-04 adds 19: the three small houses' roots and children, and TeachingHMsText. C1 checkpoint-03 adds 54 Vermilion City, Pokecenter and Mart programs. C1 checkpoint-01 adds nine Route 5 and Saffron gate programs; C1 checkpoint-02 adds 40 Route 6 and Underground Path programs (sign, six trainers, girl); B2 checkpoint-06 adds Route 25 and Bill programs.
    expect(committed.programs.RefusingText).toEqual([{ op: 'far', program: '_RefusingText' }]);
    expect(committed.programs._RefusingText).toEqual([
      { op: 'ram', binding: 'nameBuffer' }, { op: 'text', text: '\nis refusing!<PROMPT>' },
    ]);
    expect(readFileSync('static/text_programs.json')).toEqual(readFileSync('data/text_programs.json'));
  });

  it('runs the decoded text with PIKACHU bound and returns from prompt', () => {
    const input = { down: 0 };
    const ports = { buttons: () => input.down, speed: () => 1, soundFinished: () => true,
      joypadRead: vi.fn(), beep: vi.fn(), playSound: vi.fn(), cry: vi.fn() };
    const screen = new TextScreen(ports, 0);
    const runner = new TextProgramRunner(screen, committed.programs, ports);
    const program = runner.run('RefusingText', { nameBuffer: 'PIKACHU' }, true);
    let step = program.next();
    let waitedForPrompt = false;
    for (let frame = 0; !step.done && frame < 300; frame++) {
      if (screen.waiting) { waitedForPrompt = true; input.down = input.down === 0 ? TEXT_B : 0; }
      step = program.next();
    }
    expect(waitedForPrompt).toBe(true);
    expect(step).toEqual({ done: true, value: 'returned' });
    expect(screen.buffer.slice(2 * 20 + 1, 2 * 20 + 18).join('').trimEnd()).toBe('PIKACHU');
    expect(screen.buffer.slice(4 * 20 + 1, 4 * 20 + 18).join('').trimEnd()).toBe('is refusing!');
  });
});

describe.skipIf(!process.env.ROM_PATH)('B1 checkpoint-07b1 cartridge', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const rom = process.env.ROM_PATH ? new BinaryReader(Uint8Array.from(bytes).buffer) : null;
  it('matches both symbols, the far pointer, and the child RAM/text bytes', () => {
    const symbols = execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'],
      { encoding: 'utf8', windowsHide: true });
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['RefusingText', 0x03, 0x58a2, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['_RefusingText', 0x2d, 0x6b3c, false]);
    expect(symbols).toContain('03:58a2 RefusingText');
    expect(symbols).toContain('2d:6b3c _RefusingText');
    expect([...bytes.subarray(offset(3, 0x58a2), offset(3, 0x58a2) + 5)])
      .toEqual([0x17, 0x3c, 0x6b, 0x2d, 0x50]);
    expect([...bytes.subarray(offset(0x2d, 0x6b3c), offset(0x2d, 0x6b3c) + 18)])
      .toEqual([0x01, 0x6d, 0xcd, 0x00, 0x4f, 0xa8, 0xb2, 0x7f, 0xb1, 0xa4, 0xa5, 0xb4, 0xb2, 0xa8, 0xad, 0xa6, 0xe7, 0x58]);
    const extracted = extractTextPrograms(rom!).programs;
    expect(extracted.RefusingText).toEqual(committed.programs.RefusingText);
    expect(extracted._RefusingText).toEqual(committed.programs._RefusingText);
  });
});
