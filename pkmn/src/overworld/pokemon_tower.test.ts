import { readFileSync } from 'node:fs';
import { vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import type { MapData } from '../core/types';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from '../story/text_handlers';
import type { TrainerSightState } from './map_trainers';
import { getRivalStarter, setRivalStarter } from '../core/player_state';
import { getTrainerClass } from '../battle';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { getMapScript, hasFlag, restoreFlags, restoreMapScripts, setFlag, setMapScript } from '../events';
import { getTextProgramData } from '../text/program_data';
import * as audio from '../audio';
import { MusicEngine } from '../audio/music_engine';
import { getTextHandler } from '../story/text_handlers';
import '../story/pokemon_tower_2f';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import { getMapPalette } from '../renderer/palettes';
import { getMapMusic } from '../main';
import { mapChangeSound } from './map_change_sound';
import { mapTextKind } from '../text/map_text_calls';
import { resolveLastMap, EXTRACTABLE_MAPS } from '../rom/extractors/maps';
import { PIKACHU_MOVEMENT_PROGRAMS } from '../rom/rom_offsets';
import { selectPikachuEmotion, pikachuAnimScriptFor, restorePikachuHappiness,
  getPikachuHappiness, getPikachuMood } from '../pikachu/pikachu_happiness';
import { clearPikachuEmotion, isPikachuEmotionExpired, pikachuEmotionNumber, pikachuEmotionPhase,
  startPikachuEmotion, takeBillEmotionCry, tickPikachuEmotionEntry, updatePikachuEmotionAnim } from '../pikachu/pikachu_emotion';
import { POKEMON_TOWER_2F, pokemonTower2FScript } from './pokemon_tower_2f';
import { BEAT_POKEMON_TOWER_RIVAL, POKEMON_TOWER_2F_DEFAULT, POKEMON_TOWER_2F_DEFEATED_RIVAL,
  POKEMON_TOWER_2F_RIVAL_EXITS, POKEMON_TOWER_RIVAL_ON_LEFT, pokemonTowerRivalText } from '../story/pokemon_tower_2f';
import { RIVAL_STARTER } from '../battle/trainer_flow';
import { joyIgnore, setJoyIgnore } from '../input/joy_ignore';
import { TOGGLE, hideObject, initializeToggleableObjectFlags, isObjectHidden, toggleableObjectList } from './toggleable_objects';
import { noBattles, setNoBattles } from './no_battles';
import { setLastBattleWon } from '../script/script_controller';
import { pokemonTower5FScript, IN_PURIFIED_ZONE, POKEMON_TOWER_5F_PURIFIED_ZONE } from './pokemon_tower_5f';
import { pokemonTower6FMarowakReturn, pokemonTower6FScript, BEAT_GHOST_MAROWAK,
  POKEMON_TOWER_6F_MAROWAK_BATTLE, RESTLESS_SOUL_LEVEL } from './pokemon_tower_6f';
import { RESTLESS_SOUL } from '../battle/battle_state';
import type { GameButton } from '../core';
import type { Player } from './player';
import type { Npc } from './npc';
import type { TextBox } from '../text';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const programs = (commands: ScriptCommand[]): string[] => commands.flatMap(command =>
  command.type === 'printText' ? [command.program] : []);
const context = (): TextHandlerContext & TrainerSightState => ({ hasFlag, bag: host.bag, ownedCount: 0, facing: 'down',
  step: { x: 14, y: 5 }, party: host.playerParty, seenByTrainer: false, engagedNpc: null });
const fakePlayer = (x: number, y: number, direction: Player['direction'] = 'down'): Player =>
  ({ mapStepX: x, mapStepY: y, direction } as unknown as Player);
async function settleTransition(): Promise<void> {
  for (let frame = 0; frame < 180; frame++) {
    await Promise.resolve();
    if (host.state !== 'transition') return;
    tick();
  }
  throw new Error(`Tower warp did not settle: ${host.state}, ${host.gameMap.mapData?.name}`);
}
async function moveOne(direction: 'up' | 'down' | 'left' | 'right'): Promise<void> {
  const source = host.gameMap.mapData?.name;
  const before = [host.player.mapStepX, host.player.mapStepY];
  host.player.direction = direction;
  for (let frame = 0; frame < 100; frame++) {
    tick([direction]); await Promise.resolve();
    if (host.gameMap.mapData?.name !== source || host.player.mapStepX !== before[0] || host.player.mapStepY !== before[1]) break;
  }
  for (let frame = 0; frame < 3; frame++) { tick(); await Promise.resolve(); }
  await settleTransition();
}

beforeAll(async () => { await loadMainBattleRig(); });
beforeEach(() => {
  resetMainBattleRig(); restoreFlags([]); restoreMapScripts({}); setRivalStarter(undefined);
  initializeToggleableObjectFlags(); setJoyIgnore('none');
  setLastBattleWon(true);
  restorePikachuHappiness(90, 0x80); clearPikachuEmotion();
});

describe('Pokemon Tower 5F purified zone script', () => {
  it.each([[10, 8], [11, 8], [10, 9], [11, 9]] as const)('runs the source activation at (%i,%i)', (x, y) => {
    const action = pokemonTower5FScript(fakePlayer(x, y), [], context());
    expect(action?.type).toBe('script');
    if (action?.type !== 'script') throw new Error('expected purified-zone script');
    expect(action.commands.map(command => command.type)).toEqual([
      'joyIgnore', 'healParty', 'gbFade', 'wait', 'gbFade', 'displayOpen', 'printText', 'displayClose', 'joyIgnore',
    ]);
    expect(noBattles()).toBe(true);
    expect(action.commands.slice(0, 5)).toEqual([
      { type: 'joyIgnore', mask: 'dpad' }, { type: 'healParty', inPass: true },
      { type: 'gbFade', direction: 'out', palette: 'white' }, { type: 'wait', frames: 6, native: true },
      { type: 'gbFade', direction: 'in', palette: 'white' },
    ]);
    expect(programs(action.commands)).toEqual(['PokemonTower5FPurifiedZoneText']);
    expect(hasFlag(IN_PURIFIED_ZONE)).toBe(true);
  });

  it('activates once while inside, clears both bits on an outside pass, and reactivates on return', () => {
    const zone = fakePlayer(10, 8);
    expect(pokemonTower5FScript(zone, [], context())?.type).toBe('script');
    expect(pokemonTower5FScript(zone, [], context())).toBeNull();
    setNoBattles(true);
    expect(pokemonTower5FScript(fakePlayer(9, 8), [], context())).toBeNull();
    expect([noBattles(), hasFlag(IN_PURIFIED_ZONE)]).toEqual([false, false]);
    expect(pokemonTower5FScript(zone, [], context())?.type).toBe('script');
  });

  it('holds zone activation during a blackout pass for J2', () => {
    expect(pokemonTower5FScript(fakePlayer(10, 8), [], context(), true)).toBeNull();
    expect([hasFlag(IN_PURIFIED_ZONE), noBattles()]).toEqual([false, false]);
  });

  it('keeps the cartridge coordinates as independent test data', () => {
    expect(POKEMON_TOWER_5F_PURIFIED_ZONE).toEqual([[10, 8], [11, 8], [10, 9], [11, 9]]);
  });
});

describe('Pokemon Tower 6F Marowak script', () => {
  it('shows text 6 before state 4 and a fixed level-30 wild RESTLESS_SOUL', () => {
    const action = pokemonTower6FScript(fakePlayer(10, 16), [], context());
    expect(action?.type).toBe('script');
    if (action?.type !== 'script') throw new Error('expected Marowak script');
    expect(action.commands).toEqual([
      { type: 'displayOpen', autoBox: true, spriteIndex: 6 },
      { type: 'printText', program: 'PokemonTower6FBeGoneText' },
      { type: 'displayClose', outerWait: true },
      { type: 'setMapScript', map: 'PokemonTower6F', state: POKEMON_TOWER_6F_MAROWAK_BATTLE },
      { type: 'startWildBattle', species: RESTLESS_SOUL, level: 30 },
      expect.objectContaining({ type: 'expand' }),
    ]);
    const battle = action.commands.find(command => command.type === 'startWildBattle');
    expect(battle).toEqual({ type: 'startWildBattle', species: RESTLESS_SOUL, level: RESTLESS_SOUL_LEVEL });
    expect(pokemonTower6FScript(fakePlayer(10, 16), [], context())?.type).toBe('script');
    setFlag(BEAT_GHOST_MAROWAK);
    expect(pokemonTower6FScript(fakePlayer(10, 16), [], context())).toBeNull();
  });

  it('keeps the cartridge result-zero POKE DOLL skip as the win branch', () => {
    setLastBattleWon(true);
    const commands = pokemonTower6FMarowakReturn();
    expect(commands.slice(0, 5)).toEqual([
      { type: 'joyIgnore', mask: 'all' }, { type: 'updateSprites' }, { type: 'joyIgnore', mask: 'dpad' },
      { type: 'setFlag', flag: BEAT_GHOST_MAROWAK },
      { type: 'displayOpen', autoBox: true, spriteIndex: 7 },
    ]);
    expect(programs(commands)).toEqual(['PokemonTower6FGhostWasCubonesMotherText', 'PokemonTower6FSoulWasCalmedText']);
    expect(commands.some(command => command.type === 'playCry' && command.species === RESTLESS_SOUL)).toBe(true);
    expect(commands.some(command => command.type === 'wait' && command.frames === 30 && command.native)).toBe(true);
    expect(commands[commands.length - 2]).toEqual({ type: 'joyIgnore', mask: 'none' });
  });

  it('pushes RIGHT without step hooks after RUN', () => {
    setLastBattleWon(false);
    const commands = pokemonTower6FMarowakReturn();
    expect(commands).toContainEqual({ type: 'setMapScript', map: 'PokemonTower6F', state: 3 });
    expect(commands).toContainEqual({ type: 'pushPlayer', direction: 'right', releaseJoyIgnore: true });
    expect(commands).not.toContainEqual({ type: 'setFlag', flag: BEAT_GHOST_MAROWAK });
    expect(commands.slice(-2)).toEqual([
      { type: 'wait', frames: 3, native: true }, { type: 'setMapScript', map: 'PokemonTower6F', state: 0 },
    ]);
  });

  it('holds the battle trigger during a blackout pass for J2', () => {
    setMapScript('PokemonTower6F', POKEMON_TOWER_6F_MAROWAK_BATTLE);
    setJoyIgnore('all');
    expect(pokemonTower6FScript(fakePlayer(10, 16), [], context(), true)).toBeNull();
    expect([getMapScript('PokemonTower6F'), joyIgnore(), hasFlag(BEAT_GHOST_MAROWAK)]).toEqual([0, 'none', false]);
  });
});

describe('D2 extracted Tower floors', () => {
  it('maps all seven source headers, resolves 6F up to 7F, and preserves the exact warps', () => {
    const one = map('PokemonTower1F'), two = map('PokemonTower2F'), three = map('PokemonTower3F'), four = map('PokemonTower4F');
    const five = map('PokemonTower5F'), six = map('PokemonTower6F'), seven = map('PokemonTower7F');
    expect([EXTRACTABLE_MAPS.PokemonTower1F, EXTRACTABLE_MAPS.PokemonTower2F]).toEqual([0x8e, 0x8f]);
    expect([EXTRACTABLE_MAPS.PokemonTower3F, EXTRACTABLE_MAPS.PokemonTower4F,
      EXTRACTABLE_MAPS.PokemonTower5F, EXTRACTABLE_MAPS.PokemonTower6F, EXTRACTABLE_MAPS.PokemonTower7F]).toEqual([0x90, 0x91, 0x92, 0x93, 0x94]);
    for (const floor of [one, two, three, four, five, six, seven]) expect([floor.width, floor.height, floor.tileset]).toEqual([10, 9, 'CEMETERY']);
    expect(one.warps).toEqual([
      { x: 10, y: 17, destMap: 'LavenderTown', destWarpId: 1 },
      { x: 11, y: 17, destMap: 'LavenderTown', destWarpId: 1 },
      { x: 18, y: 9, destMap: 'PokemonTower2F', destWarpId: 1 },
    ]);
    expect(two.warps).toEqual([
      { x: 3, y: 9, destMap: 'PokemonTower3F', destWarpId: 0 },
      { x: 18, y: 9, destMap: 'PokemonTower1F', destWarpId: 2 },
    ]);
    expect(three.warps).toEqual([
      { x: 3, y: 9, destMap: 'PokemonTower2F', destWarpId: 0 },
      { x: 18, y: 9, destMap: 'PokemonTower4F', destWarpId: 1 },
    ]);
    expect(four.warps).toEqual([
      { x: 3, y: 9, destMap: 'PokemonTower5F', destWarpId: 0 },
      { x: 18, y: 9, destMap: 'PokemonTower3F', destWarpId: 1 },
    ]);
    expect(five.warps).toEqual([
      { x: 3, y: 9, destMap: 'PokemonTower4F', destWarpId: 0 },
      { x: 18, y: 9, destMap: 'PokemonTower6F', destWarpId: 0 },
    ]);
    expect(six.warps).toEqual([
      { x: 18, y: 9, destMap: 'PokemonTower5F', destWarpId: 1 },
      { x: 9, y: 16, destMap: 'PokemonTower7F', destWarpId: 0 },
    ]);
    expect(seven.warps).toEqual([{ x: 9, y: 16, destMap: 'PokemonTower6F', destWarpId: 1 }]);
    expect(seven.npcs.map(npc => [npc.id, npc.x, npc.y, npc.direction, npc.textId, npc.objectId])).toEqual([
      ['jessie', 10, 8, 'down', 1, 1], ['james', 11, 8, 'down', 2, 2], ['mr_fuji', 10, 3, 'down', 3, 3],
    ]);
    for (const floor of ['PokemonTower1F', 'PokemonTower2F', 'PokemonTower3F', 'PokemonTower4F', 'PokemonTower5F', 'PokemonTower6F', 'PokemonTower7F'])
      expect(resolveLastMap(floor)).toBe('LavenderTown');
    expect(map('LavenderTown').warps[1]).toMatchObject({ x: 14, y: 5, destMap: 'PokemonTower1F', destWarpId: 0 });
    expect(three.signs).toEqual([]); expect(four.signs).toEqual([]);
    expect(three.hiddenEvents).toBeUndefined(); expect(four.hiddenEvents).toBeUndefined();
    expect(five.hiddenEvents).toEqual([{ x: 4, y: 12, item: 'ELIXER', flag: 'HIDDEN_ITEM_POKEMON_TOWER_5F_ELIXER' }]);
    expect(six.hiddenEvents).toBeUndefined();
    expect(PIKACHU_MOVEMENT_PROGRAMS.pokemonTower2F.length).toBe(5);
  });

  it('keeps each object_event in order, including the receptionist sprite with ordinary text', () => {
    expect(map('PokemonTower1F').npcs.map(npc => [npc.id, npc.sprite, npc.x, npc.y, npc.direction, npc.textId, npc.objectId]))
      .toEqual([
        ['link_receptionist', 'link_receptionist', 15, 13, 'up', 1, 1],
        ['middle_aged_woman', 'middle_aged_woman', 6, 8, undefined, 2, 2],
        ['balding_guy', 'balding_guy', 8, 12, undefined, 3, 3],
        ['girl', 'girl', 13, 7, undefined, 4, 4],
        ['channeler', 'channeler', 17, 7, 'left', 5, 5],
      ]);
    expect(map('PokemonTower2F').npcs.map(npc => [npc.id, npc.sprite, npc.x, npc.y, npc.direction, npc.textId, npc.objectId]))
      .toEqual([['rival', 'blue', 14, 5, undefined, 1, 1], ['channeler', 'channeler', 3, 7, 'right', 2, 2]]);
    expect(map('PokemonTower3F').npcs.filter(npc => npc.trainerClass).map(npc =>
      [npc.id, npc.x, npc.y, npc.direction, npc.trainerClass, npc.trainerParty, npc.sightRange, npc.objectId]))
      .toEqual([
        ['channeler1', 12, 3, 'left', 'CHANNELER', 4, 2, 1],
        ['channeler2', 9, 8, 'down', 'CHANNELER', 5, 3, 2],
        ['channeler3', 10, 13, 'down', 'CHANNELER', 7, 2, 3],
      ]);
    expect(map('PokemonTower4F').npcs.filter(npc => npc.trainerClass).map(npc =>
      [npc.id, npc.x, npc.y, npc.direction, npc.trainerClass, npc.trainerParty, npc.sightRange, npc.objectId]))
      .toEqual([
        ['channeler1', 5, 10, 'right', 'CHANNELER', 8, 2, 1],
        ['channeler2', 15, 7, 'down', 'CHANNELER', 9, 2, 2],
        ['channeler3', 14, 12, 'left', 'CHANNELER', 11, 2, 3],
      ]);
    expect(map('PokemonTower5F').npcs.filter(npc => npc.trainerClass).map(npc =>
      [npc.id, npc.x, npc.y, npc.direction, npc.trainerParty, npc.sightRange, npc.objectId]))
      .toEqual([
        ['channeler2', 17, 7, 'left', 13, 2, 2], ['channeler3', 14, 3, 'left', 15, 3, 3],
        ['channeler4', 6, 10, 'right', 16, 2, 4], ['channeler5', 9, 16, 'right', 17, 2, 5],
      ]);
    expect(map('PokemonTower5F').npcs.find(npc => npc.id === 'channeler1')?.textId).toBe(1);
    expect(map('PokemonTower6F').npcs.filter(npc => npc.trainerClass).map(npc =>
      [npc.id, npc.x, npc.y, npc.direction, npc.trainerParty, npc.sightRange, npc.objectId]))
      .toEqual([
        ['channeler1', 12, 10, 'right', 18, 3, 1], ['channeler2', 9, 5, 'down', 19, 3, 2],
        ['channeler3', 16, 5, 'left', 20, 2, 3],
      ]);
    expect(map('PokemonTower6F').npcs.filter(npc => npc.object).map(npc =>
      [npc.id, npc.x, npc.y, npc.item, npc.objectId]))
      .toEqual([['rare_candy', 6, 8, 'RARE_CANDY', 4], ['x_accuracy', 14, 14, 'X_ACCURACY', 5]]);
    expect(map('PokemonTower1F').npcs[0]?.dialogue).toContain('memory of POKéMON');
    expect(getTextHandler('PokemonTower1F', 1)).toBeUndefined();
    expect(mapTextKind('PokemonTower1F', 1, getTextProgramData())).toBe('text');
    expect(mapTextKind('PokemonTower2F', 1, getTextProgramData())).toBeUndefined();
    expect(getTextHandler('PokemonTower2F', 1)).toBeDefined();
    expect(mapTextKind('PokemonTower2F', 2, getTextProgramData())).toBe('text');
    expect(toggleableObjectList('PokemonTower2F')).toEqual([{ object: 1, index: 0x39 }]);
    expect(toggleableObjectList('PokemonTower3F')).toEqual([{ object: 4, index: 0x3a }]);
    expect(toggleableObjectList('PokemonTower4F')).toEqual([
      { object: 4, index: 0x3b }, { object: 5, index: 0x3c }, { object: 6, index: 0x3d },
    ]);
    expect(toggleableObjectList('PokemonTower5F')).toEqual([{ object: 6, index: 0x3e }]);
    expect(toggleableObjectList('PokemonTower6F')).toEqual([{ object: 4, index: 0x3f }, { object: 5, index: 0x40 }]);
    expect(toggleableObjectList('PokemonTower7F')).toEqual([
      { object: 1, index: 0x41 }, { object: 2, index: 0x42 }, { object: 3, index: 0x43 },
    ]);
    expect(TOGGLE.POKEMON_TOWER_2F_RIVAL).toBe(0x39);
    expect(isObjectHidden('PokemonTower2F', 1)).toBe(false);
  });

  it('uses the cemetery palette, Tower music and source-tile warp sounds', () => {
    expect(getMapPalette('PokemonTower1F')).toBe('GRAYMON');
    expect(getMapPalette('PokemonTower2F')).toBe('GRAYMON');
    expect(getMapPalette('PokemonTower3F')).toBe('GRAYMON');
    expect(getMapPalette('PokemonTower4F')).toBe('GRAYMON');
    expect(getMapPalette('PokemonTower5F')).toBe('GRAYMON');
    expect(getMapPalette('PokemonTower6F')).toBe('GRAYMON');
    expect(getMapPalette('PokemonTower7F')).toBe('GRAYMON');
    expect(mapChangeSound('CEMETERY', 0x0b)).toBe('go_outside');
    expect(mapChangeSound('OVERWORLD', 0x0b)).toBe('go_inside');
    expect(map('LavenderTown').warps[1]?.destMap).toBe('PokemonTower1F');
  });
});

describe('Pokemon Tower through the real main map loader', () => {
  it('talks to the receptionist over the counter and opens her ordinary text', async () => {
    await world('PokemonTower1F', 15, 12, []);
    host.player.direction = 'down';
    const live = host as typeof host & { textBox: TextBox };
    const shown: string[] = [];
    const show = live.textBox.show.bind(live.textBox);
    vi.spyOn(live.textBox, 'show').mockImplementation((text, options) => {
      shown.push(text);
      return show(text, options);
    });
    tick(['a']);
    until(() => shown.length > 0, () => frameNow() % 8 < 4 ? ['a'] : [], 500);
    expect(shown[0]).toBe('POKéMON TOWER was\nerected in the\nmemory of POKéMON\nthat had died.');
  });

  it('enters from Lavender, climbs and returns by the stairs, and leaves by either door mat', async () => {
    const sound = vi.spyOn(audio, 'playSFX').mockResolvedValue();
    await world('LavenderTown', 14, 6, []);
    await moveOne('up');
    expect(host.gameMap.mapData?.name).toBe('PokemonTower1F');
    expect(sound).toHaveBeenCalledWith('go_outside');
    expect(getMapPalette('PokemonTower1F')).toBe('GRAYMON');

    await world('PokemonTower1F', 18, 8, []);
    sound.mockClear();
    await moveOne('down');
    expect(host.gameMap.mapData?.name).toBe('PokemonTower2F');
    expect(sound).toHaveBeenCalledWith('go_outside');
    expect(getMapPalette('PokemonTower2F')).toBe('GRAYMON');

    await world('PokemonTower2F', 18, 8, []);
    sound.mockClear();
    await moveOne('down');
    expect(host.gameMap.mapData?.name).toBe('PokemonTower1F');
    expect(sound).toHaveBeenCalledWith('go_outside');

    for (const x of [10, 11]) {
      await world('PokemonTower1F', x, 16, []);
      sound.mockClear();
      await moveOne('down');
      expect(host.gameMap.mapData?.name).toBe('LavenderTown');
      expect(sound).toHaveBeenCalledWith('go_outside');
    }
  });

  it('starts the rival battle as RIVAL2 with the selected trainer party, not a ghost battle', async () => {
    setRivalStarter(RIVAL_STARTER.FLAREON);
    await world('PokemonTower2F', 15, 5, [mon(25, 100)]);
    until(() => host.state === 'battle', () => frameNow() % 8 < 4 ? ['a'] : [], 10000);
    const trainer = getTrainerClass('RIVAL2')!;
    expect(host.session?.state.wCurOpponent).toBe(trainer.id + 200);
    expect(host.session?.state.mem[W_TRAINER_NO]).toBe(RIVAL_STARTER.FLAREON + 1);
    expect(trainer.parties[RIVAL_STARTER.FLAREON]).toMatchObject([
      { species: 'FEAROW', level: 25 }, { species: 'MAGNEMITE', level: 23 },
      { species: 'SHELLDER', level: 22 }, { species: 'SANDSHREW', level: 20 }, { species: 'EEVEE', level: 25 },
    ]);
    host.state = 'overworld';
  });

  it('keeps Tower music running across floors and connects the stairs through 7F', async () => {
    await audio.preloadMusic('pokemontower');
    audio.stopAllMusic();
    const starts = vi.spyOn(MusicEngine.prototype, 'play');
    const sound = vi.spyOn(audio, 'playSFX').mockResolvedValue();
    await world('PokemonTower1F', 18, 8, []);
    for (let frame = 0; frame < 100; frame++) { tick(); await Promise.resolve(); }
    expect(audio.isMusicPlaying()).toBe(true);
    const startsOn1F = starts.mock.calls.length;
    await moveOne('down');
    expect(host.gameMap.mapData?.name).toBe('PokemonTower2F');
    for (let frame = 0; frame < 24; frame++) { tick(); await Promise.resolve(); }
    expect(starts.mock.calls.length).toBe(startsOn1F);

    await world('PokemonTower2F', 3, 8, []);
    await moveOne('down');
    expect(host.gameMap.mapData?.name).toBe('PokemonTower3F');
    const startsOn3F = starts.mock.calls.length;
    await world('PokemonTower3F', 18, 8, []);
    await moveOne('down');
    expect(host.gameMap.mapData?.name).toBe('PokemonTower4F');
    for (let frame = 0; frame < 24; frame++) { tick(); await Promise.resolve(); }
    expect(starts.mock.calls.length).toBe(startsOn3F);
    expect(audio.isMusicPlaying()).toBe(true);

    await world('PokemonTower4F', 3, 8, []);
    await moveOne('down');
    expect(host.gameMap.mapData?.name).toBe('PokemonTower5F');
    expect(sound).toHaveBeenCalledWith('go_outside');
    expect(getMapPalette('PokemonTower5F')).toBe('GRAYMON');
    for (let frame = 0; frame < 24; frame++) { tick(); await Promise.resolve(); }
    expect(starts.mock.calls.length).toBe(startsOn3F);

    await world('PokemonTower5F', 18, 8, []);
    sound.mockClear();
    await moveOne('down');
    expect(host.gameMap.mapData?.name).toBe('PokemonTower6F');
    expect(sound).toHaveBeenCalledWith('go_outside');
    expect(getMapPalette('PokemonTower6F')).toBe('GRAYMON');
    for (let frame = 0; frame < 24; frame++) { tick(); await Promise.resolve(); }
    expect(starts.mock.calls.length).toBe(startsOn3F);

    setFlag(BEAT_GHOST_MAROWAK);
    await world('PokemonTower6F', 10, 16, []);
    expect(host.gameMap.isWalkable(20, 32)).toBe(true);
    await moveOne('left');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, getMapPalette('PokemonTower7F'),
      getMapMusic('PokemonTower7F')]).toEqual(['PokemonTower7F', 9, 16, 'GRAYMON', 'pokemontower']);
    for (let frame = 0; frame < 24; frame++) { tick(); await Promise.resolve(); }
    expect(starts.mock.calls.length).toBe(startsOn3F);

    await world('PokemonTower7F', 10, 16, []);
    expect(host.gameMap.isWalkable(20, 32)).toBe(true);
    await moveOne('left');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['PokemonTower6F', 9, 16]);
    for (let frame = 0; frame < 24; frame++) { tick(); await Promise.resolve(); }
    expect(starts.mock.calls.length).toBe(startsOn3F);
    expect(host.state).toBe('overworld');
    expect(joyIgnore()).toBe('none');
  });
});

