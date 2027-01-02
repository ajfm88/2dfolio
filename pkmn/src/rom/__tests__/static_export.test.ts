// static/ export tests — the files the browser loads instead of the ROM.
// Requires ROM_PATH, like the extraction suite; skipped otherwise.

import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { PNG } from 'pngjs';
import { describe as _describe, it, expect, beforeAll } from 'vitest';
import { installNodeImageData } from '../node_image_data';
import { extractRom } from '../index';
import { encodePng, staticPathFor } from '../static_export';
import type { ExtractedData } from '../data_provider';
import { MOVE_SFX_FILES } from '../../audio/sound_ids';

const ROM_PATH = process.env.ROM_PATH;
const DATA_DIR = resolve(__dirname, '../../../data');
const STATIC_DIR = resolve(__dirname, '../../../static');

const describe = _describe.skipIf(!ROM_PATH);

let extracted: ExtractedData;

beforeAll(async () => {
  if (!ROM_PATH) return;
  installNodeImageData();
  const buffer = readFileSync(ROM_PATH);
  extracted = await extractRom(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
});

describe('static/ export: asset keys', () => {
  // A5c3d checkpoint-03 adds three unused battle SFX JSON and their mirrors.
  // A5c3f checkpoint-02: four more SFX plus stat_mod_text, which extractRom now emits. 190 → 195.
  // A5e checkpoint-05: battle_animations.json and audio/sfx/ball_poof.json. 196 → 198.
  // A5f checkpoint-01: audio/sfx/ball_toss.json and audio/sfx/tink.json. 198 → 200.
  // V3 checkpoint-01: maps/Museum1F.json, maps/Museum2F.json and maps/PewterGym.json. 200 → 203.
  // V5c checkpoint-01: toggleable_objects.json. 206 → 207.
  // V5g1 checkpoint-01: audio/sfx/turn_on_pc_3.json, enter_pc_3.json and save_3.json (Audio 3). 207 → 210.
  // V5g3 checkpoint-02: audio/sfx/ledge.json. 210 → 211.
  // Opening checkpoint-01: audio/sfx/intro_crash.json, intro_whoosh.json and shooting_star.json (Audio 3). 211 → 214.
  // Cries checkpoint-01: cries.json and audio/sfx/cry00.json … cry25.json. 219 → 258.
  // B1 checkpoint-06a: audio/music/meetjessiejames.json. 277 → 278.
  // B2 checkpoint-01: maps/CeruleanCity, CeruleanPokecenter, CeruleanMart. 280 → 283.
  // B2 checkpoint-07a: pikachu_cry_{9,19,26}.json and audio/sfx/switch.json. 291 → 295.
  // Move animations checkpoint-01b: move_sounds.json plus 43 Audio 2 move SFX. 295 → 339.
  // C1 checkpoint-01: maps/Route5, Route5Gate, UndergroundPathRoute5. 339 → 342.
  // C1 checkpoint-02: maps/Route6, Route6Gate, UndergroundPathRoute6, UndergroundPathNorthSouth. 342 → 346. C1 checkpoint-03: maps/VermilionCity, VermilionPokecenter and VermilionMart. C1 checkpoint-04: maps/VermilionPidgeyHouse, VermilionOldRodHouse and VermilionTradeHouse, 349 → 352. 346 → 349.
  // C1 checkpoint-05 adds maps/PokemonFanClub, 352 → 353.
  // Tile animation checkpoint-01 adds tileset_animations.json and flower_tiles.json, 353 → 355.
  // Note 249 adds maps/Route21.json, 355 → 356.
  // C2 checkpoint-01/02 adds six ship and cabin maps, 356 → 362; checkpoints 03/04 add five maps, 362 → 367; checkpoint-05a adds the shared S.S. Anne horn, 367 → 368.
  // C3 checkpoint-04 adds maps/VermilionGym.json → 371; checkpoint-05 adds gym_trash_cans.json → 372. D1 checkpoint-02 adds three maps to 378; D2 checkpoint-01 adds five to 383; checkpoint-02 adds two maps and cry 5 to 386; checkpoint-03 adds two trainer maps to 388; checkpoint-04 adds Tower 5F and 6F to 390; D3 checkpoint-01 adds seven maps to 397; D3 checkpoint-02 adds six maps to 403; D3 checkpoint-03 adds five Mansion maps and clip 23 to 409; checkpoint-04 adds six Dept Store maps and push_boulder SFX to 416; checkpoint-05 adds the elevator map and safari_zone_pa to 418; checkpoint-06 adds maps/CeladonGym.json (418 -> 419).
  // D4 checkpoint-01 adds maps/GameCorner.json (419 -> 420).
  // D4 checkpoint-02 adds maps/GameCornerPrizeRoom.json and prize_room.json (420 -> 422).
  // D4 checkpoint-03a adds slot_machine.json and its three Audio 3 SFX files (422 -> 426).
  // D4 checkpoint-04 adds maps/RocketHideoutB1F.json and the Audio 3 switch/go_inside copies (426 -> 429).
  // D4 checkpoint-05 adds both lower floors, spinner_arrows.json and arrow_tiles.json (429 -> 433).
  // D4 checkpoint-06a adds B4F and its elevator (433 -> 435).
  // E1 checkpoint-02 adds the two Route 16 gate floors (435 -> 437); checkpoint-03 adds Route12 and its gates (437 -> 440).
  // E2 checkpoint-01 adds fishing.json; E2 checkpoint-03 adds Daycare's map JSON.
  // F1 checkpoint-01 adds Route11 and its two gate maps (440 -> 443); checkpoint-02 adds Routes13-15 and both gates (+5).
  // F1 checkpoint-03 adds Fuchsia City and five in-scope buildings (+6).
  // F1 checkpoint-04a adds maps/Route17.json (+1); 04b adds Route18 and both gate floors (+3).
  // F1 checkpoint-05 adds FuchsiaGym (+1); F2 checkpoint-01/02 add the Safari maps and checkpoint-03 adds WardensHouse.
  // G1 checkpoint-01 adds Saffron (477 -> 482); checkpoint-02a adds five Silph Co maps; checkpoint-03 adds six.
  // G2 checkpoint-01 adds CopycatsHouse1F, CopycatsHouse2F and FightingDojo (+3).
  // H1 checkpoint-01 adds maps/Route19, Route20 and SummerBeachHouse (+3).
  it('includes field moves, item attributes, move sounds and slot machine data in the JSON mirror', () => {
    // Opening checkpoint-03: audio/pikachu_cries/pikachu_cry_{1,4,11,37}.json. 214 → 218.
    expect(Object.keys(extracted.jsonData)).toHaveLength(process.env.ROM_PATH ? 532 : 531); // I2 checkpoint-02 adds LancesRoom and ChampionsRoom (530 → 532, 529 → 531).
    expect(extracted.jsonData).toHaveProperty('gym_trash_cans.json');
    expect(extracted.jsonData).toHaveProperty('maps/Route21.json');
    for (const name of ['Route19', 'Route20', 'SummerBeachHouse'])
      expect(extracted.jsonData).toHaveProperty(`maps/${name}.json`);
    expect(extracted.jsonData).toHaveProperty('maps/Daycare.json');
    expect(extracted.jsonData).toHaveProperty('maps/CeladonGym.json');
    expect(extracted.jsonData).toHaveProperty('maps/FuchsiaGym.json');
    expect(extracted.jsonData).toHaveProperty('maps/WardensHouse.json');
    expect(extracted.jsonData).toHaveProperty('maps/Route16FlyHouse.json');
    for (const name of ['SaffronCity', 'SaffronPokecenter', 'SaffronMart', 'SaffronPidgeyHouse', 'MrPsychicsHouse'])
      expect(extracted.jsonData).toHaveProperty(`maps/${name}.json`);
    for (const name of ['CopycatsHouse1F', 'CopycatsHouse2F', 'FightingDojo'])
      expect(extracted.jsonData).toHaveProperty(`maps/${name}.json`);
    expect(extracted.jsonData).toHaveProperty('maps/SaffronGym.json');
    expect(extracted.jsonData).toHaveProperty('audio/sfx/ball_poof_noise.json');
    for (const name of ['SilphCo1F', 'SilphCo2F', 'SilphCo3F', 'SilphCo4F', 'SilphCo5F'])
      expect(extracted.jsonData).toHaveProperty(`maps/${name}.json`);
    for (const name of ['SilphCo6F', 'SilphCo7F', 'SilphCo8F', 'SilphCo9F', 'SilphCo10F', 'SilphCo11F', 'SilphCoElevator'])
      expect(extracted.jsonData).toHaveProperty(`maps/${name}.json`);
    expect(extracted.jsonData).toHaveProperty('audio/sfx/fly.json');
    expect(extracted.jsonData).toHaveProperty('maps/SafariZoneGate.json');
    expect(extracted.jsonData).toHaveProperty('maps/SafariZoneCenter.json');
    for (const name of ['SafariZoneEast', 'SafariZoneNorth', 'SafariZoneWest', 'SafariZoneCenterRestHouse',
      'SafariZoneSecretHouse', 'SafariZoneWestRestHouse', 'SafariZoneEastRestHouse', 'SafariZoneNorthRestHouse'])
      expect(extracted.jsonData).toHaveProperty(`maps/${name}.json`);
    expect(extracted.jsonData).toHaveProperty('maps/GameCorner.json');
    expect(extracted.jsonData).toHaveProperty('maps/GameCornerPrizeRoom.json');
    expect(extracted.jsonData).toHaveProperty('maps/RocketHideoutB2F.json');
    expect(extracted.jsonData).toHaveProperty('maps/RocketHideoutB3F.json');
    expect(extracted.jsonData).toHaveProperty('maps/RocketHideoutB4F.json');
    expect(extracted.jsonData).toHaveProperty('maps/RocketHideoutElevator.json');
    if (process.env.ROM_PATH) expect(extracted.jsonData).toHaveProperty('maps/PokemonTower7F.json');
    expect(extracted.jsonData).toHaveProperty('spinner_arrows.json');
    expect(extracted.jsonData).toHaveProperty('audio/sfx/arrow_tiles.json');
    expect(extracted.jsonData).toHaveProperty('audio/sfx/pokeflute.json');
    expect(extracted.jsonData).toHaveProperty('prize_room.json');
    expect(extracted.jsonData).toHaveProperty('slot_machine.json');
    for (const name of ['slots_new_spin', 'slots_reward', 'slots_stop_wheel'])
      expect(extracted.jsonData).toHaveProperty(`audio/sfx/${name}.json`);
    for (const name of ['Route9', 'Route10', 'LavenderTown', 'RockTunnel1F', 'RockTunnelB1F', 'RockTunnelPokecenter', 'VermilionGym', 'VermilionDock', 'SSAnne1F', 'SSAnne2F', 'SSAnne2FRooms', 'SSAnne3F', 'SSAnneBow',
      'SSAnneKitchen', 'SSAnneCaptainsRoom', 'SSAnne1FRooms', 'SSAnneB1F', 'SSAnneB1FRooms',
      'LavenderPokecenter', 'LavenderMart', 'MrFujisHouse', 'LavenderCuboneHouse', 'NameRatersHouse',
      'PokemonTower1F', 'PokemonTower2F', 'PokemonTower3F', 'PokemonTower4F', 'PokemonTower5F', 'PokemonTower6F',
      'Route7', 'Route8', 'Route7Gate', 'Route8Gate', 'UndergroundPathRoute7', 'UndergroundPathRoute8', 'UndergroundPathWestEast'])
      expect(extracted.jsonData).toHaveProperty(`maps/${name}.json`);
    for (const name of ['CeladonCity', 'CeladonMansion1F', 'CeladonMansion2F', 'CeladonMansion3F', 'CeladonMansionRoof', 'CeladonMansionRoofHouse',
      'CeladonPokecenter', 'CeladonDiner', 'CeladonChiefHouse', 'CeladonHotel', 'Route16', 'Route17', 'Route16Gate1F', 'Route16Gate2F',
      'Route18', 'Route18Gate1F', 'Route18Gate2F',
      'Route12', 'Route12Gate1F', 'Route12Gate2F'])
      expect(extracted.jsonData).toHaveProperty(`maps/${name}.json`);
    for (const name of ['CeladonMart1F', 'CeladonMart2F', 'CeladonMart3F', 'CeladonMart4F', 'CeladonMart5F', 'CeladonMartRoof', 'CeladonMartElevator'])
      expect(extracted.jsonData).toHaveProperty(`maps/${name}.json`);
    expect(extracted.jsonData).toHaveProperty('audio/pikachu_cries/pikachu_cry_5.json');
    expect(extracted.jsonData).toHaveProperty('maps/Route5.json');
    expect(extracted.jsonData).toHaveProperty('maps/Route5Gate.json');
    expect(extracted.jsonData).toHaveProperty('maps/UndergroundPathRoute5.json');
    expect(extracted.jsonData).toHaveProperty('maps/Route6.json');
    expect(extracted.jsonData).toHaveProperty('maps/Route6Gate.json');
    expect(extracted.jsonData).toHaveProperty('maps/UndergroundPathRoute6.json');
    expect(extracted.jsonData).toHaveProperty('maps/UndergroundPathNorthSouth.json');
    expect(extracted.jsonData).toHaveProperty('audio/sfx/poisoned.json');
    expect(extracted.jsonData).toHaveProperty('machine_data.json');
    expect(extracted.jsonData).toHaveProperty('item_attributes.json');
    expect(extracted.jsonData).toHaveProperty('trades.json');
    expect(extracted.jsonData).toHaveProperty('cries.json');
    for (let base = 0; base < 38; base++) {
      expect(extracted.jsonData).toHaveProperty(`audio/sfx/cry${base.toString(16).padStart(2, '0')}.json`);
    }
    expect(extracted.jsonData).toHaveProperty('yellow_intro.json');
    for (const number of [1, 4, 11, 17, 23, 28, 35, 37, 40]) expect(extracted.jsonData).toHaveProperty(`audio/pikachu_cries/pikachu_cry_${number}.json`);
    for (const name of ['intro_crash', 'intro_whoosh', 'shooting_star']) expect(extracted.jsonData).toHaveProperty(`audio/sfx/${name}.json`);
    expect(extracted.jsonData).toHaveProperty('audio/sfx/ss_anne_horn.json');
    expect(extracted.jsonData).toHaveProperty('audio/sfx/ledge.json');
    expect(extracted.jsonData).toHaveProperty('audio/sfx/push_boulder.json');
    expect(extracted.jsonData).toHaveProperty('audio/sfx/safari_zone_pa.json');
    for (const name of ['turn_on_pc_3', 'enter_pc_3', 'save_3']) expect(extracted.jsonData).toHaveProperty(`audio/sfx/${name}.json`);
    expect(extracted.jsonData).toHaveProperty('toggleable_objects.json');
    for (const name of ['Museum1F', 'Museum2F', 'PewterGym', 'DiglettsCave', 'DiglettsCaveRoute11',
      'Route11', 'Route11Gate1F', 'Route11Gate2F']) expect(extracted.jsonData).toHaveProperty(`maps/${name}.json`);
    expect(extracted.jsonData).toHaveProperty('battle_transitions.json');
    expect(extracted.jsonData).toHaveProperty('battle_animations.json');
    expect(extracted.jsonData).toHaveProperty('move_sounds.json');
    const existingMoveSfx = new Set(['damage', 'not_very_effective', 'super_effective', 'faint_fall', 'trainer_appeared']);
    const newMoveSfx = [...new Set(Object.values(MOVE_SFX_FILES).filter(name => !existingMoveSfx.has(name)))];
    expect(newMoveSfx).toHaveLength(43);
    for (const name of newMoveSfx) expect(extracted.jsonData).toHaveProperty(`audio/sfx/${name}.json`);
    expect(extracted.jsonData).toHaveProperty('stat_mod_text.json');
    expect(extracted.jsonData).toHaveProperty('vitamin_stats.json');
    expect(extracted.jsonData).toHaveProperty('audio/sfx/healing_machine.json');
    expect(extracted.jsonData).toHaveProperty('audio/sfx/shrink.json');
    expect(extracted.jsonData).toHaveProperty('audio/sfx/run.json');
    for (const name of ['level_up', 'faint_fall', 'faint_thud', 'damage', 'not_very_effective', 'super_effective', 'trainer_appeared', 'ball_poof', 'ball_poof_noise'])
      expect(extracted.jsonData).toHaveProperty(`audio/sfx/${name}.json`);
    for (const name of ['PewterCity', 'PewterPokecenter', 'PewterMart', 'PewterNidoranHouse', 'PewterSpeechHouse'])
      expect(extracted.jsonData).toHaveProperty(`maps/${name}.json`);
    expect(extracted.jsonData).toHaveProperty('maps/Route3.json');
    expect(extracted.jsonData).toHaveProperty('tileset_animations.json');
    expect(extracted.jsonData).toHaveProperty('flower_tiles.json');
  });

  it('extracts 556 images and the 9 title/movie tilemaps, all under gfx/', () => {
    // Exact counts are a regression guard — update them deliberately when an
    // extractor starts producing more (or fewer) graphics.
    // (518 → 519 in V1a: oldmanb.png; → 520 in A6d: overworld/shadow.png.)
    // StatusScreen CP2 adds font/P.png → 521.
    // V2c CP2 adds pikachu/unknown_e7b83.png, unknown_e7d13.png, emotes/zzz.png → 524.
    // A5c3f checkpoint-02 adds battle/ghost.png → 525.
    // V3 checkpoint-02c adds the two fossil pictures → 527.
  // C1 checkpoint-05 adds emotes/heart.png → 546; checkpoint-06 adds red_bike.png → 547.
    // Tile animation checkpoint-01 adds three flower tilesheets → 550.
    // Checkpoint-05b adds overworld/smoke.png → 551.
    // D2 checkpoint-02 adds PikachuScared1GFX and PikachuScared2GFX → 553.
    // D4 checkpoint-03a adds HappyEmote and the two slot tile sheets → 556.
    // D4 checkpoint-05 adds the four spinner arrow tiles → 557; E2 checkpoint-01 adds four fishing sheets → 561.
    const imageKeys = Object.keys(extracted.imageData);
    const binaryKeys = Object.keys(extracted.binaryData).sort();
    // Opening checkpoint-02 adds splash/copyright.png, gamefreak_presents.png, gamefreak_logo.png,
    // falling_star.png, title/nine.png and battle/move_anim_1.png → 533.
    expect(imageKeys.length).toBe(563);
    expect(imageKeys).toContain('/gfx/sprites/surfing_pikachu.png');
    for (const index of [1, 2, 3]) expect(imageKeys).toContain(`/gfx/tilesets/flower/flower${index}.png`);
    for (const name of ['yellow_intro_1', 'yellow_intro_2', 'clouds']) expect(imageKeys).toContain(`/gfx/intro/${name}.png`);
    for (const key of ['splash/copyright', 'splash/gamefreak_presents', 'splash/gamefreak_logo', 'splash/falling_star',
      'title/nine', 'battle/move_anim_1']) expect(imageKeys).toContain(`/gfx/${key}.png`);
    expect(imageKeys).toContain('/gfx/sprites/front/fossilkabutops.png');
    expect(imageKeys).toContain('/gfx/sprites/front/fossilaerodactyl.png');
    expect(imageKeys).toContain('/gfx/battle/ghost.png');
    expect(imageKeys).toContain('/gfx/font/P.png');
    expect(imageKeys).toContain('/gfx/emotes/heart.png');
    expect(imageKeys).toContain('/gfx/emotes/happy.png');
    expect(imageKeys).toContain('/gfx/slots/slots_1.png');
    expect(imageKeys).toContain('/gfx/slots/slots_2_vram.png');
    expect(imageKeys).toContain('/gfx/pikachu/unknown_e6e6f.png');
    expect(imageKeys).toContain('/gfx/pikachu/unknown_e6fff.png');
    expect(imageKeys).toContain('/gfx/sprites/red_bike.png');
    expect(imageKeys).toContain('/gfx/town_map/up_arrow.png');
    expect(imageKeys).toContain('/gfx/overworld/smoke.png');
    expect(imageKeys).toContain('/gfx/overworld/spinners.png');
    for (const name of ['fishing_front', 'fishing_back', 'fishing_side', 'fishing_rod'])
      expect(imageKeys).toContain(`/gfx/overworld/${name}.png`);
    expect(extracted.imageData['/gfx/sprites/red_bike.png']).toMatchObject({ width: 16, height: 96 });
    expect(binaryKeys).toEqual([
      'gfx/intro/cloud_pair.tilemap',
      'gfx/intro/clouds.tilemap',
      'gfx/intro/small_cloud.tilemap',
      'gfx/slots/slots.tilemap',
      'gfx/title/pika_bubble.tilemap',
      'gfx/title/pikachu.tilemap',
      'gfx/title/pokemon_logo.tilemap',
      'gfx/trade/game_boy.tilemap',
      'gfx/trade/link_cable.tilemap',
    ]);
    for (const key of [...imageKeys, ...binaryKeys]) {
      expect(() => staticPathFor(key)).not.toThrow();
    }
  });

  it('rejects keys that would escape gfx/', () => {
    expect(() => staticPathFor('/gfx/../../evil.png')).toThrow();
    expect(() => staticPathFor('/data/pokemon.json')).toThrow();
    expect(() => staticPathFor('gfx/font/font.exe')).toThrow();
  });
});

describe('static/ export: PNG encoding', () => {
  it('uses only the four Game Boy grays', () => {
    const values = new Set<number>();
    for (const img of Object.values(extracted.imageData)) {
      for (let i = 0; i < img.data.length; i += 4) values.add(img.data[i]);
    }
    expect([...values].sort((a, b) => a - b)).toEqual([0, 85, 170, 255]);
  });

  it('round-trips every image through PNG losslessly (all 4 channels)', () => {
    const mismatches: string[] = [];
    for (const [key, img] of Object.entries(extracted.imageData)) {
      const decoded = PNG.sync.read(encodePng(img));
      const original = Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength);
      if (decoded.width !== img.width || decoded.height !== img.height || !decoded.data.equals(original)) {
        mismatches.push(key);
      }
    }
    expect(mismatches).toEqual([]);
  });
});

