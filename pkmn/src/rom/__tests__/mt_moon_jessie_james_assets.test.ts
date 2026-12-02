// B1 checkpoint-06a: the Jessie & James data for checkpoint-06b. Extraction and research only. Nothing here
// registers a handler or plays the theme: the (3,5) trigger, the two ShowObjects and the Rocket battle stay inert,
// so the checkpoint-04/05 guards still pass unedited. Precedent: mt_moon_fossil_text_assets.test.ts (05a).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { BinaryReader } from '../binary_reader';
import { extractMusic } from '../extractors/audio';
import { extractTextPrograms } from '../extractors/text_programs';
import type { TextProgramsFile } from '../extractors/text_programs';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';
import { musicIdentity, musicNameForSound } from '../../audio/sound_ids';

interface Command { cmd: string; [field: string]: unknown }
interface Theme { channels: { id: number; commands: Command[] }[] }

const committedTheme = JSON.parse(readFileSync('data/audio/music/meetjessiejames.json', 'utf8')) as Theme;
const committedText = JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as TextProgramsFile;
const committedTrainers = JSON.parse(readFileSync('data/trainers.json', 'utf8')) as Record<string, {
  id: number; picOverride?: { trainerNoAtLeast: number; pic: string };
  parties: { species: string; level: number }[][];
}>;

describe('B1 checkpoint-06a: the meet-Jessie-and-James theme (committed data)', () => {
  it('commits one identical copy in data/ and static/, with three channels', () => {
    expect(JSON.parse(readFileSync('static/audio/music/meetjessiejames.json', 'utf8'))).toEqual(committedTheme);
    expect(committedTheme.channels.map(c => c.id)).toEqual([1, 2, 3]);
  });

  it('resolves through musicIdentity to $9c in bank $20, and back', () => {
    expect(musicIdentity('meetjessiejames')).toEqual({ id: 0x9c, bank: 0x20 });
    expect(musicNameForSound(0x9c, 0x20)).toBe('meetjessiejames');
  });

  it('begins each channel with the commands pret gives it (meetjessiejames.asm, Ch1–Ch3)', () => {
    const first = (id: number, count: number) => committedTheme.channels.find(c => c.id === id)!.commands.slice(0, count);
    expect(first(1, 10)).toEqual([
      { cmd: 'tempo', value: 144 }, { cmd: 'volume', left: 7, right: 7 }, { cmd: 'duty_cycle', value: 3 },
      { cmd: 'vibrato', delay: 8, depth: 1, rate: 4 }, { cmd: 'note_type', speed: 12, volume: 11, fade: 2 },
      { cmd: 'octave', value: 3 }, { cmd: 'note', pitch: 8, length: 1 }, { cmd: 'note', pitch: 7, length: 1 },
      { cmd: 'note', pitch: 6, length: 2 }, { cmd: 'note', pitch: 5, length: 2 },
    ]);
    expect(first(2, 8)).toEqual([
      { cmd: 'duty_cycle', value: 3 }, { cmd: 'vibrato', delay: 6, depth: 1, rate: 5 },
      { cmd: 'note_type', speed: 12, volume: 12, fade: 2 }, { cmd: 'octave', value: 4 },
      { cmd: 'note', pitch: 2, length: 1 }, { cmd: 'note', pitch: 1, length: 1 }, { cmd: 'note', pitch: 0, length: 2 },
      { cmd: 'octave', value: 3 },
    ]);
    expect(first(3, 6)).toEqual([
      { cmd: 'note_type', speed: 12, volume: 1, fade: 0 }, { cmd: 'rest', length: 16 }, { cmd: 'rest', length: 8 },
      { cmd: 'octave', value: 4 }, { cmd: 'note', pitch: 2, length: 2 }, { cmd: 'octave', value: 3 },
    ]);
  });

  it('loops each channel back to its .mainloop and ends each stream with two sound_ret markers', () => {
    const loops = (id: number) => committedTheme.channels.find(c => c.id === id)!.commands
      .map((c, i) => ({ c, i })).filter(({ c }) => c.cmd === 'sound_loop').map(({ c, i }) => [i, c.count, c.target]);
    // Targets are absolute indices into each channel's list: channel 1 holds its own block, then channels 2 and 3.
    expect(loops(1)).toEqual([[73, 0, 18], [155, 0, 92], [294, 0, 166]]);
    expect(loops(2)).toEqual([[81, 0, 18], [220, 0, 92]]);
    expect(loops(3)).toEqual([[138, 0, 10]]);
    for (const id of [1, 2, 3]) {
      const commands = committedTheme.channels.find(c => c.id === id)!.commands;
      expect(commands.slice(-2)).toEqual([{ cmd: 'sound_ret' }, { cmd: 'sound_ret' }]);
    }
    expect(committedTheme.channels.map(c => c.commands.length)).toEqual([297, 223, 141]);
  });
});

