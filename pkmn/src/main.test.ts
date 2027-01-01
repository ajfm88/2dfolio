// Main's actual state dispatch; Vitest alone exposes lexical bindings (see config).
import { pinOverworldRandom } from './test/overworld_random_pin';
import type { Direction } from './core';
import { updateSprites, spriteTable } from './overworld/sprites';
import { spriteInFront } from './overworld/sprite_collision';
import { currentOverworldRandom } from './overworld/overworld_random';
import { tickAudio } from './audio';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } });
});
// Map-music CP3: main's map-music entries (DF, six passes, restores, blackout stop) are facade calls.
vi.mock('./audio', () => ({ loadSfx: async (name:string) => sfxData(name), setMasterVolume: vi.fn(), tickAudio: vi.fn(() => menuAudio.update()), getBattleAudioEngines: () => ({sfx:menuAudio.sfx,music:menuAudio.music,banks:menuAudio.fade.requests}), playSFX: vi.fn(), playMusic: vi.fn(), stopMusic: vi.fn(), isSoundFinished: vi.fn(() => true), isSfxPlaying: () => false,
  playMusicNew: vi.fn(), playDefaultMusic: vi.fn(), playDefaultMusicFadeOutCurrent: vi.fn(), restoreNurseMusic: vi.fn(), updateMusic6Times: vi.fn(),
  playBattleMusic: function* () {},
  stopAllMusic: vi.fn(), playMusicSfx: vi.fn(), channelSoundId: vi.fn(() => 0xb9),
  fadeOutAndStopMusic: vi.fn(), isAudioFadingOut: vi.fn(() => false), stopAllSounds: vi.fn(),
  isMusicChannelActive: vi.fn(() => false), isAudioChannelActive: vi.fn(() => false), preloadMusic: vi.fn(async () => {}),
  loadPikachuClip: vi.fn(async () => {}), startPikachuClip: vi.fn(() => false),
  playPikachuSoundClip: vi.fn(function* () { yield; }),
  playCry: vi.fn(function* () {}), requestCry: vi.fn() }));
vi.mock('./debug', () => ({ isNoClip: () => false, isNoEncounters: () => true, consumeDebugWarp: () => null }));
const cutClip = vi.hoisted(() => vi.fn());
vi.mock('./overworld/cut_picture_render', () => ({ loadCutPictureAssets: vi.fn(async () => {}), renderCutSprites: vi.fn() }));
vi.mock('./renderer', () => ({
  getMonsterPalette: () => 'YELLOWMON', clear: vi.fn(), drawFadeOverlay: vi.fn(), fillRect: vi.fn(), drawTile: vi.fn(), drawTileRemapped: vi.fn(), drawSprite: vi.fn(), getScale: () => 1,
  beginSpriteLog: vi.fn(), endSpriteLog: () => [], drawZzzBubble: vi.fn(),
  captureNative: (draw: () => void) => { draw(); return { width: 160, height: 144 } as HTMLCanvasElement; },
  getCtx: () => ({ drawImage() {}, save() {}, restore() {}, translate() {}, scale() {}, beginPath() {}, rect: cutClip, clip() {} }), getActivePalette: () => 'PALLET',
  getPaletteColors: () => [[0, 0, 0], [85, 85, 85], [170, 170, 170], [255, 255, 255]], captureSpriteDraws: () => [],
  overworldObjectPalettes: { obp0: 0xd0, obp1: 0xe0 },
  setActivePalette: vi.fn(), getMapPalette: () => 'PALLET',
  loadFont: async () => ({ width: 128, height: 128 }), loadTileset: vi.fn(async (url: string) => ({ width: 128, height: 128, url })),
  loadTilesetTransparent: async () => ({ width: 128, height: 128 }),
  getLoadedRawImageData: () => ({ width: 128, height: 128, data: new Uint8ClampedArray(128 * 128 * 4).fill(255) }),
  setAnimatedTilePixels: vi.fn(),
  withOverworldObjectPalette: (_register: number, _palette: unknown, draw: () => unknown) => draw(), applyBgShades: vi.fn(),
  loadSpriteMapped: async () => ({ width: 8, height: 16 }),
  obpMapping: (reg: number) => [0, 1, 2, 3].map(c => (reg >> (2 * c)) & 3),
  loadSprite: vi.fn(async (_url: string, _palette?: string) => ({ width: 16, height: 96 })),
  loadBattleSprite: async () => ({ width: 56 }),
  captureUi: (draw: () => void) => { uiTiles.clear(); draw(); return () => {}; },
}));
vi.mock('./battle/battle_ui', async importOriginal => {
  const actual = await importOriginal<typeof import('./battle/battle_ui')>();
  return { ...actual, createSilhouette: () => ({ width: 1, height: 1 }) as never }; // no canvas in node
});
import { loadStatusScreenAssets } from './menus/status_screen';
import { rig, sfxData } from './test/audio_rig';
import { loadBattleSessionData, loadBattleStandInData, createBattleSession, createSessionRandom } from './battle/battle_session';
import { BattleState } from './battle/battle_state';
import { writeBattleInputs, readBattleOutputs } from './battle/battle_bridge';
import { D } from './battle/battle_end_state';
import { battleWorld } from './test/battle_world_fixture';
import { PNG } from 'pngjs';
const menuAudio = rig();
import * as main from './main';
import * as input from './input';
import { EVENT_IN_SAFARI_ZONE, EVENT_SAFARI_GAME_OVER, getFirstLockTrashCanIndex, getMapScript, getNumSafariBalls,
  getNextSafariZoneGateScript, getSafariSteps, getSafariZoneGameOver, hasFlag, isNoNpcFacePlayer, restoreFlags, restoreSafariState,
  setFirstLockTrashCanIndex, setFlag, setMapScript, setNextSafariZoneGateScript, setNumSafariBalls,
  setNoNpcFacePlayer, setSafariSteps, isStrengthActive, setStrengthActive } from './events';
import { currentMapCloseFrames, loadMapSpriteSets } from './overworld/sprite_sets';
import { loadBattleTransitionData } from './overworld/battle_transition_choice';
import { noBattles, setNoBattles } from './overworld/no_battles';
import { initTextSystem, loadGameText } from './text';
import { loadTextPrograms } from './text/program_data';
import { loadFieldMoveData } from './menus/field_move_data';
import { loadCutData } from './overworld/cut';
import { renderCutSprites } from './overworld/cut_picture_render';
import { spriteCovered } from './overworld/sprite_visibility';
import type { CutSequence } from './overworld/cut_sequence';
import { textBgTransfer } from './text/bg_transfer';
import { createPokemon, loadBattleData } from './battle';
import { POKEDEX_ORDER } from './battle/battle_state';
import { playSFX, isSoundFinished, playDefaultMusicFadeOutCurrent, playDefaultMusic, playMusicNew, restoreNurseMusic, updateMusic6Times,
  stopMusic, stopAllSounds, fadeOutAndStopMusic, isAudioFadingOut, playMusic, playCry, playMusicSfx, playPikachuSoundClip, stopAllMusic, isAudioChannelActive } from './audio';
import { isNoMapMusic, setNoMapMusic } from './audio/audio_flags';
import { BAG_ITEM_CAPACITY, Bag } from './items';
import { getTownVisitedFlags, hasTownBeenVisited, clearTownVisitedFlags, restoreTownVisitedFlags,
  TOWN_MAPS } from './overworld/town_visited';
import { FLY_WARP_SQUARES, flyWarpSquare } from './overworld/fly_warps';
import { FLY_PATH_1, FLY_PATH_2, FLY_PATH_ARRIVAL } from './overworld/fly_animation';
import { route16FlyHouseGirlText, route16FlyHouseFearowText } from './story/route16_fly_house';
import { TOGGLE, showObject, hideObject, toggleableObjectIndex, initializeToggleableObjectFlags } from './overworld/toggleable_objects';
import { uiTiles } from './renderer/ui_tiles';
import { drawTile, fillRect, drawFadeOverlay, drawSprite, loadSprite, setActivePalette } from './renderer';
import { getBattleAndStartSavedMenuItem, setBattleAndStartSavedMenuItem, setBagSavedMenuItem, setCurrentMenuItem, setListScrollOffset, setSavedListScrollOffset } from './list_state';
import * as saves from './save';
import type { GameButton } from './core';
import { getPlayerName, getPlayerId } from './core/player_state';
import { isOwned, isSeen, markOwned, restorePokedex } from './pokedex_state';
import type { StartMenuSession } from './menus/start_menu';
import { PartyMenu } from "./menus/party_menu";
import type { BagSession, OptionMenu, PokedexMenu, TrainerCard, SaveSession } from './menus';
import { SaveSession as SaveSessionClass } from './menus/save_menu';
import type { BattlePokemon } from './battle';
import type { Player, GameMap } from './overworld';
import { getPikachuSpawnState } from './pikachu';
import type { PikachuFollower } from './pikachu';
import type { OverworldAction, OverworldDeps } from './overworld';
import type { TextBox } from './text/textbox';
import { setTextSpeed } from './text/textbox';
import { disablePikachuFollowing, enablePikachuFollowing, isPikachuFollowingDisabled } from './pikachu/pikachu_following';
import type { ScriptCommand } from './script/types';
import { buildBillsHousePokemonListScript } from './story/hidden_events';
import * as scriptModule from './script';
import { pokemonToBoxed } from './pokemon_storage';
import { clearDaycareState, getDaycareState } from './daycare_state';
import { daycareGentlemanText } from './story/daycare';
import type { TextHandlerContext } from './story/text_handlers';
import { getMenuSessionTiles } from './script/script_controller';
import { safariGateWorker1Join, safariGateWorker1Leaving, safariGateWorker2 } from './story/safari_zone';
import { pikachuEmotionPhase, pikachuEmotionNumber, pikachuEmotionBubble, clearPikachuEmotion } from './pikachu/pikachu_emotion';
import { TextBox as RealTextBox } from './text/textbox';
import * as partyIcons from './menus/party_icons';
import { loadTileset } from './renderer';
import { getPartyAndBillsSavedMenuItem, setPartyAndBillsSavedMenuItem } from './list_state';
import { getPikachuHappiness, pikachuAnimScriptFor, resetPikachuHappiness } from './pikachu/pikachu_happiness';
import { staticHpBarPixels } from './menus/hp_bar';
import { lowHealthAlarm, lowHealthChannel5, setLowHealthAlarm, setLowHealthChannel5 } from './audio/low_health_alarm';
import { drawZzzBubble } from './renderer';
import { getTileAnimationState, setTileAnimationFlag, TILE_ANIM_WATER_FLOWER } from './overworld/tile_animation';
import { clearAlwaysOnBike, isAlwaysOnBike, setAlwaysOnBike, setWalkBikeSurfState, getWalkBikeSurfState } from './overworld/bicycle';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const host = (main as unknown as { mainTest: {
  gameTick(): void; checkUiEntry(): void; drawUiLayer(): void; renderCutScene(): void; renderEscapeRopeScene(): void; openStartMenu(): void;
  renderOverworldScene(camX: number, camY: number, invertBg?: boolean, playerOffsetY?: number, picture?: { drawActors?: boolean }): void;
  renderPikachuEmotionScene(): void; renderFlyAnimationScene(): void;
  restOfPass(deps: OverworldDeps): void; overworldDeps(): OverworldDeps; handleOverworldAction(action: OverworldAction): void;
  reset(): void; startNewGame(): Promise<void>; loadSavedGame(): Promise<void>; writeSave(): void;
  handleWarpLoad(map: string, warp: number, stepPos?: { x: number; y: number }): Promise<void>; handleBlackoutWarp(): void;
  beginEscapeRope(): void;
  lastBlackoutWarp: { destMap: string; destWarpId: number };
  connectToMap(map: string, direction: 'north' | 'south', offset: number): Promise<void>;
  finishFade(): Promise<void>; startScript(commands: ScriptCommand[]): void;
  readonly blackout: { phase: string; frame: number; pending: Promise<void> | null } | null;
  state: string; mapName: string; mainMenu: { update(): unknown }; readonly fade: number; readonly bag: Bag; session: ReturnType<typeof createBattleSession> | null; readonly boxes: import('./pokemon_storage').BoxedPokemon[][]; money: number;
  startMenu: StartMenuSession; partyMenu: PartyMenu; bagMenu: BagSession;
  optionMenu: OptionMenu; pokedexMenu: PokedexMenu; trainerCard: TrainerCard; saveMenu: SaveSession;
  textBox: TextBox;
  readonly cutSequence: CutSequence | null; startBattleReturn(resume: 'overworld' | 'script'): void; startBattle(mon: BattlePokemon): void;
  readonly fieldMoveReturn: { age: number; closeFrames: number; closeElapsed: number; white: boolean; complete: boolean } | null;
  readonly menuClose: { frames: number; elapsed: number } | null;
  readonly escapeRope: { phase: string } | null;
  readonly flyAnimation: { phase: string; direction: Direction; offsetX: number; offsetY: number;
    white: number; walkingPicture: boolean; complete: boolean } | null;
  readonly flyDestinationMap: string | null;
  readonly flyTownMap: { render(): void };
  mapNpcs: [];
  mapPalOffset: number; mapPaletteRegisters: { rBGP: number; rOBP0: number; rOBP1: number }; loadMapPalette(): void;
  checkForcedBikeOrSurfOnMapEntry(): void;
  fieldEvolutionView: { readonly screen: { readonly cells: readonly unknown[] }; blankRows: number } | null;
  playerParty: BattlePokemon[]; player: Player; gameMap: GameMap; pikachuFollower: PikachuFollower;
  ow: { doorExitStep: boolean; justWarped: boolean; standingOnWarp: boolean; curMapLoaded1: boolean; curMapLoaded2: boolean;
    surfStep: Direction | null; surfStepInProgress: boolean; surfClearPass: boolean; surfWalkOffPending: boolean };
} }).mainTest;
const buttons: GameButton[] = ['a', 'b', 'start', 'select', 'up', 'down', 'left', 'right'];
beforeAll(async () => {
  await Promise.all([initTextSystem(), loadGameText(), loadTextPrograms(), loadFieldMoveData(), loadCutData(), loadMapSpriteSets(), loadBattleTransitionData(), loadBattleData(), loadStatusScreenAssets()]);
  await loadBattleSessionData(async file => { const p=PNG.sync.read(readFileSync('static/'+file)); return {width:p.width,height:p.height,data:p.data}; });
  await loadBattleStandInData();
});
beforeEach(() => {
  vi.restoreAllMocks(); vi.clearAllMocks(); host.reset(); restoreFlags(['GOT_POKEDEX']);
  restoreSafariState(0, 0, 0);
  clearAlwaysOnBike(); setWalkBikeSurfState(0);
  clearDaycareState();
  vi.mocked(isSoundFinished).mockReturnValue(true);
  vi.mocked(isAudioChannelActive).mockReturnValue(false);
  vi.mocked(isAudioFadingOut).mockReturnValue(false);
  vi.mocked(playMusicSfx).mockImplementation(() => Promise.resolve());
  enablePikachuFollowing();
  clearPikachuEmotion(); setPartyAndBillsSavedMenuItem(0);
  const stored = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => { stored.set(key, value); } });
  setTextSpeed('fast');
  host.pikachuFollower.visible = false;
  textBgTransfer.enabled = true; textBgTransfer.resetPortion();
  for (const key of buttons) input.setKey(key, false);
  input.updateInput(); input.syncJoypadRead();
});
afterEach(() => { clearAlwaysOnBike(); setWalkBikeSurfState(0); });

describe('Bill field DisplayPokedex', () => {
  it('passes OWNED to the data page for an already caught species', async () => {
    restorePokedex([], []);
    markOwned(133);
    vi.spyOn(host.pokedexMenu, 'load').mockResolvedValue();
    const show = vi.spyOn(host.pokedexMenu, 'showData').mockImplementation(() => {});
    vi.spyOn(host.pokedexMenu, 'startDataCry').mockImplementation(() => {});
    vi.spyOn(host.pokedexMenu, 'update').mockReturnValue('closed');
    host.startScript([{ type: 'displayPokedex', species: 0x66 }]);
    host.gameTick(); await Promise.resolve();
    for (let i = 0; i < 4; i++) host.gameTick();
    expect(show).toHaveBeenCalledWith(133, expect.objectContaining({ owned: true }));
    for (let i = 0; i < 11; i++) host.gameTick();
  });

  it('drives the PC through JOLTEON, returns to that cursor, and B closes to the field', async () => {
    restorePokedex([], []);
    vi.spyOn(host.pokedexMenu, 'load').mockResolvedValue();
    const show = vi.spyOn(host.pokedexMenu, 'showData').mockImplementation(() => {});
    vi.spyOn(host.pokedexMenu, 'startDataCry').mockImplementation(() => {});
    vi.spyOn(host.pokedexMenu, 'update').mockImplementation(() => {
      input.readJoypad();
      return input.isPassPressed('b') ? 'closed' : 'open';
    });
    host.startScript(buildBillsHousePokemonListScript());
    const r = driver();
    for (let i = 0; i < 1000 && scriptModule.getActiveScript()?.commands[scriptModule.getActiveScript()!.index].type !== 'menuInput'; i++) {
      if (i % 8 === 0) r.step('a'); else r.step();
    }
    expect(scriptModule.getActiveScript()?.commands[scriptModule.getActiveScript()!.index].type).toBe('menuInput');
    r.wait(3);
    r.step('down'); r.wait(3); r.step('down'); r.wait(3); r.step('a');
    expect(host.state).toBe('field_pokedex');
    await Promise.resolve();
    r.wait(5);
    expect(show).toHaveBeenCalledWith(135, expect.objectContaining({ owned: false }));
    expect(isSeen(135)).toBe(false);
    r.step('b');
    expect(host.state).toBe('field_pokedex_return');
    r.wait(10);
    expect(isSeen(135)).toBe(true);
    for (let i = 0; i < 20 && scriptModule.getActiveScript()?.commands[scriptModule.getActiveScript()!.index].type !== 'menuInput'; i++) r.step();
    const current = scriptModule.getActiveScript()?.commands[scriptModule.getActiveScript()!.index];
    expect(current).toMatchObject({ type: 'menuInput', menu: { item: 2 } });
    r.wait(3); r.step('b');
    for (let i = 0; i < 80 && host.state !== 'overworld'; i++) r.step();
    expect(host.state).toBe('overworld');
  });

  it('shows JOLTEON before setting SEEN, then waits ten map frames before resuming the script', async () => {
    restorePokedex([], []);
    vi.spyOn(host.pokedexMenu, 'load').mockResolvedValue();
    const show = vi.spyOn(host.pokedexMenu, 'showData').mockImplementation(() => {});
    vi.spyOn(host.pokedexMenu, 'startDataCry').mockImplementation(() => {});
    const update = vi.spyOn(host.pokedexMenu, 'update').mockReturnValue('open');
    const resumed = vi.fn();
    host.startScript([{ type: 'displayPokedex', species: 0x68 }, { type: 'callback', fn: resumed }]);
    host.gameTick();
    expect(host.state).toBe('field_pokedex');
    await Promise.resolve();
    for (let i = 0; i < 4; i++) host.gameTick();
    expect(show).toHaveBeenCalledWith(135, expect.objectContaining({ owned: false }));
    expect(isSeen(135)).toBe(false);
    update.mockReturnValue('closed');
    host.gameTick();
    expect(host.state).toBe('field_pokedex_return');
    for (let i = 0; i < 9; i++) host.gameTick();
    expect(isSeen(135)).toBe(false);
    expect(resumed).not.toHaveBeenCalled();
    host.gameTick();
    expect(isSeen(135)).toBe(true);
    host.gameTick();
    expect(resumed).toHaveBeenCalledOnce();
    host.gameTick();
    expect(host.state).toBe('overworld');
  });

  it('shows Snorlax before setting SEEN, and records it only after the Pokédex page closes', async () => {
    restorePokedex([], []);
    vi.spyOn(host.pokedexMenu, 'load').mockResolvedValue();
    const show = vi.spyOn(host.pokedexMenu, 'showData').mockImplementation(() => {});
    vi.spyOn(host.pokedexMenu, 'startDataCry').mockImplementation(() => {});
    const update = vi.spyOn(host.pokedexMenu, 'update').mockReturnValue('open');
    host.startScript([{ type: 'displayPokedex', species: 0x84 }]);
    host.gameTick(); await Promise.resolve();
    for (let i = 0; i < 4; i++) host.gameTick();
    expect(show).toHaveBeenCalledWith(143, expect.objectContaining({ owned: false }));
    expect(isSeen(143)).toBe(false);
    update.mockReturnValue('closed');
    host.gameTick();
    expect(host.state).toBe('field_pokedex_return');
    for (let i = 0; i < 9; i++) host.gameTick();
    expect(isSeen(143)).toBe(false);
    host.gameTick();
    expect(isSeen(143)).toBe(true);
  });
});

describe('C2 no-auto trainer dialogue', () => {
  it('opens 2F cabin TalkToTrainer text without the initial border', async () => {
    await host.handleWarpLoad('SSAnne2FRooms', 0); await host.finishFade(); host.state = 'overworld';
    const npc = host.overworldDeps().npcs.find(candidate => candidate.data.id === 'gentleman1')!;
    const show = vi.spyOn(host.textBox, 'show');
    host.handleOverworldAction({ type: 'trainerText', npc });
    expect(show).toHaveBeenCalledWith(npc.data.dialogue, expect.objectContaining({ autoBox: false }));
  });
});

describe('checkpoint-02 main storage callback', () => {
  it('the live party SWITCH moves each stat-exp tuple with its Pokemon', () => {
    const a = createPokemon('RATTATA', 10)!, b = createPokemon('PIDGEY', 10)!;
    const first = a.statExp = [1, 2, 3, 4, 5], second = b.statExp = [65535, 256, 63002, 0, 1];
    host.playerParty.push(a, b); setBattleAndStartSavedMenuItem(1);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a'); r.wait(25);
    r.step('a'); r.wait(2); r.step('down'); r.wait(2); r.step('a'); // open Rattata's menu, choose SWITCH
    r.step('down'); r.step(); r.step('a'); // choose the other party row
    expect(host.playerParty).toEqual([b, a]);
    expect(host.playerParty[0].statExp).toBe(second); expect(host.playerParty[1].statExp).toBe(first);
    expect(host.playerParty.map(mon => mon.statExp)).toEqual([[65535, 256, 63002, 0, 1], [1, 2, 3, 4, 5]]);
  });

  it('old and new boxes withdraw with independent stat-exp arrays, exact EXP and recomputed stats', async () => {
    await host.gameMap.load('PewterPokecenter');
    const update = vi.spyOn(scriptModule, 'updateScript');
    host.startScript([]); host.gameTick();
    const storage = update.mock.calls[0][0].pcStorage!;
    const boxed = pokemonToBoxed(createPokemon('RATTATA', 10)!); boxed.exp = 1234;
    delete boxed.statExp;
    const a = storage.withdraw(boxed)!, b = storage.withdraw(boxed)!;
    expect(a.statExp).toEqual([0, 0, 0, 0, 0]); expect(b.statExp).toEqual([0, 0, 0, 0, 0]);
    a.statExp[0] = 5; expect(b.statExp[0]).toBe(0); expect(boxed.statExp).toBeUndefined();
    boxed.statExp = [1, 256, 63002, 64517, 65535];
    const c = storage.withdraw(boxed)!;
    expect(c.statExp).toEqual(boxed.statExp); expect(c.statExp).not.toBe(boxed.statExp);
    c.statExp[0] = 999; expect(boxed.statExp[0]).toBe(1);
    expect([a.exp, b.exp, c.exp]).toEqual([1234, 1234, 1234]);
    expect(c.maxHp).toBe(a.maxHp); expect(c.speed).toBeGreaterThan(a.speed);
  });
});

describe('V2c CP3 through main load paths and storage callback', () => {
  it('new game clears following-disabled after loading the real bedroom map', async () => {
    disablePikachuFollowing(); await host.startNewGame();
    expect(host.gameMap.mapData?.name).toBe('RedsHouse2F');
    expect(isPikachuFollowingDisabled()).toBe(false);
  });

  it('CONTINUE clears following-disabled after restoring a real save in Pewter', async () => {
    vi.spyOn(saves, 'loadGame').mockReturnValue({ version: 1, mapName: 'PewterPokecenter',
      playerX: 80, playerY: 48, playerDirection: 'down', party: [], bag: [], money: 3000,
      defeatedTrainers: [], eventFlags: [] });
    disablePikachuFollowing(); await host.loadSavedGame();
    expect(host.gameMap.mapData?.name).toBe('PewterPokecenter');
    expect([host.player.x, host.player.y]).toEqual([80, 48]);
    expect(isPikachuFollowingDisabled()).toBe(false);
  });

  it('the Pokécenter door through handleWarpLoad clears the flag', async () => {
    await host.gameMap.load('PewterPokecenter');
    const door = host.gameMap.mapData!.warps[0];
    expect(door.destMap).toBe('PewterCity');
    disablePikachuFollowing(); await host.handleWarpLoad(door.destMap, door.destWarpId);
    expect(host.gameMap.mapData?.name).toBe('PewterCity');
    expect(isPikachuFollowingDisabled()).toBe(false);
  });

  it('handleBlackoutWarp re-enables following even when it was disabled', async () => {
    await host.gameMap.load('PewterPokecenter');
    disablePikachuFollowing(); host.handleBlackoutWarp();
    expect(host.state).toBe('transition'); expect(isPikachuFollowingDisabled()).toBe(true);
    await host.finishFade();
    expect(host.gameMap.mapData?.name).toBe('PalletTown');
    expect(host.pikachuFollower.visible).toBe(false);
    expect(isPikachuFollowingDisabled()).toBe(false);
    await host.finishFade(); expect(host.state).toBe('overworld');
    expect(isPikachuFollowingDisabled()).toBe(false);
  });

  it('holds four palette triples for eight frames, then waits twenty frames before loading', async () => {
    await host.gameMap.load('PewterPokecenter');
    const vblank = vi.spyOn(textBgTransfer, 'tick');
    const joypad = vi.spyOn(input, 'syncJoypadRead');
    const readJoypad = vi.spyOn(input, 'readJoypad');
    host.handleBlackoutWarp();
    for (let frame = 0; frame < 32; frame++) {
      expect(host.blackout).toMatchObject({ phase: 'fade', frame });
      expect(fadeOutAndStopMusic).not.toHaveBeenCalled();
      host.gameTick();
    }
    await host.blackout!.pending;
    expect(fadeOutAndStopMusic).toHaveBeenCalledExactlyOnceWith(8);
    expect(vblank).toHaveBeenCalledTimes(32);
    expect(joypad).not.toHaveBeenCalled();
    for (let frame = 0; frame < 20; frame++) {
      expect(host.blackout).toMatchObject({ phase: 'entry', frame });
      expect(host.mapName).not.toBe('PalletTown');
      host.gameTick();
    }
    await host.blackout!.pending;
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([5, 6]);
    expect(host.player.direction).toBe('down');
    expect(host.pikachuFollower.visible).toBe(false);
    expect(host.blackout).toMatchObject({ phase: 'dark', frame: -1 });
    for (let frame = 0; frame < 2; frame++) {
      expect(host.state).toBe('transition');
      expect(joypad).not.toHaveBeenCalled();
      expect(readJoypad).not.toHaveBeenCalled();
      host.gameTick();
      expect(host.blackout).toMatchObject({ phase: 'dark', frame });
    }
    host.gameTick();
    expect(host.state).toBe('overworld');
  });

  it.each([['PalletTown', 0, 5, 6], ['ViridianCity', 0, 23, 26], ['PewterCity', 0, 13, 26]] as const)(
    'blackout uses the %s special position even with stored warp %i', async (destMap, destWarpId, x, y) => {
      await host.gameMap.load('PewterPokecenter');
      host.lastBlackoutWarp = { destMap, destWarpId };
      host.handleBlackoutWarp();
      await host.finishFade();
      expect([host.mapName, host.player.mapStepX, host.player.mapStepY]).toEqual([destMap, x, y]);
      expect(host.player.direction).toBe('down');
    });

  it('a new game and a legacy save without a center reset the previous center to Pallet', async () => {
    host.lastBlackoutWarp = { destMap: 'PewterCity', destWarpId: 6 };
    await host.startNewGame();
    host.handleBlackoutWarp(); await host.finishFade();
    expect(host.mapName).toBe('PalletTown');
    host.lastBlackoutWarp = { destMap: 'PewterCity', destWarpId: 6 };
    vi.spyOn(saves, 'loadGame').mockReturnValue({ version: 1, mapName: 'PewterPokecenter',
      playerX: 80, playerY: 48, playerDirection: 'down', party: [], bag: [], money: 3000,
      defeatedTrainers: [], eventFlags: [] });
    await host.loadSavedGame(); host.handleBlackoutWarp(); await host.finishFade();
    expect(host.mapName).toBe('PalletTown');
  });

  it('restores the last center from a save before a blackout', async () => {
    await host.startNewGame();
    host.lastBlackoutWarp = { destMap: 'PewterCity', destWarpId: 6 };
    host.writeSave();
    host.lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
    await host.loadSavedGame();
    host.handleBlackoutWarp(); await host.finishFade();
    expect([host.mapName, host.player.mapStepX, host.player.mapStepY]).toEqual(['PewterCity', 13, 26]);
  });

  it('a real Route2 → Pewter connection retains following-disabled', async () => {
    await host.gameMap.load('Route2'); host.player.setTilePosition(10, 0);
    const connection = host.gameMap.mapData!.connections.find(c => c.direction === 'north')!;
    expect(connection.mapName).toBe('PewterCity');
    disablePikachuFollowing(); await host.connectToMap(connection.mapName, 'north', connection.offset);
    expect(host.gameMap.mapData?.name).toBe('PewterCity'); expect(host.state).toBe('overworld');
    expect(host.player.y).toBe(host.gameMap.height * 32 - 16);
    expect(isPikachuFollowingDisabled()).toBe(true);
  });

  it('Bill’s DEPOSIT prints SleepingPikachuText2 using main’s live storage callback', async () => {
    await host.startNewGame(); await host.handleWarpLoad('PewterPokecenter', 0);
    expect(host.gameMap.mapData?.name).toBe('PewterPokecenter');
    // Complete the entry transition, then enter the real script/PC host.
    await host.finishFade();
    const starter = createPokemon('PIKACHU', 5)!;
    starter.otName = getPlayerName();
    host.playerParty.push(starter, createPokemon('RATTATA', 5)!);
    const printed: string[] = []; const print = host.textBox.print.bind(host.textBox);
    vi.spyOn(host.textBox, 'print').mockImplementation((source, opts) => {
      if ('program' in source) printed.push(source.program); print(source, opts);
    });
    const r = driver(); host.startScript([{ type: 'displayOpen' }, { type: 'pc', mode: 'generic' },
      { type: 'displayClose', outerWait: false }]);
    const until = (predicate: () => boolean) => {
      for (let i = 0; i < 2000 && !predicate(); i++) {
        r.step(...(host.textBox.isWaitingForInput && i % 4 === 0 ? ['a'] as const : []));
      }
      expect(predicate(), printed.join(', ')).toBe(true);
    };
    until(() => getMenuSessionTiles()?.at(1, 2) === '▶'); r.wait(4); r.step('a'); // SOMEONE's PC
    until(() => getMenuSessionTiles()?.at(2, 4) === 'D'); r.wait(5); // Bill's main menu: DEPOSIT row
    r.step('down'); r.wait(3); r.step('a'); r.wait(20);
    // Set the flag AFTER entering storage, proving the callback reads the live bit.
    disablePikachuFollowing(); r.step('a');
    until(() => printed.includes('SleepingPikachuText2'));
    expect(host.playerParty.map(p => p.species.id)).toEqual([25, 19]);
    expect(printed).not.toContain('MonWasStoredText');
  });
});

