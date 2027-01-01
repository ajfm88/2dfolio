import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }));
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { MANSION_DOORS, pokemonMansionDoorCallback } from './pokemon_mansion';
import { MANSION_SWITCHES } from '../story/pokemon_mansion';
import type { OverworldDeps, OverworldState } from './overworld_controller';

// H2 checkpoint-03a: the four Pokémon Mansion floors. Every expectation is read from refs/pokeyellow (the ASM), not typed in.
const REFS = resolve(__dirname, '../../../refs/pokeyellow');
const FLOORS = ['PokemonMansion1F', 'PokemonMansion2F', 'PokemonMansion3F', 'PokemonMansionB1F'] as const;
type Floor = (typeof FLOORS)[number];
/** Each floor's ASM names: the file stem, the door routine's prefix and the map constant. */
const ASM_FLOOR: Record<Floor, { file: string; prefix: string; constant: string; hidden: string }> = {
  PokemonMansion1F: { file: 'PokemonMansion1F', prefix: 'Mansion1', constant: 'POKEMON_MANSION_1F', hidden: 'Mansion1Script_Switches' },
  PokemonMansion2F: { file: 'PokemonMansion2F', prefix: 'Mansion2', constant: 'POKEMON_MANSION_2F', hidden: 'Mansion2Script_Switches' },
  PokemonMansion3F: { file: 'PokemonMansion3F', prefix: 'Mansion3', constant: 'POKEMON_MANSION_3F', hidden: 'Mansion3Script_Switches' },
  PokemonMansionB1F: { file: 'PokemonMansionB1F', prefix: 'MansionB1F', constant: 'POKEMON_MANSION_B1F', hidden: 'Mansion4Script_Switches' },
};
const MAP_CONSTANTS: Record<string, string> = {
  POKEMON_MANSION_1F: 'PokemonMansion1F', POKEMON_MANSION_2F: 'PokemonMansion2F',
  POKEMON_MANSION_3F: 'PokemonMansion3F', POKEMON_MANSION_B1F: 'PokemonMansionB1F', CINNABAR_ISLAND: 'CinnabarIsland',
};

interface Npc {
  id: string; textId?: number; objectId?: number; x: number; y: number; sprite: string; movement: string; direction?: string; walkDir?: string;
  item?: string; trainerClass?: string; trainerParty?: number; sightRange?: number; object?: boolean;
}
interface FloorJson {
  name: string; width: number; height: number; tileset: string; connections: unknown[]; blocks: number[]; signs: unknown[];
  warps: { x: number; y: number; destMap: string; destWarpId: number }[];
  npcs: Npc[];
  hiddenEvents?: { x: number; y: number; item?: string; flag?: string; scriptId?: string; facing?: string }[];
}
interface Write { x: number; y: number; block: number }

const asm = (path: string): string[] => readFileSync(resolve(REFS, path), 'utf8').split(/\r?\n/);
const floor = (name: string): FloorJson => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as FloorJson;

