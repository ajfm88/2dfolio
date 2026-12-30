import { extractTrades } from './extractors/trades';
// ROM extraction public API
// Orchestrates all extractors and provides the extracted data

import { BinaryReader, sha1 } from './binary_reader';
import { ROM_SHA1, ROM_SIZE } from './rom_offsets';
import { extractMoves } from './extractors/moves';
import { extractTypeChart } from './extractors/types';
import { extractPokemon } from './extractors/pokemon';
import { extractTrainers } from './extractors/trainers';
import { extractAllWild, WILD_MAP_NAMES } from './extractors/wild';
import { extractAllBlocksets, extractTilesetAnimations } from './extractors/blocksets';
import { extractCollisionTiles } from './extractors/collision';
import { extractPikachuMovement } from './extractors/pikachu_movement';
import { extractPokedex } from './extractors/pokedex';
import { EXTRACTABLE_MAPS, extractAllMaps } from './extractors/maps';
import { extractTownMap } from './extractors/town_map';
import { extractMusic, extractSfx, extractSfxChannelsAt, extractWaveSamples, extractNoiseInstruments } from './extractors/audio';
import { extractPikachuClip, pikachuClipFile, PIKACHU_CLIP_NUMBERS } from './extractors/pikachu_pcm';
import { extractFontGraphics, extractTilesetGraphics, extractFlowerTilePatterns, extractAllAdditionalGraphics } from './extractors/graphics';
import { extractAllPokemonSprites } from './extractors/sprites';
import { readMoveNames, readMoveDisplayNames, readItemNames, readItemDisplayNames, readTrainerClassNames, readPokemonInternalNames, readMonsterNames } from './extractors/text';
import { extractGameText } from './extractors/game_text';
import { extractTextPrograms } from './extractors/text_programs';
import { extractMapSpriteSets } from './extractors/map_sprite_sets';
import { extractBattleTransitions } from './extractors/battle_transitions';
import { extractToggleableObjects } from './extractors/toggleable_objects';
import { extractBattleAnimations } from './extractors/battle_animations';
import { extractMoveSounds } from './extractors/move_sounds';
import { extractStatModText } from './extractors/stat_mod_text';
import { extractVitaminStats } from './extractors/vitamin_stats';
import { extractYellowIntro } from './extractors/yellow_intro';
import { extractCries } from './extractors/cries';
import { extractMachines } from './extractors/machines';
import { extractFieldMoves } from './extractors/field_moves';
import { extractFishingData } from './extractors/fishing';
import { extractCutTreeBlocks } from './extractors/cut_tree_blocks';
import { extractGymTrashCans3c } from './extractors/gym_trash_cans';
import { extractItemAttributes } from './extractors/item_attributes';
import { extractMachineCompatibility } from './extractors/machine_compatibility';
import { extractPrizeRoom } from './extractors/prize_room';
import { extractSlotMachine } from './extractors/slot_machine';
import { extractSpinnerData } from './extractors/spinners';
import type { ExtractedData } from './data_provider';

export { installRomData } from './data_provider';

export interface ExtractionProgress {
  step: string;
  current: number;
  total: number;
}

/**
 * Validate that an ArrayBuffer is the expected ROM.
 * Returns null on success, or an error message string.
 */
export async function validateRom(buffer: ArrayBuffer): Promise<string | null> {
  if (buffer.byteLength !== ROM_SIZE) {
    return `Wrong file size: expected ${ROM_SIZE} bytes, got ${buffer.byteLength}`;
  }
  const hash = await sha1(buffer);
  if (hash !== ROM_SHA1) {
    return 'Unsupported ROM file.';
  }
  return null;
}

// Music tracks to extract (all that have existing JSON ground truth + extras from ROM)
const MUSIC_TRACKS = [
  'titlescreen', 'yellowintro', 'routes1', 'routes2', 'pallettown',
  'cities1', 'pokecenter', 'gym', 'dungeon2', 'oakslab',
  'wildbattle', 'trainerbattle', 'defeatedwildmon', 'defeatedtrainer',
  'meetprofoak',
  // Additional tracks available in ROM:
  'routes3', 'routes4', 'cities2', 'celadon', 'cinnabar', 'vermilion',
  'lavender', 'ssanne', 'meetrival', 'museumguy', 'safarizone', 'pkmnhealed',
  'indigoplateau', 'gymleaderbattle', 'finalbattle', 'defeatedgymleader',
  'credits', 'halloffame', 'jigglypuffsong', 'bikeriding', 'surfing',
  'gamecorner', 'dungeon1', 'dungeon3', 'cinnabarmansion', 'pokemontower',
  'silphco', 'meeteviltrainer', 'meetfemaletrainer', 'meetmaletrainer',
  'surfingpikachu', 'meetjessiejames',
];

