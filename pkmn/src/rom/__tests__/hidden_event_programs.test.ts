// A5b7g2 CP1 (notes/54-a5b7g-plan.md §5.2): each hidden event's predef program, derived
// independently from refs/pokeyellow's hidden-event table and routines, against the committed
// maps and text_programs.json. No ROM needed; returns early without the refs clone (as A1a/A5b1).
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { TextProgramsFile } from '../extractors/text_programs';

const REFS = resolve(__dirname, '../../../../refs/pokeyellow');
const DATA = resolve(__dirname, '../../../data');
const programs = (JSON.parse(readFileSync(resolve(DATA, 'text_programs.json'), 'utf8')) as TextProgramsFile).programs;
/** The committed map fields this test reads (the extractor's MapHiddenEvent adds `program`). */
const maps: { name: string; hiddenEvents?: { x: number; y: number; program?: string; scriptId?: string }[] }[] =
  readdirSync(resolve(DATA, 'maps')).filter(n => n.endsWith('.json'))
    .map(n => JSON.parse(readFileSync(resolve(DATA, 'maps', n), 'utf8')));
const refs = (path: string): string => readFileSync(resolve(REFS, path), 'utf8');
/** RedsHouse2F → REDS_HOUSE_2F */
const mapConstant = (name: string): string => name.replace(/([a-z])([A-Z0-9])/g, '$1_$2').toUpperCase();

/** A routine's body in engine/events/hidden_events/, up to the next blank line. */
function routine(label: string): string {
  const dir = resolve(REFS, 'engine/events/hidden_events');
  for (const file of readdirSync(dir)) {
    const lines = readFileSync(resolve(dir, file), 'utf8').split(/\r?\n/);
    const start = lines.findIndex(l => l === `${label}:` || l === `${label}::`);
    if (start < 0) continue;
    const end = lines.findIndex((l, i) => i > start && l.trim() === '');
    return lines.slice(start, end < 0 ? undefined : end).join('\n');
  }
  throw new Error(`routine ${label} not found`);
}

/** The predef a plain routine prints, or a marker for the routines that aren't plain prints. */
function predefOf(label: string, map: string): string | null {
  if (label === 'PrintBenchGuyText') {
    const row = refs('data/events/bench_guys.asm').split(/\r?\n/)
      .map(l => l.match(/bench_guy_text\s+(\w+),\s*\w+,\s*(\w+)/)).find(m => m?.[1] === map);
    return row ? row[2] : null;
  }
  const body = routine(label);
  const jumps = [...body.matchAll(/\btx_pre(?:_jump)?\s+(\w+)/g)].map(m => m[1]);
  // tx_pre_id branches (DisplayOakLabRightPoster) aren't one program: CP2 dispatches a handler.
  if (/\btx_pre_id\b/.test(body)) return null;
  return jumps.length === 1 ? jumps[0] : null;
}