/** The `object_event` lines in object order: objectId is the index + 1. */
function asmObjects(name: Floor): { x: number; y: number; sprite: string; movement: string; direction: string; text: number; extra: string[] }[] {
  const texts = asm(`scripts/${ASM_FLOOR[name].file}.asm`).flatMap(line => line.match(/^\tdw_const \w+,\s*(TEXT_\w+)/)?.[1] ?? []);
  return asm(`data/maps/objects/${ASM_FLOOR[name].file}.asm`).flatMap(line => {
    const m = line.match(/^\tobject_event\s+(\d+),\s*(\d+),\s*(SPRITE_\w+),\s*(\w+),\s*(\w+),\s*(TEXT_\w+)(.*)$/);
    return m ? [{ x: Number(m[1]), y: Number(m[2]), sprite: m[3], movement: m[4], direction: m[5], text: texts.indexOf(m[6]) + 1,
      extra: m[7].split(',').map(part => part.trim()).filter(Boolean) }] : [];
  });
}
/** The `warp_event` lines, with the ASM's 1-based destination turned 0-based and LAST_MAP read as the island (resolveLastMap). */
function asmWarps(name: Floor): { x: number; y: number; destMap: string; destWarpId: number }[] {
  return asm(`data/maps/objects/${ASM_FLOOR[name].file}.asm`).flatMap(line => {
    const m = line.match(/^\twarp_event\s+(\d+),\s*(\d+),\s*(\w+),\s*(\d+)$/);
    return m ? [{ x: Number(m[1]), y: Number(m[2]), destMap: m[3] === 'LAST_MAP' ? 'CinnabarIsland' : MAP_CONSTANTS[m[3]],
      destWarpId: Number(m[4]) - 1 }] : [];
  });
}
/** An item constant as the port names it: a TM_NAME is TMnn, the position of its `add_tm NAME` line (TM_BLIZZARD is TM14). */
function asmItem(name: string): string {
  if (!name.startsWith('TM_')) return name;
  const tms = asm('constants/item_constants.asm').flatMap(line => {
    const m = line.match(/^\tadd_tm (\w+)/);
    return m ? [m[1]] : [];
  });
  return `TM${String(tms.indexOf(name.slice(3)) + 1).padStart(2, '0')}`;
}
/** The `hidden_event` rows of the floor's `hidden_events_for`, in table order. */
function asmHidden(name: Floor): { x: number; y: number; routine: string; arg: string }[] {
  const lines = asm('data/events/hidden_events.asm');
  const start = lines.indexOf(`\thidden_events_for ${ASM_FLOOR[name].constant}`);
  const end = lines.indexOf('\tdb -1 ; end', start);
  return lines.slice(start + 1, end).flatMap(line => {
    const m = line.match(/^\thidden_event\s+(\d+),\s*(\d+),\s*(\w+),\s*(\w+)$/);
    return m ? [{ x: Number(m[1]), y: Number(m[2]), routine: m[3], arg: m[4] }] : [];
  });
}
/** The `trainer` headers' sight ranges, in header order (the scientist and super nerd are the trainers, in NPC order). */
function asmSights(name: Floor): number[] {
  return asm(`scripts/${ASM_FLOOR[name].file}.asm`).flatMap(line => {
    const m = line.match(/^\ttrainer \w+, (\d+),/);
    return m ? [Number(m[1])] : [];
  });
}
/** The block a door routine loads: its first `ld a, $xx` after the label. */
function blockOf(lines: string[], label: string): number {
  const at = lines.indexOf(`${label}:`);
  if (at < 0) throw new Error(`no ${label}`);
  for (const line of lines.slice(at + 1, at + 4)) {
    const m = line.match(/^\tld a, \$([0-9a-f]+)$/);
    if (m) return parseInt(m[1], 16);
  }
  throw new Error(`${label} loads no block`);
}
/** The door check's writes in ASM order: the switch-off branch, then `.switchTurnedOn`. `lb bc, Y, X` is ReplaceTileBlock's (x, y). */
function asmDoorWrites(name: Floor): { off: Write[]; on: Write[] } {
  const lines = asm(`scripts/${ASM_FLOOR[name].file}.asm`);
  const start = lines.indexOf(`${ASM_FLOOR[name].prefix}CheckReplaceSwitchDoorBlocks:`);
  const end = lines.findIndex((line, i) => i > start && /^[A-Za-z]\w*:/.test(line));
  const branch = lines.findIndex((line, i) => i > start && i < end && line === '.switchTurnedOn');
  const writes = (from: number, to: number): Write[] => {
    const out: Write[] = [];
    let at: [number, number] | null = null;
    let loaded: number | null = null;
    for (const line of lines.slice(from, to)) {
      const ld = line.match(/^\tld a, \$([0-9a-f]+)$/);
      if (ld) { loaded = parseInt(ld[1], 16); continue; }
      const lb = line.match(/^\tlb bc, (\d+), (\d+)$/);
      if (lb) { at = [Number(lb[2]), Number(lb[1])]; continue; }
      const call = line.match(/^\t(?:call|jp) (\w+)$/);
      // 2F, 3F and B1F load the block in the routine and share Mansion2ReplaceBlock; 1F's helpers load their own.
      if (call && at) { out.push({ x: at[0], y: at[1], block: loaded ?? blockOf(lines, call[1]) }); at = null; loaded = null; }
    }
    return out;
  };
  return { off: writes(start + 1, branch), on: writes(branch + 1, end) };
}

