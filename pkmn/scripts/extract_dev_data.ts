#!/usr/bin/env tsx
import { extractTrades } from '../src/rom/extractors/trades';
// Extract game data from a Pokemon Yellow ROM into data/ for development and testing.
// Usage: npx tsx scripts/extract_dev_data.ts <path-to-rom.gbc>
//
// This reuses the same extractors as the browser ROM extraction system,
// producing identical JSON output for use by the dev server and test suite.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'fs';
import { resolve, dirname } from 'path';
import { createHash } from 'crypto';
import { BinaryReader } from '../src/rom/binary_reader';
import { ROM_SHA1, ROM_SIZE } from '../src/rom/rom_offsets';
import { extractMoves } from '../src/rom/extractors/moves';
import { extractTypeChart } from '../src/rom/extractors/types';
import { extractPokemon } from '../src/rom/extractors/pokemon';
import { extractTrainers } from '../src/rom/extractors/trainers';
import { extractAllWild, WILD_MAP_NAMES } from '../src/rom/extractors/wild';
import { extractAllBlocksets, extractTilesetAnimations } from '../src/rom/extractors/blocksets';
import { extractCollisionTiles } from '../src/rom/extractors/collision';
import { extractPikachuMovement } from '../src/rom/extractors/pikachu_movement';
import { extractPokedex } from '../src/rom/extractors/pokedex';
import { EXTRACTABLE_MAPS, extractAllMaps } from '../src/rom/extractors/maps';
import { extractTownMap } from '../src/rom/extractors/town_map';
import { extractMusic, extractSfx, extractSfxChannelsAt, extractWaveSamples, extractNoiseInstruments } from '../src/rom/extractors/audio';
import { extractPikachuClip, pikachuClipFile, PIKACHU_CLIP_NUMBERS } from '../src/rom/extractors/pikachu_pcm';
import { readMoveNames, readMoveDisplayNames, readItemNames, readItemDisplayNames, readTrainerClassNames, readPokemonInternalNames, readMonsterNames } from '../src/rom/extractors/text';
import { extractGameText } from '../src/rom/extractors/game_text';
import { extractTextPrograms } from '../src/rom/extractors/text_programs';
import { extractMapSpriteSets } from '../src/rom/extractors/map_sprite_sets';
import { extractBattleTransitions } from '../src/rom/extractors/battle_transitions';
import { extractToggleableObjects } from '../src/rom/extractors/toggleable_objects';
import { extractBattleAnimations } from '../src/rom/extractors/battle_animations';
import { extractMoveSounds } from '../src/rom/extractors/move_sounds';
import { extractStatModText } from '../src/rom/extractors/stat_mod_text';
import { extractVitaminStats } from '../src/rom/extractors/vitamin_stats';
import { extractYellowIntro } from '../src/rom/extractors/yellow_intro';
import { extractCries } from '../src/rom/extractors/cries';
import { extractMachines } from '../src/rom/extractors/machines';
import { extractFieldMoves } from '../src/rom/extractors/field_moves';
import { extractFishingData } from '../src/rom/extractors/fishing';
import { extractCutTreeBlocks } from '../src/rom/extractors/cut_tree_blocks';
import { extractGymTrashCans3c } from '../src/rom/extractors/gym_trash_cans';
import { extractItemAttributes } from '../src/rom/extractors/item_attributes';
import { extractFlowerTilePatterns } from '../src/rom/extractors/graphics';
import { extractMachineCompatibility } from '../src/rom/extractors/machine_compatibility';
import { extractPrizeRoom } from '../src/rom/extractors/prize_room';
import { extractSlotMachine } from '../src/rom/extractors/slot_machine';
import { extractSpinnerData } from '../src/rom/extractors/spinners';
import { extractRom } from '../src/rom/index';
import { installNodeImageData } from '../src/rom/node_image_data';
import { writeStatic } from '../src/rom/static_export';

const DATA_DIR = resolve(__dirname, '../data');
const STATIC_DIR = resolve(__dirname, '../static');