describe('B1 checkpoint-06a: the end-battle text and Texts 12-14 (committed data)', () => {
  it('commits the end-battle root as a far call to its child, and the child as a prompt-ended text', () => {
    expect(committedText.programs.MtMoonB2FJessieJamesEndBattleText).toEqual([{ op: 'far', program: '_MtMoonJessieJamesText3' }]);
    expect(committedText.programs._MtMoonJessieJamesText3).toEqual([{ op: 'text', text: 'A\nbrat beat us?<PROMPT>' }]);
  });

  it('pins Texts 12-14 as pret ends them: far then text_asm, far alone ending in done, far then text_asm', () => {
    expect(committedText.programs.MtMoonB2FText12).toEqual([{ op: 'far', program: '_MtMoonJessieJamesText1' }, { op: 'asm' }]);
    expect(committedText.programs.MtMoonB2FText13).toEqual([{ op: 'far', program: '_MtMoonJessieJamesText2' }]);
    expect(committedText.programs._MtMoonJessieJamesText2).toEqual([{ op: 'text',
      text: "That fossil is\nTEAM ROCKET's!\fSurrender now, or \nprepare to fight!<DONE>" }]);
    expect(committedText.programs.MtMoonB2FText14).toEqual([{ op: 'far', program: '_MtMoonJessieJamesText4' }, { op: 'asm' }]);
    expect(committedText.programs._MtMoonJessieJamesText1).toEqual([{ op: 'text', text: 'Stop right there!' }]);
    expect(committedText.programs._MtMoonJessieJamesText4).toEqual([{ op: 'text', text: 'TEAM ROCKET, blast\noff at the speed\nof light!' }]);
  });
});

describe('B1 checkpoint-06a: the Rocket trainer behind trainer number $2a (committed data)', () => {
  const rocket = committedTrainers.ROCKET;

  it('keeps Jessie & James at party index 41 (trainer number $2a, one-based), with the pic override from $2a', () => {
    expect(rocket.id).toBe(30);
    expect(rocket.parties).toHaveLength(49);
    expect(rocket.parties[41]).toEqual([{ species: 'EKANS', level: 14 }, { species: 'MEOWTH', level: 14 }, { species: 'KOFFING', level: 14 }]);
    expect(rocket.picOverride).toEqual({ trainerNoAtLeast: 0x2a, pic: 'jessiejames.png' });
  });

  it('keeps Jessie and James hidden at the start of Mt. Moon B2F (map 61, objects 2 and 6, both OFF)', () => {
    const states = (JSON.parse(readFileSync('data/toggleable_objects.json', 'utf8')) as { states: { map: number; object: number; on: boolean }[] }).states;
    // constants/map_constants.asm:103 — MT_MOON_B2F is $3D (61). toggle_object_state MTMOONB2F_JESSIE/JAMES, OFF.
    expect(states.filter(s => s.map === 0x3d && (s.object === 2 || s.object === 6))).toEqual([
      { map: 0x3d, object: 2, on: false }, { map: 0x3d, object: 6, on: false },
    ]);
  });
});