describe('static/ export: JSON', () => {
  it('round-trips shrink through extractRom, setup data and the static mirror byte for byte', () => {
    const shrink = extracted.jsonData['audio/sfx/shrink.json'];
    expect(shrink).toBeDefined();
    const bytes = readFileSync(resolve(DATA_DIR, 'audio/sfx/shrink.json'));
    expect(bytes.toString('utf8')).toBe(JSON.stringify(shrink, null, 2) + '\n');
    expect(readFileSync(resolve(STATIC_DIR, 'audio/sfx/shrink.json'))).toEqual(bytes);
  });

  it('registers move_names.json in extractRom, data/ and the static mirror', () => {
    const extractedNames = extracted.jsonData['move_names.json'];
    expect(extractedNames).toBeDefined();
    const bytes = readFileSync(resolve(DATA_DIR, 'move_names.json'));
    expect(bytes.toString('utf8')).toBe(JSON.stringify(extractedNames, null, 2) + '\n');
    expect(readFileSync(resolve(STATIC_DIR, 'move_names.json'))).toEqual(bytes);
  });

  it('registers map_sprite_sets.json in extractRom, data/ and the static mirror', () => {
    expect(extracted.jsonData).toHaveProperty('map_sprite_sets.json');
    const dataPath = resolve(DATA_DIR, 'map_sprite_sets.json');
    const staticPath = resolve(STATIC_DIR, 'map_sprite_sets.json');
    expect(existsSync(dataPath)).toBe(true);
    expect(existsSync(staticPath)).toBe(true);
    const dataBytes = readFileSync(dataPath);
    expect(readFileSync(staticPath).equals(dataBytes)).toBe(true);
    const rendered = JSON.stringify(extracted.jsonData['map_sprite_sets.json'], null, 2) + '\n';
    expect(dataBytes.toString('utf8')).toBe(rendered);
  });

  it('extractRom() JSON is byte-identical to data/ (what static/ mirrors)', () => {
    // The browser used to get extractRom()'s JSON; after R1b it gets the data/
    // mirror. They must be the same bytes.
    const differ: string[] = [];
    for (const [key, value] of Object.entries(extracted.jsonData)) {
      const path = resolve(DATA_DIR, key);
      const expected = JSON.stringify(value, null, 2) + '\n';
      if (!existsSync(path) || readFileSync(path, 'utf-8') !== expected) differ.push(key);
    }
    expect(differ).toEqual([]);
  });
});

describe('static/ export: files on disk', () => {
  it.skipIf(!existsSync(STATIC_DIR))('static/ is up to date with the extractors', () => {
    // Fails when an extractor changed but `npm run setup` wasn't re-run.
    const stale: string[] = [];
    for (const [key, img] of Object.entries(extracted.imageData)) {
      const path = resolve(STATIC_DIR, staticPathFor(key));
      if (!existsSync(path) || !readFileSync(path).equals(encodePng(img))) stale.push(key);
    }
    for (const [key, bytes] of Object.entries(extracted.binaryData)) {
      const path = resolve(STATIC_DIR, staticPathFor(key));
      if (!existsSync(path) || !readFileSync(path).equals(Buffer.from(bytes))) stale.push(key);
    }
    for (const key of Object.keys(extracted.jsonData)) {
      const path = resolve(STATIC_DIR, key);
      if (!existsSync(path) || !readFileSync(path).equals(readFileSync(resolve(DATA_DIR, key)))) stale.push(key);
    }
    expect(stale).toEqual([]);
    // It re-encodes ~521 PNGs and reads ~850 files: under 1 s warm, but a cold file cache
    // on the first run of a session went past vitest's default 5 s (2026-09-28, 2026-10-06).
  });
});