it.skipIf(!existsSync(REFS))('every floor is the ASM map: size, tileset, music, palette, no connections or signs', () => {
  for (const name of FLOORS) {
    const json = floor(name);
    const header = asm(`data/maps/headers/${ASM_FLOOR[name].file}.asm`).find(line => line.includes('map_header'));
    expect(header, name).toMatch(new RegExp(`map_header\\s+${name},\\s*${ASM_FLOOR[name].constant},\\s*FACILITY`));
    expect([json.name, json.tileset, json.connections, json.signs], name).toEqual([name, 'FACILITY', [], []]);
    expect([json.width, json.height], name).toEqual(name === 'PokemonMansion3F' ? [15, 9] : [15, 14]);
    expect(statSync(resolve(REFS, `maps/${ASM_FLOOR[name].file}.blk`)).size, name).toBe(json.width * json.height);
    expect(json.blocks, name).toHaveLength(json.width * json.height);
    expect([getMapMusic(name), getMapPalette(name)], name).toEqual(['cinnabarmansion', 'CINNABAR']);
  }
});

it.skipIf(!existsSync(REFS)).each(FLOORS)('%s: warps are the ASM warp_event rows, in order', name => {
  expect(floor(name).warps, name).toEqual(asmWarps(name));
});

it.skipIf(!existsSync(REFS)).each(FLOORS)('%s: objects are the ASM object_event rows, with their items, trainers and diaries', name => {
  const objects = asmObjects(name);
  const npcs = floor(name).npcs;
  // An id is its object's constant without the floor: POKEMONMANSION2F_DIARY1 is diary1.
  const prefix = `\tconst_export ${ASM_FLOOR[name].file.toUpperCase()}_`;
  expect(npcs.map(npc => npc.id), name).toEqual(asm(`data/maps/objects/${ASM_FLOOR[name].file}.asm`)
    .filter(line => line.startsWith(prefix)).map(line => line.slice(prefix.length).trim().toLowerCase()));
  expect(npcs.map(npc => [npc.objectId, npc.textId, npc.x, npc.y, npc.sprite]), name)
    .toEqual(objects.map((object, index) => [index + 1, object.text, object.x, object.y, object.sprite.replace('SPRITE_', '').toLowerCase()]));
  objects.forEach((object, index) => {
    const npc = npcs[index];
    // A walker keeps its LEFT_RIGHT or UP_DOWN as walkDir; a stayer keeps its facing as direction.
    const facing = object.direction === 'NONE' ? null : object.direction.toLowerCase();
    expect([npc.movement, npc.walkDir ?? null, npc.direction ?? null], `${name} ${npc.id}`)
      .toEqual(object.movement === 'WALK' ? ['walk', facing, null] : ['stay', null, facing]);
    expect(npc.object === true, `${name} ${npc.id}`).toBe(object.sprite === 'SPRITE_POKEDEX');
    if (object.extra[0]?.startsWith('OPP_')) {
      expect([npc.trainerClass, npc.trainerParty], npc.id).toEqual([object.extra[0].slice(4), Number(object.extra[1]) - 1]);
    } else if (object.extra[0]) {
      expect(npc.item, npc.id).toBe(asmItem(object.extra[0]));
    }
  });
  const trainers = npcs.filter(npc => npc.trainerClass);
  expect(trainers.map(npc => npc.sightRange), name).toEqual(asmSights(name));
});

it.skipIf(!existsSync(REFS)).each(FLOORS)('%s: hidden events are the ASM rows, the switches facing up', name => {
  // A switch's scriptId is its floor's name: scripts/PokemonMansion1F.asm is MANSION_1F_SWITCH, PokemonMansionB1F is MANSION_B1F_SWITCH.
  const expected = asmHidden(name).map(row => row.routine === 'HiddenItems'
    ? { x: row.x, y: row.y, item: row.arg, flag: `HIDDEN_ITEM_${ASM_FLOOR[name].constant}_${row.arg}` }
    : { x: row.x, y: row.y, scriptId: `MANSION_${ASM_FLOOR[name].file.slice('PokemonMansion'.length)}_SWITCH`, facing: 'up' });
  expect(floor(name).hiddenEvents ?? [], name).toEqual(expected);
});