// Music and SFX lists (matching src/rom/index.ts)
const MUSIC_TRACKS = [
  'titlescreen', 'yellowintro', 'routes1', 'routes2', 'pallettown',
  'cities1', 'pokecenter', 'gym', 'dungeon2', 'oakslab',
  'wildbattle', 'trainerbattle', 'defeatedwildmon', 'defeatedtrainer',
  'meetprofoak',
  'routes3', 'routes4', 'cities2', 'celadon', 'cinnabar', 'vermilion',
  'lavender', 'ssanne', 'meetrival', 'museumguy', 'safarizone', 'pkmnhealed',
  'indigoplateau', 'gymleaderbattle', 'finalbattle', 'defeatedgymleader',
  'credits', 'halloffame', 'jigglypuffsong', 'bikeriding', 'surfing',
  'gamecorner', 'dungeon1', 'dungeon3', 'cinnabarmansion', 'pokemontower',
  'silphco', 'meeteviltrainer', 'meetfemaletrainer', 'meetmaletrainer',
  'surfingpikachu', 'meetjessiejames',
];

const SFX_NAMES = [
  'press_ab', 'start_menu', 'collision', 'go_inside', 'go_outside',
  'save', 'purchase', 'swap', 'withdraw_deposit', 'cut',
  'denied', 'enter_pc', 'fly', 'get_item1', 'get_item2', 'get_key_item',
  'heal_hp', 'healing_machine', 'intro_hip',
  'intro_lunge', 'intro_whoosh', 'ledge', 'level_up', 'mon_faint',
  'not_very_effective', 'poke_ball', 'poke_ball_shake', 'pokedex_rating',
  'push_boulder', 'switch', 'super_effective', 'tink',
  'turn_off_pc', 'turn_on_pc', '59', 'arrow_tiles',
  'heal_ailment', 'poisoned', 'shrink', 'run', 'faint_fall', 'faint_thud',
  'teleport_exit1', 'teleport_enter1', 'teleport_exit2', 'teleport_enter2',
  'ss_anne_horn', 'trade_machine', 'safari_zone_pa', 'pokeflute',
  // D4 checkpoint-03a: Game Corner slots, Audio 3.
  'slots_stop_wheel', 'slots_reward', 'slots_new_spin',
  'caught_mon', 'dex_page_added',
  'damage', 'trainer_appeared',
  'ball_poof',
  // G2 checkpoint-02: the single channel reached by Sabrina's badge-text sound in battle.
  'ball_poof_noise',
  // A5f checkpoint-01 (note 87): Audio 2 only.
  'ball_toss',
  // Move animations checkpoint-01b: Audio 2 battle sounds, unused until checkpoint-02.
  'peck',
  'battle_09', 'pound', 'battle_0b', 'battle_0c', 'battle_0d', 'battle_0e', 'battle_0f',
  'battle_12', 'battle_13', 'battle_14', 'vine_whip', 'battle_17', 'battle_18', 'battle_19',
  'battle_1b', 'battle_1c', 'doubleslap', 'battle_1e', 'horn_drill', 'battle_20', 'battle_21',
  'battle_22', 'battle_23', 'battle_24', 'battle_25', 'battle_26', 'battle_27', 'battle_28',
  'battle_29', 'battle_2a', 'battle_2b', 'battle_2c', 'psybeam', 'battle_2e', 'battle_2f',
  'psychic_m', 'battle_31', 'battle_32', 'battle_33', 'battle_34', 'battle_35', 'battle_36',
  // V5g1 checkpoint-01 (note 101): Audio 3's differing copies.
  'turn_on_pc_3', 'enter_pc_3', 'save_3', 'switch_3', 'go_inside_3',
  // Opening checkpoint-01 (note 110): Audio 3 only. intro_whoosh was already listed above.
  'intro_crash', 'shooting_star',
  // Cries checkpoint-01 (note 140): bank $02. Unused until checkpoint-02.
  'cry00', 'cry01', 'cry02', 'cry03', 'cry04', 'cry05', 'cry06', 'cry07',
  'cry08', 'cry09', 'cry0a', 'cry0b', 'cry0c', 'cry0d', 'cry0e', 'cry0f',
  'cry10', 'cry11', 'cry12', 'cry13', 'cry14', 'cry15', 'cry16', 'cry17',
  'cry18', 'cry19', 'cry1a', 'cry1b', 'cry1c', 'cry1d', 'cry1e', 'cry1f',
  'cry20', 'cry21', 'cry22', 'cry23', 'cry24', 'cry25',
];