describe('StatusScreen through main party and battle dispatch', () => {
  it.each([0, 1, 2])('START → POKéMON reveals R+21 and first reads R+24 with one owner, offset %i', offset => {
    host.playerParty.push(createPokemon('PIKACHU', 5)!);
    setBattleAndStartSavedMenuItem(1);
    const r = driver(); host.openStartMenu(); r.wait(23 + offset); r.step('a');
    const reads = r.read.mock.calls.length, syncs = r.sync.mock.calls.length, ticks = r.transfer.mock.calls.length;
    expect(host.partyMenu.paletteWhite).toBe(true);
    const random = currentOverworldRandom(), draws = vi.spyOn(random, 'random');
    for (let frame = 1; frame <= 23; frame++) {
      const beforeDraws = draws.mock.calls.length, audio = vi.mocked(tickAudio).mock.calls.length;
      const bytes = [random.hRandomAdd, random.hRandomSub], held = frame === 11 || frame === 12;
      r.step(...(frame === 23 ? ['b'] as const : [])); expect(host.partyMenu.paletteWhite).toBe(frame < 21);
      expect(draws.mock.calls.length - beforeDraws).toBe(held ? 0 : 1);
      if (held) expect([random.hRandomAdd, random.hRandomSub]).toEqual(bytes);
      expect(vi.mocked(tickAudio).mock.calls.length - audio).toBe(1);
      expect(r.read).toHaveBeenCalledTimes(reads); expect(r.sync).toHaveBeenCalledTimes(syncs);
      expect(r.transfer).toHaveBeenCalledTimes(ticks + frame - (frame >= 12 ? 2 : frame >= 11 ? 1 : 0));
      if (frame < 21) {
        vi.mocked(drawFadeOverlay).mockClear(); host.partyMenu.render();
        expect(drawFadeOverlay).toHaveBeenCalledWith(1);
        expect(r.transfer).toHaveBeenCalledTimes(ticks + frame - (frame >= 12 ? 2 : frame >= 11 ? 1 : 0));
      }
    }
    // B held only since R+23 is accepted on the first actual read, R+24.
    r.step('b'); expect(host.state).toBe('start_menu');
    expect(r.read).toHaveBeenCalledTimes(reads + 1); expect(r.sync).toHaveBeenCalledTimes(syncs);
    expect(r.transfer).toHaveBeenCalledTimes(ticks + 22);
  });

  it('main presents medicine white/reveal on R+21 and P+55, with first reads R+24 and P+58', () => {
    const mon = createPokemon('RATTATA', 5)!;
    host.playerParty.push(mon); host.bag.items = [{ id: 'POTION', count: 2 }];
    setBattleAndStartSavedMenuItem(2);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a');
    r.wait(16); r.step('a'); r.wait(3); r.step('a'); // USE = R
    expect(host.bagMenu.medicineOpen).toBe(true); expect(host.fade).toBe(1);
    const reads = r.read.mock.calls.length, ticks = r.transfer.mock.calls.length;
    const openingRandom = currentOverworldRandom(), openingDraws = vi.spyOn(openingRandom, 'random');
    for (let frame = 1; frame <= 24; frame++) {
      const beforeDraws = openingDraws.mock.calls.length, audio = vi.mocked(tickAudio).mock.calls.length;
      const bytes = [openingRandom.hRandomAdd, openingRandom.hRandomSub], held = frame === 11 || frame === 12;
      r.step(); expect(host.fade, `R+${frame}`).toBe(frame < 21 ? 1 : 0);
      expect(openingDraws.mock.calls.length - beforeDraws).toBe(held ? 0 : 1);
      if (held) expect([openingRandom.hRandomAdd, openingRandom.hRandomSub]).toEqual(bytes);
      expect(vi.mocked(tickAudio).mock.calls.length - audio).toBe(1);
      expect(r.read).toHaveBeenCalledTimes(reads + (frame === 24 ? 1 : 0));
      expect(r.transfer).toHaveBeenCalledTimes(ticks + frame - (frame >= 12 ? 2 : frame >= 11 ? 1 : 0));
    }
    r.step('b'); expect(host.fade).toBe(1); // P
    const returningReads = r.read.mock.calls.length, returningTicks = r.transfer.mock.calls.length;
    // V5f (#73): two default-palette commands, each with two held frames (P+1..2, P+35..36): no VBlank, no Random.
    const held = [1, 2, 35, 36];
    for (let frame = 1; frame <= 58; frame++) {
      const random = currentOverworldRandom().hRandomAdd, wasHeld = held.includes(frame);
      const audio = vi.mocked(tickAudio).mock.calls.length;
      r.step(); expect(host.fade, `P+${frame}`).toBe(frame < 55 ? 1 : 0);
      expect(vi.mocked(tickAudio).mock.calls.length - audio, `P+${frame} audio`).toBe(1); // held frames too
      expect(r.read).toHaveBeenCalledTimes(returningReads + (frame === 58 ? 1 : 0));
      expect(r.transfer).toHaveBeenCalledTimes(returningTicks + frame - held.filter(h => h <= frame).length);
      if (wasHeld) expect(currentOverworldRandom().hRandomAdd, `P+${frame} Random`).toBe(random);
    }
    expect(host.bag.items).toEqual([{ id: 'POTION', count: 2 }]);
    expect(mon.currentHp).toBe(mon.maxHp);
  });
  it.each(['overworld', 'battle'] as const)('runs both pages and returns to the same mon in %s mode', mode => {
    const party = [createPokemon('PIKACHU', 5)!, createPokemon('RATTATA', 5)!];
    host.playerParty.push(...party); const r = driver();
    let menu = host.partyMenu;
    if (mode === 'overworld') {
      setBattleAndStartSavedMenuItem(1); host.openStartMenu(); r.wait(23); r.step('a'); r.wait(25);
      expect(host.state).toBe('party_menu');
    } else {
      menu = sessionParty(r, false);
    }
    if(mode === 'overworld') {
      r.step('down'); r.step(); r.step('a'); r.step(); r.step('down'); r.step(); r.step('a');
    } else {
      if(Reflect.get(menu,'cursor') !== 1) r.step('down');
      r.wait(3); r.step('a'); r.wait(3); r.step('down'); r.wait(3); r.step('a');
    }
    expect(mode === 'overworld' ? menu.statusScreenActive : host.session!.foreground === 'status').toBe(true);
    const selected = Reflect.get(menu, 'cursor'); expect(selected).toBe(1);
    const read = r.read.mock.calls.length, sync = r.sync.mock.calls.length, ticks = r.transfer.mock.calls.length;
    // S+15..16 are SET_PAL_STATUS_SCREEN's held frames: 28 frames, 26 BG ticks, first read S+29.
    r.wait(14); expect(r.transfer).toHaveBeenCalledTimes(ticks + 14);
    r.wait(2); expect(r.transfer).toHaveBeenCalledTimes(ticks + 14);
    r.wait(12); expect(r.read).toHaveBeenCalledTimes(read); expect(r.sync).toHaveBeenCalledTimes(sync);
    expect(r.transfer).toHaveBeenCalledTimes(ticks + 26);
    let cryFrames = 0;
    if (mode === 'battle') {
      r.step(); // S+29: the ordinary Rattata cry starts.
      while (r.read.mock.calls.length === read && cryFrames < 120) { r.step(); cryFrames++; }
      expect(cryFrames).toBe(23);
    } else r.step();
    expect(r.read).toHaveBeenCalledTimes(read + 1);
    r.step('b'); r.wait(3); expect(mode === 'overworld' ? menu.statusScreenActive : host.session!.foreground === 'status').toBe(true);
    r.step('b'); r.wait(2); expect(mode === 'overworld' ? menu.statusScreenActive : host.session!.foreground === 'status').toBe(true);
    r.step(); expect(mode === 'overworld' ? menu.statusScreenActive : host.session!.foreground === 'status').toBe(false);
    expect(Reflect.get(menu, 'state')).toBe('list'); expect(Reflect.get(menu, 'cursor')).toBe(selected);
    expect(r.transfer).toHaveBeenCalledTimes(ticks + 35 + cryFrames);
    if (mode === 'overworld') {
      const before = r.read.mock.calls.length, synced = r.sync.mock.calls.length;
      expect(menu.paletteWhite).toBe(true); r.wait(20); expect(menu.paletteWhite).toBe(true);
      r.step(); expect(menu.paletteWhite).toBe(false); // Q+24 = C+21
      r.wait(2); expect(r.read).toHaveBeenCalledTimes(before);
      r.step(); expect(r.read).toHaveBeenCalledTimes(before + 1); // Q+27 = C+24
      expect(r.sync).toHaveBeenCalledTimes(synced);
      expect(Reflect.get(menu, 'cursor')).toBe(selected);
      expect(r.transfer).toHaveBeenCalledTimes(ticks + 57);
    }
  });
});

describe('SAVE through main dispatch and real storage', () => {
  it.each([0, 1, 2])('paints the retained SAVE message in the first shared-close frame, offset %i (note 53 M5)', offset => {
    setBattleAndStartSavedMenuItem(4); const r = driver();
    host.openStartMenu(); r.wait(23); r.step('a'); r.wait(45);
    for (let n = 0; !host.textBox.isComplete && n < 1000; n++) r.step();
    r.wait(3 + offset); r.step('a');
    for (let n = 0; host.state === 'save_menu' && n < 1000; n++) r.step();
    expect(host.state).toBe('menu_closing'); expect(host.textBox.active).toBe(true);
    vi.mocked(drawTile).mockClear(); host.textBox.render();
    const message = vi.mocked(drawTile).mock.calls.filter(c => c[3] >= 112 && c[2] > 0 && c[2] < 152);
    expect(message.length).toBeGreaterThan(0);
    vi.mocked(drawTile).mockClear(); vi.mocked(fillRect).mockClear(); host.drawUiLayer();
    expect(vi.mocked(drawTile).mock.calls).toEqual(expect.arrayContaining(message));
    expect(fillRect).toHaveBeenCalledWith(0, 96, 160, 48, 0);
    r.step(); vi.mocked(drawTile).mockClear(); vi.mocked(fillRect).mockClear(); host.drawUiLayer();
    expect(drawTile).not.toHaveBeenCalled(); expect(fillRect).not.toHaveBeenCalled();
  });

  it.each([0, 1, 2])('YES saves once after +25, auto-closes directly and reloads at idle offset %i', async offset => {
    setBattleAndStartSavedMenuItem(4);
    const r = driver(), write = vi.spyOn(saves, 'saveGame');
    host.playerParty.push(createPokemon('PIKACHU', 5)!);
    host.openStartMenu(); r.wait(23); r.step('a'); expect(host.state).toBe('save_menu');
    r.wait(45);
    for (let n = 0; !host.textBox.isComplete && n < 1000; n++) r.step();
    expect(host.textBox.isComplete).toBe(true); r.wait(3 + offset); r.step('a');
    r.wait(24); expect(write).not.toHaveBeenCalled(); r.step(); expect(write).toHaveBeenCalledOnce();
    for (let n = 0; host.state === 'save_menu' && n < 1000; n++) r.step();
    expect(host.state).toBe('menu_closing'); expect(host.startMenu.tiles.at(11, 10)).toBe('▷');
    r.wait(6); expect(host.state).toBe('menu_closing'); r.step(); expect(host.state).toBe('overworld');
    expect(host.textBox.active).toBe(false); // note 53 M1: close must dismiss a released-A SAVE display
    expect(write).toHaveBeenCalledOnce(); expect(playSFX).toHaveBeenCalledWith('save');
    const saved = saves.loadGame()!;
    expect(saved.mapName).toBe('RedsHouse2F'); expect(saves.restoreParty(saved)[0].species.name).toBe('Pikachu');
    expect(JSON.stringify(saved)).not.toContain('SavedMenuItem');
    expect([saved.playerX, saved.playerY]).toEqual([host.player.x, host.player.y]);
    await host.loadSavedGame();
    expect([host.player.x, host.player.y]).toEqual([saved.playerX, saved.playerY]);
    expect(host.playerParty[0].species.name).toBe('Pikachu');
  });

  it.each(['b', 'no'] as const)('%s closes straight to the overworld with no save, redisplay or extra copy', answer => {
    setBattleAndStartSavedMenuItem(4); const r = driver(), write = vi.spyOn(saves, 'saveGame');
    host.openStartMenu(); r.wait(23); r.step('a');
    r.wait(45);
    for (let n = 0; !host.textBox.isComplete && n < 1000; n++) r.step();
    r.wait(3);
    if (answer === 'no') { r.step('down'); r.wait(3); }
    r.step(answer === 'b' ? 'b' : 'a');
    r.wait(14); expect(host.state).toBe('save_menu'); r.step(); expect(host.state).toBe('menu_closing');
    r.wait(7); expect(host.state).toBe('overworld'); expect(write).not.toHaveBeenCalled();
    expect(saves.loadGame()).toBeNull();
  });

  it('held A after NO retains restored hollow SAVE until release, then starts the shared close that frame', () => {
    setBattleAndStartSavedMenuItem(4); const r = driver();
    host.openStartMenu(); r.wait(23); r.step('a');
    r.wait(45);
    for (let n = 0; !host.textBox.isComplete && n < 1000; n++) r.step();
    r.wait(3); r.step('down'); r.wait(3); r.step('a');
    for (let n = 0; n < 30; n++) r.step('a');
    expect(host.state).toBe('save_menu'); expect(host.startMenu.tiles.at(11, 10)).toBe('▷');
    expect(host.startMenu.tiles.visibleAt(11, 10)).toBe('▷');
    r.step(); expect(host.state).toBe('menu_closing'); r.wait(7); expect(host.state).toBe('overworld');
  });
});
function driver() {
  const read = vi.spyOn(input, 'readJoypad'), sync = vi.spyOn(input, 'syncJoypadRead');
  const transfer = vi.spyOn(textBgTransfer, 'tick');
  const step = (...held: GameButton[]) => {
    for (const key of buttons) input.setKey(key, held.includes(key));
    input.updateInput();
    const reads = read.mock.calls.length, syncs = sync.mock.calls.length, ticks = transfer.mock.calls.length;
    host.gameTick(); host.checkUiEntry();
    expect(read.mock.calls.length > reads && sync.mock.calls.length > syncs).toBe(false);
    expect(transfer.mock.calls.length - ticks).toBeLessThanOrEqual(1);
  };
  const wait = (n: number) => { for (let i = 0; i < n; i++) step(); };
  return { step, wait, read, sync, transfer };
}

type MainScriptDriver = Pick<ReturnType<typeof driver>, 'step' | 'wait'>;
function mainScriptDriver(): MainScriptDriver {
  const step = (...held: GameButton[]) => {
    for (const key of buttons) input.setKey(key, held.includes(key));
    input.updateInput();
    host.gameTick(); host.checkUiEntry();
  };
  const wait = (n: number) => { for (let i = 0; i < n; i++) step(); };
  return { step, wait };
}

function beginFieldItem(item: string, pokemon: BattlePokemon): ReturnType<typeof driver> {
  host.playerParty.push(pokemon); host.bag.items = [{ id: item, count: 2 }];
  setBattleAndStartSavedMenuItem(2);
  const r = driver(); host.openStartMenu(); r.wait(23); r.step('a');
  r.wait(16); r.step('a'); r.wait(3); r.step('a'); r.wait(24); r.step('a');
  return r;
}

function visibleBoxText(): string {
  return host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
}

function waitForTextPrompt(r: MainScriptDriver, visible: string, limit = 2000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (host.textBox.isWaitingForInput) {
      r.wait(3); // TextCommand_PROMPT has a protected three-frame delay before it reads.
      if (host.textBox.isWaitingForInput && visibleBoxText().toLowerCase().includes(visible.toLowerCase())) return;
      if (!visibleBoxText().toLowerCase().includes(visible.toLowerCase()))
        r.step('a'); // The requested phrase may be on a later page of this text program.
    } else r.step();
  }
  const active = scriptModule.getActiveScript();
  const commands = active?.commands.map((command, i) => `${i}:${command.type}${command.type === 'printText' ? `(${command.program})` : ''}`).join(', ');
  throw new Error(`text prompt did not show ${visible}: ${visibleBoxText()}; waiting=${host.textBox.isWaitingForInput}; script=${active?.index}: ${commands}`);
}

function finishTextDisplay(r: MainScriptDriver, limit = 4000): void {
  for (let frame = 0; frame < limit && host.state !== 'overworld'; frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      r.wait(3);
      r.step('a');
    } else r.step();
  }
  expect(host.state).toBe('overworld');
}

function daycareContext(): TextHandlerContext {
  return { hasFlag, bag: host.bag, ownedCount: 0, facing: host.player.direction,
    step: { x: host.player.tileX, y: host.player.tileY }, party: host.playerParty };
}

function currentScriptCommandType(): ScriptCommand['type'] | undefined {
  const active = scriptModule.getActiveScript();
  return active?.commands[active.index]?.type;
}

function chooseYesThroughMain(r: MainScriptDriver): void {
  for (let frame = 0; frame < 80 && currentScriptCommandType() === 'yesNoChoice'; frame++) {
    r.step(...(frame % 4 === 0 ? ['a'] as const : []));
  }
  expect(currentScriptCommandType()).not.toBe('yesNoChoice');
}

function driveUntilScriptCommand(r: MainScriptDriver, command: ScriptCommand['type'], limit = 2000): void {
  for (let frame = 0; frame < limit && currentScriptCommandType() !== command; frame++) {
    r.step(...(host.textBox.isWaitingForInput && frame % 4 === 0 ? ['a'] as const : []));
  }
  expect(currentScriptCommandType(), JSON.stringify({ target: command, state: host.state, at: [host.mapName, host.player.mapStepX, host.player.mapStepY],
    text: visibleBoxText(), waiting: host.textBox.isWaitingForInput, complete: host.textBox.isComplete })).toBe(command);
}

async function driveMainScript(r: MainScriptDriver, done: () => boolean, limit = 3000): Promise<void> {
  for (let frame = 0; frame < limit; frame++) {
    if (done()) return;
    if (frame % 4 === 0) r.step('a'); else r.step();
    await Promise.resolve();
  }
  throw new Error(`Daycare script drive bound at ${currentScriptCommandType()}`);
}

async function driveSafariMainScript(r: MainScriptDriver, done: () => boolean, limit = 3000,
  held: GameButton[] = []): Promise<string[]> {
  const trace: string[] = [];
  for (let frame = 0; frame < limit; frame++) {
    if (done()) return trace;
    const before = `${host.mapName}:${host.player.mapStepX},${host.player.mapStepY}`;
    const priorX = host.player.x, priorY = host.player.y;
    const priorState = host.state;
    if (frame % 4 === 0) r.step('a', ...held); else r.step(...held);
    const after = `${host.mapName}:${host.player.mapStepX},${host.player.mapStepY}`;
    if (before !== after || priorX !== host.player.x || priorY !== host.player.y || priorState !== host.state
      || host.player.justCollided || host.player.justFinishedStep) {
      const warp = host.gameMap.getWarpAt(host.player.tileX, host.player.tileY);
      trace.push(`${frame}: ${before} -> ${after}; state=${priorState}->${host.state}; `
        + `px=${host.player.tileX},${host.player.tileY}; dir=${host.player.direction}; moving=${host.player.isMoving}; `
        + `collided=${host.player.justCollided}; finished=${host.player.justFinishedStep}; warp=${warp?.destMap ?? '-'}; `
        + `instant=${host.gameMap.isInstantWarpTile(host.player.tileX, host.player.tileY)}; extra=${host.gameMap.usesExtraWarpCheck()}; `
        + `safariSteps=${getSafariSteps()}; `
        + `script=${currentScriptCommandType() ?? '-'}`);
    }
    await Promise.resolve();
  }
  throw new Error(`Safari main driver bound at ${currentScriptCommandType() ?? '-'}\n${trace.join('\n')}`);
}

describe('E2 Daycare through the real main script controller', () => {
  it('deposits, saves, restores and withdraws starter Pikachu with clips 28/35; GotMonBackText spawns him one step left', async () => {
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0,
      getContext: () => ({ drawImage: vi.fn(), clearRect: vi.fn() }) }) });
    await host.startNewGame();
    await host.handleWarpLoad('Daycare', 0); await host.finishFade();
    const r = mainScriptDriver();
    host.playerParty.length = 0;
    restoreFlags(['GOT_POKEDEX', 'BATTLED_RIVAL_IN_OAKS_LAB']);
    const pikachu = createPokemon('PIKACHU', 5)!;
    pikachu.otName = getPlayerName(); pikachu.otId = getPlayerId(); pikachu.currentHp = 0;
    const companion = createPokemon('RATTATA', 5)!;
    host.playerParty.push(pikachu, companion);
    host.pikachuFollower.visible = true;
    host.pikachuFollower.spawnAtState(host.player.x, host.player.y, host.player.direction, 0);
    host.startScript(daycareGentlemanText(daycareContext()));
    waitForTextPrompt(r, 'would you like me');
    r.step('a'); r.step(); // dismiss the introduction
    driveUntilScriptCommand(r, 'yesNoChoice');
    chooseYesThroughMain(r);
    waitForTextPrompt(r, 'should I raise');
    r.step('a'); r.step();
    for (let i = 0; i < 1000 && currentScriptCommandType() !== 'fieldPartyChoice'; i++) r.step();
    expect(currentScriptCommandType()).toBe('fieldPartyChoice');
    r.wait(60); r.step('a'); // select the fainted starter
    await driveMainScript(r, () => getDaycareState().inUse);
    await driveMainScript(r, () => currentScriptCommandType() === 'printText'
      && scriptModule.getActiveScript()?.commands[scriptModule.getActiveScript()!.index].type === 'printText'
      && (scriptModule.getActiveScript()!.commands[scriptModule.getActiveScript()!.index] as Extract<ScriptCommand, {type:'printText'}>).program === '_DaycareGentlemanComeSeeMeInAWhileText');
    expect(host.playerParty).toEqual([companion]);
    expect(getDaycareState()).toMatchObject({ inUse: true, name: pikachu.nickname, mon: { currentHp: 0, level: 5 } });
    expect(host.pikachuFollower.visible).toBe(false);

    host.writeSave();
    const saved = saves.loadGame() as saves.SaveDataV2;
    expect(saved.dayCareInUse).toBe(true);
    expect(saved.dayCareMonName).toBe(pikachu.nickname);
    await host.loadSavedGame();
    expect(getDaycareState().inUse).toBe(true);
    expect(getDaycareState().mon?.nickname).toBe(pikachu.nickname);

    host.startScript(daycareGentlemanText(daycareContext()));
    waitForTextPrompt(r, 'back already');
    r.step('a'); r.step();
    driveUntilScriptCommand(r, 'yesNoChoice');
    const moneyBefore = host.money;
    expect(currentScriptCommandType()).toBe('yesNoChoice');
    chooseYesThroughMain(r);
    await driveMainScript(r, () => !getDaycareState().inUse);
    await driveMainScript(r, () => currentScriptCommandType() === 'printText'
      && (scriptModule.getActiveScript()?.commands[scriptModule.getActiveScript()!.index] as Extract<ScriptCommand, {type:'printText'}>).program === '_DaycareGentlemanGotMonBackText');
    expect(host.playerParty.map(mon => mon.species.name)).toEqual(['Rattata', 'Pikachu']);
    expect(host.playerParty[1].currentHp).toBe(host.playerParty[1].maxHp);
    expect(host.money).toBe(moneyBefore - 100);
    // SchedulePikachuSpawnForAfterText is never called, but GotMonBackText's PrintText UpdateSprites spawns him
    // from LEFT (note 355 §19-§20): one step left of the player, facing the player's way, state cleared.
    expect(host.pikachuFollower.visible).toBe(true);
    expect([host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY, host.pikachuFollower.direction])
      .toEqual([host.player.mapStepX - 1, host.player.mapStepY, host.player.direction]);
    expect(getPikachuSpawnState()).toBe(0);
    expect(vi.mocked(playPikachuSoundClip).mock.calls.map(([clip]) => clip)).toEqual(expect.arrayContaining([28, 35]));
    expect(playSFX).toHaveBeenCalledWith('purchase');
    finishTextDisplay(r);
  });
});

async function prepareFluteWorld(mapName: string, offset: readonly [number, number] = [0, 0], followingDisabled = false): Promise<void> {
  await host.startNewGame();
  restoreFlags(['BATTLED_RIVAL_IN_OAKS_LAB', 'GOT_POKEDEX', 'RESCUED_MR_FUJI', 'RESCUED_MR_FUJI_2']);
  await host.handleWarpLoad(mapName, 0); await host.finishFade();
  host.playerParty.push(createPokemon('PIKACHU', 5)!);
  // Pewter: Pikachu sleeps at step (8,4); that square and its four neighbours are open floor.
  const [baseX, baseY] = mapName === 'PewterPokecenter' ? [16, 8] : [20, 16];
  host.player.setTilePosition(baseX, baseY); host.player.direction = 'up';
  host.pikachuFollower.visible = true;
  host.pikachuFollower.spawnAtState(host.player.x, host.player.y, 'up', 0);
  host.player.setTilePosition(baseX + offset[0] * 2, baseY + offset[1] * 2);
  if (mapName === 'PewterPokecenter') expect(host.gameMap.isWalkable(baseX + offset[0] * 2, baseY + offset[1] * 2)).toBe(true);
  if (followingDisabled) disablePikachuFollowing(); else enablePikachuFollowing();
}

function beginFieldFluteUse(r: ReturnType<typeof driver>): void {
  host.bag.items = [{ id: 'POKE_FLUTE', count: 1 }];
  setBattleAndStartSavedMenuItem(2);
  host.openStartMenu(); r.wait(23); r.step('a'); r.wait(16); r.step('a'); r.wait(3); r.step('a');
  expect(host.state).toBe('item_menu');
}

async function prepareFujiHouse(): Promise<void> {
  await host.startNewGame();
  restoreFlags(['BATTLED_RIVAL_IN_OAKS_LAB', 'GOT_POKEDEX', 'RESCUED_MR_FUJI', 'RESCUED_MR_FUJI_2']);
  showObject(TOGGLE.MR_FUJIS_HOUSE_MR_FUJI);
  await host.handleWarpLoad('MrFujisHouse', 0); await host.finishFade();
  host.player.setTilePosition(6, 4); host.player.direction = 'up';
}

function talkToFuji(r: ReturnType<typeof driver>): void {
  r.step(); // The previous DisplayTextID may have closed on a held A pass.
  r.step('a');
  expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'mr_fuji')?.hidden).toBe(false);
  expect(host.state).toBe('script');
}

function sessionParty(r:ReturnType<typeof driver>,forced:boolean):PartyMenu {
  if(forced) host.playerParty[0].currentHp=1;
  const session=createBattleSession(battleWorld({party:host.playerParty,enemyLevel:forced?20:3,
    options:{textSpeed:'FAST',animation:'OFF',battleStyle:'SET'}}),{random:createSessionRandom(()=>menuAudio.synth.update),
    audio:()=>({sfx:menuAudio.sfx,music:menuAudio.music,banks:menuAudio.fade.requests}),vblankAudio:tickAudio});
  host.session=session;session.start();
  for(let frame=0;session.foreground!=='party'&&frame<6000;frame++){
    const menu=!session.video.textBox.active&&session.screen.at(10,14)==='F';
    if(frame%4===0){
      if(menu&&!forced)r.step(session.screen.at(15,14)==='\u25b6'?'a':'right');
      else r.step('a');
    } else r.step();
  }
  expect(session.foreground).toBe('party');r.wait(24);
  return session.party;
}


describe('V5f checkpoint-02 through the real item_menu host', () => {
  it.each([0, 1, 2])('USE/TOSS B holds only R+1..2 and reads R+21, idle offset %i', offset => {
    host.bag.items = [{ id: 'POTION', count: 2 }]; setBattleAndStartSavedMenuItem(2);
    const r = driver(); host.openStartMenu(); r.wait(23 + offset); r.step('a');
    r.wait(16); r.step('a'); r.wait(2); r.step('b'); // R: ItemMenuLoop
    expect(host.state).toBe('item_menu');
    const reads = r.read.mock.calls.length, syncs = r.sync.mock.calls.length;
    const shown = host.bagMenu.tiles.saveVisibleTiles();
    const startShown = host.startMenu.tiles.saveVisibleTiles();
    const random = currentOverworldRandom();
    const draw = vi.spyOn(random, 'random');
    for (let frame = 1; frame <= 21; frame++) {
      const ticks = r.transfer.mock.calls.length;
      const audio = vi.mocked(tickAudio).mock.calls.length;
      const draws = draw.mock.calls.length;
      const held = frame <= 2;
      const bytes = [random.hRandomAdd, random.hRandomSub];
      r.step(...(frame === 5 ? ['b'] as const : []));
      expect(r.transfer.mock.calls.length - ticks, `R+${frame} transfer`).toBe(held ? 0 : 1);
      expect(draw.mock.calls.length - draws, `R+${frame} Random calls`).toBe(held ? 0 : 1);
      if (held) expect([random.hRandomAdd, random.hRandomSub]).toEqual(bytes);
      expect(vi.mocked(tickAudio).mock.calls.length - audio, `R+${frame} audio`).toBe(1);
      expect(r.read).toHaveBeenCalledTimes(reads + (frame === 21 ? 1 : 0));
      expect(r.sync).toHaveBeenCalledTimes(syncs);
      expect(host.state, `R+${frame} state`).toBe('item_menu');
      if (frame <= 15) {
        expect(host.bagMenu.tiles.saveVisibleTiles()).toEqual(shown);
        expect(host.startMenu.tiles.saveVisibleTiles()).toEqual(startShown);
      }
    }
    r.step('b'); expect(host.state).toBe('start_menu'); // R+21 sampled the release; this B is fresh.
    expect(r.read).toHaveBeenCalledTimes(reads + 2);
    expect(host.bag.items).toEqual([{ id: 'POTION', count: 2 }]);
    expect(host.fade).toBe(0);
  });
});