describe('Pokemon Tower 2F rival text and state machine', () => {
  it.each([
    [RIVAL_STARTER.JOLTEON, 1, [['FEAROW', 25], ['SHELLDER', 23], ['VULPIX', 22], ['SANDSHREW', 20], ['EEVEE', 25]]],
    [RIVAL_STARTER.FLAREON, 2, [['FEAROW', 25], ['MAGNEMITE', 23], ['SHELLDER', 22], ['SANDSHREW', 20], ['EEVEE', 25]]],
    [RIVAL_STARTER.VAPOREON, 3, [['FEAROW', 25], ['VULPIX', 23], ['MAGNEMITE', 22], ['SANDSHREW', 20], ['EEVEE', 25]]],
    [undefined, 2, [['FEAROW', 25], ['MAGNEMITE', 23], ['SHELLDER', 22], ['SANDSHREW', 20], ['EEVEE', 25]]],
  ] as const)('starts the RIVAL2 cartridge team for starter %s', (starter, expectedIndex, expectedParty) => {
    setRivalStarter(starter);
    const commands = pokemonTowerRivalText(context());
    const battle = commands.find(command => command.type === 'startBattle');
    expect(battle).toMatchObject({ trainerClass: 'RIVAL2', partyIndex: expectedIndex, trainerName: 'GARY',
      endBattleLabels: { win: 'PokemonTower2FRivalText.DefeatedText', lose: 'PokemonTower2FRivalText.VictoryText' } });
    expect(getRivalStarter()).toBe(starter); // The Flareon fallback is not written into the save.
    expect(host.session).toBeNull(); // This is a trainer battle, not an IsGhostBattle encounter.
    expect((JSON.parse(readFileSync('data/trainers.json', 'utf8')) as Record<string, { parties: { species: string; level: number }[][] }>).RIVAL2
      ?.parties[expectedIndex]?.map(pokemon => [pokemon.species, pokemon.level])).toEqual(expectedParty);
    expect(programs(commands)).toContain('PokemonTower2FRivalText.WhatBringsYouHereText');
  });

  it.each([
    [15, 5, 'left', 'right', true], [14, 6, 'up', 'down', false],
  ] as const)('meets the rival at (%i,%i), with the player\'s facing left to the display after the six-frame delay', (x, y, playerFacing, rivalFacing, onLeft) => {
    const player = fakePlayer(x, y);
    const action = pokemonTower2FScript(player, [], context());
    expect(action?.type).toBe('script');
    if (action?.type !== 'script') throw new Error('expected meeting script');
    const commands = action.commands;
    expect(commands.slice(0, 4).map(command => command.type)).toEqual(['callback', 'faceNpc', 'wait', 'displayOpen']);
    expect(commands[1]).toMatchObject({ type: 'faceNpc', npcId: 'rival', direction: rivalFacing, write: 'live' });
    expect(commands[2]).toMatchObject({ type: 'wait', frames: 6 });
    expect(player.direction).toBe('down'); // The player picture has not turned yet.
    const first = commands[0];
    if (first.type !== 'callback') throw new Error('expected meeting callback');
    first.fn();
    expect([player.direction, hasFlag(POKEMON_TOWER_RIVAL_ON_LEFT)]).toEqual(['down', onLeft]);
    expect(commands[3]).toMatchObject({ type: 'displayOpen', playerFacing });
    expect(programs(commands)).toEqual(['PokemonTower2FRivalText.WhatBringsYouHereText']);
  });

  it('reuses Text 1 for the Pokédex line after victory and never starts another battle', () => {
    setFlag(BEAT_POKEMON_TOWER_RIVAL);
    const direct = getTextHandler('PokemonTower2F', 1)!(context());
    expect(programs(direct)).toEqual(['PokemonTower2FRivalText.HowsYourDexText']);
    expect(direct.some(command => command.type === 'startBattle')).toBe(false);
    expect(pokemonTower2FScript(fakePlayer(15, 5), [], context())).toBeNull();
  });

  it.each([
    [true, ['down', 'down', 'right', 'right', 'right', 'right', 'down', 'down']],
    [false, ['right', 'down', 'down', 'right', 'down', 'down', 'right', 'right']],
  ] as const)('uses the source exit path with ON_LEFT=%s and masks every button during the walk', (onLeft, path) => {
    restoreFlags(onLeft ? [POKEMON_TOWER_RIVAL_ON_LEFT] : []);
    setMapScript(POKEMON_TOWER_2F, POKEMON_TOWER_2F_DEFEATED_RIVAL);
    const action = pokemonTower2FScript(fakePlayer(14, 5), [], context());
    if (action?.type !== 'script') throw new Error('expected rival exit script');
    const commands = action.commands;
    expect(commands.map(command => command.type)).toEqual([
      'joyIgnore', 'setFlag', 'expand', ...(onLeft ? [] : ['tryPikachuMovement']), 'joyIgnore', 'callback', 'setMapScript', 'moveNpc',
    ]);
    expect(commands[0]).toMatchObject({ type: 'joyIgnore', mask: 'dpad' });
    expect(commands.find(command => command.type === 'tryPikachuMovement')).toEqual(onLeft
      ? undefined : { type: 'tryPikachuMovement', caller: 'pokemonTower2F' });
    expect(commands.find(command => command.type === 'moveNpc')).toMatchObject({
      type: 'moveNpc', npcId: 'rival', path, options: { keepStatus: true, bytesToFF: true },
    });
    const allMask = commands.findIndex(command => command.type === 'joyIgnore' && command.mask === 'all');
    const move = commands.findIndex(command => command.type === 'moveNpc');
    expect(allMask).toBeGreaterThanOrEqual(0);
    expect(allMask).toBeLessThan(move); // START is masked before MoveSprite begins.
    const expansion = commands.find(command => command.type === 'expand');
    if (expansion?.type !== 'expand') throw new Error('expected deferred post-win text');
    setFlag(BEAT_POKEMON_TOWER_RIVAL);
    expect(programs(expansion.build())).toEqual(['PokemonTower2FRivalText.HowsYourDexText']);
  });

  it('resets a loss, keeps the rival visible and allows the encounter again', () => {
    setMapScript(POKEMON_TOWER_2F, POKEMON_TOWER_2F_DEFEATED_RIVAL);
    setJoyIgnore('all');
    expect(pokemonTower2FScript(fakePlayer(15, 5), [], context(), true)).toBeNull();
    expect([getMapScript(POKEMON_TOWER_2F), joyIgnore(), isObjectHidden(POKEMON_TOWER_2F, 1)])
      .toEqual([POKEMON_TOWER_2F_DEFAULT, 'none', false]);
    expect(pokemonTower2FScript(fakePlayer(15, 5), [], context())?.type).toBe('script');
  });

  it('waits for the scripted walk before hiding the rival, then restores music and state', () => {
    setMapScript(POKEMON_TOWER_2F, POKEMON_TOWER_2F_RIVAL_EXITS);
    let scripted = true;
    const walking = [{ data: { id: 'rival' }, movement: { get scripted() { return scripted; } } } as unknown as Npc];
    expect(pokemonTower2FScript(fakePlayer(14, 5), walking, context())).toBeNull();
    scripted = false;
    const action = pokemonTower2FScript(fakePlayer(14, 5), walking, context());
    if (action?.type !== 'script') throw new Error('expected exit completion');
    expect(action.commands).toEqual([
      { type: 'hideObject', toggle: TOGGLE.POKEMON_TOWER_2F_RIVAL },
      { type: 'joyIgnore', mask: 'none' }, { type: 'restoreMapMusic' },
      { type: 'setMapScript', map: POKEMON_TOWER_2F, state: POKEMON_TOWER_2F_DEFAULT },
    ]);
    hideObject(TOGGLE.POKEMON_TOWER_2F_RIVAL);
    expect(isObjectHidden(POKEMON_TOWER_2F, 1)).toBe(true);
  });
});