describe('hidden-event predef programs (A5b7g2 CP1)', () => {
  it('every current map hidden event that prints one predef carries that program', () => {
    if (!existsSync(REFS)) return;
    const table = refs('data/events/hidden_events.asm').split(/\r?\n/);
    let checked = 0;
    for (const map of maps) {
      const constant = mapConstant(map.name);
      const start = table.findIndex(l => l.trim() === `hidden_events_for ${constant}`);
      if (start < 0) continue;
      for (let i = start + 1; !table[i].includes('db -1'); i++) {
        const m = table[i].match(/hidden_event\s+(\d+),\s*(\d+),\s*(\w+)/);
        if (!m) continue;
        const [x, y, label] = [Number(m[1]), Number(m[2]), m[3]];
        if (['HiddenItems', 'OpenRedsPC', 'OpenPokemonCenterPC'].includes(label)) continue;
        const scriptId = label === 'HiddenCoins' ? 'HIDDEN_COINS' :
          label === 'StartSlotMachine' ? 'START_SLOT_MACHINE' : undefined;
        const event = map.hiddenEvents?.find(e => e.x === x && e.y === y && (!scriptId || e.scriptId === scriptId));
        expect(event, `${map.name} (${x},${y}) ${label}`).toBeDefined();
        if (label === 'HiddenCoins' || label === 'StartSlotMachine') {
          // D4 checkpoint-01 dispatches these engine routines through the port's hidden-event scripts.
          expect(event!.scriptId).toBe(label === 'HiddenCoins' ? 'HIDDEN_COINS' : 'START_SLOT_MACHINE');
          expect(event!.program).toBeUndefined();
          continue;
        }
        if (/^Mansion[1-4]Script_Switches$/.test(label)) {
          // H2 checkpoint-03a: the switch routines are in scripts/PokemonMansion*.asm and print their own texts, not a predef.
          const floorSwitch: Record<string, string> = {
            Mansion1Script_Switches: 'MANSION_1F_SWITCH', Mansion2Script_Switches: 'MANSION_2F_SWITCH',
            Mansion3Script_Switches: 'MANSION_3F_SWITCH', Mansion4Script_Switches: 'MANSION_B1F_SWITCH',
          };
          expect(event!.scriptId, `${map.name} (${x},${y}) ${label}`).toBe(floorSwitch[label]);
          expect(event!.program).toBeUndefined();
          continue;
        }
        if (label === 'PrintCinnabarQuiz') {
          // H2 checkpoint-04: the quiz runs a script (story/cinnabar_gym.ts), not one predef.
          expect(event!.scriptId).toBe('CINNABAR_QUIZ');
          expect(event!.program).toBeUndefined();
          continue;
        }
        const predef = predefOf(label, constant);
        if (label === 'GymStatues') {
          // tx_pre_id branches on the badge: story/pewter_gym.test.ts pins it.
          expect(predef).toBeNull();
          expect(event!.scriptId).toBe(map.name === 'CeruleanGym' ? 'CERULEAN_GYM_STATUES' :
            map.name === 'VermilionGym' ? 'VERMILION_GYM_STATUES' :
              map.name === 'CeladonGym' ? 'CELADON_GYM_STATUES' :
              map.name === 'FuchsiaGym' ? 'FUCHSIA_GYM_STATUES' :
                map.name === 'SaffronGym' ? 'SAFFRON_GYM_STATUES' :
                  map.name === 'CinnabarGym' ? 'CINNABAR_GYM_STATUES' :
                    map.name === 'ViridianGym' ? 'VIRIDIAN_GYM_STATUES' : 'PEWTER_GYM_STATUES');
          continue;
        }
        if (label === 'AerodactylFossil' || label === 'KabutopsFossil') {
          // The pop-up comes first, so a script runs the predef (story/museum_fossils.test.ts pins it).
          expect(predef).toBe(`${label.replace('Fossil', '')}FossilText`);
          expect(event!.scriptId).toBe(label === 'AerodactylFossil' ? 'AERODACTYL_FOSSIL' : 'KABUTOPS_FOSSIL');
          continue;
        }
        if (label === 'FanClubPicture1' || label === 'FanClubPicture2') {
          // The two picture events display a mon sprite before their predef text.
          expect(predef).toBe(`${label}Text`);
          expect(event!.scriptId).toBe(label === 'FanClubPicture1' ? 'FAN_CLUB_PICTURE_1' : 'FAN_CLUB_PICTURE_2');
          expect(event!.program).toBeUndefined();
          continue;
        }
        if (label === 'DisplayOakLabRightPoster') {
          expect(predef).toBeNull();
          expect(event!.scriptId).toBe('OAKS_LAB_RIGHT_POSTER');
          expect(event!.program).toBeUndefined();
          continue;
        }
        if (map.name === 'SaffronPokecenter' && label === 'PrintBenchGuyText') {
          const benchProgram = 'SaffronCityPokecenterBenchGuyText';
          expect(predef).toBe(benchProgram);
          const body = routine(benchProgram);
          expect(body).toMatch(/\btext_asm\b/);
          expect([...body.matchAll(/ld hl, (\w+)/g)].map(match => match[1])).toEqual([
            'SaffronCityPokecenterBenchGuyText2', 'SaffronCityPokecenterBenchGuyText1',
          ]);
          expect(event!.scriptId).toBe('SAFFRON_POKECENTER_BENCH_GUY');
          expect(event!.program).toBeUndefined();
          continue;
        }
        if (label === 'BillsHousePC') {
          // Three branch targets; checkpoint-06 runs only the monitor result.
          expect(predef).toBeNull();
          expect(event!.scriptId).toBe('BILLS_HOUSE_PC');
          expect(event!.program).toBeUndefined();
          continue;
        }
        if (map.name === 'VermilionGym' && (label === 'PrintTrashText' || label === 'GymTrashScript')) {
          // The plain can and indexed puzzle cans dispatch through the Gym's shared trash script.
          expect(event!.scriptId).toBe(label === 'PrintTrashText' ? 'PRINT_TRASH_TEXT' : 'VERMILION_GYM_TRASH');
          expect(programs.VermilionGymTrashText).toBeDefined();
          continue;
        }
        expect(event!.program, `${map.name} (${x},${y}) ${label}`).toBe(predef);
        checked++;
      }
    }
    expect(checked).toBe(33); // I1 checkpoint-03 adds Indigo Plateau HQ text at two hidden events.
  });

  it('every committed hidden-event program and every bookshelf predef target is extracted', () => {
    for (const map of maps) for (const event of map.hiddenEvents ?? []) {
      if (event.program) expect(programs[event.program], `${map.name}: ${event.program}`).toBeDefined();
    }
    // BookshelfTileIDs' plain predefs, and the PrintText targets of its two text_asm routines.
    for (const label of ['PokemonStuffText', 'ElevatorText', 'PokemonBooksText', 'DiglettSculptureText',
      'IndigoPlateauStatuesText1', 'IndigoPlateauStatuesText2', 'IndigoPlateauStatuesText3',
      'SaveOptionText', 'StrengthsAndWeaknessesText', 'FanClubPicture1Text', 'FanClubPicture2Text']) {
      expect(programs[label], label).toBeDefined();
    }
    if (!existsSync(REFS)) return;
    const shelves = [...refs('data/tilesets/bookshelf_tile_ids.asm').matchAll(/bookshelf_tile\s+\w+,\s*\$\w+,\s*(\w+)/g)]
      .map(m => m[1]);
    for (const label of new Set(shelves)) {
      if (label === 'TownMapText') continue; // A5b6 handler
      const body = routine(label);
      const targets = /text_asm/.test(body) ? [...body.matchAll(/ld hl, (\w+)/g)].map(m => m[1]) : [label];
      for (const target of targets) expect(programs[target], `${label} → ${target}`).toBeDefined();
    }
  });
});