describe('V2c CP4 through main', () => {
  async function talk(mapName = 'PewterPokecenter', disabled = true, status: BattlePokemon['status'] = null) {
    const face = { clearRect: vi.fn(), drawImage: vi.fn() };
    vi.stubGlobal('document', { createElement: () => ({ width: 40, height: 40, getContext: () => face }) });
    await host.startNewGame();
    restoreFlags(['BATTLED_RIVAL_IN_OAKS_LAB', 'GOT_POKEDEX']);
    await host.handleWarpLoad(mapName, 0); await host.finishFade();
    const mon = createPokemon('PIKACHU', 5)!; mon.status = status; host.playerParty.push(mon);
    host.player.setTilePosition(10, 8); host.player.direction = 'up';
    const p = host.pikachuFollower; await p.loadSprite(); p.visible = true; p.spawn(host.player.x, host.player.y, 'down');
    p.direction = 'left'; p.showStandingImage('left');
    if (disabled) disablePikachuFollowing();
    const r = driver();
    input.setKey('a', true); input.updateInput(); input.readJoypad();
    host.restOfPass(host.overworldDeps()); host.checkUiEntry();
    expect(host.state).toBe('pikachu_emotion');
    await Promise.resolve();
    return { p, mon, r, face };
  }

  it('runs no-turn, 61-frame ZZZ, border, all 100 portrait ticks, SHOWMAPVIEW, wake, facing restore and close', async () => {
    const s = await talk(); const { p, r, face } = s;
    expect(pikachuEmotionNumber()).toBe(26); expect(p.direction).toBe('left');
    const movement = vi.spyOn(p, 'startMovement'); const normal = vi.spyOn(p, 'updateSprite');
    const npcs = host.overworldDeps().npcs;
    const npcUpdates = npcs.map(npc => vi.spyOn(npc, 'update'));
    const npcPositions = npcs.map(npc => [npc.x, npc.y, npc.direction]);
    const font = p.fontLoadedUpdate.bind(p);
    const covered = vi.spyOn(p, 'fontLoadedUpdate');
    const reads = r.read.mock.calls.length, syncs = r.sync.mock.calls.length;
    r.step('a'); expect(pikachuEmotionPhase()).toBe('bubble'); expect(pikachuEmotionBubble()).toBe(p);
    host.renderPikachuEmotionScene();
    expect(drawZzzBubble).toHaveBeenCalledExactlyOnceWith(p.x - host.player.getCameraX(), p.y - host.player.getCameraY() - 4);
    for (let frame = 1; frame <= 60; frame++) {
      r.step('a'); expect(pikachuEmotionPhase()).toBe('bubble');
      expect(p.direction).toBe('left'); expect(p.imageVisible).toBe(true);
      expect(pikachuEmotionBubble()).toBe(p);
    }
    expect(covered).not.toHaveBeenCalled(); expect(normal).not.toHaveBeenCalled(); expect(movement).not.toHaveBeenCalled();
    for (const update of npcUpdates) expect(update).not.toHaveBeenCalled();
    expect(npcs.map(npc => [npc.x, npc.y, npc.direction])).toEqual(npcPositions);
    expect(r.read).toHaveBeenCalledTimes(reads); expect(r.sync).toHaveBeenCalledTimes(syncs);
    r.step('a'); expect(pikachuEmotionBubble()).toBeNull(); expect(pikachuEmotionPhase()).toBe('border');
    r.wait(2); expect(covered).not.toHaveBeenCalled(); r.step(); expect(covered).toHaveBeenCalledOnce();
    expect(uiTiles.tileAt(6, 5)).toBe(0x60); expect(p.imageVisible).toBe(false);
    r.wait(3); expect(pikachuEmotionPhase()).toBe('portrait');
    const script = pikachuAnimScriptFor(pikachuEmotionNumber()!);
    const expectedFrames = [{ overlay: null, ticks: 20 }, { overlay: 0, ticks: 8 }, { overlay: null, ticks: 20 },
      { overlay: 0, ticks: 8 }, { overlay: 1, ticks: 8 }, { overlay: 2, ticks: 100 }];
    expect(script.frames).toEqual(expectedFrames); expect(script.duration).toBe(100);
    expect(script.overlays.map(o => [o.x, o.y])).toEqual([[0, 0], [0, 0], [0, 0]]);
    const asmPath = resolve(__dirname, '../../refs/pokeyellow/data/pikachu/pikachu_pic_objects.asm');
    if (existsSync(asmPath)) {
      const asm = readFileSync(asmPath, 'utf8').split('PikaPicAnimBGFrames_32:')[1].split('pikaframeend')[0];
      const frames = Array.from(asm.matchAll(/pikaframedelay\s+(\d+)|pikaframe PikaAnimTilemap_(\d+),\s*(\d+)/g), m =>
        m[1] ? { overlay: null, ticks: Number(m[1]) } : { overlay: Number(m[2]) - 9, ticks: Number(m[3]) });
      expect(script.frames).toEqual(frames);
    }
    expect(loadTileset).toHaveBeenCalledWith('/gfx/pikachu/unknown_e5000.png');
    for (const id of ['e50af', 'e7b83', 'e7d13']) expect(loadTileset).toHaveBeenCalledWith(`/gfx/pikachu/unknown_${id}.png`);
    const exitUpdates: boolean[] = [];
    covered.mockImplementation(ctx => {
      exitUpdates.push(isPikachuFollowingDisabled());
      expect(ctx.ui.tileAt(6, 5)).toBe(0); font(ctx);
    });
    for (let tick = 1; tick <= 100; tick++) {
      face.drawImage.mockClear(); r.wait(3);
      const draws = face.drawImage.mock.calls;
      const image = draws[draws.length - 1]?.[0] as { url: string };
      expect(draws[draws.length - 1].slice(1)).toEqual([0, 0]);
      const expected = tick >= 64 ? 'e7d13' : tick >= 56 ? 'e7b83' : tick >= 48 || (tick >= 20 && tick < 28) ? 'e50af' : 'e5000';
      expect(image.url, `portrait tick ${tick}`).toBe(`/gfx/pikachu/unknown_${expected}.png`);
      expect(isPikachuFollowingDisabled()).toBe(true);
      expect(pikachuEmotionPhase()).toBe(tick === 100 ? 'mapview' : 'portrait');
    }
    expect(exitUpdates).toEqual([true]); expect(uiTiles.tileAt(6, 5)).toBe(0);
    const facing = vi.spyOn(p, 'setLiveFacing');
    r.wait(2); expect(isPikachuFollowingDisabled()).toBe(true);
    r.step(); expect(isPikachuFollowingDisabled()).toBe(false); expect(pikachuEmotionPhase()).toBe('closing');
    expect(facing).toHaveBeenLastCalledWith('down'); // player xor 4, image still left
    vi.mocked(drawSprite).mockClear(); p.render(0, 0);
    expect(vi.mocked(drawSprite).mock.calls[0][2]).toBe(32); // live write never paints the down image
    r.step(); expect(facing).toHaveBeenLastCalledWith('left'); expect(p.direction).toBe('left');
    r.wait(17); expect(host.state).toBe('pikachu_emotion'); expect(normal).not.toHaveBeenCalled();
    r.step(); expect(host.state).toBe('overworld'); expect(normal).toHaveBeenCalledOnce();
    expect(p.direction).toBe('left'); expect(pikachuEmotionPhase()).toBeNull();
    const position = [p.x, p.y];
    for (let frame = 0; frame < 20; frame++) r.step('right');
    expect([p.x, p.y]).not.toEqual(position); // the ordinary main pass follows again
  });

  it.each(['SLP', 'PSN'] as const)('Pewter asleep overrides status %s through actual talk dispatch', async status => {
    const s = await talk('PewterPokecenter', true, status);
    expect(pikachuEmotionNumber()).toBe(26); s.r.step(); expect(pikachuEmotionPhase()).toBe('bubble');
  });

  it.each([
    ['ViridianPokecenter', true, 'SLP', 11], ['ViridianPokecenter', true, 'PSN', 28],
    ['PewterPokecenter', false, 'SLP', 11], ['PewterPokecenter', false, 'PSN', 28],
  ] as const)('%s disabled=%s status=%s keeps emotion %i', async (map, disabled, status, emotion) => {
    const s = await talk(map, disabled, status); expect(pikachuEmotionNumber()).toBe(emotion);
    s.r.step(); expect(pikachuEmotionPhase()).toBe('border'); expect(pikachuEmotionBubble()).toBeNull();
  });

  it.each(['a', 'b'] as const)('a fresh portrait %s still runs SHOWMAPVIEW and the wake/close sequence', async key => {
    const { r, p } = await talk(); r.wait(68); expect(pikachuEmotionPhase()).toBe('portrait');
    r.step(key); expect(pikachuEmotionPhase()).toBe('mapview'); expect(isPikachuFollowingDisabled()).toBe(true);
    r.wait(3); expect(isPikachuFollowingDisabled()).toBe(false); r.wait(19);
    expect(host.state).toBe('overworld'); expect(p.direction).toBe('left');
  });

  function party(pikaSlot = 0) {
    const mon = createPokemon('PIKACHU', 5)!, other = createPokemon('RATTATA', 5)!;
    host.playerParty.push(...(pikaSlot === 0 ? [mon, other] : [other, mon]));
    disablePikachuFollowing(); return { mon, other };
  }
  function openParty(cursor = 0) {
    setPartyAndBillsSavedMenuItem(cursor); setBattleAndStartSavedMenuItem(1);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a'); r.wait(24);
    expect(host.state).toBe('party_menu'); return r;
  }
  function finishSleepPrompt(r: ReturnType<typeof driver>, box: TextBox) {
    for (let frame = 0; frame < 200 && !box.isWaitingForInput; frame++) r.step();
    expect(box.isWaitingForInput).toBe(true); r.wait(3); r.step('b');
    for (let frame = 0; frame < 80 && host.state === 'party_menu'; frame++) r.step();
    expect(host.state).toBe('start_menu'); expect(host.partyMenu.chosenIndex).toBe(-1);
    expect(Reflect.get(host.partyMenu, 'switchFrom')).toBe(-1);
  }

  it.each([0, 1])('START rejects sleeping starter in row %i with its real prompt and cancellation; only that icon is absent', slot => {
    party(slot); const r = openParty(slot);
    const icons = vi.spyOn(partyIcons, 'drawPartyIcon'); host.partyMenu.render();
    expect(icons.mock.calls.map(c => [c[0], c[2]])).toEqual([[19, (1 - slot) * 16]]);
    const prints = vi.spyOn(RealTextBox.prototype, 'printStandalone'); r.step('a');
    expect(prints).toHaveBeenCalledWith({ program: 'SleepingPikachuText1' }, { noDelay: false });
    expect(host.state).toBe('party_menu'); expect(host.partyMenu.ownsInput).toBe(true);
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    r.wait(2); expect((Reflect.get(box, 'screen') as { buffer: string[] }).buffer[41]).toBe(' ');
    r.step(); expect((Reflect.get(box, 'screen') as { buffer: string[] }).buffer[41]).toBe('T');
    finishSleepPrompt(r, box);
    expect(isPikachuFollowingDisabled()).toBe(true);
  });

  it('SWITCH to the sleeping starter prints and cancels before any swap, clearing the swap source', () => {
    const { mon, other } = party(); const r = openParty(1); const original = [...host.playerParty];
    r.step('a'); r.wait(2); r.step('down'); r.wait(2); r.step('a'); // Rattata's SWITCH
    r.step(); r.step('up'); r.step();
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone'); r.step('a');
    expect(print).toHaveBeenCalledWith({ program: 'SleepingPikachuText1' }, { noDelay: false });
    finishSleepPrompt(r, Reflect.get(host.partyMenu, 'openingTextBox') as TextBox);
    expect(host.playerParty).toEqual(original); expect(host.playerParty).toEqual([mon, other]);
  });

  it('awake starter retains its icon and ordinary submenu selection', () => {
    party(); enablePikachuFollowing(); const r = openParty();
    const icons = vi.spyOn(partyIcons, 'drawPartyIcon'); host.partyMenu.render();
    expect(icons.mock.calls.map(c => c[0])).toEqual([25, 19]);
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone'); r.step('a');
    expect(Reflect.get(host.partyMenu, 'state')).toBe('submenu'); expect(print).not.toHaveBeenCalled();
  });


  it('field medicine prints the sleeping prompt once, cancels back to the bag, and consumes no item/HP', () => {
    const { mon } = party(); mon.currentHp = 1; host.bag.items = [{ id: 'POTION', count: 2 }];
    setBattleAndStartSavedMenuItem(2); const r = driver(); host.openStartMenu(); r.wait(23); r.step('a');
    r.wait(16); r.step('a'); r.wait(3); r.step('a'); r.wait(24);
    const print = vi.spyOn(host.textBox, 'printStandalone'); r.step('a');
    expect(print).toHaveBeenCalledExactlyOnceWith({ program: 'SleepingPikachuText1' }, { noDelay: false });
    for (let frame = 0; frame < 250 && !host.textBox.isWaitingForInput; frame++) r.step();
    expect(host.textBox.isWaitingForInput).toBe(true); r.wait(3); r.step('b');
    for (let frame = 0; frame < 150 && host.bagMenu.medicineOpen; frame++) r.step();
    expect(host.bagMenu.medicineOpen).toBe(false); expect(host.state).toBe('item_menu');
    expect(mon.currentHp).toBe(1); expect(host.bag.items).toEqual([{ id: 'POTION', count: 2 }]);
    expect(isPikachuFollowingDisabled()).toBe(true);
  });

  it('Moon Stone drives the real forced field presentation, Pokédex, music and bag return', async () => {
    const nidorino = createPokemon('NIDORINO', 23)!;
    nidorino.statExp = [65535, 63002, 64517, 256, 1];
    nidorino.moves = [{ id: 'TACKLE', pp: 35, maxPp: 35 }];
    nidorino.currentHp -= 4;
    const oldMaxHp = nidorino.maxHp, oldAttack = nidorino.attack, oldHp = nidorino.currentHp;
    const oldInternal = POKEDEX_ORDER.indexOf(nidorino.species.id) + 1;
    host.playerParty.push(nidorino);
    host.bag.items = [{ id: 'MOON_STONE', count: 2 }];
    setBattleAndStartSavedMenuItem(2);
    const printed = vi.spyOn(host.textBox, 'printStandalone');
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a');
    r.wait(16); r.step('a'); r.wait(3); r.step('a'); r.wait(24); r.step('a');
    let sawPresentation = false, sawClearedMovie = false, sawMoveLearnedOnClear = false;
    for (let frame = 0; frame < 1500 && host.bagMenu.medicineOpen; frame++) {
      r.step(...(frame % 4 === 0 ? ['a', 'b'] as const : []));
      sawPresentation ||= host.bagMenu.stoneEvolutionVisible;
      sawClearedMovie ||= host.fieldEvolutionView?.blankRows === 18;
      sawMoveLearnedOnClear ||= printed.mock.calls.some(([request]) => 'program' in request && request.program === 'LearnedMove1Text') &&
        host.fieldEvolutionView?.blankRows === 18;
      await Promise.resolve();
    }
    expect(sawPresentation).toBe(true);
    expect(sawClearedMovie).toBe(true);
    expect(sawMoveLearnedOnClear).toBe(true);
    expect(printed.mock.calls.some(([request]) => 'program' in request && request.program === 'IsEvolvingText')).toBe(true);
    const soundCues = [
      ...vi.mocked(playSFX).mock.calls.flatMap(([name], index) => ['heal_ailment', 'tink', 'get_item2'].includes(name)
        ? [{ order: vi.mocked(playSFX).mock.invocationCallOrder[index], name }] : []),
      ...vi.mocked(playMusic).mock.calls.map(([name], index) => ({ order: vi.mocked(playMusic).mock.invocationCallOrder[index], name })),
      ...vi.mocked(playCry).mock.calls.map(([species], index) => ({
        order: vi.mocked(playCry).mock.invocationCallOrder[index],
        name: `cry:${species}`,
      })),
    ].sort((a, b) => a.order - b.order).map(event => event.name);
    const newInternal = POKEDEX_ORDER.indexOf(34) + 1;
    expect(soundCues).toEqual(['heal_ailment', 'tink', `cry:${oldInternal}`, 'safarizone', `cry:${newInternal}`, 'get_item2']);
    expect(nidorino.species.name).toBe('Nidoking');
    expect(nidorino.nickname).toBe('NIDOKING');
    expect(nidorino.attack).toBeGreaterThan(oldAttack);
    expect(nidorino.currentHp).toBe(oldHp + nidorino.maxHp - oldMaxHp);
    expect(nidorino.moves.map(move => move.id)).toContain('THRASH');
    expect(nidorino.statExp).toEqual([65535, 63002, 64517, 256, 1]);
    expect(isOwned(nidorino.species.id)).toBe(true);
    expect(isSeen(nidorino.species.id)).toBe(true);
    expect(host.bag.items).toEqual([{ id: 'MOON_STONE', count: 1 }]);
    expect(host.bagMenu.medicineOpen).toBe(false);
    expect(playDefaultMusic).toHaveBeenCalledTimes(1);
    expect(host.state).toBe('item_menu');
    // Grok's §15 low: the evolved record keeps its trainer, moves and PP through Continue, not only species and name.
    const evolvedRecord = { otName: nidorino.otName, otId: nidorino.otId,
      moves: nidorino.moves.map(move => ({ id: move.id, pp: move.pp, maxPp: move.maxPp })) };
    expect(evolvedRecord.moves.map(move => move.id)).toEqual(['TACKLE', 'THRASH']);
    host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade();
    const loaded = host.playerParty.find(mon => mon.species.id === 34)!;
    expect(loaded).toMatchObject({ species: { id: 34 }, nickname: 'NIDOKING',
      statExp: [65535, 63002, 64517, 256, 1], otName: evolvedRecord.otName, otId: evolvedRecord.otId });
    expect(loaded.moves.map(move => ({ id: move.id, pp: move.pp, maxPp: move.maxPp }))).toEqual(evolvedRecord.moves);
  });

  it('a real mismatched stone does not take a different item evolution entry', async () => {
    const nidorino = createPokemon('NIDORINO', 23)!;
    const printed = vi.spyOn(host.textBox, 'printStandalone');
    const r = beginFieldItem('THUNDER_STONE', nidorino);
    for (let frame = 0; frame < 500 && host.bagMenu.medicineOpen; frame++) {
      r.step(...(frame % 4 === 0 ? ['a'] as const : []));
      await Promise.resolve();
    }
    expect(nidorino.species.name).toBe('Nidorino');
    expect(printed.mock.calls.some(([request]) => 'program' in request && request.program === 'IsEvolvingText')).toBe(false);
    expect(host.bag.items).toEqual([{ id: 'THUNDER_STONE', count: 2 }]);
    expect(playDefaultMusic).not.toHaveBeenCalled();
  });

  it.each([['FIRE_STONE', 'Flareon', 136], ['THUNDER_STONE', 'Jolteon', 135], ['WATER_STONE', 'Vaporeon', 134]] as const)(
    'the real bag path matches %s to Eevee and saves the resulting %s', async (item, target, dex) => {
      const nickname = item === 'FIRE_STONE' ? 'FIREBOY' : undefined;
      const eevee = createPokemon('EEVEE', 20, nickname)!;
      const r = beginFieldItem(item, eevee);
      for (let frame = 0; frame < 1500 && host.bagMenu.medicineOpen; frame++) {
        r.step(...(frame % 4 === 0 ? ['a', 'b'] as const : []));
        await Promise.resolve();
      }
      expect(eevee.species).toMatchObject({ id: dex, name: target });
      expect(eevee.nickname).toBe(nickname ?? target.toUpperCase());
      expect(host.bag.items).toEqual([{ id: item, count: 1 }]);
      expect(playDefaultMusic).toHaveBeenCalledTimes(1);
      host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade();
      expect(host.playerParty.find(mon => mon.species.id === dex)?.nickname).toBe(nickname ?? target.toUpperCase());
    });

  it('a real Rare Candy that levels without evolving has no movie or music restart', async () => {
    const rattata = createPokemon('RATTATA', 4)!;
    const printed = vi.spyOn(host.textBox, 'printStandalone');
    const r = beginFieldItem('RARE_CANDY', rattata);
    for (let frame = 0; frame < 1000 && host.bagMenu.medicineOpen; frame++) {
      r.step(...(frame % 4 === 0 ? ['a'] as const : []));
      await Promise.resolve();
    }
    expect(rattata.level).toBe(5);
    expect(rattata.species.name).toBe('Rattata');
    expect(printed.mock.calls.some(([request]) => 'program' in request && request.program === 'IsEvolvingText')).toBe(false);
    expect(playDefaultMusic).not.toHaveBeenCalled();
    expect(host.bag.items).toEqual([{ id: 'RARE_CANDY', count: 1 }]);
  });

  it('a real starter Pikachu refuses the Thunder Stone without entering evolution', async () => {
    const pikachu = createPokemon('PIKACHU', 5, 'SPARKY')!;
    pikachu.otId = getPlayerId(); pikachu.otName = getPlayerName();
    const printed = vi.spyOn(host.textBox, 'printStandalone');
    beginFieldItem('THUNDER_STONE', pikachu);
    for (let frame = 0; frame < 800 && host.bagMenu.medicineOpen; frame++) {
      const held = frame % 4 === 0 ? ['a', 'b'] : [];
      for (const key of buttons) input.setKey(key, held.includes(key));
      input.updateInput(); host.gameTick(); host.checkUiEntry();
      await Promise.resolve();
    }
    expect(playPikachuSoundClip).toHaveBeenCalledWith(28);
    expect(printed.mock.calls.some(([request]) => 'program' in request && request.program === 'RefusingText')).toBe(true);
    expect(pikachu.species.name).toBe('Pikachu');
    expect(host.bag.items).toEqual([{ id: 'THUNDER_STONE', count: 2 }]);
  });

  it('Rare Candy drives the real cancellable field presentation and still consumes one candy', async () => {
    const weedle = createPokemon('WEEDLE', 6)!;
    host.playerParty.push(weedle);
    host.bag.items = [{ id: 'RARE_CANDY', count: 2 }];
    setBattleAndStartSavedMenuItem(2);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a');
    r.wait(16); r.step('a'); r.wait(3); r.step('a'); r.wait(24); r.step('a');
    const printed = vi.spyOn(host.textBox, 'printStandalone');
    let sawPresentation = false, sawStopped = false;
    for (let frame = 0; frame < 1500 && host.bagMenu.medicineOpen; frame++) {
      r.step(...(frame % 4 === 0 ? ['a', 'b'] as const : []));
      sawPresentation ||= host.bagMenu.stoneEvolutionVisible;
      sawStopped ||= printed.mock.calls.some(([request]) => 'program' in request && request.program === 'StoppedEvolvingText');
      await Promise.resolve();
    }
    expect(sawPresentation).toBe(true);
    expect(sawStopped).toBe(true);
    expect(weedle.level).toBe(7);
    expect(weedle.species.name).toBe('Weedle');
    expect(host.bag.items).toEqual([{ id: 'RARE_CANDY', count: 1 }]);
    expect(host.bagMenu.medicineOpen).toBe(false);
    expect(playDefaultMusic).toHaveBeenCalledTimes(1);
  });

  it('Rare Candy evolves through TryEvolvingMon and learns the evolved species move', async () => {
    const caterpie = createPokemon('CATERPIE', 6)!;
    caterpie.moves = [{ id: 'TACKLE', pp: 35, maxPp: 35 }];
    host.playerParty.push(caterpie);
    host.bag.items = [{ id: 'RARE_CANDY', count: 2 }];
    setBattleAndStartSavedMenuItem(2);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a');
    r.wait(16); r.step('a'); r.wait(3); r.step('a'); r.wait(24); r.step('a');
    for (let frame = 0; frame < 1600 && host.bagMenu.medicineOpen; frame++) {
      r.step(...(frame % 4 === 0 ? ['a'] as const : []));
      await Promise.resolve();
    }
    expect(caterpie.level).toBe(7);
    expect(caterpie.species.name).toBe('Metapod');
    expect(caterpie.nickname).toBe('METAPOD');
    expect(caterpie.moves.map(move => move.id)).toContain('HARDEN');
    expect(isOwned(caterpie.species.id)).toBe(true);
    expect(isSeen(caterpie.species.id)).toBe(true);
    expect(host.bag.items).toEqual([{ id: 'RARE_CANDY', count: 1 }]);
    expect(host.bagMenu.medicineOpen).toBe(false);
    expect(playDefaultMusic).toHaveBeenCalledTimes(1);
    host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade();
    expect(host.playerParty.find(mon => mon.species.id === 11)).toMatchObject({ species: { id: 11 }, nickname: 'METAPOD' });
  });

  it.each([
    ['same square', [0, 0] as const], ['left', [-1, 0] as const], ['right', [1, 0] as const],
    ['above', [0, -1] as const], ['below', [0, 1] as const],
  ])('field flute wakes Pewter Pikachu from the %s through main', async (_side, offset) => {
    vi.stubGlobal('document', { createElement: () => ({ width: 40, height: 40,
      getContext: () => ({ clearRect: vi.fn(), drawImage: vi.fn() }) }) });
    await prepareFluteWorld('PewterPokecenter', offset, true);
    const reload = vi.spyOn(host.gameMap, 'reloadTilePatterns');
    let fluteActive = false;
    vi.mocked(playMusicSfx).mockImplementation(() => { fluteActive = true; return Promise.resolve(); });
    vi.mocked(isAudioChannelActive).mockImplementation(channel => channel === 3 && fluteActive);
    const r = driver(); beginFieldFluteUse(r);
    waitForTextPrompt(r, 'played the');
    expect(visibleBoxText().toLowerCase()).toContain('played the poké flute');
    expect(reload).toHaveBeenCalledTimes(1);
    expect(playMusicSfx).not.toHaveBeenCalled();
    r.step('a');
    expect(stopAllMusic).toHaveBeenCalledOnce();
    expect(playMusicSfx).toHaveBeenCalledExactlyOnceWith('pokeflute');
    r.wait(4);
    expect(isAudioChannelActive).toHaveBeenCalledWith(3);
    expect(playDefaultMusic).not.toHaveBeenCalled();
    expect(reload).toHaveBeenCalledTimes(1);
    fluteActive = false;
    for (let frame = 0; frame < 40 && host.state !== 'pikachu_emotion'; frame++) r.step();
    expect(playDefaultMusic).toHaveBeenCalledOnce();
    expect(reload).toHaveBeenCalledTimes(2);
    expect(host.state).toBe('pikachu_emotion');
    expect(pikachuEmotionNumber()).toBe(26);
    expect(isPikachuFollowingDisabled()).toBe(true);
    for (let frame = 0; frame < 400 && host.state === 'pikachu_emotion'; frame++) r.step();
    expect(isPikachuFollowingDisabled()).toBe(false);
    expect(host.state).toBe('start_menu');
    for (let frame = 0; frame < 80 && host.state !== 'overworld'; frame++) r.step();
    expect(host.state).toBe('overworld');
    expect(host.bag.items).toEqual([{ id: 'POKE_FLUTE', count: 1 }]);
  });

  it.each([
    ['Mr Fuji house', 'MrFujisHouse', [0, 0] as const, false],
    ['outdoors', 'LavenderTown', [0, 0] as const, false],
    ['Pewter with following enabled', 'PewterPokecenter', [0, 0] as const, false],
    ['Pewter diagonal', 'PewterPokecenter', [1, 1] as const, true],
    ['Pewter two squares away', 'PewterPokecenter', [2, 0] as const, true],
  ])('field flute gives its no-effect text and closes START in %s', async (_case, mapName, offset, followingDisabled) => {
    await prepareFluteWorld(mapName, offset, followingDisabled);
    const reload = vi.spyOn(host.gameMap, 'reloadTilePatterns');
    const r = driver(); beginFieldFluteUse(r);
    waitForTextPrompt(r, "catchy tune!");
    expect(visibleBoxText().toLowerCase()).toContain("now, that's a catchy tune!");
    expect(host.textBox.isWaitingForInput).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(playMusicSfx).not.toHaveBeenCalled();
    r.step('a');
    for (let frame = 0; frame < 80 && host.state === 'item_menu'; frame++) r.step();
    expect(host.state).toBe('start_menu');
    finishTextDisplay(r);
    expect(host.state).toBe('overworld');
    expect(host.bag.items).toEqual([{ id: 'POKE_FLUTE', count: 1 }]);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('Mr Fuji retries a full bag, gives the flute and jingle, saves the flag, and asks Has my FLUTE on return', async () => {
    await prepareFujiHouse();
    host.bag.items = Array.from({ length: BAG_ITEM_CAPACITY }, (_, i) => ({ id: `FILL_${i}`, count: 1 }));
    const r = driver();
    talkToFuji(r); waitForTextPrompt(r, 'I think this may help your quest');
    expect(hasFlag('EVENT_GOT_POKE_FLUTE')).toBe(false);
    expect(host.bag.getCount('POKE_FLUTE')).toBe(0);
    r.step('a'); finishTextDisplay(r);
    expect(hasFlag('EVENT_GOT_POKE_FLUTE')).toBe(false);
    expect(host.bag.getCount('POKE_FLUTE')).toBe(0);

    host.bag.items.pop();
    talkToFuji(r); waitForTextPrompt(r, 'I think this may help your quest');
    expect(hasFlag('EVENT_GOT_POKE_FLUTE')).toBe(false);
    let keyItemSoundActive = false;
    vi.mocked(playSFX).mockImplementation(name => {
      if (name === 'get_key_item') keyItemSoundActive = true;
      return Promise.resolve();
    });
    vi.mocked(isSoundFinished).mockImplementation(() => !keyItemSoundActive);
    r.step('a');
    for (let frame = 0; frame < 1200 && !vi.mocked(playSFX).mock.calls.some(([name]) => name === 'get_key_item'); frame++) r.step();
    expect(playSFX).toHaveBeenCalledWith('get_key_item');
    expect(host.bag.getCount('POKE_FLUTE')).toBe(1);
    expect(hasFlag('EVENT_GOT_POKE_FLUTE')).toBe(false);
    keyItemSoundActive = false;
    // The explanation's opening <PARA> waits with the received line still in the box.
    for (let frame = 0; frame < 600 && !host.textBox.isWaitingForInput; frame++) r.step();
    expect(host.textBox.isWaitingForInput).toBe(true);
    expect(visibleBoxText().toLowerCase()).toContain('received');
    expect(visibleBoxText().toLowerCase()).toContain('flute!');
    waitForTextPrompt(r, 'spring awake');
    expect(hasFlag('EVENT_GOT_POKE_FLUTE')).toBe(false);
    expect(visibleBoxText().toLowerCase()).toContain('spring awake');
    finishTextDisplay(r);
    expect(hasFlag('EVENT_GOT_POKE_FLUTE')).toBe(true);

    host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state = 'overworld';
    expect(host.bag.getCount('POKE_FLUTE')).toBe(1);
    expect(hasFlag('EVENT_GOT_POKE_FLUTE')).toBe(true);
    host.player.setTilePosition(6, 4); host.player.direction = 'up';
    const continued = driver(); talkToFuji(continued);
    waitForTextPrompt(continued, 'has my flute helped you');
    expect(visibleBoxText().toLowerCase()).toContain('has my flute helped you');
    expect(host.bag.getCount('POKE_FLUTE')).toBe(1);
  });
});

describe('START through main dispatch', () => {
  it.each([0, 1, 2])('retains the actual bag scanout through all five ITEM copy frames, offset %i (note 53 M6)', offset => {
    setBattleAndStartSavedMenuItem(2);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a'); r.wait(16 + offset);
    const underlay = host.startMenu.tiles.saveVisibleTiles();
    const bag = host.bagMenu.tiles.saveVisibleTiles().map((tile, i) => tile ?? underlay[i]);
    expect(bag).not.toEqual(underlay);
    r.step('b'); expect(host.state).toBe('start_menu');
    expect(host.startMenu.tiles.saveVisibleTiles()).toEqual(bag);
    for (let frame = 1; frame <= 5; frame++) {
      r.step(); expect(host.startMenu.tiles.saveVisibleTiles(), `ITEM copy frame ${frame}`).toEqual(bag);
    }
    r.wait(3);
    expect(host.startMenu.tiles.saveVisibleTiles()).toEqual(host.startMenu.tiles.saveTiles());
  });

  it('runs one opening sprite hook and one +20 hook, without an extra UiEntry update', () => {
    const r = driver(); host.pikachuFollower.visible = true;
    const sprites = vi.spyOn(host.pikachuFollower, 'fontLoadedUpdate');
    host.openStartMenu(); host.checkUiEntry();
    expect(sprites).toHaveBeenCalledOnce(); expect(uiTiles.tileAt(10, 0)).toBe(0x60);
    r.wait(19); expect(sprites).toHaveBeenCalledOnce();
    r.step(); expect(sprites).toHaveBeenCalledTimes(2);
    r.wait(10); expect(sprites).toHaveBeenCalledTimes(2);
  });

  it('resets the WRAM cursor on both a new game and a loaded game', async () => {
    setBattleAndStartSavedMenuItem(5); await host.startNewGame();
    expect(getBattleAndStartSavedMenuItem()).toBe(0);
    setBattleAndStartSavedMenuItem(4);
    vi.spyOn(saves, 'loadGame').mockReturnValue({ version: 1, mapName: 'RedsHouse2F',
      playerX: 48, playerY: 32, playerDirection: 'down', party: [], bag: [], money: 3000,
      defeatedTrainers: [], eventFlags: [] });
    await host.loadSavedGame(); expect(getBattleAndStartSavedMenuItem()).toBe(0);
  });

  it.each([0, 1, 2])('opens from the real overworld START read and accepts an idle tap at offset %i', offset => {
    const r = driver();
    input.setKey('start', true); input.updateInput(); input.readJoypad();
    host.restOfPass(host.overworldDeps()); host.checkUiEntry();
    expect(host.state).toBe('start_menu'); expect(playSFX).not.toHaveBeenCalled();
    r.wait(19); expect(playSFX).not.toHaveBeenCalled();
    r.step(); expect(playSFX).toHaveBeenCalledWith('start_menu');
    r.wait(3 + offset); const syncs = r.sync.mock.calls.length;
    r.step('a'); expect(host.state).toBe('dex');
    expect(r.sync).toHaveBeenCalledTimes(syncs);
    expect(host.startMenu.buffer2()[2 * 20 + 11]).toBe('▷');
  });

  it.each(['b', 'start', 'a'] as const)('closes by %s with the private five-frame prefix and unchanged seven-frame shared core', key => {
    const r = driver(); host.openStartMenu(); r.wait(23);
    if (key === 'a') { r.step('up'); r.wait(3); }
    r.step(key); expect(host.state).toBe('start_menu');
    const reads = r.read.mock.calls.length, syncs = r.sync.mock.calls.length;
    r.wait(4); expect(host.state).toBe('start_menu');
    r.step(); expect(host.state).toBe('menu_closing');
    r.wait(6); expect(host.state).toBe('menu_closing');
    r.step(); expect(host.state).toBe('overworld');
    expect(r.read).toHaveBeenCalledTimes(reads); expect(r.sync).toHaveBeenCalledTimes(syncs);
    expect(vi.mocked(playSFX).mock.calls.filter(([s]) => s === 'press_ab')).toHaveLength(key === 'start' ? 0 : 1);
  });

  it.each(([
    ['dex', 0, 3], ['party', 1, 37], ['item', 2, 5], ['trainer', 3, 22], ['option', 5, 5],
  ] as const).flatMap(([kind, row, waits]) => [0, 1, 2].map(offset => [kind, row, waits, offset] as const)))('runs %s return tail, row %i, %i frames and idle offset %i', async (kind, row, waits, offset) => {
    setBattleAndStartSavedMenuItem(row);
    if (kind === 'party') host.playerParty.push(createPokemon('PIKACHU', 5)!);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a');
    if (kind === 'trainer') await Promise.resolve();
    expect(host.state).toBe({ dex: 'dex', party: 'party_menu', item: 'item_menu', trainer: 'trainer_card', option: 'option_menu' }[kind]);
    // Each existing submenu's own flow is outside the START-side tail. Trigger its
    // actual return branch without conflating internal timing with this audit.
    if (kind === 'dex') vi.spyOn(host.pokedexMenu, 'update').mockImplementation(() => { input.readJoypad(); return 'closed'; });
    if (kind === 'party') { r.wait(24); vi.spyOn(host.partyMenu, 'update').mockReturnValue('close'); }
    if (kind === 'trainer') vi.spyOn(host.trainerCard, 'update').mockReturnValue(true);
    if (kind === 'option') vi.spyOn(host.optionMenu, 'update').mockReturnValue(true);
    if (kind === 'item') { r.wait(16); } // actual retained list input, no mocked exit
    r.step('b'); expect(host.state).toBe('start_menu');
    const reads = r.read.mock.calls.length, syncs = r.sync.mock.calls.length;
    r.wait(waits - 1);
    expect(host.startMenu.tiles.at(11, 2 + row * 2)).toBe('▷');
    expect(r.read).toHaveBeenCalledTimes(reads); expect(r.sync).toHaveBeenCalledTimes(syncs);
    if (kind === 'party' || kind === 'trainer') expect(host.fade).toBe(1);
    r.step(); expect(host.startMenu.tiles.at(11, 2 + row * 2)).toBe('▶'); expect(host.fade).toBe(0);
    r.wait(2); expect(r.read).toHaveBeenCalledTimes(reads);
    r.wait(offset); r.step('a'); expect(host.state).not.toBe('start_menu');
    expect(getBattleAndStartSavedMenuItem()).toBe(row);
  });

  it('a palette hold still adds wall-clock play time (V5f ruling 2)', () => {
    // The port counts milliseconds, not VBlanks. Skipping the add on a held frame is not the same.
    let t = 8_000_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => t);
    const open = vi.spyOn(SaveSessionClass.prototype, 'open');
    host.playerParty.push(createPokemon('PIKACHU', 5)!);
    const r = driver();
    r.step(); // lastPlayTimeUpdate becomes t; this tick's delta is not part of the measurement
    let steps = 0;
    const step = (...keys: GameButton[]) => { t += 16; steps += 1; return r.step(...keys); };
    const wait = (n: number) => { for (let i = 0; i < n; i++) step(); };
    const leaveSave = () => {
      wait(45);
      for (let n = 0; !host.textBox.isComplete && n < 1000; n++) step();
      wait(3); step('b');
      for (let n = 0; host.state !== 'overworld' && n < 40; n++) step();
      expect(host.state).toBe('overworld');
    };
    setBattleAndStartSavedMenuItem(4);
    host.openStartMenu(); wait(23); step('a');
    expect(host.state).toBe('save_menu');
    const first = open.mock.calls[open.mock.calls.length - 1][0].playTimeMs;
    const firstSteps = steps;
    leaveSave();
    // Party return: two held frames (ages 30 and 31) sit between the two readings.
    setBattleAndStartSavedMenuItem(1);
    host.openStartMenu(); wait(23); step('a');
    wait(24); vi.spyOn(host.partyMenu, 'update').mockReturnValue('close');
    step('b'); expect(host.state).toBe('start_menu');
    wait(36); step(); wait(2);
    step('down'); wait(3); step('down'); wait(3); step('down'); wait(3); step('a');
    expect(host.state).toBe('save_menu');
    const second = open.mock.calls[open.mock.calls.length - 1][0].playTimeMs;
    expect(second - first).toBe((steps - firstSteps) * 16);
  });

  it('empty party redraws in the accepting frame and reads +3; render never advances ownership', () => {
    setBattleAndStartSavedMenuItem(1);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a');
    expect(host.state).toBe('start_menu'); expect(host.startMenu.tiles.at(11, 4)).toBe('▶');
    const reads = r.read.mock.calls.length, ticks = r.transfer.mock.calls.length;
    host.drawUiLayer(); host.drawUiLayer();
    expect(r.read).toHaveBeenCalledTimes(reads); expect(r.transfer).toHaveBeenCalledTimes(ticks);
    r.wait(2); expect(r.read).toHaveBeenCalledTimes(reads);
    r.step('b'); expect(host.startMenu.closing).toBe(true);
  });

  it('retains START beneath the real bag and dispatches the SAVE session', () => {
    setBattleAndStartSavedMenuItem(2);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a'); r.wait(16);
    expect(host.startMenu.tiles.visibleAt(11, 6)).toBe('▷');
    r.step('b'); r.wait(8);
    r.step('down'); r.wait(3); r.step('down'); r.wait(3); r.step('a');
    expect(host.state).toBe('save_menu');
    expect(host.startMenu.tiles.at(11, 10)).toBe('▷');
    expect(textBgTransfer.enabled).toBe(false);
  });
});

describe('Map-music CP3 through the real main paths (note 63 §10)', () => {
  const order = (fn: unknown) => vi.mocked(fn as () => void).mock.invocationCallOrder[0];
  beforeEach(() => { setNoMapMusic(false); });

  it('a door: UpdateMusic6Times first, then DF(10) for the destination map', async () => {
    await host.gameMap.load('PewterPokecenter');
    await host.handleWarpLoad('PewterCity', 0);
    expect(playDefaultMusicFadeOutCurrent).not.toHaveBeenCalled(); // DECISIONS #68: only once the door sound has finished
    host.gameTick(); // isSoundFinished() is true in this mock
    expect(playDefaultMusicFadeOutCurrent).toHaveBeenCalledExactlyOnceWith('cities1', false);
    expect(updateMusic6Times).toHaveBeenCalledOnce();
    expect(order(updateMusic6Times)).toBeLessThan(order(playDefaultMusicFadeOutCurrent));
    expect(stopMusic).not.toHaveBeenCalled(); // the old song keeps playing through the fade
  });

  it('BIT_NO_MAP_MUSIC skips both the six passes and the request at a warp', async () => {
    await host.gameMap.load('PewterPokecenter');
    setNoMapMusic(true);
    await host.handleWarpLoad('PewterCity', 0);
    host.gameTick();
    expect(updateMusic6Times).not.toHaveBeenCalled();
    expect(playDefaultMusicFadeOutCurrent).not.toHaveBeenCalled();
    expect(isNoMapMusic()).toBe(true);
  });

  it('a connection: DF(10) with no six passes, and it ignores BIT_NO_MAP_MUSIC', async () => {
    await host.gameMap.load('Route2'); host.player.setTilePosition(10, 0);
    const connection = host.gameMap.mapData!.connections.find(c => c.direction === 'north')!;
    setNoMapMusic(true);
    await host.connectToMap(connection.mapName, 'north', connection.offset);
    expect(playDefaultMusicFadeOutCurrent).toHaveBeenCalledExactlyOnceWith('cities1', false);
    expect(updateMusic6Times).not.toHaveBeenCalled();
  });

  const finishedBattle = (extra: Record<string, unknown> = {}) => {
    const state=new BattleState();
    writeBattleInputs(state,battleWorld({party:host.playerParty,pcBoxes:host.boxes,bag:host.bag.items,money:host.money}));
    state.mem[D.wCanEvolveFlags]=0x3f; state.wBattleResult=extra.playerLost?1:0;
    return {tick() {},done:true,finish:()=>({outcome:readBattleOutputs(state),exit:extra.isBlackout?'blackout':'end',blackoutCarry:!!extra.isBlackout})} as unknown as ReturnType<typeof createBattleSession>;
  };

  it('a battle return: no standalone stop; six passes, then DF with the after-battle reason (c = 8)', () => {
    host.session = finishedBattle(); host.gameTick();
    // V5b (note 92): .battleOccurred's ten white frames come first; LoadMapData requests the song at D+10.
    expect(host.state).toBe('battle_return');
    expect(playDefaultMusicFadeOutCurrent).not.toHaveBeenCalled();
    for (let i = 0; i < 10; i++) host.gameTick();
    expect(stopMusic).not.toHaveBeenCalled();
    expect(playDefaultMusicFadeOutCurrent).toHaveBeenCalledExactlyOnceWith('pallettown', true);
    expect(order(updateMusic6Times)).toBeLessThan(order(playDefaultMusicFadeOutCurrent));
  });

  it('a completed session outcome returns directly to the battle return phase', () => {
    const mon = createPokemon(25, 5)!; host.playerParty.push(mon);
    pinOverworldRandom(0);
    host.session = finishedBattle(); host.gameTick();
    expect(host.state).toBe('battle_return');
    expect(mon.species.id).toBe(25);
    for (let i = 0; i < 10; i++) host.gameTick(); // V5b: the song is requested at D+10
    expect(playDefaultMusicFadeOutCurrent).toHaveBeenCalledExactlyOnceWith('pallettown', true);
  });

  it('a completed battle session does not start a second evolution at field return', async () => {
    const mon = createPokemon(16, 18)!; host.playerParty.push(mon); // The real session owns battle evolution.
    host.session = finishedBattle(); host.gameTick();
    expect(host.state).toBe('battle_return');
    expect(mon.species.id).toBe(16);
    for (let i = 0; i < 10; i++) host.gameTick(); // V5b: the song is requested at D+10
    expect(playDefaultMusicFadeOutCurrent).toHaveBeenCalledExactlyOnceWith('pallettown', true);
    expect(order(updateMusic6Times)).toBeLessThan(order(playDefaultMusicFadeOutCurrent));
  });

  it('Mom heal: the jingle is a PN request, and her restoration is the PN entry for the map song', async () => {
    vi.mocked(playMusicNew).mockResolvedValue();
    host.startScript([{ type: 'healJingle' }, { type: 'wait', frames: 1 }]);
    for (let i = 0; i < 6; i++) { host.gameTick(); await Promise.resolve(); }
    expect(vi.mocked(playMusicNew).mock.calls).toEqual([['pkmnhealed'], ['pallettown']]);
    expect(playDefaultMusic).not.toHaveBeenCalled(); expect(restoreNurseMusic).not.toHaveBeenCalled();
  });

  it('the nurse machine is followed by the nurse restoration entry, not PlayDefaultMusic', async () => {
    host.playerParty.push(createPokemon(25, 5)!);
    host.startScript([{ type: 'healingMachine' }, { type: 'restoreMapMusic' }, { type: 'wait', frames: 1 }]);
    for (let i = 0; i < 3000 && !vi.mocked(restoreNurseMusic).mock.calls.length; i++) { host.gameTick(); await Promise.resolve(); }
    expect(restoreNurseMusic).toHaveBeenCalledExactlyOnceWith('pallettown');
    expect(playDefaultMusic).not.toHaveBeenCalled();
  });

  it('a warp request still waiting on its door sound is superseded by a blackout, never made later', async () => {
    await host.gameMap.load('PewterPokecenter');
    vi.mocked(isSoundFinished).mockReturnValue(false);
    await host.handleWarpLoad('PewterCity', 0); host.gameTick();
    expect(playDefaultMusicFadeOutCurrent).not.toHaveBeenCalled();
    host.session = finishedBattle({ isBlackout: true, playerLost: true }); host.gameTick();
    vi.mocked(isSoundFinished).mockReturnValue(true); host.gameTick();
    expect(playDefaultMusicFadeOutCurrent).not.toHaveBeenCalledWith('cities1', false);
  });

  it('a blackout: StopMusic(8), the wait, StopAllSounds, the departed song, then the destination request', async () => {
    await host.gameMap.load('PewterPokecenter');
    await host.handleWarpLoad('PewterPokecenter', 0); // now standing in the Pokécenter (departed song: pokecenter)
    host.gameTick(); // the warp's own request (after its door sound) is made before the blackout begins
    vi.mocked(playDefaultMusicFadeOutCurrent).mockClear(); vi.mocked(updateMusic6Times).mockClear();
    host.session = finishedBattle({ isBlackout: true, playerLost: true }); host.gameTick();
    expect(fadeOutAndStopMusic).not.toHaveBeenCalled(); // visual fade precedes StopMusic
    let waits = 0;
    vi.mocked(isAudioFadingOut).mockImplementation(() => waits++ < 2);
    await host.finishFade();
    expect(fadeOutAndStopMusic).toHaveBeenCalledExactlyOnceWith(8);
    expect(waits).toBe(3); // polled until StopMusic's fade finished
    expect(stopAllSounds).toHaveBeenCalledOnce();
    const requests = vi.mocked(playDefaultMusicFadeOutCurrent).mock.calls;
    expect(requests).toEqual([['pokecenter', false], ['pallettown', false]]); // departed header, then destination
    const calls = vi.mocked(playDefaultMusicFadeOutCurrent).mock.invocationCallOrder;
    expect(order(fadeOutAndStopMusic)).toBeLessThan(order(stopAllSounds));
    expect(order(stopAllSounds)).toBeLessThan(calls[0]);
    expect(calls[0]).toBeLessThan(order(updateMusic6Times)); expect(order(updateMusic6Times)).toBeLessThan(calls[1]);
  });

  it('CONTINUE: the menu does not stop the title music; the loader fades it into the map song', async () => {
    vi.spyOn(saves, 'loadGame').mockReturnValue({ version: 1, mapName: 'PewterPokecenter',
      playerX: 80, playerY: 48, playerDirection: 'down', party: [], bag: [], money: 3000,
      defeatedTrainers: [], eventFlags: [] });
    host.state = 'main_menu';
    vi.spyOn(host.mainMenu, 'update').mockReturnValue('continue');
    host.gameTick();
    expect(stopMusic).not.toHaveBeenCalled();
    await host.finishFade(); await new Promise(resolve => setTimeout(resolve, 0));
    expect(host.mapName).toBe('PewterPokecenter');
    expect(playDefaultMusicFadeOutCurrent).toHaveBeenCalledExactlyOnceWith('pokecenter', false);
    expect(order(updateMusic6Times)).toBeLessThan(order(playDefaultMusicFadeOutCurrent));
  });

  it('CONTINUE on water fades the title music into the surfing track', async () => {
    await host.handleWarpLoad('PalletTown', 0); await host.finishFade(); host.state = 'overworld';
    host.player.setTilePosition(14, 32);
    host.playerParty.push(createPokemon('PIKACHU', 20)!);
    setWalkBikeSurfState(2); host.player.surfPlayerState = 1;
    host.writeSave();
    host.state = 'main_menu';
    vi.spyOn(host.mainMenu, 'update').mockReturnValue('continue');
    host.gameTick();
    await host.finishFade(); await new Promise(resolve => setTimeout(resolve, 0));
    expect([host.mapName, getWalkBikeSurfState(), host.player.surfPlayerState]).toEqual(['PalletTown', 2, 1]);
    expect(playDefaultMusicFadeOutCurrent).toHaveBeenCalledWith('surfing', false);
  });

  it('the script restoreMapMusic command is PlayDefaultMusic for the map, with no fade request', () => {
    host.startScript([{ type: 'restoreMapMusic' }, { type: 'wait', frames: 1 }]);
    for (let i = 0; i < 4; i++) host.gameTick();
    expect(playDefaultMusic).toHaveBeenCalledExactlyOnceWith('pallettown');
    expect(playMusicNew).not.toHaveBeenCalled(); expect(restoreNurseMusic).not.toHaveBeenCalled();
    expect(playDefaultMusicFadeOutCurrent).not.toHaveBeenCalled();
  });
});

describe('V5g3 checkpoint-01: main\'s warp plays PlayMapChangeSound by the tile under the player', () => {
  it.each([
    ['RedsHouse1F', 2, 'go_outside'], // the stairs: the destination is indoors, the tile is not a door
    ['PalletTown', 0, 'go_inside'],   // Red's front door, tile $0B
    ['Route2', 3, 'go_outside'],      // Route 2 Gate's entrance
    ['RedsHouse1F', 0, 'go_outside'], // the mat out to Pallet Town
  ] as const)('%s warp %i plays %s', async (map, index, sound) => {
    await host.gameMap.load(map);
    const warp = host.gameMap.mapData!.warps[index];
    host.player.setTilePosition(2 * warp.x, 2 * warp.y);
    vi.mocked(playSFX).mockClear();
    host.handleOverworldAction({ type: 'warp', destMap: warp.destMap, destWarpId: warp.destWarpId });
    expect(vi.mocked(playSFX).mock.calls[0]).toEqual([sound]);
  });
});

describe('C3 checkpoint-01 field menu through main', () => {
  async function loadFieldMap(mapName: string): Promise<void> {
    await host.handleWarpLoad(mapName, 0);
    await host.finishFade();
    host.player.clearMovingDirection(); // set down here, not walked: no press is left from the test before (O-62)
    host.state = 'overworld';
  }

  function openFieldMenu(move?: string) {
    const mon = createPokemon('RATTATA', 5)!;
    if (move) mon.moves = [{ id: move, pp: 10, maxPp: 10 }];
    host.playerParty.push(mon); setBattleAndStartSavedMenuItem(1);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a'); r.wait(24);
    expect(host.state).toBe('party_menu');
    r.step('a');
    expect(Reflect.get(host.partyMenu, 'state')).toBe('submenu');
    return r;
  }

  function firstSubmenuAction(r: ReturnType<typeof driver>, key: GameButton): void {
    r.wait(3); // The first Delay3 read observes the released party-list A.
    r.wait(2); r.step(key);
  }

  function assertFieldReturnAtR18(r: ReturnType<typeof driver>, to: 'list' | 'choose_user' = 'list'): void {
    const reads = r.read.mock.calls.length;
    expect(Reflect.get(host.partyMenu, 'state')).toBe('returning');
    r.wait(17); expect(r.read).toHaveBeenCalledTimes(reads);
    r.step(); expect(r.read).toHaveBeenCalledTimes(reads + 1);
    expect(Reflect.get(host.partyMenu, 'state')).toBe(to);
  }

  it('B returns through GoBackToPartyMenu and reads at R+18', () => {
    const r = openFieldMenu();
    firstSubmenuAction(r, 'b');
    assertFieldReturnAtR18(r);
  });

  it('CANCEL exits to START, whose first read follows the 37-frame party return tail and Delay3', () => {
    const r = openFieldMenu();
    firstSubmenuAction(r, 'down');
    r.wait(3); r.step('down'); // Release is read at the previous Delay3 boundary.
    r.wait(3); r.step('a');
    expect(host.state).toBe('start_menu');
    const reads = r.read.mock.calls.length;
    r.wait(39); expect(r.read).toHaveBeenCalledTimes(reads);
    r.step(); expect(r.read).toHaveBeenCalledTimes(reads + 1);
  });

  it('one-mon SWITCH runs the complete C+24 DisplayPartyMenu opening', () => {
    const r = openFieldMenu();
    firstSubmenuAction(r, 'down'); r.wait(2); r.step('a');
    expect(Reflect.get(host.partyMenu, 'state')).toBe('list');
    const reads = r.read.mock.calls.length;
    r.wait(23); expect(r.read).toHaveBeenCalledTimes(reads);
    r.step(); expect(r.read).toHaveBeenCalledTimes(reads + 1);
    expect(host.state).toBe('party_menu');
  });

  it('CUT without BADGE_2 prints the badge refusal even when a tree is faced', () => {
    const r = openFieldMenu('CUT');
    host.player.setTilePosition(6, 7); host.player.direction = 'up';
    host.gameMap.mapData = { name: 'PalletTown', width: 20, height: 18, tileset: 'OVERWORLD',
      blocks: [], borderBlock: 0, connections: [], warps: [], signs: [], npcs: [] };
    const getTile = vi.spyOn(host.gameMap, 'getTileAt').mockReturnValue(0x3d);
    const front = host.player.getFacingTile();
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    firstSubmenuAction(r, 'a');
    expect(getTile).toHaveBeenCalledWith(front.tx, front.ty + 1);
    expect(print).toHaveBeenCalledWith({ program: 'StartMenu_Pokemon.newBadgeRequiredText' });
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let frame = 0; frame < 300 && !box.isWaitingForInput; frame++) r.step();
    expect(box.isWaitingForInput).toBe(true); r.wait(3); r.step('b');
    assertFieldReturnAtR18(r);
  });

  it.each([
    ['OVERWORLD', 0x3d, true], ['OVERWORLD', 0x52, true], ['OVERWORLD', 0x00, false],
    ['GYM', 0x50, true], ['OVERWORLD', 0x50, false], ['DOJO', 0x50, false],
  ] as const)('CUT on %s tile %i with BADGE_2 returns %s', (tileset, tile, cuttable) => {
    setFlag('BADGE_2');
    const r = openFieldMenu('CUT');
    host.player.setTilePosition(8, 9); host.player.direction = 'left';
    host.gameMap.mapData = { name: 'PalletTown', width: 20, height: 18, tileset,
      blocks: [], borderBlock: 0, connections: [], warps: [], signs: [], npcs: [] };
    const getTile = vi.spyOn(host.gameMap, 'getTileAt').mockReturnValue(tile);
    const front = host.player.getFacingTile();
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    firstSubmenuAction(r, 'a');
    expect(getTile).toHaveBeenCalledWith(front.tx, front.ty + 1);
    if (cuttable) {
      expect(print).not.toHaveBeenCalled();
      expect(host.state).toBe('cut'); // Successful UsedCut exits the party menu into its field sequence.
    } else {
      expect(print).toHaveBeenCalledWith({ program: 'UsedCut.NothingToCutText' });
      const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
      for (let frame = 0; frame < 300 && !box.isWaitingForInput; frame++) r.step();
      expect(box.isWaitingForInput).toBe(true); r.wait(3); r.step('b');
      assertFieldReturnAtR18(r);
    }
  });

  it.each([
    ['tree', 'VermilionCity', 14, 18, 'right', 15, 18, 2, 8],
    ['grass', 'Route1', 10, 7, 'up', 10, 6, 4, 32],
  ] as const)('successful CUT on %s runs U through the first overworld return', async (
    _kind, mapName, standX, standY, direction, cutX, cutY, copies, anim,
  ) => {
    await host.gameMap.load(mapName);
    setFlag('BADGE_2');
    const r = openFieldMenu('CUT');
    host.playerParty[0].nickname = 'CUTTER';
    host.player.setTilePosition(standX * 2, standY * 2); host.player.direction = direction;
    const source = host.gameMap.mapData!.blocks.slice();
    const faced = host.player.getFacingTile();
    expect(faced.tx).toBe(cutX * 2);
    expect(faced.ty).toBe(cutY * 2);
    const cutSound = vi.mocked(playSFX);
    firstSubmenuAction(r, 'a'); // U
    expect(host.state).toBe('cut');
    const sequence = host.cutSequence!;
    expect(sequence.age).toBe(0);
    const waitsRead = r.read.mock.calls.length, waitsSync = r.sync.mock.calls.length;
    for (let age = 1; age <= 40; age++) { r.step(); expect(sequence.age).toBe(age); expect(sequence.white).toBe(true); }
    expect(r.read).toHaveBeenCalledTimes(waitsRead);
    expect(r.sync).toHaveBeenCalledTimes(waitsSync);
    for (let age = 41; age <= 43; age++) { r.step(); expect(sequence.age).toBe(age); expect(sequence.phase).toBe('map'); }
    r.step(); expect(sequence.age).toBe(44); expect(sequence.phase).toBe('text');
    for (let i = 0; i < 100 && !sequence.text.isWaitingForInput; i++) r.step();
    expect(sequence.text.isWaitingForInput).toBe(true);
    expect(sequence.text.saveScreen().buffer.join('')).toContain('CUTTER');
    for (let i = 0; i < 4 && sequence.postAge < 0; i++) r.step('b'); // P
    expect(sequence.postAge).toBe(0);
    expect(sequence.showBox).toBe(true);
    const soundAtP = cutSound.mock.calls.filter(call => call[0] === 'cut').length;
    const postReads = r.read.mock.calls.length, postSyncs = r.sync.mock.calls.length;
    for (let p = 1; p <= copies + 14 + anim; p++) {
      r.step();
      expect(sequence.postAge).toBe(p);
      if (p === copies - 1) expect(host.gameMap.getTileAt(faced.tx, faced.ty + 1)).toBe(cutX === 15 ? 0x3d : 0x52);
      if (p === copies) expect(host.gameMap.getTileAt(faced.tx, faced.ty + 1)).not.toBe(cutX === 15 ? 0x3d : 0x52);
      if (p === copies + 15) expect(sequence.showBox).toBe(false);
      if (p < copies + 14 + anim) expect(cutSound.mock.calls.filter(call => call[0] === 'cut')).toHaveLength(soundAtP);
    }
    expect(cutSound.mock.calls.filter(call => call[0] === 'cut')).toHaveLength(soundAtP + 1);
    for (let i = 0; i < 14 + 7; i++) r.step();
    expect(r.read).toHaveBeenCalledTimes(postReads);
    expect(r.sync).toHaveBeenCalledTimes(postSyncs);
    expect(host.state).toBe('overworld');
    r.step(); r.step(); expect(host.state).toBe('overworld'); // first OverworldLoop pass follows close.
    expect(host.gameMap.mapData!.blocks).toEqual(source);
  });

  it.each(['down', 'up', 'left', 'right'] as const)('CUT samples the lower faced tile when facing %s', direction => {
    setFlag('BADGE_2');
    const r = openFieldMenu('CUT');
    host.player.setTilePosition(8, 9); host.player.direction = direction;
    host.gameMap.mapData = { name: 'PalletTown', width: 20, height: 18, tileset: 'OVERWORLD',
      blocks: [], borderBlock: 0, connections: [], warps: [], signs: [], npcs: [] };
    const getTile = vi.spyOn(host.gameMap, 'getTileAt').mockReturnValue(0x3d);
    const facing = host.player.getFacingTile();
    firstSubmenuAction(r, 'a');
    expect(getTile).toHaveBeenCalledWith(facing.tx, facing.ty + 1);
    expect(host.state).toBe('cut');
  });

  it('CUT from below Vermilion tree (15,18) enters the sequence and opens the square', async () => {
    await host.gameMap.load('VermilionCity');
    setFlag('BADGE_2');
    const r = openFieldMenu('CUT');
    host.player.setTilePosition(30, 38); host.player.direction = 'up';
    const facing = host.player.getFacingTile();
    expect(host.gameMap.getTileAt(facing.tx, facing.ty + 1)).toBe(0x3d);
    firstSubmenuAction(r, 'a');
    expect(host.state).toBe('cut');
    const sequence = host.cutSequence!;
    for (let frame = 0; frame < 200 && !sequence.text.isWaitingForInput; frame++) r.step();
    expect(sequence.text.isWaitingForInput).toBe(true);
    for (let frame = 0; frame < 4 && sequence.postAge < 0; frame++) r.step('b');
    expect(sequence.postAge).toBe(0);
    for (let frame = 0; frame < 3; frame++) r.step();
    expect(host.gameMap.getTileAt(facing.tx, facing.ty + 1)).not.toBe(0x3d);
    expect(host.gameMap.isWalkable(30, 36)).toBe(true);
  });

  it.each([
    ['tree', 'VermilionCity', 28, 36, 'right', 2, 8],
    ['grass', 'Route1', 20, 14, 'up', 4, 32],
  ] as const)('%s picture hides actors, orders cut OAM, and restores bystanders at E+4',
    async (_kind, mapName, px, py, direction, copies, moves) => {
      await host.gameMap.load(mapName); setFlag('BADGE_2');
      const r = openFieldMenu('CUT');
      host.player.setTilePosition(px, py); host.player.direction = direction;
      const camX = host.player.getCameraX(), camY = host.player.getCameraY();
      const drawn: string[] = [];
      const under = { x: camX + 64, y: camY + 100,
        render(x: number, y: number) { if (!spriteCovered(this.x - x, this.y - y, uiTiles.tileAt)) drawn.push('under'); } };
      const clearNpc = { x: camX + 16, y: camY + 16,
        render(x: number, y: number) { if (!spriteCovered(this.x - x, this.y - y, uiTiles.tileAt)) drawn.push('clear'); } };
      host.mapNpcs = [under, clearNpc] as never;
      vi.spyOn(host.player, 'render').mockImplementation(() => { drawn.push('player'); });
      vi.mocked(renderCutSprites).mockImplementation(tiles => { if (tiles.length) drawn.push('cut'); });
      const picture = () => { drawn.length = 0; uiTiles.clear(); host.drawUiLayer(); host.renderCutScene(); return drawn.slice(); };
      firstSubmenuAction(r, 'a'); expect(host.state).toBe('cut');
      const sequence = host.cutSequence!;
      for (let age = 1; age <= 43; age++) {
        r.step();
        if (age >= 41) expect(picture()).toEqual([]);
      }
      r.step(); expect(sequence.age).toBe(44);
      expect(picture()).toEqual([]);
      r.step(); expect(sequence.age).toBe(45);
      expect(picture()).toContain('clear'); expect(picture()).toContain('player');
      expect(picture()).not.toContain('under');
      for (let frame = 0; frame < 100 && !sequence.text.isWaitingForInput; frame++) r.step();
      for (let frame = 0; frame < 4 && sequence.postAge < 0; frame++) r.step('b');
      expect(sequence.postAge).toBe(0);
      const e = copies + 14 + moves;
      for (let p = 1; p <= e + 4; p++) {
        r.step();
        if (p <= e + 3) {
          const visible = picture();
          expect(visible).not.toContain('under');
          expect(visible).toContain('clear');
        }
        if (p === copies + 3) {
          const order = picture();
          expect(order.indexOf('cut')).toBeGreaterThanOrEqual(0);
          expect(order.indexOf('player')).toBeGreaterThan(order.indexOf('cut'));
          // The still picture sits exactly on the faced square as the port draws the map.
          const first = vi.mocked(renderCutSprites).mock.lastCall![0][0];
          const faced = host.player.getFacingTile();
          expect([first.x, first.y]).toEqual([faced.tx * 8 - camX, faced.ty * 8 - camY]);
        }
        if (p >= e && p <= e + 3) {
          expect(picture()).toContain('cut');
          expect(picture()).not.toContain('under');
        }
        if (p === e + 4) {
          expect(picture()).not.toContain('cut');
          expect(picture()).toContain('under');
          expect(picture()).toContain('clear');
        }
      }
    });

  it.each([
    ['tree', 'VermilionCity', 28, 36, 'right', 2],
    ['grass', 'Route1', 20, 14, 'up', 4],
  ] as const)('%s old block and box leave by every possible transfer order',
    async (_kind, mapName, px, py, direction, copies) => {
      for (let start = 0; start < 3; start++) {
        host.reset(); restoreFlags(['GOT_POKEDEX']); await host.gameMap.load(mapName); setFlag('BADGE_2');
        const r = openFieldMenu('CUT');
        host.player.setTilePosition(px, py); host.player.direction = direction;
        firstSubmenuAction(r, 'a');
        const sequence = host.cutSequence!;
        for (let frame = 0; frame < 200 && !sequence.text.isWaitingForInput; frame++) r.step();
        for (let frame = 0; frame < 4 && sequence.postAge < 0; frame++) r.step('b');
        expect(sequence.postAge).toBe(0);
        const atSwap = vi.spyOn(host.gameMap, 'renderBlockSnapshot').mockImplementation(() => {});
        for (let p = 1; p <= copies + 14; p++) {
          r.step();
          if (p === copies) {
            uiTiles.clear(); host.drawUiLayer(); host.renderCutScene();
            expect(atSwap).toHaveBeenCalledTimes(3);
            const faced = host.player.getFacingTile();
            const bx = Math.floor(faced.tx / 4), by = Math.floor(faced.ty / 4);
            for (const call of atSwap.mock.calls) expect(call.slice(2)).toEqual([bx, by, host.gameMap.mapData!.blocks[by * host.gameMap.width + bx]]);
          }
        }
        atSwap.mockRestore();
        expect(sequence.oldThirdMask).toBe(7);
        textBgTransfer.resetPortion();
        for (let n = 0; n < start; n++) textBgTransfer.tick();
        const snapshot = vi.spyOn(host.gameMap, 'renderBlockSnapshot').mockImplementation(() => {});
        const box = vi.spyOn(sequence.text, 'renderRetained').mockImplementation(() => {});
        for (let move = 1; move <= 3; move++) {
          r.step();
          const transferred = [start, (start + 1) % 3, (start + 2) % 3].slice(0, move);
          const mask = [0, 1, 2].filter(third => !transferred.includes(third))
            .reduce((sum, third) => sum | (1 << third), 0);
          expect(sequence.oldThirdMask).toBe(mask);
          snapshot.mockClear(); box.mockClear(); cutClip.mockClear();
          uiTiles.clear(); host.drawUiLayer(); host.renderCutScene();
          expect(cutClip.mock.calls).toEqual([[0, 0, 160, 44], [0, 44, 160, 48], [0, 92, 160, 52]]
            .filter((_rect, third) => mask & (1 << third)));
          expect(snapshot).toHaveBeenCalledTimes(3 - move);
          expect(box).toHaveBeenCalledTimes(mask & 4 ? 1 : 0);
        }
        snapshot.mockRestore(); box.mockRestore();
      }
    });

  it('keeps a cut on a failed warp and clears it when a new map is installed', async () => {
    await host.gameMap.load('VermilionCity');
    host.gameMap.replaceBlock(7, 9, 0x4c);
    expect(host.gameMap.getBlock(7, 9)).toBe(0x4c);
    await host.handleWarpLoad('NoSuchCutDestination', 0);
    expect(host.gameMap.getBlock(7, 9)).toBe(0x4c);
    await host.gameMap.load('RedsHouse1F');
    await host.gameMap.load('VermilionCity');
    expect(host.gameMap.getBlock(7, 9)).toBe(0x35);
  });

  it('regrows connected-edge grass when crossing into Route 1', async () => {
    await host.gameMap.load('PalletTown');
    host.gameMap.replaceBlock(5, -1, 0x0a);
    expect(host.gameMap.getTileAt(20, -1)).not.toBe(0x52);
    host.player.setTilePosition(20, 0);
    await host.connectToMap('Route1', 'north', 0);
    expect(host.gameMap.mapData?.name).toBe('Route1');
    expect(host.gameMap.getTileAt(20, host.gameMap.heightTiles - 1)).toBe(0x52);
  });
  it('does not save a cut; Continue loads the original block', async () => {
    await host.handleWarpLoad('VermilionCity', 0);
    host.gameMap.replaceBlock(7, 9, 0x4c);
    expect(host.gameMap.getBlock(7, 9)).toBe(0x4c);
    host.writeSave();
    expect(host.gameMap.getBlock(7, 9)).toBe(0x4c);
    await host.loadSavedGame();
    expect(host.gameMap.getBlock(7, 9)).toBe(0x35);
  });

  it.each(['START', 'bag', 'save'] as const)('keeps a cut while opening %s', async screen => {
    await host.gameMap.load('VermilionCity');
    host.gameMap.replaceBlock(7, 9, 0x4c);
    setBattleAndStartSavedMenuItem(screen === 'bag' ? 2 : screen === 'save' ? 4 : 0);
    const r = driver(); host.openStartMenu(); r.wait(23);
    expect(host.gameMap.getBlock(7, 9)).toBe(0x4c);
    if (screen !== 'START') {
      r.step('a');
      expect(host.state).toBe(screen === 'bag' ? 'item_menu' : 'save_menu');
      r.wait(screen === 'bag' ? 16 : 5);
      expect(host.gameMap.getBlock(7, 9)).toBe(0x4c);
    }
  });

  it.each(['overworld', 'script'] as const)('battle return %s regrows the cut before the fade', async resume => {
    await host.gameMap.load('VermilionCity');
    host.gameMap.replaceBlock(7, 9, 0x4c);
    host.startBattleReturn(resume);
    const r = driver(); r.wait(10);
    expect(host.gameMap.getBlock(7, 9)).toBe(0x35);
  });

  it.each([
    ['FLY', 'BADGE_3'], ['SURF', 'BADGE_5'], ['STRENGTH', 'BADGE_4'], ['FLASH', 'BADGE_1'],
  ] as const)('%s passes its %s gate when that badge is present', async (move, badge) => {
    if (move === 'FLY') await loadFieldMap('PalletTown');
    setFlag(badge);
    const r = openFieldMenu(move);
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    if (move === 'STRENGTH') host.playerParty[0]!.nickname = 'PUSHER';
    firstSubmenuAction(r, 'a');
    if (move === 'STRENGTH') {
      const selected = host.playerParty[0]!;
      expect(isStrengthActive()).toBe(true);
      expect(print).toHaveBeenCalledWith({ program: '_UsedStrengthText' }, { bindings: { nameBuffer: 'PUSHER' } });
      expect(playCry).not.toHaveBeenCalled();
      const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
      for (let frame = 0; frame < 500 && !vi.mocked(playCry).mock.calls.length; frame++) r.step();
      expect(box.isComplete).toBe(true); // PlayCry starts only after the first PrintText has returned.
      expect(playCry).toHaveBeenCalledWith(POKEDEX_ORDER.indexOf(selected.species.id) + 1);
      for (let frame = 0; frame < 500 && !print.mock.calls.some(([source]) =>
        !!source && typeof source === 'object' && 'program' in source && source.program === '_CanMoveBouldersText'); frame++) r.step();
      expect(print).toHaveBeenCalledWith({ program: '_CanMoveBouldersText' }, { bindings: { nameBuffer: 'PUSHER' } });
      for (let frame = 0; frame < 100 && !box.saveScreen().buffer.join('').includes('PUSHER'); frame++) r.step();
      expect(box.saveScreen().buffer.join('')).toContain('PUSHER');
      for (let frame = 0; frame < 500 && !box.isWaitingForInput; frame++) r.step();
      expect(box.isWaitingForInput).toBe(true);
      r.wait(3); r.step('b');
      expect(host.state).toBe('field_move_return');
      const sequence = host.fieldMoveReturn!;
      for (let age = 1; age <= 37; age++) r.step();
      for (let frame = 1; frame <= sequence.closeFrames; frame++) r.step();
      expect(host.state).toBe('overworld');
      expect(isStrengthActive()).toBe(true);
    } else if (move === 'FLASH') {
      expect(print).toHaveBeenCalledWith({ program: 'StartMenu_Pokemon.flashLightsAreaText' });
      const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
      for (let frame = 0; frame < 300 && !box.isWaitingForInput; frame++) r.step();
      expect(box.isWaitingForInput).toBe(true); r.wait(3); r.step('b');
      expect(host.state).toBe('field_move_return');
    } else if (move === 'SURF') {
      expect(print).toHaveBeenCalledWith({ program: 'NoSurfingHereText' },
        { bindings: { nameBuffer: host.playerParty[0]!.nickname } });
      expect(host.state).toBe('party_menu');
    } else if (move === 'FLY') {
      expect(print).not.toHaveBeenCalled();
      expect(host.state).toBe('fly_map');
    } else {
      expect(print).not.toHaveBeenCalled();
      assertFieldReturnAtR18(r);
    }
  });

  it('keeps Strength across a map connection and battle return, then clears it on warp, Continue and blackout', async () => {
    await loadFieldMap('PalletTown');
    host.player.setTilePosition(20, 0);
    setStrengthActive(true);
    await host.connectToMap('Route1', 'north', 0);
    expect([host.mapName, isStrengthActive()]).toEqual(['Route1', true]);

    host.startBattleReturn('overworld');
    const r = driver();
    for (let frame = 0; frame < 100 && host.state !== 'overworld'; frame++) r.step();
    expect([host.state, isStrengthActive()]).toEqual(['overworld', true]);

    await loadFieldMap('WardensHouse');
    expect(isStrengthActive()).toBe(false);
    setStrengthActive(true);
    host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade();
    expect(isStrengthActive()).toBe(false); // saved wStatusFlags1 is restored, then Continue enters through EnterMap.

    setStrengthActive(true);
    host.lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
    host.handleBlackoutWarp(); await host.finishFade();
    expect([host.state, host.mapName, isStrengthActive()]).toEqual(['overworld', 'PalletTown', false]);
  });

  it('Fuchsia Gym Soul Badge lets SURF check the tile and refuse dry land', async () => {
    await loadFieldMap('FuchsiaGym');
    setFlag('BADGE_5');
    const r = openFieldMenu('SURF');
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    firstSubmenuAction(r, 'a');
    expect(print).toHaveBeenCalledWith({ program: 'NoSurfingHereText' },
      { bindings: { nameBuffer: host.playerParty[0]!.nickname } });
    expect([host.mapName, host.state, getWalkBikeSurfState()]).toEqual(['FuchsiaGym', 'party_menu', 0]);
  });

  it('uses SURF from the party menu, mounts from Pallet, and resumes with one simulated step', async () => {
    await loadFieldMap('PalletTown');
    setFlag('BADGE_5');
    const r = openFieldMenu('SURF');
    host.player.setTilePosition(16, 32); host.player.direction = 'left';
    const before = host.player.x;
    firstSubmenuAction(r, 'a');
    expect(Reflect.get(host.partyMenu, 'fieldResultText')).toBeNull(); // PlayDefaultMusic waits for A's sound.
    for (let frame = 0; frame < 100 && Reflect.get(host.partyMenu, 'fieldResultText') === null; frame++) r.step();
    expect(Reflect.get(host.partyMenu, 'fieldResultText'),
      JSON.stringify({ facing: host.player.getFacingTile(), standing: host.gameMap.getTileAt(16, 33),
        front: host.gameMap.getTileAt(14, 33), tileset: host.gameMap.mapData?.tileset })).toBe('SurfingGotOnText');
    expect(getWalkBikeSurfState()).toBe(2);
    expect(playDefaultMusic).toHaveBeenCalledWith('surfing');
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let frame = 0; frame < 500 && !box.isWaitingForInput; frame++) r.step();
    expect(box.saveScreen().buffer.join('')).toContain('YELLOW got on');
    r.wait(3); r.step('b');
    for (let frame = 0; frame < 200 && (host.state !== 'overworld' || host.player.x === before || host.player.isMoving); frame++) r.step('left');
    expect([host.state, host.player.x, getWalkBikeSurfState()]).toEqual(['overworld', before - 16, 2]);
    expect(host.player.spriteSheet).not.toBe(host.player.walkingSpriteSheet);
    expect(host.ow.surfStep).toBeNull();
    expect(host.ow.surfStepInProgress).toBe(false);
    r.step('left'); r.step('left');
    expect([host.player.x, host.ow.surfClearPass]).toEqual([before - 16, false]);
  });

  it('blocks Surf mount text and music until the current sound ends', async () => {
    await loadFieldMap('PalletTown'); setFlag('BADGE_5');
    const r = openFieldMenu('SURF');
    host.player.setTilePosition(16, 32); host.player.direction = 'left';
    vi.mocked(isSoundFinished).mockReturnValue(false);
    vi.mocked(playDefaultMusic).mockClear();
    firstSubmenuAction(r, 'a');
    for (let i = 0; i < 18; i++) {
      r.step('a');
      expect([host.state, Reflect.get(host.partyMenu, 'fieldResultText')]).toEqual(['party_menu', null]);
      expect(playDefaultMusic).not.toHaveBeenCalled();
    }
    vi.mocked(isSoundFinished).mockReturnValue(true);
    r.step();
    expect(Reflect.get(host.partyMenu, 'fieldResultText')).toBe('SurfingGotOnText');
    expect(playDefaultMusic).toHaveBeenCalledExactlyOnceWith('surfing');
  });

  it('holds a quiet walk-off for four sheet-copy frames before music and the first 2 px', async () => {
    await loadFieldMap('PalletTown');
    host.ow.doorExitStep = false; host.ow.justWarped = false;
    host.player.setTilePosition(14, 32); host.player.direction = 'right';
    setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); // Dismount timing is under test.
    vi.mocked(isSoundFinished).mockReturnValue(true);
    vi.mocked(playDefaultMusic).mockClear();
    const r = driver(), x = host.player.x;
    for (let i = 0; i < 8 && getWalkBikeSurfState() === 2; i++) r.step('right');
    expect([getWalkBikeSurfState(), host.player.x], JSON.stringify({ state: host.state, front: host.player.getFacingTile(),
      tile: host.gameMap.getTileAt(16, 33), walkable: host.gameMap.isWalkable(16, 32), collision: host.player.justCollided })).toEqual([0, x]);
    for (let i = 0; i < 3; i++) { r.step('right'); expect(host.player.x).toBe(x); expect(playDefaultMusic).not.toHaveBeenCalled(); }
    r.step('right');
    expect([host.player.x, vi.mocked(playDefaultMusic).mock.calls]).toEqual([x + 2, [['pallettown']]]);
  });

  it('keeps a walk-off still after four copies while collision sound is active', async () => {
    await loadFieldMap('PalletTown');
    host.ow.doorExitStep = false; host.ow.justWarped = false;
    host.player.setTilePosition(14, 32); host.player.direction = 'right';
    setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
    const r = driver();
    const x = host.player.x;
    vi.mocked(isSoundFinished).mockReturnValue(false);
    vi.mocked(playDefaultMusic).mockClear();
    for (let i = 0; i < 12 && getWalkBikeSurfState() === 2; i++) r.step('right');
    expect(getWalkBikeSurfState()).toBe(0);
    for (let i = 0; i < 8; i++) {
      expect(isSoundFinished()).toBe(false);
      r.step('right');
      expect(host.player.x, `wait frame ${i}, music=${JSON.stringify(vi.mocked(playDefaultMusic).mock.calls)}`).toBe(x);
    }
    expect(playDefaultMusic).not.toHaveBeenCalled();
    vi.mocked(isSoundFinished).mockReturnValue(true); r.step('right');
    expect([host.player.x, vi.mocked(playDefaultMusic).mock.calls]).toEqual([x + 2, [['pallettown']]]);
  });

  it('mounts onto an occupied water square because ItemUseSurfboard does not check sprites', async () => {
    await loadFieldMap('PalletTown'); setFlag('BADGE_5');
    const r = openFieldMenu('SURF');
    const npc = host.overworldDeps().npcs.find(candidate => candidate.data.id === 'fisher')!;
    npc.x = 7 * 16; npc.y = 16 * 16;
    host.player.setTilePosition(16, 32); host.player.direction = 'left';
    updateSprites(host.overworldDeps().npcs, host.gameMap, host.player, host.pikachuFollower);
    expect(npc.collisionSprite(host.player.x, host.player.y, 1).available).toBe(true);
    expect(spriteInFront(spriteTable(host.player, host.overworldDeps().npcs, host.pikachuFollower), 'left')).not.toBeNull();
    firstSubmenuAction(r, 'a');
    for (let frame = 0; frame < 100 && Reflect.get(host.partyMenu, 'fieldResultText') === null; frame++) r.step();
    expect(Reflect.get(host.partyMenu, 'fieldResultText')).toBe('SurfingGotOnText');
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let i = 0; i < 500 && !box.isWaitingForInput; i++) r.step();
    r.wait(3); r.step('b');
    for (let i = 0; i < 200 && (host.state !== 'overworld' || host.ow.surfStep !== null || host.ow.surfStepInProgress); i++) r.step();
    expect([host.player.mapStepX, host.player.mapStepY, getWalkBikeSurfState()]).toEqual([7, 16, 2]);
  });

  it.each([true, false])('chooses the surfing sheet from the selected species (starter %s)', async starter => {
    await loadFieldMap('PalletTown'); setFlag('BADGE_5');
    const pika = createPokemon('PIKACHU', 5)!;
    pika.moves = [{ id: 'SURF', pp: 10, maxPp: 10 }];
    if (starter) host.playerParty.push(pika);
    const r = openFieldMenu('SURF');
    if (!starter) host.playerParty.push(pika);
    host.player.setTilePosition(16, 32); host.player.direction = 'left';
    firstSubmenuAction(r, 'a');
    expect(host.player.surfPlayerState).toBe(starter ? 2 : 1);
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let i = 0; i < 500 && !box.isWaitingForInput; i++) r.step();
    r.wait(3); r.step('b');
    for (let i = 0; i < 200 && (host.state !== 'overworld' || host.ow.surfStep !== null || host.ow.surfStepInProgress); i++) r.step();
    expect(host.player.spriteSheet).toBe(Reflect.get(host.player, starter ? 'surfPikachuSheet' : 'seelSheet'));
  });

  it('counts the one simulated mounting step against Safari time', async () => {
    await loadFieldMap('SafariZoneCenter'); setFlag('BADGE_5'); setFlag(EVENT_IN_SAFARI_ZONE);
    restoreSafariState(20, 5, 0);
    const r = openFieldMenu('SURF');
    host.player.setTilePosition(40, 28); host.player.direction = 'up';
    firstSubmenuAction(r, 'a');
    for (let frame = 0; frame < 100 && Reflect.get(host.partyMenu, 'fieldResultText') === null; frame++) r.step();
    expect(Reflect.get(host.partyMenu, 'fieldResultText')).toBe('SurfingGotOnText');
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let i = 0; i < 500 && !box.isWaitingForInput; i++) r.step();
    r.wait(3); r.step('b');
    for (let i = 0; i < 200 && (host.state !== 'overworld' || host.ow.surfStep !== null || host.ow.surfStepInProgress); i++) r.step();
    expect([host.player.mapStepX, host.player.mapStepY, getSafariSteps()]).toEqual([20, 13, 19]);
  });

  it('refuses SURF on Cycling Road before checking the water tile', async () => {
    await loadFieldMap('Route17');
    setFlag('BADGE_5'); setAlwaysOnBike(true);
    const r = openFieldMenu('SURF');
    firstSubmenuAction(r, 'a');
    expect(Reflect.get(host.partyMenu, 'fieldResultText')).toBe('CyclingIsFunText');
    expect(getWalkBikeSurfState()).toBe(0);
  });

  it('stages Seafoam B4F stair refusal until both boulders are down', async () => {
    await loadFieldMap('PalletTown'); setFlag('BADGE_5');
    host.mapName = 'SeafoamIslandsB4F';
    host.player.setTilePosition(14, 22);
    const r = openFieldMenu('SURF'); firstSubmenuAction(r, 'a');
    expect(Reflect.get(host.partyMenu, 'fieldResultText')).toBe('CurrentTooFastText');
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let i = 0; i < 500 && !box.isWaitingForInput; i++) r.step();
    r.wait(3); r.step('b');
    for (let i = 0; i < 30 && Reflect.get(host.partyMenu, 'state') !== 'list'; i++) r.step();
    setFlag('EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE'); setFlag('EVENT_SEAFOAM4_BOULDER2_DOWN_HOLE');
    const r2 = openFieldMenu('SURF'); firstSubmenuAction(r2, 'a');
    expect(Reflect.get(host.partyMenu, 'fieldResultText')).not.toBe('CurrentTooFastText');
  });

  it.each([true, false])('refreshes the party Surf-Pikachu flag before Seafoam forced Surf (%s)', async knowsSurf => {
    await loadFieldMap('PalletTown');
    host.mapName = 'SeafoamIslandsB4F'; host.player.setTilePosition(8, 28);
    if (knowsSurf) {
      const pika = createPokemon('PIKACHU', 5)!;
      pika.moves = [{ id: 'SURF', pp: 10, maxPp: 10 }];
      host.playerParty.push(pika);
    }
    host.player.surfPikachuInParty = !knowsSurf; // stale value from previous map
    host.checkForcedBikeOrSurfOnMapEntry();
    expect([getWalkBikeSurfState(), host.player.surfPikachuInParty]).toEqual([2, knowsSurf]);
    expect(host.player.spriteSheet).toBe(Reflect.get(host.player, knowsSurf ? 'surfPikachuSheet' : 'seelSheet'));
  });

  it('closes a failed get-off to the map, then walks off and restores map music', async () => {
    await loadFieldMap('PalletTown'); setFlag('BADGE_5');
    const r = openFieldMenu('SURF');
    host.player.setTilePosition(16, 32); host.player.direction = 'left';
    firstSubmenuAction(r, 'a');
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let i = 0; i < 500 && !box.isWaitingForInput; i++) r.step();
    r.wait(3); r.step('b');
    for (let i = 0; i < 200 && (host.state !== 'overworld' || host.ow.surfStep !== null || host.ow.surfStepInProgress); i++) r.step();
    expect([host.player.mapStepX, host.player.mapStepY, getWalkBikeSurfState()]).toEqual([7, 16, 2]);

    host.player.direction = 'left';
    const off = openFieldMenu('SURF'); firstSubmenuAction(off, 'a');
    expect(Reflect.get(host.partyMenu, 'fieldResultText')).toBe('SurfingNoPlaceToGetOffText');
    for (let i = 0; i < 500 && !box.isWaitingForInput; i++) off.step();
    off.wait(3); off.step('b');
    for (let i = 0; i < 200 && host.state !== 'overworld'; i++) off.step();
    expect([host.state, host.player.mapStepX, getWalkBikeSurfState()]).toEqual(['overworld', 7, 2]);

    host.player.direction = 'right';
    vi.mocked(playDefaultMusic).mockClear();
    for (let i = 0; i < 50 && (host.player.mapStepX !== 8 || host.player.isMoving); i++) off.step('right');
    expect([host.player.mapStepX, getWalkBikeSurfState()]).toEqual([8, 0]);
    expect(playDefaultMusic).toHaveBeenCalledWith('pallettown');
    expect(host.ow.surfWalkOffPending).toBe(false);
  });

  it.each(['wall', 'sprite'] as const)('refuses menu get-off into a %s and returns on the water', async obstruction => {
    await loadFieldMap(obstruction === 'wall' ? 'Route21' : 'PalletTown'); setFlag('BADGE_5');
    host.ow.doorExitStep = false; host.ow.justWarped = false;
    host.player.setTilePosition(14, obstruction === 'wall' ? 178 : 32);
    host.player.direction = obstruction === 'wall' ? 'down' : 'right';
    setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); // Refusal is under test.
    if (obstruction === 'sprite') {
      const npc = host.overworldDeps().npcs.find(candidate => candidate.data.id === 'fisher')!;
      npc.x = host.player.x + 16; npc.y = host.player.y;
      updateSprites(host.overworldDeps().npcs, host.gameMap, host.player, host.pikachuFollower);
    }
    const before = [host.player.x, host.player.y];
    const r = openFieldMenu('SURF'); firstSubmenuAction(r, 'a');
    expect(Reflect.get(host.partyMenu, 'fieldResultText')).toBe('SurfingNoPlaceToGetOffText');
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let i = 0; i < 500 && !box.isWaitingForInput; i++) r.step();
    r.wait(3); r.step('b');
    for (let i = 0; i < 200 && host.state !== 'overworld'; i++) r.step();
    expect([host.state, host.player.x, host.player.y, getWalkBikeSurfState()])
      .toEqual(['overworld', ...before, 2]);
  });

  it('gets off from the party menu with one simulated land step and restores control', async () => {
    await loadFieldMap('PalletTown'); setFlag('BADGE_5');
    const r = openFieldMenu('SURF');
    host.player.setTilePosition(16, 32); host.player.direction = 'left';
    firstSubmenuAction(r, 'a');
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let i = 0; i < 500 && !box.isWaitingForInput; i++) r.step();
    r.wait(3); r.step('b');
    for (let i = 0; i < 200 && (host.state !== 'overworld' || host.ow.surfStep !== null || host.ow.surfStepInProgress); i++) r.step();
    expect([host.player.mapStepX, getWalkBikeSurfState()]).toEqual([7, 2]);
    host.player.direction = 'right';
    const off = openFieldMenu('SURF'); firstSubmenuAction(off, 'a');
    for (let i = 0; i < 100 && host.state === 'party_menu'; i++) off.step();
    expect([host.state, getWalkBikeSurfState()]).toEqual(['field_move_return', 0]);
    for (let i = 0; i < 200 && (host.state !== 'overworld' || host.player.mapStepX !== 8 || host.player.isMoving); i++) off.step('right');
    expect([host.state, host.player.mapStepX, getWalkBikeSurfState()]).toEqual(['overworld', 8, 0]);
    expect(host.ow.surfStepInProgress).toBe(false);
    expect(host.player.spriteSheet).toBe(host.player.walkingSpriteSheet);
    expect(playDefaultMusic).toHaveBeenCalledWith('pallettown');
    off.step('right'); off.step('right');
    expect([host.player.mapStepX, host.ow.surfClearPass]).toEqual([8, false]);
  });

  it('waits for sound, then holds seven inner white frames before menu get-off return', async () => {
    await loadFieldMap('PalletTown'); setFlag('BADGE_5');
    host.ow.doorExitStep = false; host.ow.justWarped = false;
    host.player.setTilePosition(14, 32); host.player.direction = 'right';
    setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); // Menu dismount timing is under test.
    const r = openFieldMenu('SURF');
    vi.mocked(isSoundFinished).mockReturnValue(false);
    vi.mocked(playDefaultMusic).mockClear();
    firstSubmenuAction(r, 'a');
    for (let i = 0; i < 18; i++) {
      r.step('a');
      expect(host.state).toBe('party_menu');
      expect(playDefaultMusic).not.toHaveBeenCalled();
    }
    vi.mocked(isSoundFinished).mockReturnValue(true);
    r.step();
    expect([host.state, Reflect.get(host.partyMenu, 'state')]).toEqual(['party_menu', 'surf_whiteout']);
    expect(playDefaultMusic).toHaveBeenCalledExactlyOnceWith('pallettown');
    expect(host.player.spriteSheet).not.toBe(host.player.walkingSpriteSheet);
    for (let i = 0; i < 6; i++) {
      r.step(); expect(host.state).toBe('party_menu');
      if (i === 2) expect(host.player.spriteSheet).toBe(host.player.walkingSpriteSheet);
    }
    r.step(); expect([host.state, host.fieldMoveReturn?.age]).toEqual(['field_move_return', 0]);
    const closeFrames = host.fieldMoveReturn!.closeFrames;
    let sharedFrames = 0;
    while (host.state === 'field_move_return' && sharedFrames < 200) { r.step(); sharedFrames++; }
    expect([sharedFrames, host.state]).toEqual([37 + closeFrames, 'overworld']);
  });

  it.each([1, 2] as const)('saves and continues on water with player sheet state %i', async surfPlayerState => {
    await loadFieldMap('PalletTown');
    host.playerParty.push(createPokemon('PIKACHU', 20)!);
    host.player.setTilePosition(14, 32);
    setWalkBikeSurfState(2); host.player.surfPlayerState = surfPlayerState;
    host.player.syncBikeSprite();
    host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade();
    expect([host.mapName, host.player.mapStepX, host.player.mapStepY, getWalkBikeSurfState(),
      host.player.surfPlayerState]).toEqual(['PalletTown', 7, 16, 2, surfPlayerState]);
    expect(host.player.spriteSheet).not.toBe(host.player.walkingSpriteSheet);
  });

  it('loads an old save without SURF fields as walking', async () => {
    await loadFieldMap('PalletTown'); host.playerParty.push(createPokemon('PIKACHU', 20)!);
    host.writeSave();
    const old = JSON.parse(localStorage.getItem('p151-s')!);
    delete old.walkBikeSurfState; delete old.surfPlayerState;
    localStorage.setItem('p151-s', JSON.stringify(old));
    setWalkBikeSurfState(2); host.player.surfPlayerState = 2;
    await host.loadSavedGame(); await host.finishFade();
    expect([getWalkBikeSurfState(), host.player.surfPlayerState]).toEqual([0, 0]);
  });

  it('SOFTBOILED opens the item-use chooser at R+18 with no text', () => {
    const r = openFieldMenu('SOFTBOILED');
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    firstSubmenuAction(r, 'a');
    expect(print).not.toHaveBeenCalled();
    assertFieldReturnAtR18(r, 'choose_user');
  });

  // F2 checkpoint-04b: SOFTBOILED (start_sub_menus.asm:272-311) and its ItemUseMedicine path (item_effects.asm:903-1373).
  function openSoftboiledMenu(party: BattlePokemon[]) {
    for (const mon of party) host.playerParty.push(mon);
    setBattleAndStartSavedMenuItem(1);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a'); r.wait(24);
    expect(host.state).toBe('party_menu');
    r.step('a');
    expect(Reflect.get(host.partyMenu, 'state')).toBe('submenu');
    return r;
  }
  function openSoftboiledChooser(party: BattlePokemon[]) {
    const r = openSoftboiledMenu(party);
    firstSubmenuAction(r, 'a');
    assertFieldReturnAtR18(r, 'choose_user');
    return r;
  }
  function softboiledUser(hp: number, max: number): BattlePokemon {
    const mon = createPokemon('CHANSEY', 20)!;
    mon.maxHp = max; mon.currentHp = hp;
    mon.moves = [{ id: 'SOFTBOILED', pp: 10, maxPp: 10 }];
    return mon;
  }
  function softboiledPartyMon(hp: number, max: number, species = 'RATTATA'): BattlePokemon {
    const mon = createPokemon(species, 20)!;
    mon.maxHp = max; mon.currentHp = hp;
    return mon;
  }
  function starterPikachu(owned: boolean, hp: number, max: number): BattlePokemon {
    const mon = softboiledPartyMon(hp, max, 'PIKACHU');
    mon.otId = getPlayerId(); mon.otName = owned ? getPlayerName() : 'RED';
    return mon;
  }
  function softboiledPhase(): string | undefined {
    return (Reflect.get(host.partyMenu, 'softboiled') as { phase: string } | null)?.phase;
  }
  function softboiledRows(): ({ shownHp: number; pixels: number } | null | undefined)[] {
    return Reflect.get(host.partyMenu, 'hpOverride');
  }
  function healSoundCount(): number {
    return vi.mocked(playSFX).mock.calls.filter(call => call[0] === 'heal_hp').length;
  }
  /** Row `index` from the chooser: DOWN moves the cursor one row at a time, then A picks. */
  function chooseSoftboiledRow(r: ReturnType<typeof driver>, index: number): void {
    for (let i = 0; i < index; i++) { r.step('down'); r.step(); }
    r.step('a');
  }
  /** The bars run out, the message starts, and A ends it: the first button read is 64 frames after the bars. */
  function finishSoftboiledHeal(r: ReturnType<typeof driver>): void {
    for (let frame = 0; frame < 400 && softboiledPhase() !== 'message'; frame++) r.step();
    expect(softboiledPhase()).toBe('message');
    r.wait(63); r.step('a');
  }
  /** Dismiss a field text on its prompt, as the refusal tests do. */
  function dismissFieldText(r: ReturnType<typeof driver>): void {
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let frame = 0; frame < 300 && !box.isWaitingForInput; frame++) r.step();
    expect(box.isWaitingForInput).toBe(true);
    r.wait(3); r.step('b');
  }

  it('SOFTBOILED at exactly 1/5 of max HP refuses with the text, and the list has control after it', () => {
    const r = openSoftboiledMenu([softboiledUser(20, 100), softboiledPartyMon(10, 50)]);
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    firstSubmenuAction(r, 'a');
    expect(print).toHaveBeenCalledWith({ program: 'StartMenu_Pokemon.notHealthyEnoughText' });
    dismissFieldText(r);
    assertFieldReturnAtR18(r);
    r.step('a');
    expect(Reflect.get(host.partyMenu, 'state')).toBe('submenu');
  });

  it('SOFTBOILED one HP above 1/5 of max HP opens the chooser with no text', () => {
    const r = openSoftboiledMenu([softboiledUser(21, 100), softboiledPartyMon(10, 50)]);
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    firstSubmenuAction(r, 'a');
    expect(print).not.toHaveBeenCalled();
    assertFieldReturnAtR18(r, 'choose_user');
  });

  it('the chooser shows PartyMenuItemUseText with no opening, no white frame, and its cursor on the user', () => {
    openSoftboiledChooser([softboiledUser(100, 100), softboiledPartyMon(10, 50)]);
    expect(Reflect.get(host.partyMenu, 'listMessage')).toBe('PartyMenuItemUseText');
    expect(Reflect.get(host.partyMenu, 'opening')).toBeNull();
    expect(host.partyMenu.paletteWhite).toBe(false);
    expect(Reflect.get(host.partyMenu, 'cursor')).toBe(0);
  });

  it('a success pays first, then heals the target; each heal_hp waits while a sound channel is busy', () => {
    const user = softboiledUser(100, 100); const target = softboiledPartyMon(10, 50);
    const r = openSoftboiledChooser([user, target]);
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    setLowHealthAlarm(0x85); setLowHealthChannel5(0x87); // a live alarm and its CHAN5 sound
    vi.mocked(isSoundFinished).mockReturnValue(false);
    chooseSoftboiledRow(r, 1);
    expect([lowHealthAlarm(), lowHealthChannel5()]).toEqual([0, 0]); // .notFullHP cleared both before the pay
    r.wait(3);
    expect(healSoundCount()).toBe(0); // channel 6 or 8 still busy (channel 5's A press doesn't count: main_softboiled.test.ts)
    vi.mocked(isSoundFinished).mockReturnValue(true); r.step();
    expect(healSoundCount()).toBe(1);
    vi.mocked(isSoundFinished).mockReturnValue(false); // the first heal sound is still playing
    for (let frame = 0; frame < 200 && softboiledPhase() !== 'target-sound'; frame++) r.step();
    expect(softboiledPhase()).toBe('target-sound');
    expect(softboiledRows()[0]?.shownHp).toBe(80); // the user's bar has finished
    expect(softboiledRows()[1]?.shownHp).toBe(10); // the target's bar has not started
    r.wait(5);
    expect(healSoundCount()).toBe(1); // the second heal waits for the first
    vi.mocked(isSoundFinished).mockReturnValue(true); r.step();
    expect(healSoundCount()).toBe(2);
    finishSoftboiledHeal(r);
    expect(print).toHaveBeenCalledWith({ program: 'PotionText' },
      { noDelay: true, bindings: { nameBuffer: target.nickname, hpDifference: 20 } });
    assertFieldReturnAtR18(r);
    expect([user.currentHp, target.currentHp]).toEqual([80, 30]);
  });

  it('a target that the cap stops gains only the room it has, and the text says that', () => {
    const user = softboiledUser(100, 100); const target = softboiledPartyMon(45, 50);
    const r = openSoftboiledChooser([user, target]);
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    chooseSoftboiledRow(r, 1);
    finishSoftboiledHeal(r);
    expect(print).toHaveBeenCalledWith({ program: 'PotionText' },
      { noDelay: true, bindings: { nameBuffer: target.nickname, hpDifference: 5 } });
    expect([user.currentHp, target.currentHp]).toEqual([80, 50]);
    assertFieldReturnAtR18(r);
  });

  it('SOFTBOILED past 256 max HP: the user pays 60 of 300 and the target gains 60', () => {
    const user = softboiledUser(300, 300); const target = softboiledPartyMon(100, 300);
    const r = openSoftboiledChooser([user, target]);
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    chooseSoftboiledRow(r, 1);
    finishSoftboiledHeal(r);
    expect(print).toHaveBeenCalledWith({ program: 'PotionText' },
      { noDelay: true, bindings: { nameBuffer: target.nickname, hpDifference: 60 } });
    expect([user.currentHp, target.currentHp]).toEqual([240, 160]);
    assertFieldReturnAtR18(r);
  });

  it('choosing the user reopens the chooser with no HP change, and a valid target then heals', () => {
    const user = softboiledUser(100, 100); const target = softboiledPartyMon(10, 50);
    const r = openSoftboiledChooser([user, target]);
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    r.step('a'); // the cursor is on the user
    assertFieldReturnAtR18(r, 'choose_user');
    expect(print).not.toHaveBeenCalled();
    expect([user.currentHp, target.currentHp]).toEqual([100, 10]);
    chooseSoftboiledRow(r, 1);
    finishSoftboiledHeal(r);
    expect([user.currentHp, target.currentHp]).toEqual([80, 30]);
    assertFieldReturnAtR18(r);
  });

  it.each([['full', 50], ['fainted', 0]] as const)('a %s target gets the no-effect text, and neither HP changes', (_label, hp) => {
    const user = softboiledUser(100, 100); const target = softboiledPartyMon(hp, 50);
    const r = openSoftboiledChooser([user, target]);
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    setLowHealthAlarm(0x85); setLowHealthChannel5(0x87); // no .notFullHP on this path, so both stay
    chooseSoftboiledRow(r, 1);
    // The live alarm ticks through these frames, so check that it is still armed rather than its exact timer.
    expect(lowHealthAlarm() & 0x80).toBe(0x80);
    expect(lowHealthChannel5()).not.toBe(0);
    expect(print).toHaveBeenCalledWith({ program: 'ItemUseNoEffectText' });
    dismissFieldText(r);
    assertFieldReturnAtR18(r);
    expect([user.currentHp, target.currentHp]).toEqual([100, hp]);
    expect(Reflect.get(host.partyMenu, 'cursor')).toBe(0);
    setLowHealthAlarm(0); setLowHealthChannel5(0);
  });

  it('B cancels to the list with the cursor on the user, and the list and START still respond', () => {
    const user = softboiledUser(100, 100); const target = softboiledPartyMon(10, 50);
    const r = openSoftboiledChooser([user, target]);
    r.step('down'); r.step(); // the cursor moves to the target before B
    r.step('b');
    assertFieldReturnAtR18(r);
    expect(Reflect.get(host.partyMenu, 'cursor')).toBe(0);
    expect(getPartyAndBillsSavedMenuItem()).toBe(0);
    expect([user.currentHp, target.currentHp]).toEqual([100, 10]);
    r.step('a'); // the list has control again: A opens the submenu
    expect(Reflect.get(host.partyMenu, 'state')).toBe('submenu');
    firstSubmenuAction(r, 'b'); // B leaves the submenu for the list
    assertFieldReturnAtR18(r);
    r.step('b'); // B on the list closes the party menu
    expect(host.state).toBe('start_menu');
  });

  it('a success leaves the PP and the bag alone', () => {
    const user = softboiledUser(100, 100); const target = softboiledPartyMon(10, 50);
    host.bag.items = [{ id: 'POTION', count: 1 }];
    const r = openSoftboiledChooser([user, target]);
    chooseSoftboiledRow(r, 1);
    finishSoftboiledHeal(r);
    assertFieldReturnAtR18(r);
    expect(user.moves[0]).toEqual({ id: 'SOFTBOILED', pp: 10, maxPp: 10 });
    expect(host.bag.items).toEqual([{ id: 'POTION', count: 1 }]);
  });

  it.each([
    ['an owned starter Pikachu at full HP', true, 5],
    ["another trainer's Pikachu at full HP", false, 0],
  ] as const)('USEDITEM from SOFTBOILED on %s adds %i to happiness once', (_label, owned, delta) => {
    resetPikachuHappiness();
    const target = starterPikachu(owned, 35, 35);
    const r = openSoftboiledChooser([softboiledUser(100, 100), target]);
    chooseSoftboiledRow(r, 1);
    expect(getPikachuHappiness()).toBe(90 + delta);
    dismissFieldText(r);
    assertFieldReturnAtR18(r);
  });

  it('a full-HP mon that is not the starter gets no happiness', () => {
    resetPikachuHappiness();
    const r = openSoftboiledChooser([softboiledUser(100, 100), softboiledPartyMon(35, 35)]);
    chooseSoftboiledRow(r, 1);
    expect(getPikachuHappiness()).toBe(90);
    dismissFieldText(r);
    assertFieldReturnAtR18(r);
  });

  it('inside each bar run, the other row still shows its drawn bar', () => {
    const user = softboiledUser(100, 100); const target = softboiledPartyMon(10, 50);
    const r = openSoftboiledChooser([user, target]);
    chooseSoftboiledRow(r, 1);
    r.step(); // the user's first bar frame
    expect(softboiledPhase()).toBe('user-bar');
    expect(softboiledRows()[1]).toMatchObject({ shownHp: 10, pixels: staticHpBarPixels(10, 50) });
    for (let frame = 0; frame < 200 && softboiledPhase() !== 'target-sound'; frame++) r.step();
    r.step(); // the second heal sound plays and the target's bar takes its first frame
    expect(softboiledPhase()).toBe('target-bar');
    expect(softboiledRows()[0]).toMatchObject({ shownHp: 80 });
  });

  it('DIG succeeds and enters the checkpoint-03 field return', async () => {
    await host.handleWarpLoad('DiglettsCave', 0); await host.finishFade();
    setAlwaysOnBike(true);
    const r = openFieldMenu('DIG');
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    firstSubmenuAction(r, 'a');
    expect(print).not.toHaveBeenCalled();
    expect(host.state).toBe('field_move_return');
    expect(isAlwaysOnBike()).toBe(false);
  });

  it('TELEPORT succeeds after its text and 60-frame wait', async () => {
    await host.handleWarpLoad('PewterCity', 0); await host.finishFade();
    setAlwaysOnBike(true);
    const r = openFieldMenu('TELEPORT');
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    firstSubmenuAction(r, 'a');
    expect(print).toHaveBeenCalledWith({ program: 'StartMenu_Pokemon.warpToLastPokemonCenterText' });
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let frame = 0; frame < 300 && !box.isComplete; frame++) r.step();
    expect(box.isComplete).toBe(true); r.wait(59); expect(host.state).toBe('party_menu');
    r.step(); expect(host.state).toBe('field_move_return'); expect(isAlwaysOnBike()).toBe(false);
  });

  it('TELEPORT clears BIT_ALWAYS_ON_BIKE when leaving Route 17', async () => {
    await loadFieldMap('Route17');
    setAlwaysOnBike(true); setWalkBikeSurfState(1); host.player.syncBikeSprite();
    const r = openFieldMenu('TELEPORT');
    firstSubmenuAction(r, 'a');
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let frame = 0; frame < 300 && !box.isComplete; frame++) r.step();
    expect(box.isComplete).toBe(true); r.wait(59); expect(host.state).toBe('party_menu');
    r.step(); expect(host.state).toBe('field_move_return');
    expect(isAlwaysOnBike()).toBe(false);
  });

  it.each([['DIG', 'RockTunnelB1F'], ['TELEPORT', 'PewterCity']] as const)
    ('%s lands at Lavender Town after the shared FlyWarpData return', async (move, sourceMap) => {
      await loadFieldMap(sourceMap);
      host.lastBlackoutWarp = { destMap: 'LavenderTown', destWarpId: 0 };
      const r = openFieldMenu(move);
      firstSubmenuAction(r, 'a');
      if (move === 'TELEPORT') {
        const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
        for (let frame = 0; frame < 300 && !box.isComplete; frame++) r.step();
        expect(box.isComplete).toBe(true);
        r.wait(59); expect(host.state).toBe('party_menu'); r.step();
      }
      expect(host.state).toBe('field_move_return');
      const sequence = host.fieldMoveReturn!;
      for (let age = 1; age <= 37; age++) r.step();
      for (let frame = 1; frame <= sequence.closeFrames; frame++) r.step();
      expect(host.state).toBe('escape_rope');
      for (let frame = 0; frame < 1000 && host.state !== 'overworld'; frame++) {
        r.step(); await Promise.resolve();
      }
      expect([host.state, host.mapName, host.player.mapStepX, host.player.mapStepY, host.player.direction])
        .toEqual(['overworld', 'LavenderTown', 3, 6, 'down']);
    });

  it('DIG is refused in a town with ItemUseNotTimeText and leaves an Escape Rope in the bag', async () => {
    await loadFieldMap('ViridianCity');
    host.bag.items = [{ id: 'ESCAPE_ROPE', count: 1 }];
    const r = openFieldMenu('DIG');
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone');
    firstSubmenuAction(r, 'a');
    expect(print).toHaveBeenCalledWith({ program: 'ItemUseNotTimeText' });
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let frame = 0; frame < 300 && !box.isWaitingForInput; frame++) r.step();
    expect(box.isWaitingForInput).toBe(true); r.wait(3); r.step('b');
    for (let frame = 0; frame < 300 && !box.isComplete; frame++) {
      if (box.isWaitingForInput) { r.wait(3); r.step('b'); }
      else r.step();
    }
    expect(box.isComplete).toBe(true);
    const readsAtR = r.read.mock.calls.length;
    expect(Reflect.get(host.partyMenu, 'state')).toBe('returning');
    r.wait(17); expect(r.read).toHaveBeenCalledTimes(readsAtR);
    r.step(); expect(r.read).toHaveBeenCalledTimes(readsAtR + 1);
    expect(Reflect.get(host.partyMenu, 'state')).toBe('list');
    expect(host.bag.items).toEqual([{ id: 'ESCAPE_ROPE', count: 1 }]);
  });

  it('TELEPORT refusal prints the selected mon nickname, not its species, then returns at R+18', async () => {
    await loadFieldMap('ViridianForest');
    const r = openFieldMenu('TELEPORT');
    host.playerParty[0].nickname = 'SPARK';
    firstSubmenuAction(r, 'a');
    expect(Reflect.get(host.partyMenu, 'fieldResultText')).toBe('StartMenu_Pokemon.cannotUseTeleportNowText');
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let frame = 0; frame < 300 && !box.isWaitingForInput; frame++) r.step();
    expect(box.isWaitingForInput).toBe(true);
    const shown = (Reflect.get(box, 'visible') as string[]).join('');
    expect(shown).toContain('SPARK');
    expect(shown).not.toContain('RATTATA');
    r.wait(3); r.step('b'); assertFieldReturnAtR18(r);
  });

  it('TELEPORT holds its DONE text for 60 frames without input, then uses n-4 and keeps joypad idle', async () => {
    await loadFieldMap('PewterCity');
    host.lastBlackoutWarp = { destMap: 'PewterCity', destWarpId: 0 };
    host.bag.items = [{ id: 'ESCAPE_ROPE', count: 1 }];
    setNoBattles(true); host.pikachuFollower.visible = true;
    const r = openFieldMenu('TELEPORT');
    const mon = host.playerParty[0];
    const hp = mon.currentHp, pp = mon.moves[0].pp, money = host.money;
    firstSubmenuAction(r, 'a');
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let frame = 0; frame < 300 && !box.isComplete; frame++) r.step();
    expect(box.isComplete).toBe(true);
    expect(box.isWaitingForInput).toBe(false);
    expect(noBattles()).toBe(false); // start_sub_menus.asm sets the flags after PrintText, before DelayFrames(60).
    expect(host.pikachuFollower.visible).toBe(false);
    const reads = r.read.mock.calls.length, syncs = r.sync.mock.calls.length;
    r.wait(59);
    expect(host.state).toBe('party_menu');
    expect(r.read).toHaveBeenCalledTimes(reads); expect(r.sync).toHaveBeenCalledTimes(syncs);
    r.step();
    expect(host.state).toBe('field_move_return');
    const sequence = host.fieldMoveReturn!;
    const n = currentMapCloseFrames('PewterCity', { x: host.player.mapStepX, y: host.player.mapStepY });
    expect(sequence.closeFrames).toBe(n - 4);
    for (let age = 1; age <= 37; age++) {
      r.step(); expect(sequence.age).toBe(age); expect(sequence.white).toBe(true);
    }
    for (let frame = 1; frame <= n - 4; frame++) {
      r.step();
      expect(sequence.closeElapsed).toBe(frame);
      expect(sequence.white).toBe(frame === 1);
    }
    expect(host.state).toBe('escape_rope');
    expect(r.read).toHaveBeenCalledTimes(reads); expect(r.sync).toHaveBeenCalledTimes(syncs);
    expect([mon.currentHp, mon.moves[0].pp, host.money]).toEqual([hp, pp, money]);
    expect(host.bag.items).toEqual([{ id: 'ESCAPE_ROPE', count: 1 }]);
  });

  it('DIG clears NO_BATTLES at U and closes with the warp n-4 without consuming a rope', async () => {
    await loadFieldMap('DiglettsCave');
    host.lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
    host.bag.items = [{ id: 'ESCAPE_ROPE', count: 1 }];
    host.ow.doorExitStep = false; host.ow.justWarped = false; host.ow.standingOnWarp = false;
    host.pikachuFollower.visible = true;
    setNoBattles(true);
    const r = openFieldMenu('DIG');
    const mon = host.playerParty[host.playerParty.length - 1]!; mon.currentHp = 3; mon.status = 'PSN';
    const hp = mon.currentHp, pp = mon.moves[0].pp, status = mon.status, money = host.money;
    firstSubmenuAction(r, 'a'); // U
    expect(host.state).toBe('field_move_return');
    expect(noBattles()).toBe(false); expect(host.pikachuFollower.visible).toBe(false);
    const reads = r.read.mock.calls.length, syncs = r.sync.mock.calls.length;
    const sequence = host.fieldMoveReturn!;
    const n = currentMapCloseFrames('DiglettsCave', { x: host.player.mapStepX, y: host.player.mapStepY });
    expect(sequence.closeFrames).toBe(n - 4);
    for (let age = 1; age <= 37; age++) {
      r.step(); expect(sequence.age).toBe(age); expect(sequence.white).toBe(true);
    }
    for (let frame = 1; frame <= n - 4; frame++) {
      r.step(); expect(sequence.closeElapsed).toBe(frame); expect(sequence.white).toBe(frame === 1);
    }
    expect(host.state).toBe('escape_rope');
    expect(r.read).toHaveBeenCalledTimes(reads); expect(r.sync).toHaveBeenCalledTimes(syncs);
    expect([mon.currentHp, mon.moves[0].pp, mon.status, host.money]).toEqual([hp, pp, status, money]);
    expect(host.bag.items).toEqual([{ id: 'ESCAPE_ROPE', count: 1 }]);
  });

  it('Escape Rope keeps the player drawn from entry spin through the first overworld pass', async () => {
    await loadFieldMap('DiglettsCave');
    host.lastBlackoutWarp = { destMap: 'PewterCity', destWarpId: 6 };
    host.player.direction = 'left';
    const r = driver();
    host.beginEscapeRope();
    const renderPlayer = vi.spyOn(host.player, 'render');
    let sawEntrySpin = false;
    let landed = false;
    let postLandingFrames = 0;
    let renderedFrames = 0;
    for (let frame = 0; frame < 1200 && postLandingFrames < 2; frame++) {
      const animationBefore = host.escapeRope;
      r.step(); await Promise.resolve();
      if (animationBefore?.phase === 'entrySpin' || host.escapeRope?.phase === 'entrySpin') sawEntrySpin = true;
      if (!sawEntrySpin) continue;
      renderPlayer.mockClear();
      host.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
      expect(renderPlayer).toHaveBeenCalled();
      renderedFrames++;
      if (animationBefore && !host.escapeRope) landed = true;
      else if (landed) postLandingFrames++;
    }
    expect(sawEntrySpin).toBe(true);
    expect(postLandingFrames).toBe(2); // the post-landing delay frame, then the first overworld pass
    expect(renderedFrames).toBeGreaterThan(2);
    renderPlayer.mockRestore();
  });

  it.each([['DIG', 'DiglettsCave'], ['TELEPORT', 'PewterCity']] as const)
    ('%s hides departure sprites through V+38+m, then draws at V+39+m', async (move, mapName) => {
      await loadFieldMap(mapName);
      host.lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
      const r = openFieldMenu(move);
      firstSubmenuAction(r, 'a');
      if (move === 'TELEPORT') {
        const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
        for (let frame = 0; frame < 300 && !box.isComplete; frame++) r.step();
        expect(box.isComplete).toBe(true); r.wait(59); expect(host.state).toBe('party_menu');
        r.step();
      }
      expect(host.state).toBe('field_move_return');
      const sequence = host.fieldMoveReturn!;
      for (let age = 1; age <= 37; age++) r.step();
      for (let frame = 1; frame <= sequence.closeFrames; frame++) r.step();
      expect(host.state).toBe('escape_rope');

      vi.mocked(fadeOutAndStopMusic).mockClear();
      const renderPlayer = vi.spyOn(host.player, 'render');
      const render = () => host.renderEscapeRopeScene();
      render(); // F = V+37+m, the close's final frame.
      expect(renderPlayer).not.toHaveBeenCalled();
      r.step(); render(); // F+1 = V+38+m.
      expect(renderPlayer).not.toHaveBeenCalled();
      r.step(); render(); // F+2 = V+39+m.
      expect(renderPlayer).toHaveBeenCalled();
      expect(fadeOutAndStopMusic).not.toHaveBeenCalled();
      r.wait(2);
      expect(fadeOutAndStopMusic).not.toHaveBeenCalled();
      r.step();
      expect(fadeOutAndStopMusic).toHaveBeenCalledExactlyOnceWith(4); // StopMusic remains close+5.
      renderPlayer.mockRestore();
    });

  it('Escape Rope from ITEM waits 30 frames, removes one rope, and closes with n-4', async () => {
    await loadFieldMap('DiglettsCave');
    host.lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
    host.bag.items = [{ id: 'ESCAPE_ROPE', count: 2 }];
    setBagSavedMenuItem(0); setCurrentMenuItem(0); setListScrollOffset(0); setSavedListScrollOffset(0);
    setBattleAndStartSavedMenuItem(2);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a');
    expect(host.state).toBe('item_menu'); r.wait(16); r.step('a'); r.wait(3); r.step('a');
    expect(host.bagMenu.useTossChoice).toBe('use');
    expect(host.bag.items[0].count).toBe(2);
    for (let frame = 1; frame <= 29; frame++) { r.step(); expect(host.state).toBe('item_menu'); }
    r.step(); expect(host.state).toBe('start_menu');
    expect(host.bag.items[0].count).toBe(1);
    for (let frame = 0; frame < 20 && host.state === 'start_menu'; frame++) r.step();
    expect(host.state).toBe('menu_closing');
    const close = host.menuClose!;
    const n = currentMapCloseFrames('DiglettsCave', { x: host.player.mapStepX, y: host.player.mapStepY });
    expect(close.frames).toBe(n - 4);
    for (let frame = 1; frame < n - 4; frame++) { r.step(); expect(close.elapsed).toBe(frame); }
    r.step(); expect(close.elapsed).toBe(n - 4); expect(host.state).toBe('escape_rope');
    expect(host.bag.items[0].count).toBe(1);
    const renderPlayer = vi.spyOn(host.player, 'render');
    host.renderEscapeRopeScene();
    expect(renderPlayer).toHaveBeenCalled(); // The bag's Escape Rope path does not hide actors at departure.
  });

  it.each(['DIG', 'TELEPORT'] as const)('%s reaches Vermilion through the real loader and rolls the first trash can', async move => {
    await loadFieldMap(move === 'DIG' ? 'DiglettsCave' : 'PewterCity');
    host.lastBlackoutWarp = { destMap: 'VermilionCity', destWarpId: 0 };
    host.ow.doorExitStep = false; host.ow.justWarped = false; host.ow.standingOnWarp = false;
    setNoNpcFacePlayer(true); setFirstLockTrashCanIndex(0x7f);
    const r = openFieldMenu(move);
    const mon = host.playerParty[host.playerParty.length - 1]!; mon.currentHp = 3; mon.status = 'PSN';
    const saved = [mon.currentHp, mon.moves[0].pp, mon.status, host.money] as const;
    firstSubmenuAction(r, 'a');
    if (move === 'TELEPORT') {
      const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
      for (let frame = 0; frame < 300 && !box.isComplete; frame++) r.step();
      expect(box.isComplete).toBe(true);
      expect(noBattles()).toBe(false); expect(host.pikachuFollower.visible).toBe(false);
      r.wait(59); expect(host.state).toBe('party_menu'); r.step();
    }
    expect(host.state).toBe('field_move_return');
    const reads = r.read.mock.calls.length, syncs = r.sync.mock.calls.length;
    const sequence = host.fieldMoveReturn!;
    const n = currentMapCloseFrames(host.mapName, { x: host.player.mapStepX, y: host.player.mapStepY });
    expect(sequence.closeFrames).toBe(n - 4);
    for (let age = 1; age <= 37; age++) r.step();
    for (let frame = 1; frame <= n - 4; frame++) r.step();
    expect(host.state).toBe('escape_rope');
    for (let frame = 0; frame < 1000 && host.state !== 'overworld'; frame++) {
      r.step(); await Promise.resolve();
    }
    expect([host.state, host.mapName, host.player.mapStepX, host.player.mapStepY, host.player.direction])
      .toEqual(['overworld', 'VermilionCity', 11, 4, 'down']);
    expect(host.ow.curMapLoaded1).toBe(true); expect(host.ow.curMapLoaded2).toBe(true);
    expect(isNoNpcFacePlayer()).toBe(false);
    expect(r.read).toHaveBeenCalledTimes(reads); expect(r.sync).toHaveBeenCalledTimes(syncs);
    expect([mon.currentHp, mon.moves[0].pp, mon.status, host.money]).toEqual(saved);
    expect(host.lastBlackoutWarp).toEqual({ destMap: 'VermilionCity', destWarpId: 0 });
    for (let frame = 0; frame < 20 && host.ow.curMapLoaded1; frame++) r.step();
    expect(host.ow.curMapLoaded1).toBe(false);
    expect(getFirstLockTrashCanIndex()).not.toBe(0x7f);
    expect(getFirstLockTrashCanIndex() % 2).toBe(0);
  });

  it.each([
    ['DIG', 'VermilionCity', 0, 5, 11, 4], ['TELEPORT', 'VermilionCity', 0, 5, 11, 4],
    ['DIG', 'SaffronCity', 6, 10, 9, 30], ['TELEPORT', 'SaffronCity', 6, 10, 9, 30],
  ] as const)('%s lands on the FLY square of %s and marks it visited', async (move, town, destWarpId, townIndex, x, y) => {
    await loadFieldMap(move === 'DIG' ? 'DiglettsCave' : 'PewterCity');
    clearTownVisitedFlags();
    host.lastBlackoutWarp = { destMap: town, destWarpId };
    const r = openFieldMenu(move);
    firstSubmenuAction(r, 'a');
    if (move === 'TELEPORT') {
      const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
      for (let frame = 0; frame < 300 && !box.isComplete; frame++) r.step();
      r.wait(59); r.step();
    }
    const closeFrames = host.fieldMoveReturn!.closeFrames;
    for (let frame = 0; frame < 37 + closeFrames; frame++) r.step();
    expect(host.state).toBe('escape_rope');
    for (let frame = 0; frame < 1000 && host.state !== 'overworld'; frame++) {
      r.step(); await Promise.resolve();
    }
    expect([host.state, host.mapName, host.player.mapStepX, host.player.mapStepY]).toEqual(['overworld', town, x, y]);
    expect(hasTownBeenVisited(townIndex)).toBe(true);
  });

  it.each(['escape_rope', 'blackout'] as const)('%s sets the Vermilion EnterMap bits and rolls the first trash can', async arrival => {
    await loadFieldMap('PewterCity');
    host.lastBlackoutWarp = { destMap: 'VermilionCity', destWarpId: 0 };
    host.ow.doorExitStep = false; host.ow.justWarped = false; host.ow.standingOnWarp = false;
    setNoNpcFacePlayer(true); setFirstLockTrashCanIndex(0x7f);
    const r = driver();
    if (arrival === 'escape_rope') {
      host.beginEscapeRope();
      for (let frame = 0; frame < 1000 && host.state !== 'overworld'; frame++) {
        r.step(); await Promise.resolve();
      }
    } else {
      host.handleBlackoutWarp(); await host.finishFade();
    }
    expect([host.state, host.mapName, isNoNpcFacePlayer()]).toEqual(['overworld', 'VermilionCity', false]);
    for (let frame = 0; frame < 20 && host.ow.curMapLoaded1; frame++) r.step();
    expect(host.ow.curMapLoaded1).toBe(false);
    expect(getFirstLockTrashCanIndex()).not.toBe(0x7f);
    expect(getFirstLockTrashCanIndex() % 2).toBe(0);
  });

  it.each(['PewterCity', 'PewterPokecenter'] as const)('FLASH waits for its prompt twice in %s and returns without changing the map or party', async mapName => {
    await loadFieldMap(mapName); setFlag('BADGE_1');
    host.ow.doorExitStep = false; host.ow.justWarped = false; host.ow.standingOnWarp = false;
    host.player.setTilePosition(mapName === 'PewterCity' ? 16 : 3, mapName === 'PewterCity' ? 16 : 4);
    host.player.direction = 'up';
    const originalMap = host.gameMap.mapData!.name;
    const originalBlocks = host.gameMap.mapData!.blocks.slice();
    const position = [host.player.x, host.player.y, host.player.direction] as const;
    const uses = 2;
    for (let use = 0; use < uses; use++) {
      const r = openFieldMenu('FLASH');
      const selected = host.playerParty[0];
      const hp = selected.currentHp, pp = selected.moves[0].pp;
      firstSubmenuAction(r, 'a');
      const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
      for (let frame = 0; frame < 300 && !box.isWaitingForInput; frame++) r.step();
      expect(box.isWaitingForInput).toBe(true);
      expect(box.saveScreen().buffer.length).toBeGreaterThan(0);
      expect(host.state).toBe('party_menu');
      r.wait(3); r.step('b');
      expect(host.state).toBe('field_move_return');
      const sequence = host.fieldMoveReturn!;
      const n = currentMapCloseFrames(mapName, { x: host.player.mapStepX, y: host.player.mapStepY });
      expect(sequence.closeFrames).toBe(n);
      const reads = r.read.mock.calls.length, syncs = r.sync.mock.calls.length;
      for (let age = 1; age <= 37; age++) { r.step(); expect(sequence.age).toBe(age); }
      for (let frame = 1; frame <= n; frame++) r.step();
      expect(host.state).toBe('overworld');
      expect([host.gameMap.mapData!.name, host.player.x, host.player.y, host.player.direction])
        .toEqual([originalMap, ...position]);
      expect(host.gameMap.mapData!.blocks).toEqual(originalBlocks);
      expect([selected.currentHp, selected.moves[0].pp]).toEqual([hp, pp]);
      expect(r.read).toHaveBeenCalledTimes(reads); expect(r.sync).toHaveBeenCalledTimes(syncs);

      const renderPlayer = vi.spyOn(host.player, 'render');
      host.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
      expect(renderPlayer).not.toHaveBeenCalled(); // V+37+n: the close's last frame.
      r.step();
      host.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
      expect(renderPlayer).not.toHaveBeenCalled(); // V+38+n: first OverworldLoop DelayFrame.
      r.step();
      host.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
      expect(renderPlayer).toHaveBeenCalled(); // V+39+n: first pass and control.
      renderPlayer.mockRestore();
    }
  });

  it.each(['FLY', 'SURF', 'STRENGTH', 'FLASH'] as const)('%s without its badge uses the ordinary badge refusal', move => {
    const r = openFieldMenu(move);
    firstSubmenuAction(r, 'a');
    expect(Reflect.get(host.partyMenu, 'fieldResultText')).toBe('StartMenu_Pokemon.newBadgeRequiredText');
    if (move === 'STRENGTH') expect(isStrengthActive()).toBe(false);
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let frame = 0; frame < 300 && !box.isWaitingForInput; frame++) r.step();
    expect(box.isWaitingForInput).toBe(true); r.wait(3); r.step('b');
    assertFieldReturnAtR18(r);
  });

  it('FLASH without the Boulder Badge leaves a dark map selector unchanged', () => {
    host.mapPalOffset = 6; host.loadMapPalette();
    const r = openFieldMenu('FLASH');
    firstSubmenuAction(r, 'a');
    expect(Reflect.get(host.partyMenu, 'fieldResultText')).toBe('StartMenu_Pokemon.newBadgeRequiredText');
    expect(host.mapPalOffset).toBe(6);
  });

  it('FLASH with the Boulder Badge clears the selector when selected, before the return', () => {
    setFlag('BADGE_1'); host.mapPalOffset = 6; host.loadMapPalette();
    const r = openFieldMenu('FLASH');
    firstSubmenuAction(r, 'a');
    expect(host.mapPalOffset).toBe(0);
    expect(host.state).toBe('party_menu'); // The success text is still on the party screen.
    expect(host.mapPaletteRegisters.rBGP).toBe(0xe4); // Party entry had already called GBPalNormal.
  });
});