describe.skipIf(!process.env.ROM_PATH)('B1 checkpoint-06a in the cartridge', () => {
  const bytes = process.env.ROM_PATH ? Uint8Array.from(readFileSync(process.env.ROM_PATH)) : new Uint8Array(0);
  const rom = new BinaryReader(bytes.buffer);
  const offset = (bank: number, address: number) => (bank === 0 ? address : bank * 0x4000 + (address & 0x3fff));
  const at = (bank: number, address: number, length: number) => [...bytes.subarray(offset(bank, address), offset(bank, address) + length)];
  const sym = (): string => execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'],
    { encoding: 'utf8', windowsHide: true });

  it('extracts the theme to exactly the committed JSON', () => {
    expect(extractMusic(rom, 'meetjessiejames')).toEqual(committedTheme);
  });

  it('holds the bank-$20 header at 20:41d4, with pointers to Ch1, Ch2 and Ch3', () => {
    // Pret's `channel` macro is `dn (channels-1)<<2, id-1` then `dw address`, so each record is id, pointer-lo, pointer-hi.
    expect(sym()).toContain('20:41d4 Music_MeetJessieJames');
    expect(at(0x20, 0x41d4, 9)).toEqual([0x80, 0x6d, 0x71, 0x01, 0xc8, 0x71, 0x02, 0x2a, 0x72]);
    expect(sym()).toContain('20:716d Music_MeetJessieJames_Ch1');
    expect(sym()).toContain('20:71c8 Music_MeetJessieJames_Ch2');
    expect(sym()).toContain('20:722a Music_MeetJessieJames_Ch3');
  });

  it('matches every channel command for command against refs/pokeyellow/audio/music/meetjessiejames.asm', () => {
    // Parse pret's three channels into the committed command shape. Each committed list is its own channel's
    // block followed by the later blocks, and each sound_loop target is an absolute index into that list.
    const source = readFileSync('../refs/pokeyellow/audio/music/meetjessiejames.asm', 'utf8').replace(/\r/g, '');
    const pitchOf: Record<string, number> = { C_: 0, 'C#': 1, D_: 2, 'D#': 3, E_: 4, F_: 5, 'F#': 6, G_: 7, 'G#': 8, A_: 9, 'A#': 10, B_: 11 };
    const blocks = new Map<number, { cmds: Command[]; labels: Map<string, number> }>();
    let current: { cmds: Command[]; labels: Map<string, number> } | null = null;
    for (const raw of source.split('\n')) {
      const line = raw.split(';')[0].trim();
      if (!line) continue;
      const header = /^Music_MeetJessieJames_Ch(\d)::$/.exec(line);
      if (header) { current = { cmds: [], labels: new Map() }; blocks.set(Number(header[1]), current); continue; }
      if (!current) continue;
      const label = /^(\.\w+):$/.exec(line);
      if (label) { current.labels.set(label[1], current.cmds.length); continue; }
      const [op, rest = ''] = line.split(/\s+(.*)/);
      const args = rest.split(',').map(s => s.trim()).filter(Boolean);
      const n = (i: number) => Number(args[i]);
      const cmds = current.cmds;
      switch (op) {
        case 'tempo': cmds.push({ cmd: 'tempo', value: n(0) }); break;
        case 'volume': cmds.push({ cmd: 'volume', left: n(0), right: n(1) }); break;
        case 'duty_cycle': cmds.push({ cmd: 'duty_cycle', value: n(0) }); break;
        case 'vibrato': cmds.push({ cmd: 'vibrato', delay: n(0), depth: n(1), rate: n(2) }); break;
        case 'note_type': cmds.push({ cmd: 'note_type', speed: n(0), volume: n(1), fade: n(2) }); break;
        case 'octave': cmds.push({ cmd: 'octave', value: n(0) }); break;
        case 'note': cmds.push({ cmd: 'note', pitch: pitchOf[args[0]], length: n(1) }); break;
        case 'rest': cmds.push({ cmd: 'rest', length: n(0) }); break;
        case 'sound_loop': cmds.push({ cmd: 'sound_loop', count: n(0), label: args[1] }); break;
        default: throw new Error(`unhandled pret command: ${line}`);
      }
    }
    expect([...blocks.keys()]).toEqual([1, 2, 3]);
    const list = (order: number[]): Command[] => {
      const out: Command[] = [];
      let start = 0;
      for (const id of order) {
        const block = blocks.get(id)!;
        for (const c of block.cmds) {
          out.push(c.cmd === 'sound_loop' ? { cmd: 'sound_loop', count: c.count, target: start + block.labels.get(c.label as string)! } : c);
        }
        start += block.cmds.length;
      }
      return out;
    };
    const expected: Record<number, Command[]> = { 1: list([1, 2, 3]), 2: list([2, 3]), 3: list([3]) };
    for (const id of [1, 2, 3]) {
      const committed = committedTheme.channels.find(c => c.id === id)!.commands.slice();
      while (committed.length && committed[committed.length - 1].cmd === 'sound_ret') committed.pop();
      expect(committed, `channel ${id}`).toEqual(expected[id]);
    }
  });

  it('pins the end-battle root and child to the sym file, the symbol table and the ROM bytes', () => {
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['MtMoonB2FJessieJamesEndBattleText', 0x12, 0x6009, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['_MtMoonJessieJamesText3', 0x26, 0x4aa4, false]);
    expect(sym()).toContain('12:6009 MtMoonB2FJessieJamesEndBattleText');
    expect(sym()).toContain('26:4aa4 _MtMoonJessieJamesText3');
    // Root: text_far to 26:4aa4, then text_end ($50). Child: TX_START, "A", <LINE>, "brat beat us?", <PROMPT>.
    expect(at(0x12, 0x6009, 5)).toEqual([0x17, 0xa4, 0x4a, 0x26, 0x50]);
    expect(at(0x26, 0x4aa4, 19)).toEqual([0x00, 0x80, 0x4f, 0xa1, 0xb1, 0xa0, 0xb3, 0x7f, 0xa1, 0xa4, 0xa0, 0xb3, 0x7f, 0xb4, 0xb2, 0xe6, 0x58, 0x00, 0x93]);
    const fresh = extractTextPrograms(rom);
    expect(fresh.programs.MtMoonB2FJessieJamesEndBattleText).toEqual(committedText.programs.MtMoonB2FJessieJamesEndBattleText);
    expect(fresh.programs._MtMoonJessieJamesText3).toEqual(committedText.programs._MtMoonJessieJamesText3);
  });

  it('pins Texts 12-14 at their ROM far pointers, with each child ended by the terminator pret gives it', () => {
    const terminator = (address: number) => {
      for (let i = 1; i < 200; i++) {
        const byte = bytes[offset(0x26, address) + i];
        if (byte === 0x50 || byte === 0x57 || byte === 0x58) return byte;
      }
      return -1;
    };
    // Text12 -> _MtMoonJessieJamesText1 (4a4d), then text_asm ($08) at +4.
    expect(at(0x12, 0x5fde, 5)).toEqual([0x17, 0x4d, 0x4a, 0x26, 0x08]);
    expect(terminator(0x4a4d)).toBe(0x50);
    // Text13 -> _MtMoonJessieJamesText2 (4a61), then text_end ($50).
    expect(at(0x12, 0x6004, 5)).toEqual([0x17, 0x61, 0x4a, 0x26, 0x50]);
    expect(terminator(0x4a61)).toBe(0x57);
    // Text14 -> _MtMoonJessieJamesText4 (4ab5), then text_asm ($08).
    expect(at(0x12, 0x600e, 5)).toEqual([0x17, 0xb5, 0x4a, 0x26, 0x08]);
    expect(terminator(0x4ab5)).toBe(0x50);
    const fresh = extractTextPrograms(rom).programs;
    for (const name of ['MtMoonB2FText12', 'MtMoonB2FText13', 'MtMoonB2FText14', '_MtMoonJessieJamesText1', '_MtMoonJessieJamesText2', '_MtMoonJessieJamesText4']) {
      expect(fresh[name], name).toEqual(committedText.programs[name]);
    }
  });

  it('pins trainer number $2a: the pic branch in IsFightingJessieJames and the ROCKET party at index 41', () => {
    // 00:359e: ld a,[wTrainerClass]; cp ROCKET ($1e); ret nz; ld a,[wTrainerNo]; cp $2a; ret c.
    expect(at(0, 0x359e, 12)).toEqual([0xfa, 0x30, 0xd0, 0xfe, 0x1e, 0xc0, 0xfa, 0x5c, 0xd0, 0xfe, 0x2a, 0xd8]);
    // TrainerDataPointers entry 29 (class ROCKET is $1e, one-based) points at RocketData (0e:631b).
    const tableAt = offset(0x0e, 0x5dd1) + 2 * 29;
    expect(bytes[tableAt] | (bytes[tableAt + 1] << 8)).toBe(0x631b);
    // Walk RocketData: a party is a level byte, species bytes and a zero. Trainer number $2a is party index 41.
    let p = offset(0x0e, 0x631b);
    for (let party = 0; party < 41; party++) { while (bytes[p] !== 0) p++; p++; }
    const level = bytes[p]; p++;
    const species: number[] = [];
    while (bytes[p] !== 0) species.push(bytes[p++]);
    expect(level).toBe(14);
    expect(species).toEqual([0x6c, 0x4d, 0x37]); // EKANS, MEOWTH, KOFFING (constants/pokemon_constants.asm)
  });
});