function writeJson(relPath: string, data: unknown): void {
  const fullPath = resolve(DATA_DIR, relPath);
  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, JSON.stringify(data, null, 2) + '\n');
}

// ── Main ──

const romPath = process.argv[2];
if (!romPath) {
  console.error('Usage: npx tsx scripts/extract_dev_data.ts <path-to-rom.gbc>');
  process.exit(1);
}

console.log(`Reading ROM: ${romPath}`);
const buffer = readFileSync(romPath);

if (buffer.byteLength !== ROM_SIZE) {
  console.error(`Wrong file size: expected ${ROM_SIZE} bytes, got ${buffer.byteLength}`);
  process.exit(1);
}

const hash = createHash('sha1').update(buffer).digest('hex');
if (hash !== ROM_SHA1) {
  console.error(`SHA1 mismatch: expected ${ROM_SHA1}, got ${hash}`);
  process.exit(1);
}

console.log('ROM validated. Extracting data...\n');

const romBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
const rom = new BinaryReader(romBuffer);

// Build name lookup tables
const moveNames = readMoveNames(rom);
const itemNames = readItemNames(rom);
const trainerClassNames = readTrainerClassNames(rom);
const pokemonInternalNames = readPokemonInternalNames(rom);

// Create output directory
mkdirSync(DATA_DIR, { recursive: true });

// Extract all JSON data (mirrors src/rom/index.ts lines 95-167)
let count = 0;

writeJson('trades.json', extractTrades(rom)); count++;
writeJson('item_names.json', readItemDisplayNames(rom)); count++;
writeJson('machine_data.json', extractMachines(rom)); count++;
writeJson('field_moves.json', extractFieldMoves(rom)); count++;
writeJson('fishing.json', extractFishingData(rom, pokemonInternalNames)); count++;
writeJson('cut_tree_blocks.json', extractCutTreeBlocks(rom)); count++;
writeJson('gym_trash_cans.json', extractGymTrashCans3c(rom)); count++;
writeJson('item_attributes.json', extractItemAttributes(rom)); count++;
writeJson('tileset_animations.json', extractTilesetAnimations(rom)); count++;
writeJson('flower_tiles.json', extractFlowerTilePatterns(rom)); count++;
writeJson('machine_compatibility.json', extractMachineCompatibility(rom)); count++;
writeJson('prize_room.json', extractPrizeRoom(rom)); count++;
writeJson('slot_machine.json', extractSlotMachine(rom)); count++;
writeJson('spinner_arrows.json', extractSpinnerData(rom)); count++;
writeJson('move_names.json', readMoveDisplayNames(rom)); count++;
writeJson('monster_names.json', readMonsterNames(rom)); count++;
writeJson('game_text.json', extractGameText(rom)); count++;
writeJson('text_programs.json', extractTextPrograms(rom)); count++;
writeJson('map_sprite_sets.json', extractMapSpriteSets(rom)); count++;
writeJson('battle_transitions.json', extractBattleTransitions(rom)); count++;
writeJson('toggleable_objects.json', extractToggleableObjects(rom)); count++;
writeJson('battle_animations.json', extractBattleAnimations(rom)); count++;
// Move animations checkpoint-01b: the raw 166-row table; nothing plays it yet.
writeJson('move_sounds.json', extractMoveSounds(rom)); count++;
// extractRom() emits the same table. This write is what data/ holds; writeStatic mirrors it.
writeJson('stat_mod_text.json', extractStatModText(rom)); count++;
writeJson('vitamin_stats.json', extractVitaminStats(rom)); count++;
writeJson('yellow_intro.json', extractYellowIntro(rom)); count++;
writeJson('pokemon.json', extractPokemon(rom, moveNames, itemNames)); count++;
// Cries checkpoint-01 (note 140): CryData. pokemon.json stays as it is.
writeJson('cries.json', extractCries(rom)); count++;
writeJson('moves.json', extractMoves(rom, moveNames)); count++;
writeJson('type_chart.json', extractTypeChart(rom)); count++;
writeJson('trainers.json', extractTrainers(rom, pokemonInternalNames, moveNames, trainerClassNames)); count++;