describe('Pokemon Tower 2F rival through the real main loop', () => {
  beforeEach(() => restoreFlags(['GOT_STARTER', 'GOT_POKEDEX', 'FOLLOWED_OAK_INTO_LAB', 'BATTLED_RIVAL_IN_OAKS_LAB'])); // Pikachu follows
  const strong = () => { const pikachu = mon(25, 100); pikachu.moves = [{ id: 'SWIFT', pp: 20, maxPp: 20 }]; return pikachu; };
  const pulse = (...extra: GameButton[]): GameButton[] => frameNow() % 8 < 4 ? ['a', ...extra] : [];
  const rivalNpc = () => host.overworldDeps().npcs.find(npc => npc.data.id === 'rival')!;
  const image = (npc: Npc) => (npc as unknown as { imageDirection: string }).imageDirection;
  const pikachuAt = () => [host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY];
  const musicLog = () => {
    const log: string[] = [];
    vi.spyOn(audio, 'playMusic').mockImplementation(async (name: string, start?: string) => { log.push(start ? `${name}/${start}` : name); });
    return log;
  };
  const DOWN_THEN_RIGHT = [[14, 6], [14, 7], [15, 7], [16, 7], [17, 7], [18, 7], [18, 8], [18, 9]];
  const RIGHT_THEN_DOWN = [[15, 5], [15, 6], [15, 7], [16, 7], [16, 8], [16, 9], [17, 9], [18, 9]];

  // [from x, from y, held, player faces, rival faces, his path, Pikachu before and after the step aside]
  it.each([
    [16, 5, 'left', 'left', 'right', DOWN_THEN_RIGHT, [16, 5], [16, 5]],
    [15, 6, 'left', 'up', 'down', RIGHT_THEN_DOWN, [15, 6], [14, 7]],
    [14, 7, 'up', 'up', 'down', RIGHT_THEN_DOWN, [14, 7], [14, 7]],
  ] as const)('from (%i,%i) going %s: meeting, win, walk-off and reload', async (x, y, held, playerFaces, rivalFaces, path, pikaBefore, pikaAfter) => {
    const music = musicLog();
    await world(POKEMON_TOWER_2F, x, y, [strong()]);
    const rival = rivalNpc();
    for (let frame = 0; frame < 60 && host.state !== 'script'; frame++) tick([held]);
    expect(host.state).toBe('script');
    expect(music).toEqual(['meetrival']);
    const met = frameNow(), before = host.player.direction, shown = image(rival);
    expect(rival.direction).toBe(rivalFaces); // the live facing, at once
    for (let frame = 0; frame < 6; frame++) {
      tick();
      expect([host.player.direction, image(rival)], `frame ${frameNow() - met}`).toEqual([before, shown]);
    }
    tick(); // the display's opening update
    expect([host.player.direction, image(rival)]).toEqual([playerFaces, rivalFaces]);
    expect(pikachuAt()).toEqual(pikaBefore);

    until(() => host.state === 'battle', () => pulse(), 10000);
    until(() => host.state !== 'battle', () => pulse(), 40000);
    expect(hasFlag(BEAT_POKEMON_TOWER_RIVAL)).toBe(false);
    until(() => joyIgnore() === 'dpad', () => pulse(), 2000);
    expect(hasFlag(BEAT_POKEMON_TOWER_RIVAL)).toBe(true);
    until(() => joyIgnore() === 'all', () => pulse(), 4000);
    expect(music[music.length - 1]).toBe('meetrival/rivalAlternate');
    expect(pikachuAt()).toEqual(pikaAfter);

    const steps: number[][] = [];
    for (let frame = 0; frame < 2000 && joyIgnore() === 'all'; frame++) {
      tick(pulse('start')); // MoveSprite_ masks START too
      expect(['script', 'overworld']).toContain(host.state);
      expect(host.player.direction, `frame ${frame}`).toBe(playerFaces); // nothing turns the player back
      const step = [rival.mapStepX, rival.mapStepY];
      if (step.join() !== (steps[steps.length - 1] ?? [14, 5]).join()) steps.push(step);
    }
    expect(steps).toEqual(path);
    until(() => host.state === 'overworld' && getMapScript(POKEMON_TOWER_2F) === 0, () => [], 100);
    expect([rival.hidden, isObjectHidden(POKEMON_TOWER_2F, 1), joyIgnore()]).toEqual([true, true, 'none']);

    for (let frame = 0; frame < 40; frame++) tick(); // still on the trigger square: no second meeting
    expect(host.state).toBe('overworld');
    const previous = globalThis.localStorage;
    let saved: string | null = null;
    globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
      removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
    try { host.writeSave(); await host.loadSavedGame(); } finally { globalThis.localStorage = previous; }
    expect([hasFlag(BEAT_POKEMON_TOWER_RIVAL), isObjectHidden(POKEMON_TOWER_2F, 1), getMapScript(POKEMON_TOWER_2F)]).toEqual([true, true, 0]);
  });

  it('a loss blacks out, leaves him there with the event clear, and the meeting runs again', async () => {
    musicLog();
    await world(POKEMON_TOWER_2F, 14, 7, [mon(25, 2)]);
    for (let frame = 0; frame < 60 && host.state !== 'script'; frame++) tick(['up']);
    until(() => host.state === 'battle', () => pulse(), 10000);
    expect(getMapScript(POKEMON_TOWER_2F)).toBe(POKEMON_TOWER_2F_DEFEATED_RIVAL);
    until(() => host.state !== 'battle', () => pulse(), 40000);
    for (let frame = 0; frame < 1500 && (host.gameMap.mapData?.name === POKEMON_TOWER_2F || host.state !== 'overworld'); frame++) {
      tick(pulse()); await new Promise(done => setTimeout(done, 1)); // blackoutAfterFade polls the fade on a 16 ms timer
    }
    expect(host.gameMap.mapData?.name).not.toBe(POKEMON_TOWER_2F);
    expect([getMapScript(POKEMON_TOWER_2F), hasFlag(BEAT_POKEMON_TOWER_RIVAL), joyIgnore(), isObjectHidden(POKEMON_TOWER_2F, 1)])
      .toEqual([0, false, 'none', false]);
    host.playerParty.splice(0);
    await world(POKEMON_TOWER_2F, 14, 7, [strong()]);
    for (let frame = 0; frame < 60 && host.state !== 'script'; frame++) tick(['up']);
    expect(host.state).toBe('script');
  });
});

