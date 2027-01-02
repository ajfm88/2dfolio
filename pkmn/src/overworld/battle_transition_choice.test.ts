import { beforeAll, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { BattleTransitionData } from '../rom/extractors/battle_transitions';
import { battleTransitionLevels, battleTransitionOamSlots, battleTransitionSurvivors,
  chooseBattleTransition, getBattleTransitionData, isDungeonMap, loadBattleTransitionData,
  oakPikachuLeadLevel, rivalNameProbeBytes } from './battle_transition_choice';
import type { TransitionSpriteSlot } from './battle_transition_choice';

const file: BattleTransitionData = JSON.parse(readFileSync(resolve(__dirname, '../../data/battle_transitions.json'), 'utf8'));
beforeAll(async () => { await loadBattleTransitionData(); });

it('loads only the new file through fetch and reports missing assets', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch');
  await loadBattleTransitionData();
  expect(fetcher).toHaveBeenCalledWith('battle_transitions.json');
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(getBattleTransitionData()).toEqual(file);
  fetcher.mockResolvedValueOnce({ ok: false, status: 404 } as Response);
  await expect(loadBattleTransitionData()).rejects.toThrow('HTTP 404');
  fetcher.mockRestore();
});

it.each([
  [false, 7, 5, 12, 0, 'doubleCircle', 1], [true, 7, 5, 40, 1, 'spiral', 1],
  [false, 8, 5, 33, 2, 'circle', 0], [true, 8, 5, 40, 3, 'spiral', 0],
  [false, 7, 5, 51, 4, 'horizontalStripes', 1], [true, 7, 5, 51, 5, 'shrink', 1],
  [false, 8, 5, 51, 6, 'verticalStripes', 0], [true, 8, 5, 51, 7, 'split', 0],
] as const)('choice trainer=%s enemy=%i lead=%i map=%i -> %i %s', (opponentIsTrainer, enemyLevel, leadLevel, mapId, id, kind, spiralDirection) => {
  expect(chooseBattleTransition({ opponentIsTrainer, enemyLevel, leadLevel, mapId }))
    .toEqual({ id, kind, spiralDirection });
});

it.each([0, 1, 251, 252, 253, 254, 255])('compares lead %i + 3 as an 8-bit addition', level => {
  const threshold = (level + 3) & 255;
  expect(chooseBattleTransition({ opponentIsTrainer: true, enemyLevel: threshold, leadLevel: level, mapId: 40 }).id).toBe(3);
  if (threshold > 0) expect(chooseBattleTransition({ opponentIsTrainer: true, enemyLevel: threshold - 1, leadLevel: level, mapId: 40 }).id).toBe(1);
});

it('keeps every inclusive dungeon boundary, and the cartridge missing-maps bug', () => {
  const independentDungeonIds = new Set([51, 82, 192, 232]);
  for (const [start, end] of [[59, 61], [95, 118], [141, 151], [207, 228]])
    for (let id = start; id <= end; id++) independentDungeonIds.add(id);
  for (let id = 0; id < 256; id++) expect(isDungeonMap(id, file), `map ${id}`).toBe(independentDungeonIds.has(id));
  expect(Object.keys(file.mapIds).filter(name => isDungeonMap(file.mapIds[name], file)))
    // I1 checkpoint-04a: VictoryRoad1F ($6C, in 95–118) joins at its map-list position; 2F ($C2) and 3F ($C6) are not in any range.
    // I2 checkpoint-02: LancesRoom ($71) lies in DungeonMaps2's SS_ANNE_1F..HALL_OF_FAME pair (dungeon_maps.asm:21); CHAMPIONS_ROOM ($78) does not.
    .toEqual(['VictoryRoad1F', 'LancesRoom', 'ViridianForest', 'RockTunnel1F', 'RockTunnelB1F', 'PokemonMansion2F', 'PokemonMansion3F', 'PokemonMansionB1F', 'SeafoamIslands1F', 'MtMoon1F', 'MtMoonB1F', 'MtMoonB2F',
      'SilphCo2F', 'SilphCo3F', 'SilphCo4F', 'SilphCo5F', 'SilphCo6F', 'SilphCo7F', 'SilphCo8F',
      'SafariZoneEast', 'SafariZoneNorth', 'SafariZoneWest', 'SafariZoneCenter', 'SafariZoneCenterRestHouse',
      'SafariZoneSecretHouse', 'SafariZoneWestRestHouse', 'SafariZoneEastRestHouse', 'SafariZoneNorthRestHouse', 'SSAnne1F', 'SSAnne2F', 'SSAnne3F',
      'SSAnneB1F', 'SSAnneBow', 'SSAnneKitchen', 'SSAnneCaptainsRoom', 'SSAnne1FRooms', 'SSAnne2FRooms', 'SSAnneB1FRooms',
      'LavenderPokecenter', 'LavenderMart', 'MrFujisHouse', 'LavenderCuboneHouse',
      'PokemonTower1F', 'PokemonTower2F', 'PokemonTower3F', 'PokemonTower4F', 'PokemonTower5F', 'PokemonTower6F', 'PokemonTower7F']);
  // Diglett's Cave, Power Plant, Seafoam B1F, Silph 9F, 10F and elevator are deliberately missed. H1 checkpoint-02a: the list above
  // follows mapIds order, where SeafoamIslands1F sits after RockTunnelB1F. The dungeonMaps list is the cartridge's DungeonMaps1 order
  // (dungeon_maps.asm:8-13: SEAFOAM_ISLANDS_1F before ROCK_TUNNEL_B1F), so it stays [51, 82, 192, 232]; the order is not checked here.
  // H2 checkpoint-03a: Mansion 2F, 3F and B1F lie in DungeonMaps2's SILPH_CO_2F..CERULEAN_CAVE_1F range (dungeon_maps.asm:24-26).
  // Mansion 1F is not a dungeon map: the cartridge's header lists it as one the check fails to recognize (dungeon_maps.asm:3).
  for (const id of [197, 83, 159, 233, 234, 236]) expect(isDungeonMap(id, file)).toBe(false);
});