it.skipIf(!existsSync(REFS)).each(FLOORS)('%s: the door table is the ASM door check, block for block, switch off and on', name => {
  const { off, on } = asmDoorWrites(name);
  expect(off.map(write => [write.x, write.y]), name).toEqual(on.map(write => [write.x, write.y]));
  expect(MANSION_DOORS[name].map(door => ({ x: door.x, y: door.y, off: door.off, on: door.on })), name)
    .toEqual(off.map((write, i) => ({ x: write.x, y: write.y, off: write.block, on: on[i].block })));
});

it.each(FLOORS)('%s: every door block in the committed file is open (0x0e), so the first pass must write them', name => {
  const json = floor(name);
  for (const door of MANSION_DOORS[name]) {
    expect(json.blocks[door.y * json.width + door.x], `${name} (${door.x},${door.y})`).toBe(0x0e);
  }
});

// H2 checkpoint-03a: each switch's text ID and program names, read from the ASM (the dw_const rows of each floor's text table).
const SWITCH_SCRIPT: Record<Floor, string> = {
  PokemonMansion1F: 'MANSION_1F_SWITCH', PokemonMansion2F: 'MANSION_2F_SWITCH', PokemonMansion3F: 'MANSION_3F_SWITCH', PokemonMansionB1F: 'MANSION_B1F_SWITCH',
};
/** The floor's switch row in def_text_pointers: its dw_const rows in order, numbered from 1 (macros/scripts/maps.asm: const_def 1). */
function switchRow(floor: Floor): { program: string; constant: string; index: number } {
  const lines = readFileSync(resolve(REFS, 'scripts', `${ASM_FLOOR[floor].file}.asm`), 'utf8').split('\n');
  const start = lines.findIndex(line => /^\s*def_text_pointers\b/.test(line));
  const rows: { program: string; constant: string }[] = [];
  for (let i = start + 1; i < lines.length && /^\s*dw_const\b/.test(lines[i]!); i++) {
    const [program, constant] = lines[i]!.split(';')[0]!.replace(/^\s*dw_const\s+/, '').split(',').map(part => part.trim());
    rows.push({ program: program!, constant: constant! });
  }
  const switches = rows.map((row, index) => ({ ...row, index: index + 1 })).filter(row => /_SWITCH$/.test(row.constant));
  expect(switches, `${floor}: its switch row`).toHaveLength(1);
  return switches[0]!;
}

it.skipIf(!existsSync(REFS))('each switch\'s text ID is its place in its floor\'s text table, counted from 1', () => {
  for (const floor of FLOORS) expect([floor, MANSION_SWITCHES.get(SWITCH_SCRIPT[floor])?.textId], floor).toEqual([floor, switchRow(floor).index]);
});

it.skipIf(!existsSync(REFS))('each switch names the program its ASM row gives: 3F and B1F print the 2F text, and each refusal has its own name', () => {
  for (const floor of FLOORS) {
    const sw = MANSION_SWITCHES.get(SWITCH_SCRIPT[floor])!;
    const program = switchRow(floor).program;
    const refusal = floor === 'PokemonMansion1F' ? '.NotPressedText' : '.NotPressed';
    expect([floor, sw.text, sw.pressed, sw.notPressed], floor).toEqual([floor, `${program}.Text`, `${program}.PressedText`, `${program}${refusal}`]);
  }
});

it('a lost battle writes the queued doors silently and returns no action (§14.4: the blackout has no redraw)', () => {
  const replaceBlock = vi.fn();
  const deps = { currentMapName: 'PokemonMansion1F', player: { mapStepX: 5, mapStepY: 27 }, gameMap: { width: 30, replaceBlock } } as unknown as OverworldDeps;
  const ow = { curMapLoaded1: false, mansionDoorWrites: MANSION_DOORS.PokemonMansion1F.map(door => ({ x: door.x, y: door.y, block: door.off })) } as unknown as OverworldState;
  const queued = ow.mansionDoorWrites.map(write => [write.x, write.y, write.block]);
  expect(pokemonMansionDoorCallback(deps, ow, true)).toBeNull();
  expect(replaceBlock.mock.calls, 'the queue, written in order, with no redraw').toEqual(queued);
  expect(ow.mansionDoorWrites).toEqual([]);
});