const wildData = extractAllWild(rom, pokemonInternalNames);
for (const [mapName, encounters] of Object.entries(wildData)) {
  writeJson(`wild/${mapName}.json`, encounters); count++;
}

const blocksets = extractAllBlocksets(rom);
for (const [name, blocks] of Object.entries(blocksets)) {
  writeJson(`blockset_${name}.json`, blocks); count++;
}

writeJson('collision_tiles.json', extractCollisionTiles(rom)); count++;
writeJson('pikachu_movement.json', extractPikachuMovement(rom)); count++;
writeJson('town_map.json', extractTownMap(rom, {
  ...EXTRACTABLE_MAPS,
  ...Object.fromEntries(Object.entries(WILD_MAP_NAMES).map(([id, name]) => [name, Number(id)])),
})); count++;
writeJson('pokedex.json', extractPokedex(rom, pokemonInternalNames)); count++;

const maps = extractAllMaps(rom, itemNames, trainerClassNames);
for (const [mapName, mapData] of Object.entries(maps)) {
  writeJson(`maps/${mapName}.json`, mapData); count++;
}

writeJson('audio/wave_samples.json', extractWaveSamples(rom)); count++;
writeJson('audio/noise_instruments.json', extractNoiseInstruments(rom)); count++;
// Pikachu's voice clips (opening checkpoint-03): one list, shared with src/rom/index.ts.
for (const number of PIKACHU_CLIP_NUMBERS) { writeJson(pikachuClipFile(number), extractPikachuClip(rom, number)); count++; }

for (const track of MUSIC_TRACKS) {
  const musicData = extractMusic(rom, track);
  if (musicData) {
    writeJson(`audio/music/${track}.json`, musicData); count++;
  }
}

const sfxSet = new Set(SFX_NAMES);
for (const sfxName of sfxSet) {
  const sfxData = extractSfx(rom, sfxName);
  if (sfxData) {
    writeJson(`audio/sfx/${sfxName}.json`, sfxData); count++;
  }
}

// audio/poke_flute.asm: CH5 falls through into CH6; no synthetic SFX header.
writeJson('audio/sfx/pokeflute_in_battle.json', extractSfxChannelsAt(rom, 0x08, [
  { id: 5, addr: 0x59eb }, { id: 6, addr: 0x59ee }, { id: 7, addr: 0x444b },
])); count++;

// Keep data/ in sync when an extracted SFX is removed from SFX_NAMES.
const sfxDir = resolve(DATA_DIR, 'audio/sfx');
const generatedSfxFiles = new Set([...SFX_NAMES, 'pokeflute_in_battle'].map(name => `${name}.json`));
for (const filename of readdirSync(sfxDir)) {
  if (filename.endsWith('.json') && !generatedSfxFiles.has(filename)) rmSync(resolve(sfxDir, filename));
}

console.log(`Done! Extracted ${count} files to data/`);

// ── static/: what the browser loads (Vite publicDir) ──
// Graphics come from the browser's own extractRom(), so the PNGs are exactly the
// ImageData the in-browser ROM path used to inject. JSON is mirrored from data/.

async function exportStatic(): Promise<void> {
  installNodeImageData();
  const extracted = await extractRom(romBuffer);
  const counts = writeStatic(extracted, DATA_DIR, STATIC_DIR);
  console.log(
    `Done! Wrote static/: ${counts.images} PNGs, ${counts.binaries} tilemaps, ` +
    `${counts.json} JSON (mirrored from data/)`,
  );
}

exportStatic().catch((err) => {
  console.error('static/ export failed:', err);
  process.exit(1);
});