it('uses the first living lead and LAST trainer member, with no level sorting', () => {
  const levels = battleTransitionLevels([{ currentHp: 0, level: 80 }, { currentHp: 1, level: 5 },
    { currentHp: 30, level: 99 }], [{ level: 100 }, { level: 7 }], { player: 'YELLOW', rival: 'BLUE' });
  expect(levels).toEqual({ leadLevel: 5, enemyLevel: 7 });
  expect(chooseBattleTransition({ ...levels, opponentIsTrainer: true, mapId: 51 }).kind).toBe('shrink');
  expect(battleTransitionLevels([{ currentHp: 1, level: 2 }], 5, { player: 'ASH', rival: 'GARY' }))
    .toEqual({ leadLevel: 2, enemyLevel: 5 });
  expect(() => battleTransitionLevels([], [], { player: '', rival: '' })).toThrow('empty trainer party');
  expect(() => battleTransitionLevels([{ currentHp: 0, level: 5 }], 5, { player: '', rival: '' })).toThrow('living party');
});

it.each([
  ['YELLOW', 'BLUE', [128, 145], 12], ['ASH', 'GARY', [142, 135], 12], ['JACK', 'JOHN', [17, 70], 12],
  ['YELLOW', 'Ab', [0, 0], 0], ['Ab', 'Ab', [0, 0], 0],
  ['ABCDEFG', 'Ab', [134, 80], 12], ['ABCDEF', 'Ab', [80, 0], 12],
  ['ABCDE', 'Ab', [0, 0], 0], ['YELLOW', 'Abcdef', [80, 0], 12],
  ['YELLOW', 'Abcdefg', [166, 80], 12], ['abcdefg', 'ABC', [166, 80], 12],
  ['12345!?', 'A', [230, 80], 12], ['abcdef ', 'A', [127, 80], 12],
] as const)('Oak empty-party probe player=%s rival=%s', (player, rival, bytes, leadLevel) => {
  expect(rivalNameProbeBytes(player, rival)).toEqual(bytes);
  expect(oakPikachuLeadLevel(player, rival)).toBe(leadLevel);
  const levels = battleTransitionLevels([], 5, { player, rival });
  expect(chooseBattleTransition({ ...levels, opponentIsTrainer: false, mapId: 0 }).kind)
    .toBe(leadLevel === 0 ? 'circle' : 'doubleCircle');
});

const slot = (index: number, visible = true, occupied = true): TransitionSpriteSlot => ({ slot: index, visible, occupied });
it('wild steps clear blocks 1–9; scripted wild battles keep Oak or the old man by rank', () => {
  const pallet = [slot(0), slot(1), slot(2, false), slot(3), slot(15)];
  expect(battleTransitionSurvivors(pallet, 0)).toEqual([0]);
  expect(battleTransitionSurvivors(pallet, 1)).toEqual([0, 1]);
  const city = Array.from({ length: 9 }, (_, index) => slot(index, [0, 4, 8].includes(index)));
  expect(battleTransitionSurvivors([...city, slot(15)], 8)).toEqual([0, 2]);
  expect(battleTransitionOamSlots([...city, slot(15)])).toEqual([0, 4, 8, 15]);
});

it('counts hidden, unused and unavailable target slots as the ASM does, rather than picking the target identity', () => {
  const table = [slot(0), slot(1, false), slot(2, true, false), slot(3, false), slot(4), slot(15)];
  expect(battleTransitionSurvivors(table, 3)).toEqual([0, 2]); // slot 2 has IMAGEINDEX 0 despite no picture
  expect(battleTransitionOamSlots(table)).toEqual([0, 4, 15]);
  expect(battleTransitionSurvivors([slot(0), slot(1, false), slot(2)], 1)).toEqual([0, 1]);
  expect(battleTransitionSurvivors([slot(0), slot(2)], 2)).toEqual([0, 2]); // absent slot 1 is zero-filled
});

it('caps shadow OAM at ten blocks, includes Pikachu last, and uses a byte register', () => {
  const table = Array.from({ length: 16 }, (_, i) => slot(i));
  expect(battleTransitionOamSlots([...table].reverse())).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  expect(battleTransitionSurvivors(table, 9)).toEqual([0, 9]);
  expect(battleTransitionSurvivors(table, 10)).toEqual([0]);
  expect(battleTransitionSurvivors(table, 15)).toEqual([0]);
  expect(battleTransitionSurvivors(table, 256)).toEqual([0]);
  expect(battleTransitionOamSlots([slot(15), slot(2), slot(0), slot(1, false)])).toEqual([0, 2, 15]);
});