describe('F2 checkpoint-05 FLY through the real main loop', () => {
  async function loadFieldMap(mapName: string): Promise<void> {
    await host.handleWarpLoad(mapName, 0);
    await host.finishFade();
    host.player.clearMovingDirection(); // set down here, not walked: no press is left from the test before (O-62)
    host.state = 'overworld';
  }

  function openFlyFieldMenu(): ReturnType<typeof driver> {
    const pikachu = createPokemon('PIKACHU', 5)!;
    const user = createPokemon('RATTATA', 10)!;
    user.moves = [{ id: 'FLY', pp: 15, maxPp: 15 }];
    host.playerParty.push(pikachu, user);
    setFlag('BATTLED_RIVAL_IN_OAKS_LAB');
    setPartyAndBillsSavedMenuItem(1);
    setBattleAndStartSavedMenuItem(1);
    const r = driver();
    host.openStartMenu(); r.wait(23); r.step('a'); r.wait(24);
    expect(host.state).toBe('party_menu');
    r.step('a');
    expect(Reflect.get(host.partyMenu, 'cursor')).toBe(1);
    expect(Reflect.get(host.partyMenu, 'state')).toBe('submenu');
    return r;
  }

  function chooseFly(r: ReturnType<typeof driver>): void {
    r.wait(3); r.wait(2); r.step('a');
  }

  async function waitForFlyMapAssets(): Promise<void> {
    for (let i = 0; i < 40 && !Reflect.get(host.flyTownMap, 'input'); i++) await Promise.resolve();
    expect(Reflect.get(host.flyTownMap, 'data')).not.toBeNull();
    expect(Reflect.get(host.flyTownMap, 'input')).not.toBeNull();
  }

  function finishFlyPartyReturn(r: ReturnType<typeof driver>): void {
    const reads = r.read.mock.calls.length;
    expect(Reflect.get(host.partyMenu, 'state')).toBe('returning');
    r.wait(17); expect(r.read).toHaveBeenCalledTimes(reads);
    r.step(); expect(r.read).toHaveBeenCalledTimes(reads + 1);
    expect(Reflect.get(host.partyMenu, 'state')).toBe('list');
  }

  function flyMapRow(): number { return Reflect.get(host.flyTownMap, 'selectedRow') as number; }
  function flyMapTownIds(): number[] { return Reflect.get(host.flyTownMap, 'selectedTownIndexes') as number[]; }

  function tapFlyMap(r: ReturnType<typeof driver>, key: 'up' | 'down'): void {
    r.step(key);
    r.wait(15);
    r.step();
  }

  async function beginFlight(r: ReturnType<typeof driver>, townIndex = 0): Promise<void> {
    r.wait(50); // whiteout, map build, then the visible 15-frame list delay
    expect(Reflect.get(host.flyTownMap, 'age')).toBe(50);
    r.step(); // nothing read the joypad since FLY was chosen: this first read sees that A released
    for (let index = 0; index < townIndex; index++) tapFlyMap(r, 'up');
    expect(flyMapRow()).toBe(townIndex);
    r.step('a'); // A is tested before the tink/Up/Down/B path.
    expect(host.state).toBe('field_move_return');
    expect(host.flyDestinationMap).toBe(TOWN_MAPS[townIndex].mapName);
    const closeFrames = host.fieldMoveReturn!.closeFrames;
    for (let frame = 0; frame < 37 + closeFrames; frame++) r.step();
    expect(host.state).toBe('fly_animation');
  }

  async function flushAsyncLoads(): Promise<void> {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  }

  async function finishFlight(r: ReturnType<typeof driver>, observe?: (frame: number, phaseBefore: string | null) => void): Promise<number> {
    let frames = 0;
    for (; frames < 600 && host.state === 'fly_animation'; frames++) {
      const phaseBefore = host.flyAnimation?.phase ?? null;
      r.step();
      await flushAsyncLoads();
      observe?.(frames + 1, phaseBefore);
    }
    expect(host.state).toBe('overworld');
    return frames;
  }

  it('pins the three paths and all 13 FlyWarpData squares', () => {
    expect(FLY_PATH_1).toEqual([
      [0x3c, 0x48], [0x3c, 0x50], [0x3b, 0x58], [0x3a, 0x60], [0x39, 0x68], [0x37, 0x70],
      [0x37, 0x78], [0x33, 0x80], [0x30, 0x88], [0x2d, 0x90], [0x2a, 0x98], [0x27, 0xa0],
    ]);
    expect(FLY_PATH_2).toEqual([
      [0x1a, 0x90], [0x19, 0x80], [0x17, 0x70], [0x15, 0x60], [0x12, 0x50], [0x0f, 0x40],
      [0x0c, 0x30], [0x09, 0x20], [0x05, 0x10], [0x00, 0x00], [0xf0, 0x00],
    ]);
    expect(FLY_PATH_ARRIVAL).toEqual([
      [0x05, 0x98], [0x0f, 0x90], [0x18, 0x88], [0x20, 0x80], [0x27, 0x78], [0x2d, 0x70],
      [0x32, 0x68], [0x36, 0x60], [0x39, 0x58], [0x3b, 0x50], [0x3c, 0x48], [0x3c, 0x40],
    ]);
    expect(FLY_WARP_SQUARES).toEqual([
      { mapName: 'PalletTown', x: 5, y: 6 }, { mapName: 'ViridianCity', x: 23, y: 26 },
      { mapName: 'PewterCity', x: 13, y: 26 }, { mapName: 'CeruleanCity', x: 19, y: 18 },
      { mapName: 'LavenderTown', x: 3, y: 6 }, { mapName: 'VermilionCity', x: 11, y: 4 },
      { mapName: 'CeladonCity', x: 41, y: 10 }, { mapName: 'FuchsiaCity', x: 19, y: 28 },
      { mapName: 'CinnabarIsland', x: 11, y: 12 }, { mapName: 'IndigoPlateau', x: 9, y: 6 },
      { mapName: 'SaffronCity', x: 9, y: 30 }, { mapName: 'Route4', x: 11, y: 6 },
      { mapName: 'Route10', x: 11, y: 20 },
    ]);
    for (const row of FLY_WARP_SQUARES) expect(flyWarpSquare(row.mapName)).toEqual({ x: row.x, y: row.y });
    expect(TOWN_MAPS.map(town => town.mapName)).toEqual([
      'PalletTown', 'ViridianCity', 'PewterCity', 'CeruleanCity', 'LavenderTown', 'VermilionCity',
      'CeladonCity', 'FuchsiaCity', 'CinnabarIsland', 'IndigoPlateau', 'SaffronCity',
    ]);
  });

  it('opens from Pallet with its first row, skips unvisited towns, wraps both ways and does not blink', async () => {
    await loadFieldMap('CeruleanCity');
    restoreTownVisitedFlags((1 << 0) | (1 << 1) | (1 << 3) | (1 << 7));
    setFlag('BADGE_3');
    const r = openFlyFieldMenu(); chooseFly(r); await waitForFlyMapAssets();
    expect(flyMapTownIds()).toEqual([0, 1, 3, 7]);
    expect(flyMapRow()).toBe(0); // the screen always opens on Pallet, even while in Cerulean
    const reads = r.read.mock.calls.length;
    r.wait(50);
    expect(r.read).toHaveBeenCalledTimes(reads);
    expect(Reflect.get(host.flyTownMap, 'age')).toBe(50);
    r.step();
    expect(r.read).toHaveBeenCalledTimes(reads + 1); // first read follows the 15 visible frames

    tapFlyMap(r, 'up'); expect(flyMapRow()).toBe(1); // Viridian
    tapFlyMap(r, 'up'); expect(flyMapRow()).toBe(2); // skips unvisited Pewter
    tapFlyMap(r, 'up'); expect(flyMapRow()).toBe(3); // skips unvisited Lavender, Vermilion, Celadon
    tapFlyMap(r, 'up'); expect(flyMapRow()).toBe(0); // wraps after Fuchsia to Pallet
    tapFlyMap(r, 'down'); expect(flyMapRow()).toBe(3); // wraps before Pallet to Fuchsia
    tapFlyMap(r, 'down'); expect(flyMapRow()).toBe(2);
    tapFlyMap(r, 'down'); expect(flyMapRow()).toBe(1);
    tapFlyMap(r, 'down'); expect(flyMapRow()).toBe(0);
    for (let frame = 0; frame < 60; frame++) r.step();
    expect(Reflect.get(host.flyTownMap, 'blankArrow')).toBeNull();
  });

  it('holds the pressed arrow blank and repeats Up after 30 frames, then on the short interval', async () => {
    await loadFieldMap('PalletTown');
    restoreTownVisitedFlags(0xff); setFlag('BADGE_3');
    const r = openFlyFieldMenu(); chooseFly(r); await waitForFlyMapAssets(); r.wait(50);
    r.step('up');
    expect(flyMapRow()).toBe(1);
    expect(Reflect.get(host.flyTownMap, 'blankArrow')).toBe('up');
    const reads = r.read.mock.calls.length;
    r.wait(14);
    expect(r.read).toHaveBeenCalledTimes(reads);
    expect(Reflect.get(host.flyTownMap, 'blankArrow')).toBe('up');
    r.step('up'); // selection delay's 15th frame; there is still no read
    expect(r.read).toHaveBeenCalledTimes(reads);
    expect(Reflect.get(host.flyTownMap, 'blankArrow')).toBeNull();
    for (let frame = 0; frame < 14; frame++) { r.step('up'); expect(flyMapRow()).toBe(1); }
    r.step('up'); expect(flyMapRow()).toBe(2); // 15 remaining frames after the redraw delay make 30 total
    for (let frame = 0; frame < 15; frame++) { r.step('up'); expect(flyMapRow()).toBe(2); }
    r.step('up'); expect(flyMapRow()).toBe(3); // short repeat timer expires during the redraw delay
    for (let frame = 0; frame < 15; frame++) { r.step('up'); expect(flyMapRow()).toBe(3); }
    r.step('up'); expect(flyMapRow()).toBe(4); // the short timer is counted through each 15-frame redraw
  });

  it.each([
    ['PalletTown', 0, 5, 6, 'pallettown'], ['ViridianCity', 1, 23, 26, 'cities1'],
    ['PewterCity', 2, 13, 26, 'cities1'], ['CeruleanCity', 3, 19, 18, 'cities2'],
    ['LavenderTown', 4, 3, 6, 'lavender'], ['VermilionCity', 5, 11, 4, 'vermilion'],
    ['CeladonCity', 6, 41, 10, 'celadon'], ['FuchsiaCity', 7, 19, 28, 'cities2'],
  ] as const)('flies to %s at its FlyWarpData square and starts %s music', async (mapName, townIndex, x, y, music) => {
    await loadFieldMap('PewterCity');
    restoreTownVisitedFlags(0xff); setFlag('BADGE_3');
    const r = openFlyFieldMenu(); chooseFly(r); await waitForFlyMapAssets();
    vi.mocked(playDefaultMusic).mockClear();
    await beginFlight(r, townIndex);
    await finishFlight(r);
    expect([host.state, host.mapName, host.player.mapStepX, host.player.mapStepY]).toEqual(['overworld', mapName, x, y]);
    expect(playDefaultMusic).toHaveBeenCalledWith(music);
    expect(hasTownBeenVisited(townIndex)).toBe(true);
    expect(input.joyIgnore()).toBe('none');
    expect(scriptModule.getActiveScript()).toBeNull();
    expect(noBattles()).toBe(false);
  });

  it('B plays tink, whites out for 20 frames, then reopens the same party cursor with control', async () => {
    await loadFieldMap('CeruleanCity'); restoreTownVisitedFlags(0x29); setFlag('BADGE_3');
    setNoBattles(true);
    const r = openFlyFieldMenu(); chooseFly(r); await waitForFlyMapAssets(); r.wait(50);
    expect(noBattles()).toBe(false);
    const beforeReads = r.read.mock.calls.length;
    vi.mocked(playSFX).mockClear();
    r.step('b');
    expect(host.state).toBe('fly_party_return');
    expect(host.flyAnimation).toBeNull(); expect(host.flyDestinationMap).toBeNull();
    expect(host.mapName).toBe('CeruleanCity'); expect(noBattles()).toBe(false);
    expect(playSFX).toHaveBeenCalledWith('tink');
    expect(playSFX).not.toHaveBeenCalledWith('heal_ailment');
    r.wait(19); expect(host.state).toBe('fly_party_return');
    r.step(); expect(host.state).toBe('party_menu');
    expect([Reflect.get(host.partyMenu, 'cursor'), host.partyMenu.cursorGlyph]).toEqual([1, '▶']);
    const afterOpen = r.read.mock.calls.length;
    r.wait(23); expect(r.read).toHaveBeenCalledTimes(afterOpen);
    r.step(); expect(r.read).toHaveBeenCalledTimes(afterOpen + 1);
    expect(r.read.mock.calls.length).toBeGreaterThan(beforeReads);
    expect(Reflect.get(host.partyMenu, 'state')).toBe('list');
    expect(host.mapName).toBe('CeruleanCity');
  });

  it.each(['RedsHouse2F', 'ViridianForest', 'SafariZoneNorth'] as const)
    ('refuses FLY in %s with the selected nickname and returns to the party', async mapName => {
      await loadFieldMap(mapName); setFlag('BADGE_3');
      const r = openFlyFieldMenu(); host.playerParty[1]!.nickname = 'SKY';
      r.wait(3); r.wait(2); r.step('a');
      expect(Reflect.get(host.partyMenu, 'fieldResultText')).toBe('StartMenu_Pokemon.cannotFlyHereText');
      expect(host.state).toBe('party_menu');
      const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
      for (let frame = 0; frame < 300 && !box.isWaitingForInput; frame++) r.step();
      expect(box.isWaitingForInput).toBe(true);
      const shown = (Reflect.get(box, 'visible') as string[]).join('');
      expect(shown).toContain("SKY can't"); expect(shown).toContain('FLY here.');
      r.wait(3); r.step('b'); finishFlyPartyReturn(r);
      expect(host.mapName).toBe(mapName);
    });

  it('uses the current player sheet on the FLY map: foot, bike, and Seel while surfing', async () => {
    const cases = [
      { map: 'PewterCity', state: 0 as const, surfState: 0 as const, sheet: '/gfx/sprites/red.png' },
      { map: 'Route17', state: 1 as const, surfState: 0 as const, sheet: '/gfx/sprites/red_bike.png' },
      { map: 'Route21', state: 2 as const, surfState: 1 as const, sheet: '/gfx/sprites/seel.png' },
      { map: 'Route21', state: 2 as const, surfState: 2 as const, sheet: '/gfx/sprites/surfing_pikachu.png' },
    ];
    for (const row of cases) {
      await loadFieldMap(row.map);
      setWalkBikeSurfState(row.state); host.player.surfPlayerState = row.surfState; host.player.syncBikeSprite();
      restoreTownVisitedFlags(1); setFlag('BADGE_3');
      vi.mocked(loadSprite).mockClear();
      const r = openFlyFieldMenu(); chooseFly(r); await waitForFlyMapAssets();
      expect(loadSprite).toHaveBeenCalledWith(row.sheet, 'TOWNMAP');
      expect(host.state).toBe('fly_map');
      expect(getWalkBikeSurfState()).toBe(row.state);
      r.step('b'); r.wait(20); // return to the party before the next sheet case
    }
  });

  it.each(['up', 'left'] as const)('traces take-off and landing facing %s; the player faces left for the sound tail', async facing => {
    await loadFieldMap('Route1'); host.player.setTilePosition(20, 14);
    expect(host.gameMap.isGrassTile(host.player.tileX, host.player.tileY)).toBe(true);
    restoreTownVisitedFlags(1); setFlag('BADGE_3');
    host.lastBlackoutWarp = { destMap: 'VermilionCity', destWarpId: 6 };
    const r = openFlyFieldMenu(); host.player.direction = facing;
    vi.mocked(playSFX).mockImplementation(name => {
      if (name === 'fly') menuAudio.sfx.play(sfxData('fly'));
      return Promise.resolve();
    });
    vi.mocked(isSoundFinished).mockImplementation(() => !menuAudio.sfx.isChannelActive(3));
    menuAudio.sfx.stop();
    let fadeFramesRemaining = 0;
    vi.mocked(fadeOutAndStopMusic).mockImplementation(() => { fadeFramesRemaining = 4; });
    vi.mocked(isAudioFadingOut).mockImplementation(() => {
      if (fadeFramesRemaining <= 0) return false;
      fadeFramesRemaining--;
      return true;
    });
    chooseFly(r); await waitForFlyMapAssets();
    await beginFlight(r);
    clearTownVisitedFlags(); // Pallet was in the selected list; the successful FLY load marks it again.
    const birdFrames: { frame: number; phase: string; direction: Direction; walking: boolean; x: number; y: number;
      white: number; soundActive: boolean }[] = [];
    const flightFrames: { frame: number; phaseBefore: string | null; phase: string; direction: Direction; walking: boolean; x: number; y: number;
      white: number; soundActive: boolean }[] = [];
    const external = vi.spyOn(host.player, 'renderExternalSprite');
    let afterPlayerCopyLeftFrames = 0;
    let arrivalPlayerCopyStarted = false;
    let mapLoadObserved = false;
    let ridingStateAtLoad: number | null = null;
    const grassOverlay = vi.spyOn(host.gameMap, 'renderGrassOverlay');
    const landingSheets = new Set<unknown>();
    vi.mocked(loadSprite).mockClear(); vi.mocked(setActivePalette).mockClear();
    const copyGrassPasses: number[] = [];
    const flapGrassPasses: number[] = [];
    const pathGrassPasses: number[] = [];
    await finishFlight(r, (frame, phaseBefore) => {
      const animation = host.flyAnimation;
      if (animation?.phase === 'load') { mapLoadObserved = true; ridingStateAtLoad = getWalkBikeSurfState(); }
      if (animation && ['playerCopy', 'soundWait'].includes(animation.phase) && host.player.direction === 'left') {
        arrivalPlayerCopyStarted = true;
        afterPlayerCopyLeftFrames++;
      }
      external.mockClear();
      grassOverlay.mockClear();
      host.renderFlyAnimationScene();
      const call = external.mock.calls[external.mock.calls.length - 1];
      const animationNow = host.flyAnimation;
      if (animationNow?.phase === 'arrivalPath') landingSheets.add(call?.[0]);
      const playerGrassCalls = grassOverlay.mock.calls.filter(([x, y]) => x === host.player.x && y === host.player.y).length;
      if (animationNow?.phase === 'spriteCopy' && frame < 40) copyGrassPasses.push(playerGrassCalls);
      if (animationNow?.phase === 'flap') flapGrassPasses.push(playerGrassCalls);
      if (animationNow?.phase === 'path1') pathGrassPasses.push(playerGrassCalls);
      flightFrames.push({ frame, phaseBefore, phase: animationNow?.phase ?? 'done', direction: host.player.direction,
        walking: animationNow?.walkingPicture ?? false, x: animationNow?.offsetX ?? 0, y: animationNow?.offsetY ?? 0,
        white: animationNow?.white ?? 0, soundActive: menuAudio.sfx.isChannelActive(3) });
      if (call) {
        birdFrames.push({ frame, phase: animationNow?.phase ?? 'done', direction: call[1], walking: call[2],
          x: call[3], y: call[4], white: animationNow?.white ?? 0, soundActive: menuAudio.sfx.isChannelActive(3) });
      }
    });
    external.mockRestore();
    grassOverlay.mockRestore();
    expect(mapLoadObserved).toBe(true);
    // The landing bird is drawn from a sheet built after the town's palette was set, not from the take-off's.
    const birdLoads = vi.mocked(loadSprite).mock.calls.flatMap(([url, palette], i) => url === '/gfx/sprites/bird.png' ? [{ i, palette }] : []);
    expect(birdLoads.map(load => load.palette)).toEqual([undefined]);
    expect(vi.mocked(loadSprite).mock.invocationCallOrder[birdLoads[0].i])
      .toBeGreaterThan(Math.max(...vi.mocked(setActivePalette).mock.invocationCallOrder));
    expect([...landingSheets]).toEqual([await vi.mocked(loadSprite).mock.results[birdLoads[0].i].value]);
    expect([...landingSheets][0]).toBe(await vi.mocked(loadSprite).mock.results[birdLoads[0].i].value);
    expect(ridingStateAtLoad).toBe(0); // StopBikeSurf is after the take-off animation, before LoadMapData.
    expect(arrivalPlayerCopyStarted).toBe(true);
    expect(afterPlayerCopyLeftFrames).toBe(13); // 4 sprite-copy frames plus the 9-frame SFX_FLY tail, measured by menuAudio.
    expect(birdFrames.slice(0, 4).every(frame => frame.direction === facing)).toBe(true);
    expect(birdFrames.some(frame => frame.phase === 'flap' && frame.direction === 'right' && frame.walking)).toBe(true);
    expect(birdFrames.some(frame => frame.phase === 'path1' && frame.direction === 'right')).toBe(true);
    expect(birdFrames.some(frame => frame.phase === 'path2' && frame.direction === 'left')).toBe(true);
    expect(birdFrames.some(frame => frame.phase === 'arrivalPath' && frame.direction === 'left')).toBe(true);
    expect(birdFrames[birdFrames.length - 1]?.phase).toBe('arrivalPath');
    expect(birdFrames.filter(frame => frame.phase === 'path1').slice(0, 5).map(frame => [frame.x, frame.y]))
      .toEqual([[0, 0], [0, 0], [0, 0], [0, 0], [8, 0]]);
    const path1Frames = birdFrames.filter(frame => frame.phase === 'path1');
    expect(path1Frames[path1Frames.length - 1]).toMatchObject({ x: 88, y: -18 });
    expect(birdFrames.filter(frame => frame.phase === 'path2').slice(0, 5).map(frame => [frame.x, frame.y]))
      .toEqual([[96, -21], [96, -21], [96, -21], [96, -21], [80, -34]]);
    const path2Frames = birdFrames.filter(frame => frame.phase === 'path2');
    expect(path2Frames[path2Frames.length - 1]).toMatchObject({ x: -64, y: -60 });
    expect(birdFrames.filter(frame => frame.phase === 'arrivalPath').slice(0, 5).map(frame => [frame.x, frame.y]))
      .toEqual([[0, 176], [0, 176], [0, 176], [0, 176], [88, -55]]);
    const arrivalBirdFrames = birdFrames.filter(frame => frame.phase === 'arrivalPath');
    expect(arrivalBirdFrames[arrivalBirdFrames.length - 1]).toMatchObject({ x: 8, y: 0 });
    expect(birdFrames.filter(frame => frame.phase === 'path1').map(frame => frame.walking).slice(0, 6))
      .toEqual([false, true, true, true, false, false]);
    expect(birdFrames.filter(frame => frame.phase === 'arrivalPath').map(frame => frame.walking).slice(0, 6))
      .toEqual([true, true, true, true, false, false]);
    expect(copyGrassPasses).toEqual([2, 2, 2]); // the grass already covers the bird while its tiles load
    expect(flapGrassPasses).toHaveLength(24);
    expect(flapGrassPasses.every(calls => calls === 2)).toBe(true); // map overlay and the second overlay over the bird
    expect(pathGrassPasses.every(calls => calls === 1)).toBe(true); // no grass overlay after take-off
    const phaseCount = (phase: string) => flightFrames.filter(frame => frame.phaseBefore === phase).length;
    expect(['prelude', 'music', 'spriteCopy', 'flap', 'path1', 'wait40', 'path2', 'fadeOut', 'load', 'entryDelay',
      'fadeIn', 'arrivalPath', 'playerCopy', 'soundWait'].map(phaseCount))
      .toEqual([5, 5, 7, 24, 36, 40, 33, 24, 1, 32, 24, 36, 4, 9]);
    expect(vi.mocked(fadeOutAndStopMusic)).toHaveBeenCalledTimes(1);
    expect(flightFrames.filter(frame => frame.phaseBefore === 'fadeOut').map(frame => frame.white))
      .toEqual([...Array(8).fill(1 / 3), ...Array(8).fill(2 / 3), ...Array(8).fill(1)]);
    expect(flightFrames.filter(frame => frame.phaseBefore === 'entryDelay').every(frame => frame.white === 1)).toBe(true);
    expect(flightFrames.filter(frame => frame.phaseBefore === 'fadeIn').map(frame => Math.round((1 - frame.white) * 3)))
      .toEqual([...Array(8).fill(1), ...Array(8).fill(2), ...Array(8).fill(3)]);
    const arrivalSoundFrames = flightFrames.filter(frame => frame.frame >= 220 && frame.soundActive);
    expect([arrivalSoundFrames[0]?.frame, arrivalSoundFrames[arrivalSoundFrames.length - 1]?.frame,
      arrivalSoundFrames.length]).toEqual([231, 279, 49]);
    expect([host.player.direction, host.player.mapStepX, host.player.mapStepY]).toEqual(['down', 5, 6]);
    expect(hasTownBeenVisited(0)).toBe(true);
    expect(host.lastBlackoutWarp).toEqual({ destMap: 'VermilionCity', destWarpId: 6 });
    expect(host.pikachuFollower.visible).toBe(true);
    expect([host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY, getPikachuSpawnState()]).toEqual([6, 6, 0]);
    expect(playDefaultMusic).toHaveBeenCalledWith('pallettown');
    expect(input.joyIgnore()).toBe('none'); expect(scriptModule.getActiveScript()).toBeNull();
    expect(noBattles()).toBe(false);
    const landing = { x: host.player.mapStepX, y: host.player.mapStepY };
    expect(host.gameMap.isWalkable(landing.x - 1, landing.y)).toBe(true);
    for (let frame = 0; frame < 40; frame++) r.step('left'); // held through the facing pass and the next walking pass
    expect([host.player.mapStepX, host.player.mapStepY]).not.toEqual([landing.x, landing.y]);
  });

  it.each([
    ['PewterCity', 1], ['Route17', 1], ['Route21', 2],
  ] as const)('keeps bike or surf state on %s until the post-take-off map load', async (sourceMap, mode) => {
    await loadFieldMap(sourceMap); setWalkBikeSurfState(mode); host.player.surfPlayerState = mode === 2 ? 1 : 0;
    host.player.syncBikeSprite(); restoreTownVisitedFlags(1); setFlag('BADGE_3');
    const r = openFlyFieldMenu(); chooseFly(r); await waitForFlyMapAssets(); r.wait(51); r.step('a');
    const closeFrames = host.fieldMoveReturn!.closeFrames;
    for (let frame = 0; frame < 37 + closeFrames; frame++) r.step();
    expect(host.state).toBe('fly_animation');
    expect(getWalkBikeSurfState()).toBe(mode);
    for (let frame = 0; frame < 250 && host.flyAnimation?.phase !== 'load'; frame++) r.step();
    expect(host.flyAnimation?.phase).toBe('load');
    expect(getWalkBikeSurfState()).toBe(0);
    await finishFlight(r);
    expect([getWalkBikeSurfState(), host.player.showsBikeSheet, host.player.surfPlayerState]).toEqual([0, false, 0]);
    expect(host.mapName).toBe('PalletTown');
    expect(playDefaultMusic).toHaveBeenCalledWith('pallettown');
  });

  it('marks towns only after successful loads, and saves/loads zero without migration', async () => {
    clearTownVisitedFlags();
    await loadFieldMap('ViridianCity');
    expect(hasTownBeenVisited(1)).toBe(true); // door/warp LoadMapData
    await host.connectToMap('CeladonCity', 'north', 0);
    expect(hasTownBeenVisited(6)).toBe(true); // connected map LoadMapData
    await loadFieldMap('Route4');
    expect(getTownVisitedFlags() & (1 << 1)).toBeTruthy(); // routes do not get town bits
    const beforeFailed = getTownVisitedFlags();
    await host.handleWarpLoad('NotAnExtractedMap', 0);
    expect(getTownVisitedFlags()).toBe(beforeFailed);

    clearTownVisitedFlags();
    host.lastBlackoutWarp = { destMap: 'LavenderTown', destWarpId: 0 };
    host.handleBlackoutWarp(); await host.finishFade();
    expect(hasTownBeenVisited(4)).toBe(true); // blackout's successful special map load

    clearTownVisitedFlags();
    await loadFieldMap('PewterCity'); restoreTownVisitedFlags(0);
    host.writeSave(); host.reset(); await host.loadSavedGame();
    expect(hasTownBeenVisited(2)).toBe(true); // CONTINUE marks the saved map after it loads

    restoreTownVisitedFlags(0);
    host.mapName = 'RedsHouse2F'; await host.gameMap.load('RedsHouse2F');
    host.writeSave();
    expect(saves.loadGame()?.townVisitedFlags).toBe(0);
    host.reset(); await host.loadSavedGame();
    expect(getTownVisitedFlags()).toBe(0);
    restoreTownVisitedFlags(0x7ff);
    await host.startNewGame();
    expect(getTownVisitedFlags()).toBe(0);
  });

  it('migrates an old CONTINUE save into the FLY map, but never migrates a present zero field', async () => {
    const storage = globalThis.localStorage;
    try {
      initializeToggleableObjectFlags();
      hideObject(toggleableObjectIndex('WardensHouse', 2)!); // the Fuchsia item ball is explicit old-save evidence
      host.mapName = 'RedsHouse2F'; await host.gameMap.load('RedsHouse2F'); host.writeSave();
      const raw = JSON.parse(localStorage.getItem('p151-s')!) as Record<string, unknown>;
      delete raw.townVisitedFlags; localStorage.setItem('p151-s', JSON.stringify(raw));
      host.reset(); await host.loadSavedGame();
      expect(getTownVisitedFlags()).toBe((1 << 0) | (1 << 7)); // proven Fuchsia, plus Pallet
      await loadFieldMap('PalletTown');
      host.state = 'overworld'; setFlag('BADGE_3'); setFlag('GOT_POKEDEX');
      const r = openFlyFieldMenu(); chooseFly(r); await waitForFlyMapAssets();
      expect(flyMapTownIds()).toEqual([0, 7]);
      r.step('b'); r.wait(20);

      saves.saveGame('FuchsiaCity', 32, 32, 'down', [], new Bag(), 0, new Set(), []);
      const explicitZero = JSON.parse(localStorage.getItem('p151-s')!) as Record<string, unknown>;
      explicitZero.townVisitedFlags = 0; localStorage.setItem('p151-s', JSON.stringify(explicitZero));
      host.reset(); await host.loadSavedGame();
      expect(getTownVisitedFlags()).toBe(1 << 7); // CONTINUE marks Fuchsia, but the present zero skips migration.
    } finally { globalThis.localStorage = storage; }
  });

  it('gives HM02 only when there is room, sets GOT_HM02 before the received text and plays its jingle', () => {
    const r = driver();
    const girl = () => route16FlyHouseGirlText({ hasFlag, bag: host.bag, ownedCount: 0,
      facing: host.player.direction, step: { x: host.player.mapStepX, y: host.player.mapStepY }, party: host.playerParty });
    host.bag.items = Array.from({ length: BAG_ITEM_CAPACITY }, (_, i) => ({ id: `FILL_${i}`, count: 1 }));
    host.startScript(girl()); waitForTextPrompt(r, 'secret retreat');
    r.step('a'); finishTextDisplay(r);
    expect(hasFlag('GOT_HM02')).toBe(false); expect(host.bag.getCount('HM02')).toBe(0);
    host.bag.items.pop();
    host.startScript(girl()); waitForTextPrompt(r, 'secret retreat');
    let flagAtJingle: boolean | null = null;
    vi.mocked(playSFX).mockClear().mockImplementation(async name => { if (name === 'get_key_item') flagAtJingle = hasFlag('GOT_HM02'); });
    r.wait(3); r.step('a'); waitForTextPrompt(r, 'make it up');
    r.wait(3); r.step('a'); waitForTextPrompt(r, 'received');
    vi.mocked(playSFX).mockImplementation(async () => {});
    expect(flagAtJingle).toBe(true); // SetEvent comes before the received text and its sound
    expect(playSFX).toHaveBeenCalledWith('get_key_item');
    expect(host.bag.getCount('HM02')).toBe(1); expect(hasFlag('GOT_HM02')).toBe(true);
    waitForTextPrompt(r, 'received');
    finishTextDisplay(r);
    host.startScript(girl());
    for (let frame = 0; frame < 1200 && !host.textBox.isComplete; frame++) r.step();
    expect(visibleBoxText().toLowerCase()).toContain('hm02 is fly');
    finishTextDisplay(r);
  });

  it('runs Fearow text then the FEAROW cry through the main script controller', () => {
    const r = driver(); vi.mocked(playCry).mockClear();
    host.startScript(route16FlyHouseFearowText());
    for (let frame = 0; frame < 1200 && !vi.mocked(playCry).mock.calls.length; frame++) r.step();
    expect(visibleBoxText()).toContain('FEAROW');
    expect(playCry).toHaveBeenCalledWith(0x23);
    finishTextDisplay(r);
  });
});