describe('Tower Pikachu emotion 22', () => {
  it('wins every mood on 1F–7F, with sleep and other status taking precedence', () => {
    const floors = Array.from({ length: 7 }, (_, index) => `PokemonTower${index + 1}F`);
    for (const floor of floors) for (let mood = 0; mood <= 0xff; mood++) {
      restorePikachuHappiness(90, mood);
      expect(selectPikachuEmotion([], floor), `${floor} mood $${mood.toString(16)}`).toBe(22);
    }
    const asleep = mon(); asleep.status = 'SLP';
    const poisoned = mon(); poisoned.status = 'PSN';
    for (const floor of floors) {
      expect(selectPikachuEmotion([asleep], floor)).toBe(11);
      expect(selectPikachuEmotion([poisoned], floor)).toBe(28);
    }
    restorePikachuHappiness(90, 0x80);
    for (const mapName of ['LavenderTown', 'LavenderPokecenter', 'LavenderMart', 'MrFujisHouse',
      'LavenderCuboneHouse', 'NameRatersHouse']) expect(selectPikachuEmotion([], mapName)).not.toBe(22);
  });

  it('uses the scared portrait and cry 4, with no bubble, movement, or map-view exit', () => {
    const pika = mon();
    const script = pikachuAnimScriptFor(22);
    expect(script).toEqual({ baseFace: '/gfx/pikachu/unknown_e6e6f.png',
      overlays: [{ path: '/gfx/pikachu/unknown_e6fff.png', x: 0, y: 0 }],
      frames: [{ overlay: null, ticks: 8 }, { overlay: 0, ticks: 100 }], duration: 40 });
    const happy = getPikachuHappiness(), mood = getPikachuMood();
    startPikachuEmotion([pika], 'PokemonTower1F');
    expect(pikachuEmotionNumber()).toBe(22);
    const movement = vi.spyOn(host.pikachuFollower, 'startMovement');
    const captureBorder = vi.fn(), coveredUpdate = vi.fn();
    const deps = { follower: host.pikachuFollower, player: { x: 80, y: 80 }, playerFacing: 'left' as const,
      inGrass: () => false, captureBorder, coveredUpdate };
    for (let frame = 0; frame < 7; frame++) tickPikachuEmotionEntry(deps);
    expect(pikachuEmotionPhase()).toBe('portrait');
    expect(captureBorder).toHaveBeenCalledOnce();
    expect(movement).not.toHaveBeenCalled();
    expect(takeBillEmotionCry()).toBe(4);
    expect(takeBillEmotionCry()).toBeNull();
    for (let frame = 0; frame < 120; frame++) updatePikachuEmotionAnim();
    expect(isPikachuEmotionExpired()).toBe(true);
    expect(pikachuEmotionPhase()).toBe('portrait'); // Like emotion 27, it closes without SHOWMAPVIEW.
    expect([getPikachuHappiness(), getPikachuMood()]).toEqual([happy, mood]);
    clearPikachuEmotion();
  });

  it('uses the ROM movement program address and length for the win exit', () => {
    expect(PIKACHU_MOVEMENT_PROGRAMS.pokemonTower2F).toMatchObject({ length: 5 });
  });
});