// SFX to extract (matching existing data/audio/sfx/ ground truth)
const SFX_NAMES = [
  'press_ab', 'start_menu', 'collision', 'go_inside', 'go_outside',
  'save', 'purchase', 'swap', 'withdraw_deposit', 'cut',
  'denied', 'enter_pc', 'fly', 'get_item1', 'get_item2', 'get_key_item',
  'go_inside', 'go_outside', 'poisoned', 'heal_ailment', 'heal_hp', 'healing_machine', 'intro_hip',
  'teleport_exit1', 'teleport_enter1', 'teleport_exit2', 'teleport_enter2',
  // C2 checkpoint-05a: shared S.S. Anne horn body (Audio 3's pointers resolve to the same commands).
  'ss_anne_horn',
  // D3 checkpoint-05: the Celadon elevator's end announcement.
  'safari_zone_pa',
  // D5 checkpoint-03: Audio 1's channel-3 field POKé FLUTE.
  'pokeflute',
  // D4 checkpoint-03a: Game Corner slots, Audio 3.
  'slots_stop_wheel', 'slots_reward', 'slots_new_spin',
  'intro_lunge', 'intro_whoosh', 'ledge', 'level_up', 'mon_faint',
  'not_very_effective', 'poke_ball', 'poke_ball_shake', 'pokedex_rating',
  'press_ab', 'push_boulder', 'shrink', 'run', 'faint_fall', 'faint_thud', 'switch', 'super_effective', 'tink', 'trade_machine',
  'turn_off_pc', 'turn_on_pc', '59', 'arrow_tiles',
  'caught_mon', 'dex_page_added',
  // A5c3f checkpoint-02. not_very_effective and super_effective were already listed
  // and stayed unextracted until their bank-$08 headers existed.
  'damage', 'trainer_appeared',
  // A5e checkpoint-05 (note 80): Audio 2 only. The battle session preloads it (checkpoint-07).
  'ball_poof',
  // G2 checkpoint-02: Audio 2's second SFX_Ball_Poof header, the Sabrina badge-text sound.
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

/**
 * Extract all game data from the ROM.
 * Calls onProgress during extraction for UI updates.
 */
export async function extractRom(
  buffer: ArrayBuffer,
  onProgress?: (progress: ExtractionProgress) => void,
): Promise<ExtractedData> {
  const rom = new BinaryReader(buffer);
  const data: ExtractedData = {
    jsonData: {},
    imageData: {},
    binaryData: {},
  };

  const totalSteps = 14;
  let step = 0;
  const progress = (label: string) => {
    onProgress?.({ step: label, current: step, total: totalSteps });
    step++;
  };

  // ── Build name lookup tables from ROM (once) ──
  progress('Reading name tables...');
  const moveNames = readMoveNames(rom);
  const itemNames = readItemNames(rom);
  const trainerClassNames = readTrainerClassNames(rom);
  const pokemonInternalNames = readPokemonInternalNames(rom);

  // ── Item and move display names (for runtime use) ──
  data.jsonData['trades.json'] = extractTrades(rom);
  data.jsonData['item_names.json'] = readItemDisplayNames(rom);
  data.jsonData['machine_data.json'] = extractMachines(rom);
  data.jsonData['field_moves.json'] = extractFieldMoves(rom);
  data.jsonData['fishing.json'] = extractFishingData(rom, pokemonInternalNames);
  data.jsonData['cut_tree_blocks.json'] = extractCutTreeBlocks(rom);
  data.jsonData['gym_trash_cans.json'] = extractGymTrashCans3c(rom);
  data.jsonData['item_attributes.json'] = extractItemAttributes(rom);
  data.jsonData['machine_compatibility.json'] = extractMachineCompatibility(rom);
  data.jsonData['prize_room.json'] = extractPrizeRoom(rom);
  data.jsonData['slot_machine.json'] = extractSlotMachine(rom);
  data.jsonData['spinner_arrows.json'] = extractSpinnerData(rom);
  data.jsonData['move_names.json'] = readMoveDisplayNames(rom);
  data.jsonData['monster_names.json'] = readMonsterNames(rom);

  // ── Game text (dialogue & UI strings) ──
  data.jsonData['game_text.json'] = extractGameText(rom);
  // ── Text programs: the A5b callers' TextCommandProcessor streams ──
  data.jsonData['text_programs.json'] = extractTextPrograms(rom);
  data.jsonData['map_sprite_sets.json'] = extractMapSpriteSets(rom);
  data.jsonData['battle_transitions.json'] = extractBattleTransitions(rom);
  // V5c checkpoint-01 (note 93): unused at runtime until checkpoint-02.
  data.jsonData['toggleable_objects.json'] = extractToggleableObjects(rom);
  // A5e checkpoint-05 (note 80): the poof's animation data. The battle session reads it (checkpoint-07).
  data.jsonData['battle_animations.json'] = extractBattleAnimations(rom);
  // Move animations checkpoint-01b: raw MoveSoundTable; playback starts in checkpoint-02.
  data.jsonData['move_sounds.json'] = extractMoveSounds(rom);
  // note 69 §10.7: setup used to be the only caller. The bytes stay the same.
  data.jsonData['stat_mod_text.json'] = extractStatModText(rom);
  data.jsonData['vitamin_stats.json'] = extractVitaminStats(rom);
  data.jsonData['yellow_intro.json'] = extractYellowIntro(rom);
  data.jsonData['tileset_animations.json'] = extractTilesetAnimations(rom);
  data.jsonData['flower_tiles.json'] = extractFlowerTilePatterns(rom);

  // ── JSON data extractors ──

  progress('Extracting Pokemon data...');
  data.jsonData['pokemon.json'] = extractPokemon(rom, moveNames, itemNames);
  // Cries checkpoint-01 (note 140): CryData. pokemon.json stays as it is.
  data.jsonData['cries.json'] = extractCries(rom);

  progress('Extracting move data...');
  data.jsonData['moves.json'] = extractMoves(rom, moveNames);

  progress('Extracting type chart...');
  data.jsonData['type_chart.json'] = extractTypeChart(rom);

  progress('Extracting trainer data...');
  data.jsonData['trainers.json'] = extractTrainers(rom, pokemonInternalNames, moveNames, trainerClassNames);

  progress('Extracting wild encounters...');
  const wildData = extractAllWild(rom, pokemonInternalNames);
  for (const [mapName, encounters] of Object.entries(wildData)) {
    data.jsonData[`wild/${mapName}.json`] = encounters;
  }

  progress('Extracting blocksets & collision...');
  const blocksets = extractAllBlocksets(rom);
  for (const [name, blocks] of Object.entries(blocksets)) {
    data.jsonData[`blockset_${name}.json`] = blocks;
  }
  data.jsonData['collision_tiles.json'] = extractCollisionTiles(rom);
  data.jsonData['pikachu_movement.json'] = extractPikachuMovement(rom);

  // Town Map positions, names and order come from the cartridge tables; only its tilemap is embedded.
  data.jsonData['town_map.json'] = extractTownMap(rom, {
    ...EXTRACTABLE_MAPS,
    ...Object.fromEntries(Object.entries(WILD_MAP_NAMES).map(([id, name]) => [name, Number(id)])),
  });

  progress('Extracting Pokedex & maps...');
  data.jsonData['pokedex.json'] = extractPokedex(rom, pokemonInternalNames);

  const maps = extractAllMaps(rom, itemNames, trainerClassNames);
  for (const [mapName, mapData] of Object.entries(maps)) {
    data.jsonData[`maps/${mapName}.json`] = mapData;
  }

  progress('Extracting audio data...');
  // Wave samples and noise instruments
  data.jsonData['audio/wave_samples.json'] = extractWaveSamples(rom);
  data.jsonData['audio/noise_instruments.json'] = extractNoiseInstruments(rom);
  // Pikachu's voice clips (opening checkpoint-03): one list, shared with scripts/extract_dev_data.ts.
  for (const number of PIKACHU_CLIP_NUMBERS) data.jsonData[pikachuClipFile(number)] = extractPikachuClip(rom, number);

  // Music tracks
  for (const track of MUSIC_TRACKS) {
    const musicData = extractMusic(rom, track);
    if (musicData) {
      data.jsonData[`audio/music/${track}.json`] = musicData;
    }
  }

  // SFX
  const sfxSet = new Set(SFX_NAMES);
  for (const sfxName of sfxSet) {
    const sfxData = extractSfx(rom, sfxName);
    if (sfxData) {
      data.jsonData[`audio/sfx/${sfxName}.json`] = sfxData;
    }
  }

  // audio/poke_flute.asm: direct streams, not a header-backed SFX or music track.
  data.jsonData['audio/sfx/pokeflute_in_battle.json'] = extractSfxChannelsAt(rom, 0x08, [
    { id: 5, addr: 0x59eb }, { id: 6, addr: 0x59ee }, { id: 7, addr: 0x444b },
  ]);

  // ── Graphics extractors ──

  progress('Decoding font & tilesets...');
  data.imageData['/gfx/font/font.png'] = extractFontGraphics(rom);

  const tilesetImages = extractTilesetGraphics(rom);
  for (const [url, img] of Object.entries(tilesetImages)) {
    data.imageData[url] = img;
  }

  progress('Decompressing Pokemon sprites...');
  const spriteImages = extractAllPokemonSprites(rom);
  for (const [url, img] of Object.entries(spriteImages)) {
    data.imageData[url] = img;
  }

  progress('Extracting UI, overworld & trainer graphics...');
  const additionalGfx = extractAllAdditionalGraphics(rom);
  for (const [url, img] of Object.entries(additionalGfx.images)) {
    data.imageData[url] = img;
  }
  for (const [url, bin] of Object.entries(additionalGfx.binaries)) {
    data.binaryData[url] = bin;
  }

  progress('Extraction complete');

  return data;
}