// checkpoint-01 repair (note 245 section 4): hTileAnimations around DisplayPartyMenu, the START submenu and evolution.
describe('hTileAnimations through main: party menus and evolution', () => {
  const LIVE = TILE_ANIM_WATER_FLOWER;
  const flag = (): number => getTileAnimationState().hTileAnimations;
  /** Step n frames with the keys held; report whether UpdateMovingBgTiles moved a counter on any of them. */
  function moves(r: ReturnType<typeof driver>, n = 30): boolean {
    let moved = false;
    for (let i = 0; i < n; i++) {
      const before = getTileAnimationState(); r.step();
      const after = getTileAnimationState();
      moved ||= before.counter1 !== after.counter1 || before.counter2 !== after.counter2;
    }
    return moved;
  }
  function openStartParty(): ReturnType<typeof driver> {
    host.playerParty.push(createPokemon('PIKACHU', 5)!, createPokemon('RATTATA', 5)!);
    setTileAnimationFlag(LIVE); setBattleAndStartSavedMenuItem(1);
    const r = driver(); host.openStartMenu(); r.wait(23);
    expect(flag()).toBe(LIVE);
    r.step('a'); expect(flag()).toBe(0); // DisplayPartyMenu
    r.wait(25); expect(host.state).toBe('party_menu');
    return r;
  }

  it('keeps a cut through the START party STATS screen', async () => {
    await host.gameMap.load('VermilionCity');
    host.gameMap.replaceBlock(7, 9, 0x4c);
    const r = openStartParty();
    expect(host.gameMap.getBlock(7, 9)).toBe(0x4c);
    r.step('a'); r.wait(3); r.wait(2); r.step('a');
    expect(host.partyMenu.statusScreenActive).toBe(true);
    expect(host.gameMap.getBlock(7, 9)).toBe(0x4c);
  });

  it('START party: frozen on the list, live in the submenu, frozen on SWITCH and GoBack, live again after close', () => {
    const r = openStartParty();
    expect(moves(r)).toBe(false);
    r.step('a'); r.step(); // HandlePartyMenuInput returns the choice
    expect(Reflect.get(host.partyMenu, 'state')).toBe('submenu');
    expect(flag()).toBe(LIVE); expect(moves(r)).toBe(true);
    r.wait(1); r.step('down'); r.wait(2); r.step('a'); // SWITCH
    expect(Reflect.get(host.partyMenu, 'state')).toBe('switch_target');
    expect(flag()).toBe(0); expect(moves(r)).toBe(false);
    r.step('b'); r.step(); // cancel the swap
    expect(Reflect.get(host.partyMenu, 'state')).toBe('list');
    expect(flag()).toBe(0); expect(moves(r)).toBe(false);
    r.step('a'); r.step(); expect(flag()).toBe(LIVE); expect(moves(r)).toBe(true);
    r.wait(1); r.step('b'); // .loop: GoBackToPartyMenu
    for (let frame = 0; frame < 18; frame++) r.step(); // GoBackToPartyMenu redraw through R+18
    expect(Reflect.get(host.partyMenu, 'state')).toBe('list');
    expect(flag()).toBe(0); expect(moves(r)).toBe(false);
    r.step('b');
    for (let frame = 0; frame < 80 && host.state === 'party_menu'; frame++) r.step();
    expect(host.state).toBe('start_menu');
    expect(flag()).toBe(LIVE); expect(moves(r)).toBe(true);
  });

  it('START party: STATS runs from the live submenu, StatusScreen freezes it, the reopened list is frozen, close restores', () => {
    const r = openStartParty();
    r.step('a'); // Rattata: submenu (saved cursor row 1)
    r.wait(3); r.wait(2); r.step('a'); // idle first read, then STATS is first when no field moves are known
    expect(host.partyMenu.statusScreenActive).toBe(true);
    expect(flag()).toBe(0); expect(moves(r, 20)).toBe(false);
    for (let frame = 0; frame < 400 && host.partyMenu.statusScreenActive; frame++) {
      r.step(...(frame > 40 && frame % 4 === 0 ? ['b'] as const : []));
      expect(flag()).toBe(0); // StatusScreen's own gate, then ReloadMapData + DisplayPartyMenu
    }
    expect(host.partyMenu.statusScreenActive).toBe(false);
    expect(Reflect.get(host.partyMenu, 'state')).toBe('list');
    expect(flag()).toBe(0); expect(moves(r)).toBe(false);
    r.step('b');
    for (let frame = 0; frame < 80 && host.state === 'party_menu'; frame++) r.step();
    expect(host.state).toBe('start_menu');
    expect(flag()).toBe(LIVE); expect(moves(r)).toBe(true); // the value the START menu started with, not 0
  });

  it('START party: choosing the sleeping starter pops the flag before SleepingPikachuText1 prints', () => {
    host.playerParty.push(createPokemon('PIKACHU', 5)!, createPokemon('RATTATA', 5)!);
    disablePikachuFollowing(); setTileAnimationFlag(LIVE); setBattleAndStartSavedMenuItem(1);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a'); r.wait(25);
    expect(host.state).toBe('party_menu'); expect(flag()).toBe(0);
    const print = vi.spyOn(RealTextBox.prototype, 'printStandalone'); r.step('a');
    expect(print).toHaveBeenCalledWith({ program: 'SleepingPikachuText1' }, { noDelay: false });
    expect(flag()).toBe(LIVE); expect(moves(r, 10)).toBe(true);
  });

  function openPotion(): ReturnType<typeof driver> {
    host.playerParty.push(createPokemon('RATTATA', 5)!); host.bag.items = [{ id: 'POTION', count: 2 }];
    setTileAnimationFlag(LIVE); setBattleAndStartSavedMenuItem(2);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a');
    r.wait(16); expect(flag()).toBe(LIVE); // START and the bag keep animating
    r.step('a'); r.wait(3); r.step('a');   // USE
    expect(host.bagMenu.medicineOpen).toBe(true); expect(flag()).toBe(0); // DisplayPartyMenu
    r.wait(24); return r;
  }

  it('field medicine: the item party list is frozen and B restores the flag on the way back to the bag', () => {
    const r = openPotion();
    expect(moves(r)).toBe(false);
    r.step('b');
    expect(flag()).toBe(LIVE);
    for (let frame = 0; frame < 150 && host.bagMenu.medicineOpen; frame++) r.step();
    expect(host.bagMenu.medicineOpen).toBe(false);
    expect(flag()).toBe(LIVE); expect(moves(r)).toBe(true);
  });

  it('field medicine: choosing a Pokemon restores the flag before the item takes effect', () => {
    const r = openPotion(); host.playerParty[host.playerParty.length - 1].currentHp = 1;
    r.step('a');
    expect(flag()).toBe(LIVE); expect(moves(r, 10)).toBe(true);
    for (let frame = 0; frame < 600 && host.bagMenu.medicineOpen; frame++) r.step(...(frame % 6 === 0 ? ['a'] as const : []));
    expect(host.bagMenu.medicineOpen).toBe(false);
    expect(flag()).toBe(LIVE); expect(moves(r)).toBe(true);
  });

  /** ItemUseEvoStone / ItemUseMedicine (Rare Candy) -> TryEvolvingMon -> EvolutionAfterBattle push/pop the flag. */
  async function useFieldItem(item: string, mon: BattlePokemon, name: 'stone' | 'candy'): Promise<ReturnType<typeof driver>> {
    host.playerParty.push(mon); host.bag.items = [{ id: item, count: 2 }];
    setTileAnimationFlag(LIVE); setBattleAndStartSavedMenuItem(2);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a');
    r.wait(16); r.step('a'); r.wait(3); r.step('a'); r.wait(24);
    expect(flag()).toBe(0);
    r.step('a'); expect(flag()).toBe(LIVE);
    let sawPresentation = false, froze = false;
    for (let frame = 0; frame < 1500 && host.bagMenu.medicineOpen; frame++) {
      r.step(...(frame % 4 === 0 ? ['a', 'b'] as const : []));
      if (host.bagMenu.stoneEvolutionVisible) { sawPresentation = true; froze ||= flag() === 0; }
      await Promise.resolve();
    }
    expect(sawPresentation, name).toBe(true);
    expect(froze, `${name}: the evolution movie zeroes the flag`).toBe(true);
    expect(host.bagMenu.medicineOpen).toBe(false);
    return r;
  }

  it('Moon Stone: the field evolution restores hTileAnimations and the water keeps stepping', async () => {
    const nidorino = createPokemon('NIDORINO', 5)!;
    const r = await useFieldItem('MOON_STONE', nidorino, 'stone');
    expect(nidorino.species.name).toBe('Nidoking');
    expect(flag()).toBe(LIVE); expect(moves(r)).toBe(true);
  });

  it('Rare Candy: the cancelled field evolution restores hTileAnimations and the water keeps stepping', async () => {
    const weedle = createPokemon('WEEDLE', 6)!;
    const r = await useFieldItem('RARE_CANDY', weedle, 'candy');
    expect(weedle.level).toBe(7);
    expect(flag()).toBe(LIVE); expect(moves(r)).toBe(true);
  });
});

describe('F2 checkpoint-01 Safari Zone through real main frames', () => {
  function safariContext(): TextHandlerContext {
    return { hasFlag, bag: host.bag, ownedCount: 0, facing: host.player.direction,
      step: { x: host.player.mapStepX, y: host.player.mapStepY }, party: host.playerParty,
      getMoney: () => host.money, setMoney: value => { host.money = value; } };
  }

  async function gateAt(x = 4, y = 2): Promise<void> {
    await host.handleWarpLoad('SafariZoneGate', 0, { x: 0, y: 0 });
    await host.finishFade();
    host.player.setTilePosition(x * 2, y * 2);
    host.player.direction = 'down';
    host.state = 'overworld';
    host.ow.justWarped = false;
    host.ow.doorExitStep = false;
    host.ow.standingOnWarp = false;
    setMapScript('SafariZoneGate', 0);
  }

  async function centerAt(x = 10, y = 10): Promise<void> {
    await host.handleWarpLoad('SafariZoneCenter', 0, { x, y });
    await host.finishFade();
    host.player.setTilePosition(x * 2, y * 2);
    host.state = 'overworld';
    host.ow.justWarped = false;
    host.ow.doorExitStep = false;
  }

  function centerStepWithOpenPath(): { x: number; y: number } {
    for (let y = 2; y < host.gameMap.height * 2; y++) {
      for (let x = 0; x < host.gameMap.width * 2; x++) {
        const tileX = 2 * x, tileY = 2 * y;
        if (!host.gameMap.isWalkable(tileX, tileY - 2) || !host.gameMap.isWalkable(tileX, tileY - 4)) continue;
        if (host.gameMap.getWarpAt(tileX, tileY) || host.gameMap.getWarpAt(tileX, tileY - 2)
          || host.gameMap.getWarpAt(tileX, tileY - 4)) continue;
        const nearNpc = host.overworldDeps().npcs.some(npc => Math.abs(npc.data.x - x) <= 1 && Math.abs(npc.data.y - y) <= 1);
        if (!nearNpc) return { x, y };
      }
    }
    throw new Error('SafariZoneCenter has no two-step clear path facing up');
  }

  function chooseNo(r: MainScriptDriver): void {
    expect(currentScriptCommandType()).toBe('yesNoChoice');
    r.wait(5); r.step('down'); r.step('down'); r.wait(3); r.step('a'); r.step('a');
    for (let frame = 0; frame < 80 && currentScriptCommandType() === 'yesNoChoice'; frame++) r.step();
    expect(currentScriptCommandType()).not.toBe('yesNoChoice');
  }

  async function runJoin(money: number): Promise<void> {
    host.money = money;
    const r = driver();
    host.startScript(safariGateWorker1Join(safariContext()));
    driveUntilScriptCommand(r, 'yesNoChoice');
    chooseYesThroughMain(r);
    const trace = await driveSafariMainScript(r, () => !scriptModule.getActiveScript() && host.state === 'overworld');
    if (host.mapName !== 'SafariZoneCenter') throw new Error(`Safari entry stopped at ${host.mapName} ${host.player.mapStepX},${host.player.mapStepY}\n${trace.join('\n')}`);
  }

  function entryWarpSounds(): string[] {
    return vi.mocked(playSFX).mock.calls.map(([name]) => name)
      .filter(name => name === 'collision' || name === 'go_outside');
  }

  it('charges ¥500, then cancels the remaining entry presses on the non-door Center warp', async () => {
    await gateAt();
    const r = driver();
    host.money = 500;
    host.startScript(safariGateWorker1Join(safariContext()));
    driveUntilScriptCommand(r, 'yesNoChoice');
    chooseYesThroughMain(r);
    const trace = await driveSafariMainScript(r, () => !scriptModule.getActiveScript() && host.state === 'overworld');
    expect(host.mapName, trace.join('\n')).toBe('SafariZoneCenter');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([15, 25]);
    expect(host.money).toBe(0);
    expect(getNumSafariBalls()).toBe(30);
    expect(getSafariSteps()).toBe(500); // two steps complete; the third UP collides and takes the warp
    const completedEntrySteps = trace.map(row => /safariSteps=(\d+)/.exec(row)?.[1])
      .filter((value, index, values) => value !== undefined && (index === 0 || value !== values[index - 1]))
      .map(Number);
    expect(completedEntrySteps).toEqual([502, 501, 500]);
    expect(entryWarpSounds()).toEqual(['collision', 'go_outside']);
    expect([hasFlag(EVENT_IN_SAFARI_ZONE), hasFlag(EVENT_SAFARI_GAME_OVER)]).toEqual([true, false]);
    expect(playSFX).toHaveBeenCalledWith('purchase');
  });

  it('closes the box, masks the pad, then walks: a held UP still collides, and the Center is not locked', async () => {
    // SafariZoneEntranceAutoWalk2 only queues the UPs. DisplayTextID closes the box, the join script stores
    // PAD_BUTTONS | PAD_CTRL_PAD (SafariZoneGate.asm:63-65), then the overworld loop runs them, so
    // CheckWarpsNoCollision's Joypad re-read sees no direction even while UP is held. EnterMap clears the mask.
    await gateAt();
    const r = driver();
    const atUpPush: [boolean, string][] = [];
    const originalUpdate = host.player.update.bind(host.player);
    vi.spyOn(host.player, 'update').mockImplementation((...args) => {
      if (args[2] === 'up' && scriptModule.getActiveScript()) atUpPush.push([host.textBox.active, input.joyIgnore()]);
      return originalUpdate(...args);
    });
    host.money = 500;
    host.startScript(safariGateWorker1Join(safariContext()));
    driveUntilScriptCommand(r, 'yesNoChoice');
    chooseYesThroughMain(r);
    const trace = await driveSafariMainScript(r, () => !scriptModule.getActiveScript() && host.state === 'overworld',
      3000, ['up']);
    expect(host.mapName, trace.join('\n')).toBe('SafariZoneCenter');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([15, 25]);
    expect(getSafariSteps()).toBe(500);
    expect(entryWarpSounds()).toEqual(['collision', 'go_outside']);
    expect(atUpPush.length).toBeGreaterThan(0);
    expect(atUpPush.every(([boxOpen, mask]) => !boxOpen && mask === 'all')).toBe(true);
    expect([input.joyIgnore(), scriptModule.getActiveScript()]).toEqual(['none', null]);
  });

  it.each([[499, 22], [22, 1], [23, 2]] as const)(
    'Yellow admission at ¥%i leaves ¥0, gives %i ball(s), and counts the entry walk', async (money, balls) => {
      await gateAt();
      await runJoin(money);
      expect(host.mapName).toBe('SafariZoneCenter');
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual([15, 25]);
      expect(host.money).toBe(0);
      expect(getNumSafariBalls()).toBe(balls);
      expect(getSafariSteps()).toBe(500);
      expect(entryWarpSounds()).toEqual(['collision', 'go_outside']);
      expect(playSFX).not.toHaveBeenCalledWith('purchase', expect.anything());
    },
  );

  it('prints LowCostText1 after the insufficient-money text into that same box', async () => {
    await gateAt();
    const printed = vi.spyOn(host.textBox, 'print');
    host.money = 499;
    const r = driver();
    host.startScript(safariGateWorker1Join(safariContext()));
    driveUntilScriptCommand(r, 'yesNoChoice'); chooseYesThroughMain(r);
    vi.mocked(playSFX).mockClear();
    await driveSafariMainScript(r, () => !scriptModule.getActiveScript() && host.state === 'overworld');
    const calls = printed.mock.calls;
    const programs = calls.map(([source]) => source && 'program' in source ? source.program : '');
    const notEnough = programs.findIndex(program => program.endsWith('NotEnoughMoneyText'));
    const text1 = programs.indexOf('SafariZoneLowCostText1');
    const text2 = programs.indexOf('SafariZoneLowCostText2');
    expect(notEnough).toBeGreaterThanOrEqual(0);
    expect(text1).toBeGreaterThan(notEnough);
    expect(text2).toBeGreaterThan(text1);
    expect(calls[text1]?.[1]).toMatchObject({ box: 'keep' });
    expect(entryWarpSounds()).toEqual(['collision', 'go_outside']);
  });

  it('uses four zero-money refusals in the steps high byte, then gives one ball on the fourth', async () => {
    await gateAt();
    host.money = 0;
    const printed = vi.spyOn(host.textBox, 'print');
    for (const [index, text] of [5, 6, 7].entries()) {
      host.player.setTilePosition(8, 4); // gate (4,2), reached again for the next worker prompt
      const r = driver();
      host.startScript(safariGateWorker1Join(safariContext()));
      driveUntilScriptCommand(r, 'yesNoChoice'); chooseYesThroughMain(r);
      const trace = await driveSafariMainScript(r, () => !scriptModule.getActiveScript() && host.state === 'overworld');
      expect(host.mapName, trace.join('\n')).toBe('SafariZoneGate');
      expect(getSafariSteps()).toBe((index + 1) << 8);
      expect(printed.mock.calls.map(([source]) => source)).toContainEqual({ program: `SafariZoneLowCostText${text}` });
    }
    host.player.setTilePosition(8, 4);
    const fourthPrintStart = printed.mock.calls.length;
    const fourth = driver();
    host.startScript(safariGateWorker1Join(safariContext()));
    driveUntilScriptCommand(fourth, 'yesNoChoice'); chooseYesThroughMain(fourth);
    vi.mocked(playSFX).mockClear();
    const fourthTrace = await driveSafariMainScript(fourth, () => !scriptModule.getActiveScript() && host.state === 'overworld');
    const fourthPrints = printed.mock.calls.slice(fourthPrintStart);
    const text8Index = fourthPrints.findIndex(([source]) => source && 'program' in source
      && source.program === 'SafariZoneLowCostText8');
    expect(text8Index).toBeGreaterThanOrEqual(0);
    expect(fourthPrints[text8Index + 1]?.[0]).toEqual({ program: 'SafariZoneEntranceGiveOneBallText' });
    expect(fourthPrints[text8Index + 1]?.[1]).toMatchObject({ box: 'keep' });
    expect(host.mapName, fourthTrace.join('\n')).toBe('SafariZoneCenter');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([15, 25]);
    expect(getNumSafariBalls()).toBe(1);
    expect(getSafariSteps()).toBe(500);
    expect(entryWarpSounds()).toEqual(['collision', 'go_outside']);
  });

  it('keeps the old high-byte refusal count after an early exit with at least 256 steps', async () => {
    await gateAt(4, 0);
    restoreSafariState(0x0234, 12, 0);
    setFlag(EVENT_IN_SAFARI_ZONE);
    const r = driver();
    host.startScript(safariGateWorker1Leaving());
    driveUntilScriptCommand(r, 'yesNoChoice');
    chooseYesThroughMain(r);
    await driveMainScript(r, () => !scriptModule.getActiveScript() && host.state === 'overworld');
    expect(getSafariSteps()).toBe(0x0234); // event clears before the three DOWN presses
    expect(getNumSafariBalls()).toBe(12);
    expect(hasFlag(EVENT_IN_SAFARI_ZONE)).toBe(false);
    expect(hasFlag(EVENT_SAFARI_GAME_OVER)).toBe(false);
    expect(getMapScript('SafariZoneGate')).toBe(0);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([4, 3]);
  });

  it('can talk to worker 1 from the square in front of his left-facing object', async () => {
    await gateAt(5, 2);
    host.player.direction = 'right';
    input.setKey('a', true); input.updateInput(); input.readJoypad();
    const interaction = host.player.checkInteraction(host.gameMap, host.overworldDeps().npcs, hasFlag);
    expect(interaction).toMatchObject({ npc: { data: { id: 'safari_zone_worker1', textId: 1 } } });
  });

  it('runs the one-based Gate trigger at (3,2), skips the right step at (4,2), and can trigger again after NO', async () => {
    const printed = vi.spyOn(host.textBox, 'print');
    const first = driver();
    await gateAt(3, 2);
    const joyIgnoreAtRightPush: string[] = [];
    const originalUpdate = host.player.update.bind(host.player);
    const playerUpdate = vi.spyOn(host.player, 'update').mockImplementation((...args) => {
      if (args[2] === 'right') joyIgnoreAtRightPush.push(input.joyIgnore());
      return originalUpdate(...args);
    });
    waitForTextPrompt(first, 'safari zone');
    first.wait(3); first.step('a');
    driveUntilScriptCommand(first, 'yesNoChoice');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([4, 2]);
    expect(joyIgnoreAtRightPush).toEqual(['dpad']);
    playerUpdate.mockRestore();
    expect(printed.mock.calls.map(([source]) => source)).toContainEqual({ program: 'SafariZoneGateSafariZoneWorker1Text' });
    chooseNo(first);
    await driveMainScript(first, () => !scriptModule.getActiveScript() && host.state === 'overworld');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([4, 3]);
    for (let frame = 0; frame < 20 && getMapScript('SafariZoneGate') !== 0; frame++) first.step();
    expect(getMapScript('SafariZoneGate')).toBe(0);

    const second = driver();
    for (let frame = 0; frame < 120 && currentScriptCommandType() !== 'yesNoChoice'; frame++) second.step('up');
    waitForTextPrompt(second, 'safari zone');
    driveUntilScriptCommand(second, 'yesNoChoice');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([4, 2]);
    expect(printed.mock.calls.filter(([source]) => source && 'program' in source
      && source.program === 'SafariZoneGateSafariZoneWorker1Text')).toHaveLength(2);
  });

  it.each(['yes', 'no'] as const)('Worker 2 answers %s through the main script controller', async answer => {
    await gateAt(8, 2);
    const printed = vi.spyOn(host.textBox, 'print');
    const r = driver(); host.startScript(safariGateWorker2());
    driveUntilScriptCommand(r, 'yesNoChoice');
    if (answer === 'yes') chooseYesThroughMain(r); else chooseNo(r);
    await driveMainScript(r, () => !scriptModule.getActiveScript() && host.state === 'overworld');
    expect(printed.mock.calls.map(([source]) => source)).toContainEqual({ program: 'SafariZoneGatePrintSafariZoneWorker2Text.FirstTimeHereText' });
    expect(printed.mock.calls.map(([source]) => source)).toContainEqual({
      program: answer === 'yes' ? 'SafariZoneGatePrintSafariZoneWorker2Text.SafariZoneExplanationText'
        : 'SafariZoneGatePrintSafariZoneWorker2Text.YoureARegularHereText',
    });
  });

  it('early-exit NO returns one counted UP step and restores the transient leaving script', async () => {
    await gateAt(4, 0);
    restoreSafariState(10, 12, 0); setFlag(EVENT_IN_SAFARI_ZONE);
    const r = driver(); host.startScript(safariGateWorker1Leaving());
    driveUntilScriptCommand(r, 'yesNoChoice'); chooseNo(r);
    vi.mocked(playSFX).mockClear();
    const trace = await driveSafariMainScript(r, () => !scriptModule.getActiveScript() && host.state === 'overworld');
    expect(getSafariSteps(), trace.join('\n')).toBe(10);
    expect(host.mapName, trace.join('\n')).toBe('SafariZoneCenter');
    expect(getNumSafariBalls()).toBe(12);
    expect(hasFlag(EVENT_IN_SAFARI_ZONE)).toBe(true);
    expect(getMapScript('SafariZoneGate')).toBe(6);
    expect(getNextSafariZoneGateScript()).toBe(5);
    expect(entryWarpSounds()).toEqual(['collision', 'go_outside']);
  });

  it('runs gate script 6 on a normal return after NO, then asks whether to leave early', async () => {
    await gateAt(4, 0);
    restoreSafariState(10, 12, 0); setFlag(EVENT_IN_SAFARI_ZONE);
    const r = driver(); host.startScript(safariGateWorker1Leaving());
    driveUntilScriptCommand(r, 'yesNoChoice'); chooseNo(r);
    await driveSafariMainScript(r, () => !scriptModule.getActiveScript() && host.state === 'overworld');
    expect([host.mapName, getMapScript('SafariZoneGate'), getNextSafariZoneGateScript()]).toEqual([
      'SafariZoneCenter', 6, 5,
    ]);

    await host.handleWarpLoad('SafariZoneGate', 3); await host.finishFade(); host.state = 'overworld';
    const printed = vi.spyOn(host.textBox, 'print');
    const returning = driver();
    driveUntilScriptCommand(returning, 'yesNoChoice');
    expect(getMapScript('SafariZoneGate')).toBe(5);
    expect(hasFlag(EVENT_IN_SAFARI_ZONE)).toBe(true);
    expect(printed.mock.calls.map(([source]) => source)).toContainEqual({
      program: '_SafariZoneGateSafariZoneWorker1LeavingEarlyText',
    });
  });

  it('after NO and Continue, script 6 copies unsaved zero and the in-zone default trigger remains live', async () => {
    await gateAt(4, 0);
    restoreSafariState(10, 12, 0); setFlag(EVENT_IN_SAFARI_ZONE);
    const first = driver(); host.startScript(safariGateWorker1Leaving());
    driveUntilScriptCommand(first, 'yesNoChoice'); chooseNo(first);
    await driveSafariMainScript(first, () => !scriptModule.getActiveScript() && host.state === 'overworld');
    expect([host.mapName, getMapScript('SafariZoneGate'), getNextSafariZoneGateScript()]).toEqual([
      'SafariZoneCenter', 6, 5,
    ]);

    host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade();
    expect(host.mapName).toBe('SafariZoneCenter');
    expect([hasFlag(EVENT_IN_SAFARI_ZONE), getMapScript('SafariZoneGate'), getNextSafariZoneGateScript()])
      .toEqual([true, 6, 0]);
    await host.handleWarpLoad('SafariZoneGate', 3); await host.finishFade(); host.state = 'overworld';
    const printed = vi.spyOn(host.textBox, 'print');
    const returning = driver();
    for (let frame = 0; frame < 80 && getMapScript('SafariZoneGate') !== 0; frame++) returning.step();
    expect([getMapScript('SafariZoneGate'), getNextSafariZoneGateScript()]).toEqual([0, 0]);
    for (let frame = 0; frame < 80 && host.player.mapStepY < 2; frame++) returning.step('down');
    driveUntilScriptCommand(returning, 'yesNoChoice');
    const programs = printed.mock.calls.map(([source]) => source && 'program' in source ? source.program : '');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([4, 2]);
    expect(hasFlag(EVENT_IN_SAFARI_ZONE)).toBe(true);
    expect(getNumSafariBalls()).toBe(12);
    expect(getMapScript('SafariZoneGate')).toBe(2); // DEFAULT at (4,2) enters the ordinary JOIN state.
    expect(programs).toContain('SafariZoneGateSafariZoneWorker1Text');
    expect(programs).toContain('SafariZoneGatePrintSafariZoneWorker1WouldYouLikeToJoinText.WelcomeText');
    expect(programs).not.toContain('_SafariZoneGateSafariZoneWorker1LeavingEarlyText');
    expect(currentScriptCommandType()).toBe('yesNoChoice');
  });

  it('early-exit YES returns all balls and steps without counting the three DOWN steps', async () => {
    await gateAt(4, 0);
    restoreSafariState(0x0234, 17, 0); setFlag(EVENT_IN_SAFARI_ZONE);
    const printed = vi.spyOn(host.textBox, 'print');
    const r = driver(); host.startScript(safariGateWorker1Leaving());
    driveUntilScriptCommand(r, 'yesNoChoice'); chooseYesThroughMain(r);
    const trace = await driveSafariMainScript(r, () => !scriptModule.getActiveScript() && host.state === 'overworld');
    expect(printed.mock.calls.map(([source]) => source)).toContainEqual({
      program: '_SafariZoneGateSafariZoneWorker1ReturnSafariBallsText',
    });
    expect(getSafariSteps(), trace.join('\n')).toBe(0x0234);
    expect(getNumSafariBalls()).toBe(17);
    expect([hasFlag(EVENT_IN_SAFARI_ZONE), hasFlag(EVENT_SAFARI_GAME_OVER)]).toEqual([false, false]);
    expect([getMapScript('SafariZoneGate'), getNextSafariZoneGateScript()]).toEqual([0, 0]);
  });

  it('fires steps game over on the second simulated step after 1 becomes 0, then plays PA and warps', async () => {
    await centerAt(10, 10);
    const start = centerStepWithOpenPath();
    host.player.setTilePosition(start.x * 2, start.y * 2);
    setSafariSteps(1); setNumSafariBalls(3); setFlag(EVENT_IN_SAFARI_ZONE);
    const r = driver();
    const stepTrace = [`start ${host.mapName} SafariSteps=${getSafariSteps()}`];
    const afterFirstStep = vi.fn(() => {
      stepTrace.push(`simulated UP 1 complete map=${host.mapName} SafariSteps=${getSafariSteps()}`);
      return getSafariSteps();
    });
    const printed = vi.spyOn(host.textBox, 'print');
    host.startScript([
      { type: 'pushPlayer', direction: 'up' },
      { type: 'callback', fn: afterFirstStep },
      { type: 'pushPlayer', direction: 'up' },
    ]);
    const trace = await driveSafariMainScript(r, () => host.mapName === 'SafariZoneGate' && getSafariZoneGameOver() === 1);
    stepTrace.push(`simulated UP 2 zero check map=${host.mapName} SafariSteps=${getSafariSteps()} gameOver=${getSafariZoneGameOver()}`);
    expect(stepTrace).toEqual([
      'start SafariZoneCenter SafariSteps=1',
      'simulated UP 1 complete map=SafariZoneCenter SafariSteps=0',
      'simulated UP 2 zero check map=SafariZoneGate SafariSteps=0 gameOver=1',
    ]);
    expect(afterFirstStep, trace.join('\n')).toHaveReturnedWith(0);
    expect(getSafariSteps()).toBe(0);
    expect(getMapScript('SafariZoneGate')).toBe(5);
    expect(hasFlag(EVENT_SAFARI_GAME_OVER)).toBe(true);
    expect(stopAllMusic).toHaveBeenCalled();
    expect(playMusicSfx).toHaveBeenCalledWith('safari_zone_pa');
    expect(main.getMapMusic('SafariZoneGate')).toBe('cities2');
    expect(printed.mock.calls.map(([source]) => source)).toContainEqual({ program: 'TimesUpText' });
    expect(printed.mock.calls.map(([source]) => source)).toContainEqual({ program: 'GameOverText' });
  });

  it('the last ball starts a standing-frame game over without Times Up text', async () => {
    await centerAt(10, 10);
    restoreSafariState(0x0190, 1, 0); setNumSafariBalls(0); setFlag(EVENT_IN_SAFARI_ZONE);
    const printed = vi.spyOn(host.textBox, 'print');
    const r = driver();
    await driveMainScript(r, () => host.mapName === 'SafariZoneGate' && getSafariZoneGameOver() === 1);
    expect(stopAllMusic).toHaveBeenCalled();
    expect(playMusicSfx).toHaveBeenCalledWith('safari_zone_pa');
    expect(main.getMapMusic('SafariZoneGate')).toBe('cities2');
    expect(printed.mock.calls.map(([source]) => source)).toContainEqual({ program: 'GameOverText' });
    expect(printed.mock.calls.map(([source]) => source)).not.toContainEqual({ program: 'TimesUpText' });
    for (let frame = 0; frame < 1500 && !printed.mock.calls.some(([source]) => source && 'program' in source
      && source.program === 'SafariZoneGateSafariZoneWorker1GoodHaulComeAgainText'); frame++) {
      if (host.textBox.active && host.textBox.isWaitingForInput) { r.wait(3); r.step('a'); } else r.step();
    }
    expect(printed.mock.calls.map(([source]) => source)).toContainEqual({ program: 'SafariZoneGateSafariZoneWorker1GoodHaulComeAgainText' });
    await driveSafariMainScript(r, () => !scriptModule.getActiveScript() && host.state === 'overworld');
    expect([getSafariSteps(), getNumSafariBalls(), hasFlag(EVENT_IN_SAFARI_ZONE), hasFlag(EVENT_SAFARI_GAME_OVER)])
      .toEqual([0x0090, 0, false, false]);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([4, 3]);
  });

  it.each(['left', 'right'] as const)(
    'keeps %s facing through game-over warp for Pikachu spawn, then the Gate leaving script turns down', async facing => {
      await centerAt(10, 10);
      host.playerParty.push(createPokemon('PIKACHU', 5)!);
      setFlag('BATTLED_RIVAL_IN_OAKS_LAB');
      host.player.direction = facing;
      restoreSafariState(0x0190, 0, 0); setFlag(EVENT_IN_SAFARI_ZONE);
      const spawn = vi.spyOn(host.pikachuFollower, 'spawnAtState');
      const r = driver();
      const trace = [`start ${host.mapName} facing=${host.player.direction}`];
      for (let frame = 0; frame < 3000 && host.mapName !== 'SafariZoneGate'; frame++) {
        if (host.textBox.isWaitingForInput && frame % 4 === 0) r.step('a'); else r.step();
        await Promise.resolve();
      }
      expect(host.mapName, trace.join('\n')).toBe('SafariZoneGate');
      const warpSpawn = spawn.mock.calls[spawn.mock.calls.length - 1];
      expect(warpSpawn, trace.join('\n')).toBeDefined();
      const [spawnX, spawnY, warpFacing, spawnState] = warpSpawn!;
      const firstGateFacing = host.player.direction;
      const firstGatePikachu = [host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY,
        host.pikachuFollower.direction, host.pikachuFollower.visible];
      trace.push(`warp spawn x=${spawnX} y=${spawnY} facing=${warpFacing} state=${spawnState}`);
      trace.push(`first Gate frame facing=${firstGateFacing} Pikachu=${firstGatePikachu.join(',')}`);
      expect([warpFacing, spawnState], trace.join('\n')).toEqual([facing, 0]);
      expect([host.pikachuFollower.x, host.pikachuFollower.y, host.pikachuFollower.direction], trace.join('\n'))
        .toEqual([spawnX, spawnY, facing]);
      expect(firstGateFacing, trace.join('\n')).toBe(facing);
      expect(firstGatePikachu[3], trace.join('\n')).toBe(true);

      await driveSafariMainScript(r, () => !scriptModule.getActiveScript() && host.state === 'overworld');
      trace.push(`after leaving script map=${host.mapName} step=${host.player.mapStepX},${host.player.mapStepY} facing=${host.player.direction}`);
      expect(host.player.direction, trace.join('\n')).toBe('down');
      expect(trace).toEqual([
        `start SafariZoneCenter facing=${facing}`,
        `warp spawn x=${spawnX} y=${spawnY} facing=${facing} state=0`,
        `first Gate frame facing=${facing} Pikachu=4,0,${facing},true`,
        'after leaving script map=SafariZoneGate step=4,3 facing=down',
      ]);
    },
  );

  it('NEW GAME after CONTINUE clears Safari fields/events and the gate script', async () => {
    await centerAt();
    restoreSafariState(499, 18, 1);
    setFlag(EVENT_IN_SAFARI_ZONE); setFlag(EVENT_SAFARI_GAME_OVER);
    setMapScript('SafariZoneGate', 3); setNextSafariZoneGateScript(5);
    host.writeSave();
    host.reset();
    await host.loadSavedGame(); await host.finishFade();
    expect([getSafariSteps(), getNumSafariBalls(), getSafariZoneGameOver(), getMapScript('SafariZoneGate')])
      .toEqual([499, 18, 1, 3]);
    expect(getNextSafariZoneGateScript()).toBe(0);
    expect([hasFlag(EVENT_IN_SAFARI_ZONE), hasFlag(EVENT_SAFARI_GAME_OVER)]).toEqual([true, true]);
    expect(getMapScript('SafariZoneGate')).toBe(3);
    await host.startNewGame();
    expect([getSafariSteps(), getNumSafariBalls(), getSafariZoneGameOver(), getMapScript('SafariZoneGate')])
      .toEqual([0, 0, 0, 0]);
    expect([hasFlag(EVENT_IN_SAFARI_ZONE), hasFlag(EVENT_SAFARI_GAME_OVER)]).toEqual([false, false]);
  });

  it('blackout from Center through main clears Safari state and lands at Fuchsia special warp', async () => {
    await centerAt();
    restoreSafariState(0x0234, 17, 1);
    setFlag(EVENT_IN_SAFARI_ZONE);
    setMapScript('SafariZoneGate', 5); setNextSafariZoneGateScript(4);
    host.lastBlackoutWarp = { destMap: 'FuchsiaCity', destWarpId: 0 };
    host.handleBlackoutWarp();
    await host.finishFade();
    expect([host.mapName, host.player.mapStepX, host.player.mapStepY]).toEqual(['FuchsiaCity', 19, 28]);
    expect([getSafariSteps(), getNumSafariBalls(), getMapScript('SafariZoneGate'), getNextSafariZoneGateScript()])
      .toEqual([0, 0, 0, 0]);
    expect([hasFlag(EVENT_IN_SAFARI_ZONE), hasFlag(EVENT_SAFARI_GAME_OVER)]).toEqual([false, false]);
  });

  it.each(['DIG', 'ESCAPE_ROPE'] as const)('%s from Center resets the Safari game and returns to Fuchsia', async move => {
    await centerAt();
    restoreSafariState(0x0234, 17, 1);
    setFlag(EVENT_IN_SAFARI_ZONE);
    setMapScript('SafariZoneGate', 5); setNextSafariZoneGateScript(4);
    host.lastBlackoutWarp = { destMap: 'FuchsiaCity', destWarpId: 0 };
    const r = driver();
    if (move === 'DIG') {
      const mon = createPokemon('RATTATA', 5)!;
      mon.moves = [{ id: 'DIG', pp: 10, maxPp: 10 }];
      host.playerParty.push(mon);
      setBattleAndStartSavedMenuItem(1);
      host.openStartMenu(); r.wait(23); r.step('a'); r.wait(24); r.step('a');
      r.wait(3); r.wait(2); r.step('a');
      expect(host.state).toBe('field_move_return');
    } else {
      host.bag.items = [{ id: 'ESCAPE_ROPE', count: 1 }];
      setBattleAndStartSavedMenuItem(2);
      host.openStartMenu(); r.wait(23); r.step('a');
      r.wait(16); r.step('a'); r.wait(3); r.step('a');
    }
    for (let frame = 0; frame < 2000 && (host.state !== 'overworld' || host.mapName !== 'FuchsiaCity'); frame++) {
      if (host.textBox.active && host.textBox.isWaitingForInput) { r.wait(3); r.step('a'); }
      else r.step();
      await Promise.resolve();
    }
    expect([host.state, host.mapName, host.player.mapStepX, host.player.mapStepY]).toEqual(['overworld', 'FuchsiaCity', 19, 28]);
    expect([getSafariSteps(), getNumSafariBalls(), getMapScript('SafariZoneGate'), getNextSafariZoneGateScript()])
      .toEqual([0x0234, 0, 0, 4]);
    expect([hasFlag(EVENT_IN_SAFARI_ZONE), hasFlag(EVENT_SAFARI_GAME_OVER)]).toEqual([false, false]);
  });

  it('TELEPORT after an early YES keeps Safari balls through the outside warp and save', async () => {
    await gateAt(4, 0);
    restoreSafariState(0x0234, 17, 0); setFlag(EVENT_IN_SAFARI_ZONE);
    const leave = driver(); host.startScript(safariGateWorker1Leaving());
    driveUntilScriptCommand(leave, 'yesNoChoice'); chooseYesThroughMain(leave);
    await driveSafariMainScript(leave, () => !scriptModule.getActiveScript() && host.state === 'overworld');
    expect([getNumSafariBalls(), getSafariSteps(), hasFlag(EVENT_IN_SAFARI_ZONE)])
      .toEqual([17, 0x0234, false]);

    await host.handleWarpLoad('FuchsiaCity', 0, { x: 18, y: 4 }); await host.finishFade(); host.state = 'overworld';
    host.lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
    const mon = createPokemon('RATTATA', 5)!;
    mon.moves = [{ id: 'TELEPORT', pp: 20, maxPp: 20 }];
    host.playerParty.push(mon); setBattleAndStartSavedMenuItem(1);
    const r = driver(); host.openStartMenu(); r.wait(23); r.step('a'); r.wait(24);
    expect(host.state).toBe('party_menu'); r.step('a'); r.wait(3); r.wait(2); r.step('a');
    const box = Reflect.get(host.partyMenu, 'openingTextBox') as TextBox;
    for (let frame = 0; frame < 300 && !box.isComplete; frame++) r.step();
    expect(box.isComplete).toBe(true);
    r.wait(59); expect(host.state).toBe('party_menu'); r.step();
    expect(host.state).toBe('field_move_return');
    for (let frame = 0; frame < 3000 && (host.state !== 'overworld' || host.mapName !== 'PalletTown'); frame++) {
      if (host.textBox.active && host.textBox.isWaitingForInput) { r.wait(3); r.step('a'); }
      else r.step();
      await Promise.resolve();
    }
    expect([host.state, host.mapName]).toEqual(['overworld', 'PalletTown']);
    expect([getNumSafariBalls(), getSafariSteps(), hasFlag(EVENT_IN_SAFARI_ZONE), getMapScript('SafariZoneGate')])
      .toEqual([17, 0x0234, false, 0]);
    host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade();
    expect(getNumSafariBalls()).toBe(17);
  });

  it('starts an actual Center battle with Safari type and the live field ball count', async () => {
    await centerAt(10, 10);
    host.playerParty.push(createPokemon('PIKACHU', 5)!);
    restoreSafariState(499, 30, 0); setFlag(EVENT_IN_SAFARI_ZONE);
    const r = driver();
    host.startBattle(createPokemon('RATTATA', 5)!);
    for (let frame = 0; frame < 2000 && host.state !== 'battle'; frame++) r.step();
    expect(host.state).toBe('battle');
    expect(host.session?.state.wBattleType).toBe(2);
    expect(host.session?.state.wNumSafariBalls).toBe(30);
  });

  it('START status prints a single digit Safari Ball count as BALL, a space, x, digit', async () => {
    await centerAt(10, 10);
    restoreSafariState(9, 9, 0);
    host.openStartMenu();
    const r = driver(); r.wait(20);
    expect(Array.from({ length: 7 }, (_, i) => host.startMenu.tiles.at(i + 1, 3)).join('')).toBe('BALL \u00d79');
  });

  it.each(['SafariZoneCenter', 'SafariZoneEast', 'SafariZoneNorth', 'SafariZoneWest',
    'SafariZoneCenterRestHouse', 'SafariZoneSecretHouse', 'SafariZoneWestRestHouse',
    'SafariZoneEastRestHouse', 'SafariZoneNorthRestHouse'] as const)
    ('START status shows Safari steps and balls in %s', async mapName => {
      await host.handleWarpLoad(mapName, 0, { x: 3, y: 4 }); await host.finishFade(); host.state = 'overworld';
      restoreSafariState(0x0190, 8, 0);
      host.openStartMenu();
      const r = driver(); r.wait(20);
      expect([host.startMenu.tiles.at(1, 1), host.startMenu.tiles.at(2, 1), host.startMenu.tiles.at(3, 1),
        host.startMenu.tiles.at(4, 1), host.startMenu.tiles.at(5, 1), host.startMenu.tiles.at(6, 1),
        host.startMenu.tiles.at(7, 1)]).toEqual(['4', '0', '0', '/', '5', '0', '0']);
      expect(Array.from({ length: 7 }, (_, i) => host.startMenu.tiles.at(i + 1, 3)).join('')).toBe('BALL ×8');
    });

  it('draws the START status only on Safari maps and redraws after the bag returns', async () => {
    restoreSafariState(499, 30, 0);
    await host.handleWarpLoad('FuchsiaCity', 0, { x: 18, y: 4 }); await host.finishFade();
    host.openStartMenu();
    let r = driver(); r.wait(20);
    expect(host.startMenu.tiles.at(0, 0)).toBeNull();
    await gateAt(0, 0);
    host.openStartMenu();
    r = driver(); r.wait(20);
    expect(host.startMenu.tiles.at(0, 0)).toBeNull();
    await centerAt();
    setBattleAndStartSavedMenuItem(2);
    host.openStartMenu(); r = driver(); r.wait(23);
    expect(host.startMenu.tiles.at(0, 0)).not.toBeNull();
    r.step('a'); r.wait(16);
    expect(host.state).toBe('item_menu');
    r.step('b'); r.wait(8);
    expect(host.state).toBe('start_menu');
    expect(host.startMenu.tiles.at(0, 0)).not.toBeNull();
    expect(Array.from({ length: 7 }, (_, i) => host.startMenu.tiles.at(i + 1, 3)).join('')).toBe('BALL×30');
  });
});
