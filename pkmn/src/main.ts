import { getPikachuEmotionModifier, setPikachuEmotionModifier } from './pikachu/pikachu_happiness';
import { loadVitaminStats } from './menus/field_vitamin';
import type { FieldEvolutionPort } from './menus/field_stone';
import { mapChangeSound } from './overworld/map_change_sound';
import { elevatorConfig, renderElevatorScene, selectElevatorFloor } from './overworld/elevator';
import { escapeRopeDestination, escapeRopeItemUse, fieldWarpMoveUse, isOutsideMap } from './overworld/escape_rope';
import { EscapeRopeAnimation } from './overworld/escape_rope_animation';
import { dungeonWarpSquare, holdDungeonWarpUntilSteppedOff, type DungeonWarpAction } from './overworld/dungeon_warp';
import { FlyAnimation } from './overworld/fly_animation';
import { flyWarpSquare } from './overworld/fly_warps';
import { clearTownVisitedFlags, getTownVisitedFlags, markTownVisited, migrateTownVisitedFlags,
  restoreTownVisitedFlags, townIndexForMapLabel } from './overworld/town_visited';
import { VermilionGymDoorRedraw } from './overworld/vermilion_gym_door';
import { MapBlockRedraw, type MapBlockRedrawOptions, type MapBlocksRedrawOptions } from './overworld/map_block_redraw';
import { FieldMoveReturn } from './overworld/field_move_return';
import { BoulderDustAnimation, boulderDustTiles, drawBehindActors } from './overworld/boulder_dust';
import { finishBoulderPushDust } from './overworld/boulder';
import { safariZoneBlackoutReset, safariZoneCheckFrame, safariZoneGameOverScript } from './story/safari_zone';
import { CutSequence } from './overworld/cut_sequence';
import { loadCutData, getCutData, getTileInFrontOfPlayer } from './overworld/cut';
import { loadGymTrashCanData } from './overworld/gym_trash_cans';
import { cutSpriteTiles } from './overworld/cut_picture';
import { loadCutPictureAssets, renderCutSprites } from './overworld/cut_picture_render';
import { FieldScreenDisplay, type FieldScreenSnapshot } from './overworld/field_screen';
import { TradeReturnProgram, restoreFieldScreen, restoreTradeField, type TradeForcedEvolutionPort } from './battle/trade_return';
import { loadLiveTradeMedia, startLiveTradeMovie } from './battle/trade_live';
import { TradeMovieSurface } from './battle/trade_movie_surface';
import type { ScriptAction } from './script/script_controller';
import { installOverworldRandom } from './overworld/overworld_random';
import { getCompletedTradeFlags, loadInGameTrades, restoreCompletedTradeFlags } from './in_game_trades';
import { packOptions, unpackOptions } from './battle/battle_bridge';
import { withdrawMon, boxStatsMon } from './pokemon_transfers';
import { createBattleSession, createSessionRandom, loadBattleSessionData, loadBattleStandInData, battleSessionRenderTiles } from './battle/battle_session';
import { mainOwnsRandom } from './battle/battle_vblank_owner';
import { liveBattleWorld, applyBattleOutcome, type LiveBattleEncounter, type LiveBattleInput } from './battle/battle_live';
import { loadBattleBridgeData } from './battle/battle_bridge';
import { loadTrainerSpeciesData } from './battle/battle_trainer_data';
import { POKEDEX_ORDER } from './battle/battle_state';
import { isVBlankHeld } from './core/vblank_hold';
import { isCpuFrozen, takeFrozenFrame } from './core/cpu_freeze';
import { presentBattleScreen } from './battle/battle_screen_render';
import { BattleScreen } from './battle/battle_screen';
import { tryEvolvingMon, type EvolutionAfterBattleHost } from './battle/evolution_after_battle';
import { fieldEvolutionState, writeFieldEvolutionPokedex } from './battle/field_evolution';
import { D } from './battle/battle_end_state';
import { I } from './battle/battle_item_state';
import { getSpriteIndex, setSpriteIndex } from './overworld/sprite_index';
import { loadBattleTransitionData, getBattleTransitionData, chooseBattleTransition, battleTransitionLevels } from './overworld/battle_transition_choice';
import { battleTransition } from './overworld/battle_transition';
import { TransitionScreen } from './overworld/transition_screen';
import { captureTransitionMap, captureTransitionScene, renderTransitionScreen } from './overworld/transition_screen_render';
import type { TransitionCapture } from './overworld/transition_screen_render';
import { FADE_FROM_WHITE, FADE_TO_BLACK, GB_FADE_FRAMES, GB_FADE_STEP_FRAMES, gbFadeTriple } from './overworld/gb_fade';
import { getMapPalOffset, getMapPaletteRegisters, gbPalNormal, loadMapPalette, resetMapPalette,
  restoreMapPalOffset, setMapBGP, setMapPalOffset, setMapPaletteRegisters } from './overworld/map_palette';
import {
  initRenderer,
  clear,
  drawFadeOverlay,
  setActivePalette,
  getMapPalette,
  loadEmoteSprite,
  getCtx,
  getScale,
  loadSprite,
  captureUi,
  captureNative,
  beginSpriteLog,
  endSpriteLog,
  drawExclamationBubble,
  drawZzzBubble,
  drawHeartBubble,
  getLoadedRawImageData,
  overworldObjectPalettes,
  applyBgShades,
  drawTileRemapped,
  getActivePalette,
  setAnimatedTilePixels,
  loadSpriteMapped,
  withOverworldObjectPalette,
} from "./renderer";
import { getPaletteColors } from './renderer/palettes';
import { dmgShadeMapping } from './renderer/palette_shades';
import { clearDockDepartureVisual, getDockDepartureVisual } from './overworld/dock_departure_overlay';
import { renderDockDepartureMap, renderDockDepartureOverlay } from './overworld/dock_departure_render';
import {
  getTileAnimationState,
  resetTileAnimationForCartridge,
  serviceTileAnimationVBlank,
  setTileAnimationFlag,
  suspendTileAnimations,
} from './overworld/tile_animation';
import { initAudio, resumeAudio, playMusic, stopMusic, tickAudio, playSFX, suspendAudio, resumeAudioOutput,
  playMusicNew, playDefaultMusic, playDefaultMusicFadeOutCurrent, restoreNurseMusic, updateMusic6Times,
  fadeOutAndStopMusic, isAudioFadingOut, stopAllSounds, isSoundFinished, preloadMusic, playBattleMusic,
  holdAudioClock, playCry, requestCry, startPikachuClip, playPikachuSoundClip, loadPikachuClip,
  stopAllMusic, playMusicSfx, isAudioChannelActive,
  setMasterVolume, setMuteAudioAndPauseMusic } from "./audio";
import { isNoMapMusic, setNoMapMusic, setNoAudioFadeOut } from "./audio/audio_flags";
import { updateInput, isPressed, isPassPressed, readJoypad, syncJoypadRead, discardButtonPresses, initTouchControls,
  forceJoypadDownIfIdle } from "./input";
import { MapDialogue } from './text/map_dialogue';
import { PassClock } from "./overworld/walk_pace";
import { enterMapCounters } from './overworld/step_end';
import { GB_FPS, MIN_FPS, MAX_FPS, TickClock, stepFps } from "./core/tick_clock";
import { GameMap, Player, Npc, loadNpcs } from "./overworld";
import type { Direction } from "./core";
import { UiEntry, overworldUiOpen, openOverworldUi, fontLoadedUpdateSprites } from "./overworld/ui_entry";
import { loadMapSpriteSets, currentMapCloseFrames } from './overworld/sprite_sets';
import { CloseSequence } from './text/close_sequence';
import { textBgTransfer } from './text/bg_transfer';
import { mapAutoTextBox } from './text/auto_text_box';
import { getWalkBikeSurfState, isBikeRiding, isNoBikingMusicMap, setWalkBikeSurfState, dismountBikeOnMap,
  checkForceBikeOrSurf, clearAlwaysOnBike, clearForcedWarp, isAlwaysOnBike, setAlwaysOnBike } from './overworld/bicycle';
import { uiTiles } from "./renderer/ui_tiles";
import {
  applyDefeatedTrainers, applyStoryNpcState, recordDefeated,
  performWarpLoad, performMapConnection,
  updateOverworld as runOverworld, createOverworldState,
  runMapScript, handleStepComplete,
} from "./overworld";
import { finishTrainerEngage, seenStartPressed, continueAfterWalkingPoison, continueAfterRepel } from "./overworld/overworld_controller";
import { setRepelSteps } from './overworld/repel';
import { setNoBattles } from './overworld/no_battles';
import type { WalkingPoisonEvent } from "./overworld/walking_poison";
import { EmotionBubble } from "./overworld/emotion_bubble";
import { updateSprites, setSpritesUpdateEnabled, areSpritesUpdateEnabled, spriteDrawOrder, spriteTable } from "./overworld/sprites";
import { spriteInFront } from './overworld/sprite_collision';
import { isNextTileShoreOrWater } from './overworld/field_fishing';
import { waterTilePairCollision } from './overworld/tile_pair_collision';
import { setJoyIgnore } from "./input/joy_ignore";
import { clearHalfSecondInputIgnore, setHalfSecondInputIgnore, tickHalfSecondInputIgnore } from './input/half_second_ignore';
import type { OverworldAction, OverworldDeps } from "./overworld";
import { PikachuFollower, shouldPikachuFollow, resetPikachuHappiness, restorePikachuHappiness, getPikachuHappiness, getPikachuMood, loadPikachuMovementData, modifyPikachuHappiness } from "./pikachu";
import { enablePikachuFollowing, isPikachuFollowingDisabled } from "./pikachu/pikachu_following";
import {
  startPikachuEmotion, updatePikachuEmotionAnim, renderPikachuEmotionBox,
  isPikachuEmotionActive, isPikachuEmotionExpired, clearPikachuEmotion,
  pikachuEmotionPhase, tickPikachuEmotionEntry,
  pikachuEmotionNumber, pikachuEmotionBubble, pikachuEmotionBubbleKind, beginPikachuEmotionExit, tickPikachuEmotionExit,
  takeBillEmotionCry,
} from "./pikachu";
import {
  initTextSystem,
  reloadBorderTiles,
  TextBox,
  getFontCanvas,
  loadGameText,
  loadTextPrograms,
} from "./text";
import { updateDebugPanel, consumeDebugWarp } from "./debug";
import {
  loadBattleData,
  createPokemon,
  initBattleUI,
  loadWildEncounters,
  loadTrainerData,
  getTrainerClass,
} from "./battle";
import { loadStatusScreenAssets } from './menus/status_screen';
import { loadFieldMoveData } from './menus/field_move_data';
import { meetMusicFor } from "./battle/trainer_flow";
import type { BattlePokemon, TrainerPartyMember } from "./battle";
import { Bag, getItemName, initItemNames } from "./items";
import type { ItemStack } from "./items";
import {
  StartMenuSession,
  PartyMenu,
  BagSession,
  TownMap,
  FlyTownMap,
  TrainerCard,
  BADGE_FLAGS,
  OptionMenu,
  SaveSession,
  PokedexMenu,
  TitleScreen,
  MainMenu,
  OakSpeech,
  NamingScreen,
  loadEdTile,
} from "./menus";
import { NUM_BOXES, isFieldStatusStarter, type BoxedPokemon } from "./pokemon_storage";
import { clearDaycareState, getDaycareState, restoreDaycareState } from './daycare_state';
import type { MapData } from './core';
import { ClearSaveDialogue } from "./menus/clear_save_dialogue";
import { Boot } from "./menus/boot";
import { setFastTextDelay, setNoTextDelay } from "./text/text_flags";
import { setBattleAndStartSavedMenuItem } from './list_state';
import type { StartReturn } from './menus/start_menu';
import { saveGame, loadGame, restoreParty, restoreBoxes, restoreBag, restoreDaycare, hasSavedGame, type SaveData } from "./save";
import { hasFlag, setFlag, getAllFlags, restoreFlags, getAllMapScripts, restoreMapScripts, getMapScript,
  getPikachuMapScriptFlags, restorePikachuMapScriptFlags, getStatusFlags1, restoreStatusFlags1,
  setStrengthActive, resetMiscFlags,
  getFossilMon, setFossilMon,
  getFirstLockTrashCanIndex, restoreFirstLockTrashCanIndex, getSecondLockTrashCanPair,
  restoreSecondLockTrashCanPair, getSafariSteps, getNumSafariBalls, setNumSafariBalls, getSafariZoneGameOver,
  restoreSafariState, resetSafariState, setNoNpcFacePlayer } from "./events";
import { TOGGLE, loadToggleableObjects, initializeToggleableObjectFlags, getToggleableObjectFlags, getToggleableObjectCount, restoreToggleableObjectFlags, repairTwiceMigratedFlags,
  toggleableObjectIndex,
  legacyToggleableObjectFlags, hideObject, showObject } from "./overworld/toggleable_objects";
import { VIRIDIAN_CITY, initialViridianScript, martSpawnsOldMan } from "./story/viridian_city";
import { loadPrizeRoomData } from './story/prize_room_data';
import { loadSlotMachineData, getSlotMachineData } from './story/slot_machine_data';
import { SlotMachineScreen, drawSlotMachineUi, loadSlotMachinePaletteAssets, useSlotMachinePaletteAssets } from './menus/slot_machine';
import { SlotMachineSession } from './menus/slot_machine_session';
import { overworldRandom } from './overworld/overworld_random';
import { loadFishingData } from './overworld/field_fishing';
import { applyFishingPlayerOffset, createFishingPlayerSheet, drawFishingRod, loadFishingVisualAssets } from './overworld/fishing_visual';
import type { FishingEncounter } from './rom/extractors/fishing';
import { markSeen, markOwned, isOwned, getSeenList, getOwnedList, getOwnedCount, restorePokedex } from "./pokedex_state";
import type { ScriptCommand, ScriptGbFade } from "./script";
import {
  initScript, updateScript as runScript, getActiveScript,
  cancelRemainingPushPlayerCommandsAfterWarp,
  isScriptBattlePending, clearScriptBattlePending, abandonActiveScript, advanceActiveScript, setLastBattleWon, setLastBattleResult,
  getScriptNpcs, getScriptFadeAlpha, getScriptGbFade, isScriptGbFadeWhiteHeld, isScriptGbFadeBlackHeld, lookupNpc,
  isScriptMenuFullScreen,
  renderHealingMachine, renderScriptExclamation, renderScriptYesNo, renderScriptMenu, renderScriptMenuOverText, renderMenuSession,
  getElevatorBackgroundScrollY,
} from "./script";
import type { ScriptDeps } from "./script";
import type { TextBindings } from './text/text_runner';
import type { Program } from './battle/battle_menu_context';
import {
  buildOaksLabIntroScript,
  buildOaksLabAwaitBallScript,
} from "./story/oaks_lab";
import { buildViridianMartParcelScript } from "./story/viridian_mart";
import { clearStandingBattle, standingBattleAction } from './story/standing_pokemon';
import {
  getPlayerName, getRivalName, setPlayerName, setRivalName, restoreNames, getPlayerId, restorePlayerId, initPlayerId,
  getRivalStarter, setRivalStarter,
} from "./core/player_state";

const gameMap = new GameMap();
const player = new Player();
const textBox = new TextBox({
  closeFrames: reload => currentMapCloseFrames(getMapName(), { x: player.mapStepX, y: player.mapStepY }, reload),
  updateSprites: () => { player.syncBikeSprite(); updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower); },
});
const mapDialogue = new MapDialogue(textBox);
const pikachuFollower = new PikachuFollower();
let npcs: Npc[] = [];

type GameState =
  | "splash"
  | "boot"
  | "title_screen"
  | "clear_save"
  | "main_menu"
  | "oak_speech"
  | "intro_entry"
  | "intro_exit"
  | "naming_screen"
  | "overworld"
  | "textbox"
  | "transition"
  | "battle"
  | "battle_transition"
  | "emotion_bubble"
  | "start_menu"
  | "menu_closing"
  | "party_menu"
  | "item_menu"
  | "script"
  | "town_map"
  | "fly_map"
  | "fly_party_return"
  | "fly_animation"
  | "trainer_card"
  | "option_menu"
  | "save_menu"
  | "pikachu_emotion"
  | "dex"
  | "field_pokedex"
  | "field_pokedex_return"
  | "slot_machine"
  | "trade"
  | "battle_return"
  | "walking_poison"
  | "field_move_return"
  | "escape_rope"
  | "cut"
  | "gym_door_redraw"
  | "map_block_redraw"
  | "boulder_dust";
let state: GameState = "title_screen";
let pikachuEmotionFromScript = false;
let closeStartMenuAfterFluteEmotion = false;
let stateBeforeMenu: GameState = "overworld"; // where to return after start_menu/textbox
let paused = false;
let menuClose: CloseSequence | null = null;
let closingSave = false;
let closeForEscapeRope = false;
let fishingSavedWalkBikeSurfState: ReturnType<typeof getWalkBikeSurfState> | null = null;
let pendingFishingEncounter: FishingEncounter | null = null;
let escapeRope: EscapeRopeAnimation | null = null;
let escapeRopePreviousImageIndex: Player['imageIndexOverride'] | undefined;
let escapeRopeSavedOffset: 0 | 6 = 0;
let escapeRopeWarpPadTarget: { mapName: string; warpId: number; sourceTileset: string } | null = null;
let escapeRopeTransitionCapture: { direction: 'out' | 'in'; capture: TransitionCapture; screen: TransitionScreen } | null = null;
let escapeRopePending: Promise<void> | null = null;
let fieldMoveReturn: FieldMoveReturn | null = null;
let fieldMoveReturnMove: 'DIG' | 'TELEPORT' | 'FLASH' | 'STRENGTH' | 'SURF' | 'FLY' | null = null;
let landingSpritesSuppressed = false;
let cutSequence: CutSequence | null = null;
let escapeRopeLoading = false;
/** The fall through a hole in progress: its destination map, the hole's index, and the square it lands on. */
let dungeonWarpTarget: { destMap: string; which: number; x: number; y: number } | null = null;
/** The landing after a fall. On B3F and B4F, ForceBikeOrSurf's four-frame copy holds the state on escape_rope. */
let dungeonLanding: { frames: number; surf: boolean } | null = null;
let flyTownMap = new FlyTownMap();
let flyAnimation: FlyAnimation | null = null;
let flyDestinationMap: string | null = null;
let flyBirdSheet: HTMLCanvasElement | null = null;
let flyLoading = false;
let flySavedMapPalOffset: 0 | 6 = 0;
let flyPartyReturnFrames = 0;
let vermilionGymDoorRedraw: VermilionGymDoorRedraw | null = null;
let vermilionGymDoorPassPending = false;
let mapBlockRedraw: MapBlockRedraw | null = null;
let mapBlockRedrawResume: 'script' | 'mapScript' | null = null;
let boulderDust: { animation: BoulderDustAnimation; boulder: Npc; direction: Direction; spritesWereEnabled: boolean } | null = null;

window.addEventListener("keydown", (e) => {
  if (e.key === "p") {
    paused = !paused;
    if (paused) suspendAudio(); else resumeAudioOutput();
  }
});

// Title screen & main menu
const titleScreen = new TitleScreen();
const mainMenu = new MainMenu();

// Oak speech intro & naming screen
// constants/pokemon_constants.asm: STARTER EQU PIKACHU ($54).
const oakSpeech = new OakSpeech(() => playCry(0x54));
const clearSaveDialogue = new ClearSaveDialogue();
const boot = new Boot();
const namingScreen = new NamingScreen();
let introFrames = 0;
let introMapReady = false;

// Pokedex
const pokedexMenu = new PokedexMenu({ cry: playCry, requestCry });
type FieldPokedex = { dex: number; phase: 'loading' | 'intro' | 'page'; frames: number; ready: boolean };
let fieldPokedex: FieldPokedex | null = null;

function openFieldPokedex(species: number): void {
  const dex = POKEDEX_ORDER[species - 1];
  if (!dex) throw new RangeError(`DisplayPokedex: invalid species ${species}`);
  const page: FieldPokedex = { dex, phase: 'loading', frames: 0, ready: false };
  fieldPokedex = page;
  gbPalNormal();
  state = 'field_pokedex';
  void pokedexMenu.load().then(() => { page.ready = true; });
}


// Overworld state (mutable, passed to overworld controller)
const ow = createOverworldState();

// Player's party
const playerParty: BattlePokemon[] = [];

// Player's bag
let playerBag = new Bag();

// Player's PC item storage (assembly: wBoxItems, max 50)
// Starts with 1 POTION (assembly: InitPlayerPCItems)
let pcItems: ItemStack[] = [{ id: 'POTION', count: 1 }];

// Pokemon box storage (assembly: sBox1-sBox12, 12 boxes × 20 mons)
let pcBoxes: BoxedPokemon[][] = Array.from({ length: NUM_BOXES }, () => []);
let currentPcBox = 0;

// Player's money
let playerMoney = 3000;
let playerCoins = 0;

type SlotMachineStage = 'whiteIn' | 'playing' | 'whiteOut' | 'restoring' | 'returnDelay';
interface SlotMachineRuntime {
  chance: number;
  stage: SlotMachineStage;
  frames: number;
  screen: SlotMachineScreen | null;
  session: SlotMachineSession | null;
}
let slotMachineRuntime: SlotMachineRuntime | null = null;

// Defeated trainers tracked globally (persisted across map loads)
const defeatedTrainers = new Set<string>();

// Last blackout warp — where the player warps on whiteout (assembly: wLastBlackoutMap)
// Stores the pokecenter door's exit warp destination, so we warp to the correct
// position in the town. Updated when the player heals at a pokecenter.
// Default: Red's house in Pallet Town (warp 0 = front door).
let lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };

// wForceEvolution and wLinkState are WRAM-owned across each field TryEvolvingMon call.
let fieldEvolutionForce = 0;
let fieldEvolutionLinkState = 0;
/** blankRows: rows the program has blanked over the field screen. 12 after the pre-movie ClearScreenArea, 18 after ClearScreen. */
let fieldEvolutionDisplay: { readonly screen: BattleScreen; blankRows: number } | null = null;

// Menus
const SAFARI_ZONE_INFO_MAPS = new Set([
  'SafariZoneEast', 'SafariZoneNorth', 'SafariZoneWest', 'SafariZoneCenter',
  'SafariZoneEastRestHouse', 'SafariZoneNorthRestHouse', 'SafariZoneWestRestHouse',
  'SafariZoneCenterRestHouse', 'SafariZoneSecretHouse',
]);
const startMenu = new StartMenuSession(() => {
  captureCurrentUi(() => startMenu.paint());
  fontLoadedUpdateSprites(player, gameMap, uiTiles.tileAt, pikachuFollower);
}, textBgTransfer, () => SAFARI_ZONE_INFO_MAPS.has(currentMapName)
  ? { steps: getSafariSteps(), balls: getNumSafariBalls() } : null);
const partyMenu = new PartyMenu(undefined, { cry: playCry, clip: startPikachuClip });
let trainerCardTileAnimationRestore: (() => void) | null = null;
const bagMenu = new BagSession(textBox, textBgTransfer);
const trainerCard = new TrainerCard();
const townMap = new TownMap();
let townMapFromScript = false; // the Town Map sign's handler waits for DisplayTownMap to return
let townMapFromBag = false;
// AskName's DisplayNamingScreen for a script (GivePokemon): the script's callback for the typed name
let nicknameFinish: ((name: string | null) => void) | null = null;
let nameRaterScreen: Extract<ScriptAction, { type: 'nameRaterNamingScreen' }> | null = null;
const optionMenu = new OptionMenu();
const saveMenu = new SaveSession(startMenu, textBox, () => {
  captureCurrentUi(() => saveMenu.paint());
  fontLoadedUpdateSprites(player, gameMap, uiTiles.tileAt, pikachuFollower);
}, writeSave);

// Play time tracking
let playTimeMs = 0;
let lastPlayTimeUpdate = Date.now();

// Active battle
type LiveSession = ReturnType<typeof createBattleSession>;
let currentSession: LiveSession | null = null;
let battleInput: LiveBattleInput | null = null;
let pageTicks = 0;
let vblankRandomCarry: 0 | 1 = 0;
const sessionRandom = createSessionRandom(() => pageTicks);
installOverworldRandom(sessionRandom);

// Map trainer encounter (home/trainers.asm). `pendingTrainer` is set while the
// before-battle text is up; `engagedTrainer` is the trainer being fought, flagged as
// beaten only if the battle isn't lost (EndTrainerBattle).
let pendingTrainer: { npc: Npc; meetMusic: string | null } | null = null;
let engagedTrainer: Npc | null = null;


// Screen fade transition state
const FADE_FRAMES = 8; // frames for fade out or fade in (original ~8 frames)
let fadeAlpha = 0; // 0 = no overlay, 1 = fully white
let fadeDir: "out" | "in" | null = null; // 'out' = fading to white, 'in' = fading from white
let fadeCallback: (() => void) | null = null; // called when fade-out completes

interface BattleEntry {
  music: Generator<void, void>;
  musicResumed: boolean;
  screen: TransitionScreen | null;
  capture: TransitionCapture | null;
  program: Generator<void> | null;
  choice: ReturnType<typeof chooseBattleTransition> | null;
  levels: ReturnType<typeof battleTransitionLevels>;
  opponentIsTrainer: boolean;
  initialise(): void | Promise<void>;
  initialising: boolean;
}
let battleEntry: BattleEntry | null = null;
let battleSavedTileAnimationFlag: number | null = null;
let battleMapPalOffset: 0 | 6 = 0;

function snapshotBattleWorld(encounter: LiveBattleEncounter) {
  return liveBattleWorld({options:optionMenu.options,badges:[...getPlayerBadges()],mapName:getMapName(),
      eventFlags:getAllFlags(),pikachuHappiness:getPikachuHappiness(),pikachuMood:getPikachuMood(),
      pikachuEmotionModifier:getPikachuEmotionModifier(),playerName:getPlayerName(),rivalName:getRivalName(),
      numSafariBalls:getNumSafariBalls(),
      party:[...playerParty],money:playerMoney,seen:getSeenList(),owned:getOwnedList(),bag:playerBag.items,
      pcBoxes:pcBoxes.map((box,index)=>index===currentPcBox?[...box]:box),currentPcBox},encounter);
}

function captureOverworldTransition(options: { player?: boolean; pikachu?: boolean } = {}): TransitionCapture {
  const data = getBattleTransitionData(), name = getMapName();
  const actor = (source: { render(x: number, y: number): void }, sprite: string) => ({
    render: source.render.bind(source), rawSheet: getLoadedRawImageData(`/gfx/sprites/${sprite}.png`),
  });
  const invisible = (sprite: string) => ({ render: () => {}, rawSheet: getLoadedRawImageData(`/gfx/sprites/${sprite}.png`) });
  return captureTransitionScene(gameMap, player.getCameraX(), player.getCameraY(), {
    player: options.player === false ? invisible(player.sheetName) : actor(player, player.sheetName),
    npcs: [...npcs, ...getScriptNpcs()].map(npc => ({ ...actor(npc, npc.data.sprite), data: npc.data })),
    pikachu: options.pikachu === false ? undefined : actor(pikachuFollower, 'pikachu'),
  }, data.mapObjectCounts[name]);
}

/** Draw a retained overworld capture with one Game Boy palette step. Warps refresh the BG view
 *  each rendered frame; their actors stay frozen in the original capture. */
function drawOverworldTransitionPalette(
  capture: TransitionCapture, screen: TransitionScreen, palette: readonly [number, number, number], refreshMap: boolean,
): TransitionCapture {
  setMapPaletteRegisters(palette);
  const cameraX = player.getCameraX(), cameraY = player.getCameraY();
  const frameCapture = refreshMap
    ? { ...capture, view: captureTransitionMap(gameMap, cameraX, cameraY) }
    : capture;
  screen.bgp = palette[0]; screen.obp0 = palette[1]; screen.obp1 = palette[2];
  renderTransitionScreen(screen, frameCapture, sprite => {
    gameMap.renderGrassOverlay(sprite.x + cameraX, sprite.y + cameraY, cameraX, cameraY,
      (tileset, tileId, x, y) => drawTileRemapped(tileset, tileId, x, y, screen.bgp, frameCapture.palette));
  });
  return frameCapture;
}

function drawTransitionBlack(palette: TransitionCapture['palette'] | ReturnType<typeof getPaletteColors>): void {
  const colour = palette[3];
  const ctx = getCtx(), scale = getScale();
  ctx.fillStyle = `rgb(${colour.join(',')})`;
  ctx.fillRect(0, 0, 160 * scale, 144 * scale);
}

/** InitBattleCommon: E stops, E+1 requests music, E+2 enters BattleTransition. */
function beginBattleEntry(
  opponentIsTrainer: boolean, enemy: number | readonly TrainerPartyMember[],
  curOpponent: number, gymLeaderNo: number, initialise: () => void | Promise<void>,
  encounter?: LiveBattleEncounter,
): void {
  battleSavedTileAnimationFlag = getTileAnimationState().hTileAnimations;
  battleMapPalOffset = getMapPalOffset();
  cancelPendingMapMusic();
  const music = playBattleMusic({ curOpponent, gymLeaderNo });
  music.next();
  if (encounter) {
    const world = snapshotBattleWorld(encounter);
    battleInput = {world,encounter,blackoutCarry:false};
    currentSession = createBattleSession(world,{random:sessionRandom, vblankCarry: () => vblankRandomCarry, vblankAudio: tickAudio});
  }
  battleEntry = { music, musicResumed: false, screen: null, capture: null, program: null, choice: null,
    levels: battleTransitionLevels(playerParty, enemy, { player: getPlayerName(), rival: getRivalName() }),
    opponentIsTrainer, initialise, initialising: false };
  state = 'battle_transition';
}

function tickBattleEntry(): void {
  const entry = battleEntry!;
  if (!entry.musicResumed) {
    textBgTransfer.tick();
    entry.music.next(); entry.musicResumed = true;
    return; // DoBattleTransitionAndInitBattleVariables's DelayFrame
  }
  if (!entry.screen) {
    textBgTransfer.tick(); // tick 0's VBlank precedes the prologue's CPU writes
    const data = getBattleTransitionData(), name = getMapName();
    entry.choice = chooseBattleTransition({ ...entry.levels, opponentIsTrainer: entry.opponentIsTrainer, mapId: data.mapIds[name] });
    entry.capture = captureOverworldTransition();
    entry.screen = new TransitionScreen(entry.capture.slots, getSpriteIndex());
    if (getMapPalOffset() === 6) {
      const registers = getMapPaletteRegisters();
      entry.screen.bgp = registers.rBGP;
      entry.screen.obp0 = registers.rOBP0;
      entry.screen.obp1 = registers.rOBP1;
    } else {
      entry.screen.obp0 = overworldObjectPalettes.obp0;
      entry.screen.obp1 = overworldObjectPalettes.obp1;
    }
    entry.program = battleTransition(entry.screen, entry.choice);
    entry.program.next(); // prime tick 0, with no extra VBlank
    return;
  }
  entry.screen.vblank(); // sole owner of the shared BG transfer clock in this state
  if (!entry.initialising && entry.program!.next().done) {
    entry.initialising = true;
    setMapPalOffset(0); // InitBattleVariables clears wMapPalOffset after the transition reaches black.
    const pending = entry.initialise();
    if (pending) void pending.then(() => { battleEntry = null; });
    else battleEntry = null;
  }
}

function startBattleEngine(): void {
  setTileAnimationFlag(0); // core.asm:54, after the captured transition.
  currentSession!.start();
  state = 'battle';
}

function restoreBattleTileAnimations(): void {
  if (battleSavedTileAnimationFlag === null) return;
  setTileAnimationFlag(battleSavedTileAnimationFlag);
  battleSavedTileAnimationFlag = null;
}

function renderBattleEntry(): void {
  const entry = battleEntry!;
  if (entry.screen && entry.capture) renderTransitionScreen(entry.screen, entry.capture);
  else renderOverworldScene(player.getCameraX(), player.getCameraY()); // E and E+1, before capture
}

// Current map name (for save/defeated tracking)
let currentMapName = "PalletTown";
let dockDepartureSmoke: HTMLCanvasElement | null = null;
let boulderDustSmoke: HTMLCanvasElement | null = null;

/** Get the effective map name for story/defeated lookups. */
function getMapName(): string {
  return gameMap.mapData?.name ?? currentMapName;
}

/** Mark defeated trainers on current map NPCs. */
function applyDefeated(): void {
  applyDefeatedTrainers(getMapName(), npcs, defeatedTrainers);
}

/** Apply story-based NPC visibility on current map. */
function applyStory(): void {
  applyStoryNpcState(getMapName(), npcs);
}

/** Record a trainer NPC as defeated. */
function markDefeated(npcId: string): void {
  recordDefeated(getMapName(), npcId, defeatedTrainers);
}

/** Render the splash screen — black with centered "Click/Tap to Start" text. */
function renderSplash(): void {
  const ctx = getCtx();
  const scale = getScale();
  const w = 160 * scale;
  const h = 144 * scale;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff';
  ctx.font = `${8 * scale}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Click/Tap to Start', w / 2, h / 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

async function loadBoulderDustSmoke(): Promise<void> {
  boulderDustSmoke = await loadSpriteMapped('/gfx/overworld/smoke.png', dmgShadeMapping(0xe4), 'ROUTE');
}

async function init(): Promise<void> {
  // All game data is plain static files (static/, the Vite publicDir) — the
  // browser never loads or needs a ROM (Hard rule #1).
  initRenderer();
  initAudio();
  initTouchControls();

  // Load core assets and title screen in parallel
  const smokeLoad = typeof Image === 'undefined'
    ? Promise.resolve() // Node-only hosts never render the Dock's pixel overlay.
    : loadSpriteMapped('/gfx/overworld/smoke.png', dmgShadeMapping(0), 'VERMILION')
      .then(image => { dockDepartureSmoke = image; });
  const boulderSmokeLoad = typeof Image === 'undefined'
    ? Promise.resolve()
    : loadBoulderDustSmoke();
  await Promise.all([
    initTextSystem(),
    loadBattleData(),
    loadTrainerData(),
    loadEmoteSprite(),
    smokeLoad,
    boulderSmokeLoad,
    pikachuFollower.loadSprite(),
    loadPikachuMovementData(),
    titleScreen.load(),
    boot.load(),
    fetch('item_names.json').then(r => r.ok ? r.json() : {}).then(names => initItemNames(names)),
    loadGameText(),
    loadTextPrograms(),
    loadPrizeRoomData(),
    loadSlotMachineData(),
    loadSlotMachinePaletteAssets(),
    loadFieldMoveData(),
    loadFishingData(),
    loadFishingVisualAssets(),
    loadCutData(),
    loadGymTrashCanData(),
    loadCutPictureAssets(),
    loadVitaminStats(),
    loadStatusScreenAssets(),
    loadMapSpriteSets(),
    loadBattleTransitionData(),
    loadToggleableObjects(),
    loadBattleSessionData(),
    loadBattleStandInData(),
    loadBattleBridgeData(),
    loadTrainerSpeciesData(),
    loadInGameTrades(),
    oakSpeech.load(),
    clearSaveDialogue.load(),
    loadEdTile(),
  ]);

  const font = getFontCanvas();
  if (font) await initBattleUI(font);

  // Start at splash screen — click required to unlock browser audio
  state = "splash";

  const onSplashClick = async () => {
    document.removeEventListener('click', onSplashClick);
    await resumeAudio();
    await preloadMusic('routes2'); // Audio cache is available after unlock; E2 must not wait for a fetch.
    await preloadMusic('titlescreen'); // the title's MUSIC_TITLE_SCREEN starts in the frame it is requested
    await Promise.all([...['wildbattle', 'trainerbattle', 'gymleaderbattle', 'finalbattle'],
      'defeatedwildmon', 'defeatedtrainer', 'defeatedgymleader'].map(track => preloadMusic(track)));
    // The opening begins at the click (DECISIONS #141): Init, then the title.
    cartridgeInit(renderSplash);
  };
  document.addEventListener('click', onSplashClick);

  requestAnimationFrame(gameLoop);
  startBackgroundTicker();
}

/**
 * `jp Init` (home/init.asm), from the splash click, the title's idle reset and the clear-save dialogue (opening
 * checkpoints 06 and 08a, notes 115 §2.4 and 118): Init clears all HRAM before any VBlank, including what the port keeps
 * outside the screen model (Random's two bytes, AutoBgMapTransfer's third and its enable byte); the boot program
 * (menus/boot.ts) runs the rest, StopAllSounds included, and hands over to PrepareTitleScreen. `previous` draws the
 * picture on screen when Init begins.
 */
function cartridgeInit(previous: (() => void) | null): void {
  clearAlwaysOnBike(); // Init clears WRAM; the NEW GAME bug lives in PrepareOakSpeech, not a cartridge reset.
  clearForcedWarp(); // BIT_FORCED_WARP is in wStatusFlags7, which Init clears too
  clearStandingBattle(); // and wCurOpponent: a reset while ARTICUNO's box waits leaves no battle behind
  resumePushPlayerAfterWarp = false;
  resumePushPlayerAfterDoorExit = false;
  spinnerPassContinuation = null;
  resetTileAnimationForCartridge();
  setAnimatedTilePixels(new Uint8Array(16), new Uint8Array(16));
  sessionRandom.hRandomAdd = 0; sessionRandom.hRandomSub = 0;
  restorePlayerId();
  restoreCompletedTradeFlags();
  textBgTransfer.resetPortion(); textBgTransfer.enabled = false;
  boot.start(previous);
  state = "boot";
}

/** EnterMap → CheckForceBikeOrSurf, after LoadMapData has placed the player. */
function checkForcedBikeOrSurfOnMapEntry(): void {
  if (checkForcedBikeOrSurfState()) applyForcedBikeOrSurf();
}

/** CheckForceBikeOrSurf's state change, which the ASM makes before ForceBikeOrSurf's sprite copy (player_state.asm:70-72). */
function checkForcedBikeOrSurfState(): ReturnType<typeof checkForceBikeOrSurf> {
  pikachuFollower.surfDismountPending = false;
  player.surfPikachuInParty = playerParty.some(mon => mon.species.id === 25 && mon.moves.some(move => move.id === 'SURF'));
  return checkForceBikeOrSurf(currentMapName, player.mapStepX, player.mapStepY);
}

/** ForceBikeOrSurf after the state change: the sheet, then the map's song. */
function applyForcedBikeOrSurf(): void {
  player.syncBikeSprite(); // ForceBikeOrSurf → LoadPlayerSpriteGraphics
  playDefaultMapMusic(currentMapName);
}

/** The single save write shared by START and the upcoming Change Box flow. */
function writeSave(): void {
  saveGame(
    currentMapName,
    player.x,
    player.y,
    player.direction,
    playerParty,
    playerBag,
    playerMoney,
    defeatedTrainers,
    getAllFlags(),
    pcItems,
    playTimeMs,
    getPikachuHappiness(),
    getPikachuMood(),
    pcBoxes,
    currentPcBox,
    getSeenList(),
    getOwnedList(),
    getPlayerName(),
    getRivalName(),
    lastBlackoutWarp,
    getRivalStarter(),
    getAllMapScripts(),
    getToggleableObjectFlags(),
    packOptions(optionMenu.options),
    getPikachuEmotionModifier(),
    getPlayerId(),
    getCompletedTradeFlags(),
    getPikachuMapScriptFlags(),
    getStatusFlags1(),
    getFirstLockTrashCanIndex(),
    getWalkBikeSurfState(),
    ow.destinationWarpId,
    getSecondLockTrashCanPair(),
    getMapPalOffset(),
    ow.warpOrigin,
    playerCoins,
    getToggleableObjectCount(),
    getDaycareState(),
    isAlwaysOnBike(),
    getSafariSteps(),
    getNumSafariBalls(),
    getSafariZoneGameOver(),
    player.surfPlayerState,
    getTownVisitedFlags(),
    ow.standingOnWarp,
    getFossilMon(),
    player.movingDirection,
    player.lastStopDirection,
  );
}

/** Build only old-save evidence from its own town-map labels, item-ball toggles and hidden-event flags. */
async function inferLegacyTownVisitedFlags(saved: SaveData): Promise<number> {
  const response = await fetch('town_map.json');
  if (!response.ok) throw new Error(`town map migration: HTTP ${response.status}`);
  const townMap = await response.json() as { entries: Record<string, { name: string }> };
  const mapNames = Object.entries(townMap.entries)
    .filter(([, location]) => townIndexForMapLabel(location.name) !== null)
    .map(([mapName]) => mapName);
  const savedEvents = new Set(saved.eventFlags ?? []);
  const initialToggleFlags = legacyToggleableObjectFlags([], hasFlag);
  const currentToggleFlags = getToggleableObjectFlags();
  const isSet = (bytes: readonly number[], index: number): boolean =>
    ((bytes[index >> 3] ?? 0) & (1 << (index & 7))) !== 0;
  const hiddenItemMaps: string[] = [];
  const itemBallMaps: string[] = [];
  const maps = await Promise.all(mapNames.map(async mapName => {
    const mapResponse = await fetch(`maps/${mapName}.json`);
    if (!mapResponse.ok) return null;
    return { mapName, mapData: await mapResponse.json() as MapData };
  }));
  for (const row of maps) {
    if (!row) continue;
    if (row.mapData.hiddenEvents?.some(event => event.flag !== undefined && savedEvents.has(event.flag)))
      hiddenItemMaps.push(row.mapName);
    if (row.mapData.npcs.some(npc => {
      if (!npc.item || npc.objectId === undefined) return false;
      const index = toggleableObjectIndex(row.mapName, npc.objectId);
      return index !== null && isSet(currentToggleFlags, index) && !isSet(initialToggleFlags, index);
    }))
      itemBallMaps.push(row.mapName);
  }
  const legacyBlackout = saved.lastBlackoutWarp?.destMap ?? (saved as SaveData & { lastBlackoutMap?: string }).lastBlackoutMap;
  return migrateTownVisitedFlags({
    mapName: saved.mapName,
    warpOriginMapName: saved.warpOrigin?.mapName,
    defeatedTrainers: saved.defeatedTrainers,
    lastBlackoutMapName: legacyBlackout,
    eventFlags: saved.eventFlags ?? [],
    statusFlags1: saved.statusFlags1 ?? 0,
    hiddenItemMaps,
    itemBallMaps,
  }, townMap.entries);
}

/** MainMenu loads options before either CONTINUE or NEW GAME (main_menu.asm:1-12). */
function restoreSavedSettings(saved:SaveData|null):void {
  if(saved?.version===2)optionMenu.restore(unpackOptions(saved.options));
  setPikachuEmotionModifier(saved?.version===2?saved.pikachuEmotionModifier:0);
  // LoadMainData copies wStatusFlags6 only from a loaded save; with none, the byte keeps what Init left (note 368 §24).
  if(saved?.version===2)setAlwaysOnBike(saved.alwaysOnBike === true);
}

/** Load a saved game and transition to overworld. */
async function loadSavedGame(): Promise<void> {
  clearHalfSecondInputIgnore();
  const saved = loadGame();
  if (!saved) return;
  clearDockDepartureVisual();
  setRepelSteps(0);
  optionMenu.restore();
  restoreSavedSettings(saved);
  setNoMapMusic(false); // transient WRAM bit, never saved
  setBattleAndStartSavedMenuItem(0); // WRAM, never restored from SRAM

  currentMapName = saved.mapName;
  restoreMapPalOffset(saved.mapPalOffset);
  loadMapPalette();
  setSpritesUpdateEnabled(true); // Continue enters through LoadMapData/EnterMap.
  setActivePalette(getMapPalette(saved.mapName));
  await reloadBorderTiles();
  await gameMap.load(saved.mapName);
  setAlwaysOnBike(saved.alwaysOnBike ?? false); // optional bit 5 field; old saves mean clear
  setWalkBikeSurfState(saved.walkBikeSurfState ?? 0);
  player.surfPlayerState = saved.surfPlayerState ?? 0;
  dismountBikeOnMap(saved.mapName, gameMap.mapData?.tileset ?? '', gameMap.hasTileAnimation);
  Object.assign(ow, createOverworldState());
  ow.destinationWarpId = saved.destinationWarpId ?? 0; // optional field for saves written before 05a
  ow.warpOrigin = saved.warpOrigin ?? null;
  ow.standingOnWarp = saved.standingOnWarp ?? false;
  player.cancelMovement(); // no stale hop, press or joy lock from the previous game
  await player.loadSprite();
  await pikachuFollower.loadSprite();
  npcs = await loadNpcs(gameMap.mapData?.npcs ?? []);
  await loadWildEncounters(saved.mapName);

  // The cartridge saves whole squares (wXCoord/wYCoord); a pixel offset can't survive a save. Saves from before
  // the latched-hJoyHeld fix could hold one from a mid-step speed change on Cycling Road.
  player.x = Math.round(saved.playerX / 16) * 16;
  player.y = Math.round(saved.playerY / 16) * 16;
  // SpecialEnterMap faces the player down, whichever way they looked when saving; only a START pressed during a step leaves
  // a direction in the save. Older saves have neither byte: the way they looked is the way they last stopped (O-62).
  player.restoreDirections(saved.playerMovingDirection ?? null, saved.playerLastStopDirection ?? saved.playerDirection);

  const restoredParty = restoreParty(saved);
  const restoredBoxes = restoreBoxes(saved);
  restoreDaycareState(restoreDaycare(saved));
  playerParty.length = 0;
  playerParty.push(...restoredParty);
  checkForcedBikeOrSurfOnMapEntry(); // EnterMap checks the restored party before forced Surf.
  player.syncBikeSprite();

  playerBag = restoreBag(saved);
  playerMoney = saved.money;
  playerCoins = saved.playerCoins ?? 0;

  // Restore PC item storage
  if (saved.pcItems) {
    pcItems = saved.pcItems.map(i => ({ id: i.id, name: getItemName(i.id), count: i.count }));
  }
  // Restore play time
  if (saved.playTimeMs) {
    playTimeMs = saved.playTimeMs;
  }
  // Restore Pokemon box storage
  if (saved.pcBoxes) {
    pcBoxes = restoredBoxes;
    while (pcBoxes.length < NUM_BOXES) pcBoxes.push([]);
  }
  if (saved.currentPcBox !== undefined) {
    currentPcBox = saved.currentPcBox;
  }

  for (const key of saved.defeatedTrainers) {
    defeatedTrainers.add(key);
  }
  if (saved.eventFlags) {
    restoreFlags(saved.eventFlags);
  }
  // A save from before V5c checkpoint-05 never set EVENT_ENTERED_BLUES_HOUSE. Daisy gives the Town Map
  // inside the house, so the map implies it (BluesHouse_Script sets it on the first pass there).
  if (hasFlag("GOT_TOWN_MAP")) setFlag("ENTERED_BLUES_HOUSE");
  // Saves made before V1e have no map script states: derive Viridian's from its events
  restoreMapScripts(saved.mapScripts ?? { [VIRIDIAN_CITY]: initialViridianScript(hasFlag) });
  setFossilMon(saved.fossilMon ?? 0); // H2 checkpoint-02; absent in older saves means no selected fossil
  restoreSafariState(saved.safariSteps ?? 0, saved.numSafariBalls ?? 0, saved.safariZoneGameOver ?? 0);
  restorePikachuMapScriptFlags(saved.pikachuMapScriptFlags ?? 0);
  restoreStatusFlags1(saved.statusFlags1 ?? 0); // C1 checkpoint-01; absent in older saves means clear
  setStrengthActive(false); // CONTINUE enters through EnterMap without the battle-over marker.
  resetMiscFlags();
  restoreFirstLockTrashCanIndex(saved.firstLockTrashCanIndex ?? 0); // C1 checkpoint-03; absent in older saves means 0
  restoreSecondLockTrashCanPair(saved.secondLockTrashCanPair ?? [0, 0]); // C3 checkpoint-05; absent in older saves means [0, 0]
  // A save from before V5c checkpoint-03b has no flags: derive them from its keys and events (restored above).
  if (saved.toggleableObjectFlags) {
    // D4 checkpoint-06a adds eight B4F rows before later maps in the global index table.
    // Older V2 saves have 231 rows with no count; keep their existing later-map bits in place.
    restoreToggleableObjectFlags(saved.toggleableObjectFlags,
      saved.toggleableObjectCount ?? getToggleableObjectCount() - 8);
    repairTwiceMigratedFlags(hasFlag);
  } else {
    restoreToggleableObjectFlags(legacyToggleableObjectFlags(saved.hiddenObjects ?? [], hasFlag));
  }
  restorePikachuHappiness(saved.pikachuHappiness ?? 90, saved.pikachuMood ?? 128);
  restoreNames(saved.playerName, saved.rivalName);
  restorePlayerId(saved.playerId);
  restoreCompletedTradeFlags(saved.completedInGameTradeFlags);
  setRivalStarter(saved.rivalStarter);
  restorePokedex(saved.pokedexSeen ?? [], saved.pokedexOwned ?? []);
  if (!saved.pokedexSeen && !saved.pokedexOwned) {
    for (const mon of playerParty) markOwned(mon.species.id);
  }
  if (saved.lastBlackoutWarp) {
    lastBlackoutWarp = saved.lastBlackoutWarp;
  } else if ((saved as any).lastBlackoutMap) {
    // Backwards compat: old saves stored just the map name. Convert to warp 0.
    lastBlackoutWarp = { destMap: (saved as any).lastBlackoutMap, destWarpId: 0 };
  } else {
    lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
  }

  clearTownVisitedFlags();
  if (saved.townVisitedFlags === undefined)
    restoreTownVisitedFlags(await inferLegacyTownVisitedFlags(saved));
  else restoreTownVisitedFlags(saved.townVisitedFlags);
  markTownVisited(saved.mapName); // CONTINUE's LoadMapData succeeded above.

  applyDefeated();
  applyStory();

  enablePikachuFollowing(); // CONTINUE: LoadMapData always enables (no BIT_BATTLE_OVER_OR_BLACKOUT check)
  pikachuFollower.visible = followerCanDraw();
  // SchedulePikachuSpawnForAfterText clears his sprite, and wPikachuSpawnState is 0 in the save: he starts on the player's square.
  if (pikachuFollower.visible) pikachuFollower.spawnAtState(player.x, player.y, player.direction, 0);

  checkMapEntryScripts();
}

/** Start a new game — place player in Red's bedroom. */
async function startNewGame(): Promise<void> {
  clearHalfSecondInputIgnore();
  clearTownVisitedFlags(); // PrepareOakSpeech initializes wTownVisitedFlag.
  resetMapPalette();
  clearDockDepartureVisual();
  // PrepareOakSpeech preserves wStatusFlags6. Keep BIT_ALWAYS_ON_BIKE here for its NEW GAME bug.
  setWalkBikeSurfState(0);
  setSpritesUpdateEnabled(true);
  lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
  setRepelSteps(0);
  setNoMapMusic(false);
  enablePikachuFollowing();
  setBattleAndStartSavedMenuItem(0);
  Object.assign(ow, createOverworldState());
  ow.destinationWarpId = 0xff; // initial placement is a special warp, not a map connection
  player.cancelMovement(); // no stale hop, press or joy lock from the previous game
  currentMapName = "RedsHouse2F";
  setActivePalette(getMapPalette("RedsHouse2F"));
  await reloadBorderTiles();
  await gameMap.load("RedsHouse2F");
  await player.loadSprite();
  await pikachuFollower.loadSprite();
  npcs = await loadNpcs(gameMap.mapData?.npcs ?? []);

  player.setTilePosition(6, 4);
  player.direction = "up"; // StartNewGame: wPlayerMovingDirection = PLAYER_DIR_UP (engine/menus/main_menu.asm:155)

  // Reset all mutable state for a fresh game
  playerParty.length = 0;
  clearDaycareState();
  playerBag = new Bag();
  playerMoney = 3000;
  playerCoins = 0;
  pcItems = [{ id: 'POTION', count: 1 }];
  pcBoxes = Array.from({ length: NUM_BOXES }, () => []);
  currentPcBox = 0;
  defeatedTrainers.clear();
  playTimeMs = 0;
  resetPikachuHappiness();
  restoreFlags([]);           // clear all event flags
  restoreCompletedTradeFlags();
  restoreMapScripts({});      // init_player_data.asm clears wGameProgressFlags
  resetSafariState();
  clearTownVisitedFlags(); // Red's house is not one of the eleven town maps.
  restorePikachuMapScriptFlags(0);
  restoreStatusFlags1(0);
  setFossilMon(0);
  resetMiscFlags();
  restoreFirstLockTrashCanIndex(0);
  restoreSecondLockTrashCanPair([0, 0]);
  initializeToggleableObjectFlags(); // init_player_data.asm: InitializeToggleableObjectsFlags
  restorePokedex([], []);     // clear pokedex
  setRivalStarter(undefined);
  // Note: player/rival names are set during Oak speech, before this function runs
}

/** Build a set of currently held badge flags for battle stat boosts. */
function getPlayerBadges(): ReadonlySet<string> {
  return new Set(BADGE_FLAGS.filter(f => hasFlag(f)));
}

/** Start a wild battle with transition animation. */
function startBattle(wildPokemon: BattlePokemon, hooked = false): void {
  if (playerParty.length === 0) return;
  const encounter: LiveBattleEncounter = {kind:'wild',species:wildPokemon.species.id,level:wildPokemon.level};
  beginBattleEntry(false, wildPokemon.level, POKEDEX_ORDER.indexOf(wildPokemon.species.id)+1, 0, () => {
    if (hooked) currentSession!.state.wMoveMissed = 1; // common_text.asm:26 selects HookedMonAttackedText before the first move clears it.
    startBattleEngine();
  }, encounter);
}

/**
 * A map trainer engages: the before-battle text, then the battle.
 * Talked to (home/trainers.asm TalkToTrainer): EngageMapTrainer starts the meet music
 * right after the text has printed, before the A press. Seen (trainer sight,
 * DisplayEnemyTrainerTextAndStartBattle): the music started when the player was
 * spotted, so none plays here — that and the "!" bubble are A1's.
 */
function engageTrainer(npc: Npc, seenByTrainer: boolean): void {
  const { trainerClass, trainerParty, dialogue, endBattleTextLabels } = npc.data;
  if (!trainerClass || trainerParty === undefined) {
    state = "overworld";
    return;
  }
  if (!dialogue) {
    startTrainerBattle(trainerClass, trainerParty, { endBattleLabels:endBattleTextLabels, engaged: npc });
    return;
  }
  pendingTrainer = { npc, meetMusic: seenByTrainer ? null : meetMusicFor(trainerClass) };
  mapDialogue.show(dialogue, { trainer: true, autoBox: mapAutoTextBox(currentMapName), onTextComplete: () => {
    if (pendingTrainer?.meetMusic) {
      cancelPendingMapMusic(); stopMusic();
      playMusic(pendingTrainer.meetMusic);
      pendingTrainer.meetMusic = null;
    }
  } });
  stateBeforeMenu = 'overworld';
  state = 'textbox';
}

/** Start a trainer battle. */
function startTrainerBattle(
  trainerClassName: string,
  partyIndex: number,
  opts: { endBattleLabels?: {win:string;lose:string}; engaged?: Npc; gymLeaderNo?: number } = {},
): void {
  engagedTrainer = null;
  if (playerParty.length === 0) return;
  if (!opts.endBattleLabels) throw new Error('trainer encounter requires end-battle labels');
  const trainerClass = getTrainerClass(trainerClassName);
  if (!trainerClass || partyIndex >= trainerClass.parties.length) throw new Error(`Invalid trainer: ${trainerClassName}[${partyIndex}]`);
  const partyMembers = trainerClass.parties[partyIndex] as TrainerPartyMember[];
  engagedTrainer = opts.engaged ?? null;
  const endBattleTextAsm = opts.endBattleLabels?.win === 'RocketHideoutB1FRocket5EndBattleText'
    ? { label: 'RocketHideoutB1FRocket5EndBattleText',
        run: () => { setFlag('EVENT_BEAT_ROCKET_HIDEOUT_1_TRAINER_4'); return 'RocketHideoutB1FRocket5EndBattleText.prompt_end'; } }
    : opts.endBattleLabels?.win === 'RocketHideoutB4FRocketEndBattleText'
      ? { label: 'RocketHideoutB4FRocketEndBattleText', run: () => {
          // The port keys beaten trainers by object, not by the header's event flag, so the flag the
          // B4F map script reads (EndTrainerBattle's write) is set here; this callback runs only on a win.
          setFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_TRAINER_2');
          setFlag('EVENT_ROCKET_DROPPED_LIFT_KEY');
          showObject(TOGGLE.ROCKET_HIDEOUT_B4F_ITEM_5);
          const liftKey = npcs.find(npc => npc.data.id === 'lift_key');
          if (liftKey) liftKey.hidden = false;
          // jp TextScriptEnd (scripts/RocketHideoutB4F.asm): the program ends after the text_asm.
        } }
      : undefined;
  const encounter: LiveBattleEncounter = {kind:'trainer',trainerClass:trainerClassName,partyIndex,
    endBattleText:opts.endBattleLabels, ...(endBattleTextAsm ? { endBattleTextAsm } : {}), gymLeaderNo:opts.gymLeaderNo ?? 0};
  beginBattleEntry(true, partyMembers, trainerClass.id+200, opts.gymLeaderNo ?? 0, () => {
    startBattleEngine();
  }, encounter);
}

// Assembly timing: 80 frame initial delay, 8 animation cycles

/**
 * home/overworld.asm .battleOccurred → EnterMap → MapEntryAfterBattle (V5b, note 92). The battle has
 * already whited out (EndOfBattle's GBPalWhiteOut). `.noFaintCheck`'s DelayFrames(10) holds white; EnterMap
 * then runs LoadMapData, whose own time belongs to the warp-timing slice (DECISIONS #112), and which
 * requests the map music (UpdateMusic6Times + PlayDefaultMusicFadeOutCurrent). MapEntryAfterBattle's
 * GBFadeInFromWhite writes FadePal7, FadePal6, FadePal5 with DelayFrames(8) after each. Nothing moves and
 * no joypad is read (wJoyIgnore = $ff). Then EnterMap's UpdateSprites, and `jp OverworldLoop`.
 */
const BATTLE_RETURN_WHITE_FRAMES = 10;
/** home/fade.asm FadePal7, FadePal6, FadePal5: [rBGP, rOBP0, rOBP1]. */
const BATTLE_RETURN_FADE = FADE_FROM_WHITE;
const BATTLE_RETURN_FADE_STEP_FRAMES = 8;
let battleReturn: { program: Generator<void, void, void>; bgp: number | null } | null = null;

function* battleReturnProgram(resume: 'overworld' | 'script'): Generator<void, void, void> {
  for (let i = 0; i < BATTLE_RETURN_WHITE_FRAMES; i++) yield;
  gameMap.clearReplacedBlocks(); // EnterMap rebuilds wOverworldMap after every battle.
  gameMap.loadMapTilePatterns(); // EnterMap loads the header and tile patterns after battle.
  loadMapMusic(currentMapName, true);
  if (getMapPalOffset() === 6) {
    loadMapPalette(); // Dark MapEntryAfterBattle returns without GBFadeInFromWhite (home/overworld.asm:729-735).
    battleReturn!.bgp = getMapPaletteRegisters().rBGP;
  } else {
    for (const palette of BATTLE_RETURN_FADE) {
      setMapPaletteRegisters(palette);
      battleReturn!.bgp = palette[0];
      for (let i = 0; i < BATTLE_RETURN_FADE_STEP_FRAMES; i++) yield;
    }
  }
  enterMapAfterBattle();
  if (resume === 'script') {
    // OverworldLoop's two DelayFrames, then RunMapScript continues the map's script on the pass (D+36).
    // The script engine runs an advanced command on the following tick, so advance it one tick before.
    yield;
    battleReturn = null;
    state = 'script';
    advanceActiveScript();
  } else {
    if (getMapPalOffset() === 6) yield; // the first OverworldLoop delay; pass resumes on the second tick
    battleReturn = null;
    // `.battleOccurred` zeroes hJoyHeld (home/overworld.asm:277-278), so the first pass sees no direction (notes/57, H1 Seafoam).
    discardButtonPresses();
    state = 'overworld';
  }
}

/** EndOfBattle's GBPalWhiteOut runs in the tick the session reports done, and `.battleOccurred` follows in the
 * same CPU slice: the first of the ten DelayFrames is this tick. */
function startBattleReturn(resume: 'overworld' | 'script'): void {
  fadeAlpha = 0; fadeDir = null;
  restoreMapPalOffset(battleMapPalOffset); // InitBattleCommon restores wMapPalOffset after InitBattleVariables.
  battleMapPalOffset = 0;
  setMapPaletteRegisters([0, 0, 0]); // EndOfBattle's GBPalWhiteOut.
  battleReturn = { program: battleReturnProgram(resume), bgp: null };
  state = 'battle_return';
  battleReturn.program.next();
}

function renderBattleReturn(): void {
  const bgp = battleReturn?.bgp ?? null;
  clear();
  // BGP 0: every CGB palette's colour 0 is (31,31,31), white after gbcCorrect.
  if (bgp === null) { drawFadeOverlay(1, '#ffffff'); return; }
  renderOverworldScene(player.getCameraX(), player.getCameraY());
  if (getMapPalOffset() === 6) return;
  // With OBP0 $d0 / OBP1 $e0 sprites already composed, BGP's mapping of the composed shades equals each
  // OBJ register of FadePal7 and FadePal6 (note 92 §2.4), so one pass over the frame is exact.
  applyBgShades(getCtx(), bgp, getPaletteColors(getActivePalette()));
}

/**
 * ChangeBGPalColor0_4Frames on CGB (screen_effects.asm, palettes.asm TransferBGPPals).
 * The call starts after the pass, so this frame stays $e4. The palette write waits for VBlank.
 * DelayFrames(4) then a VBlank handler that runs past line 153 makes the write-back the following
 * VBlank: five inverted frames ($e4 xor $ff = $1b), then the sound, still in that pass.
 * OBJ palettes are not written. Only BG, and the grass tiles drawn over sprites, use $1b.
 */
const POISON_INVERT_FRAMES = 5;
let walkingPoison: { program: Generator<void, void, void>; bgp: number; originalBGP: number; lateVBlank: boolean } | null = null;
/** DisplayTextIDInit's UpdateSprites for the faint text that just opened. */
let reconcilePoisonFaint = false;

function* showWalkingPoisonText(program: string, bindings?: { nameBuffer: string }, outerWait = true): Generator<void> {
  // PrintText: DisplayTextBoxID, UpdateSprites, Delay3 (home/window.asm:281-292).
  mapDialogue.show('', { autoBox: true, kind: 'printText', program, bindings, outerWait });
  if (program === 'PokemonFaintedText') reconcilePoisonFaint = true;
  while (textBox.active) {
    yield;
    mapDialogue.update();
  }
  loadMapPalette(); // CloseTextDisplay (home/text_script.asm:104-134).
}

function* walkingPoisonProgram(first: WalkingPoisonEvent, steps: Generator<WalkingPoisonEvent, void, void>): Generator<void> {
  let event = first;
  while (event.kind === 'fainted') {
    const mon = playerParty[event.index];
    setJoyIgnore('none'); // poison.asm: xor a / ld [wJoyIgnore], a, before the faint text
    yield* showWalkingPoisonText('PokemonFaintedText', { nameBuffer: mon.nickname });
    if (isFieldStatusStarter(mon)) {
      yield* playPikachuSoundClip(4);
      modifyPikachuHappiness('PSNFNT');
    }
    const next = steps.next();
    if (next.done || next.value === undefined) throw new Error('walking poison ended before its result');
    event = next.value;
  }
  if (event.poisonEffect) {
    yield; // the frame the call starts on stays normal; UpdateCGBPal_BGP waits for VBlank
    walkingPoison!.bgp = getMapPaletteRegisters().rBGP ^ 0xff;
    setMapBGP(walkingPoison!.bgp);
    walkingPoison!.lateVBlank = true;
    for (let frame = 0; frame < POISON_INVERT_FRAMES; frame++) yield;
    walkingPoison!.bgp = walkingPoison!.originalBGP;
    setMapBGP(walkingPoison!.originalBGP);
    playSFX('poisoned');
  }
  if (event.blackout) {
    // DisplayPlayerBlackedOutText returns into HoldTextDisplayOpen, not AfterDisplayingTextID.
    // Safari balls are absent; BIT_ALWAYS_ON_BIKE is cleared in the shared blackout reset.
    yield* showWalkingPoisonText('PlayerBlackedOutText', undefined, false);
    walkingPoison = null;
    handleBlackoutWarp();
    return;
  }
  walkingPoison = null;
  state = 'overworld';
  const action = continueAfterWalkingPoison(overworldDeps(), ow);
  if (action) handleOverworldAction(action);
}

function startWalkingPoison(first: WalkingPoisonEvent, steps: Generator<WalkingPoisonEvent, void, void>): void {
  const bgp = getMapPaletteRegisters().rBGP;
  walkingPoison = { program: walkingPoisonProgram(first, steps), bgp, originalBGP: bgp, lateVBlank: false };
  state = 'walking_poison';
  walkingPoison.program.next();
}

function* repelExpiredProgram(): Generator<void> {
  yield* showWalkingPoisonText('RepelWoreOffText');
  walkingPoison = null;
  state = 'overworld';
  const action = continueAfterRepel(overworldDeps(), ow);
  if (action) handleOverworldAction(action);
}

/** ResetStatusAndHalveMoneyOnBlackout's money, HealParty, script-pending clear and hidden follower.
 *  Shared by the battle loss and walking-poison whiteout. endTrainerBattle stays battle-only. */
function resetOnBlackout(): void {
  player.resetPikachuCollisionCounter();
  clearAlwaysOnBike(); // DisplayPlayerBlackedOutText / HandlePlayerBlackOut clears bit 5 after the text.
  setWalkBikeSurfState(0);
  setStrengthActive(false);
  resetMiscFlags();
  player.syncBikeSprite();
  playerMoney = Math.floor(playerMoney / 2);
  for (const mon of playerParty) {
    mon.currentHp = mon.maxHp;
    mon.status = null;
    for (const move of mon.moves) move.pp = move.maxPp;
  }
  clearScriptBattlePending();
  ow.seenByTrainer = false;
  ow.engagedNpc = null;
  setJoyIgnore('all');
  pikachuFollower.visible = false;
  setMapPalOffset(0); // ResetStatusAndHalveMoneyOnBlackout (engine/events/black_out.asm:5-14).
  safariZoneBlackoutReset();
}

type TradeAction = Extract<ScriptAction, { type: 'tradeAnimation' | 'restoreTradePartyScreen' | 'restoreFieldPartyScreen' }>;
let tradeFrames: Generator<void> | null = null;
let tradeLoading: { error?: unknown } | null = null;
let tradeRender: () => void;

function tradeField(saved: FieldScreenSnapshot, movie?: ReturnType<typeof startLiveTradeMovie>): FieldScreenDisplay {
  return new FieldScreenDisplay(gameMap, player, textBox, saved, sheet => {
    const original = player.spriteSheet;
    player.spriteSheet = sheet;
    try {
      uiTiles.clear();
      if (saved.text.border) uiTiles.cover(0, 96, 160, 48);
      fontLoadedUpdateSprites(player, gameMap, uiTiles.tileAt, pikachuFollower);
      return captureNative(() => renderFieldActors(player.getCameraX(), player.getCameraY()));
    } finally { player.spriteSheet = original; }
  }, movie && { clearCpu: () => movie.surface.clearCpu(), clearSprites: () => movie.surface.clearSprites(),
    vblank: () => movie.surface.vblank(), render: movie.render });
}

function renderFieldEvolutionOverlay(): void {
  const display = fieldEvolutionDisplay;
  if (!display) return;
  // The field screen underneath (party menu, trade screen) shows only in rows the program has not blanked:
  // ClearScreenArea 12 x 20 before EvolveMon, ClearScreen's whole 20 x 18 after IntoText (home/copy2.asm:173-188, 226-239).
  if (display.blankRows > 0) {
    const colors = getPaletteColors(display.screen.paletteName(0));
    const shade = dmgShadeMapping(display.screen.bgp)[0];
    const [red, green, blue] = colors[shade];
    const ctx = getCtx(), scale = getScale();
    ctx.fillStyle = `rgb(${red},${green},${blue})`;
    ctx.fillRect(0, 0, 160 * scale, display.blankRows * 8 * scale);
  }
  presentBattleScreen(display.screen, battleSessionRenderTiles(), true);
}

function* fieldEvolutionText(program: string, bindings?: TextBindings, keepBox = false, advanceTextBox = false): Program {
  if (keepBox) textBox.printIntoExistingBox({ program }, { bindings });
  else textBox.printStandalone({ program }, { bindings });
  while (!textBox.isComplete) {
    if (advanceTextBox) textBox.update();
    yield 'serviced';
  }
}

function fieldEvolutionHost(state: ReturnType<typeof fieldEvolutionState>, display: NonNullable<typeof fieldEvolutionDisplay>,
  read: () => void,
  learnMove: (state: ReturnType<typeof fieldEvolutionState>) => Program<{ b: number }>): EvolutionAfterBattleHost {
  return {
    screen: display.screen,
    printText: (program, bindings) => fieldEvolutionText(program, bindings, false, state.wLinkState === 0x32),
    printTextNoCreatingTextBox: (program, bindings) => fieldEvolutionText(program, bindings, true, state.wLinkState === 0x32),
    playSfx(id) {
      const names: Readonly<Record<number, string>> = { 0x89: 'get_item2', 0x8c: 'tink' };
      const name = names[id];
      if (!name) throw new Error(`field evolution SFX $${id.toString(16)} missing`);
      void playSFX(name);
    },
    playMusic(name) { playMusic(name); },
    stopAllMusic: () => stopAllMusic(),
    cry: species => playCry(species),
    *waitForSound() { while (!isSoundFinished()) yield 'serviced'; },
    readJoypadLowSensitivity() {
      read();
      return (isPassPressed('a') ? 1 : 0) | (isPassPressed('b') ? 2 : 0);
    },
    setAutoBGTransfer(enabled) {
      textBgTransfer.enabled = enabled;
      state.mem[D.hAutoBGTransferEnabled] = Number(enabled);
    },
    setTileAnimations: value => setTileAnimationFlag(value),
    setOverworldSpritesEnabled: enabled => setSpritesUpdateEnabled(enabled),
    clearSprites() {
      for (let index = 0; index < 40; index++) display.screen.setOam(index, { y: 0, x: 0, tile: 0, attributes: 0 });
    },
    screenAreaCleared(rows) { display.blankRows = Math.max(display.blankRows, rows); },
    *clearScreen() {
      // ClearScreen blanks all 18 rows (home/copy2.asm:226-239), the party menu's text-box border included.
      for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++) display.screen.put(x, y, ' ');
      display.blankRows = 18;
      if (state.wLinkState !== 0x32 && textBox.active) textBox.dismiss();
      for (let frame = 0; frame < 3; frame++) yield 'serviced';
    },
    *reloadTilesetTilePatterns() {
      gameMap.reloadTilePatterns();
      yield 'serviced'; // DisableLCD services one deferred VBlank on return.
    },
    playDefaultMusic() {
      const track = getDefaultMapMusic(currentMapName);
      if (track) playDefaultMusic(track);
    },
    learnMove,
  };
}

function* runFieldEvolution(party: BattlePokemon[], slot: number, curItem: number, force: boolean, trading: boolean,
  read: () => void,
  learnMove: (state: ReturnType<typeof fieldEvolutionState>) => Program<{ b: number }>): Generator<void, void> {
  fieldEvolutionForce = Number(force);
  const state = fieldEvolutionState(party, getSeenList(), getOwnedList(), { slot, curItem, force, trading });
  const display = { screen: new BattleScreen(), blankRows: 0 };
  fieldEvolutionDisplay = display;
  try {
    // Each serviced frame is one VBlank for the display: its BG third, the picture copy, OAM. The frame's owner
    // (the bag, or the trade return) already ticks the shared transfer clock, so the display copies that third
    // without a second tick. Held palette frames service none (#73).
    for (const frame of tryEvolvingMon(state, fieldEvolutionHost(state, display, read, learnMove))) {
      if (frame === 'serviced') display.screen.vblank(undefined, false, false);
      yield;
    }
    if (!trading) state.mem[I.wUpdateSpritesEnabled] = 1;
    writeFieldEvolutionPokedex(state);
  } finally {
    setSpritesUpdateEnabled(true);
    fieldEvolutionForce = state.mem[D.wForceEvolution];
    if (fieldEvolutionDisplay === display) fieldEvolutionDisplay = null;
  }
}

const tradeEvolution: TradeForcedEvolutionPort = {
  setForceEvolution: value => { fieldEvolutionForce = Number(value); },
  setLinkState: value => { fieldEvolutionLinkState = value; },
  *present(party, slot, context) {
    const noNewMove: (state: ReturnType<typeof fieldEvolutionState>) => Program<{ b: number }> = function* () {
      throw new Error('trade evolution unexpectedly requires a new level-up move');
    };
    yield* runFieldEvolution(party, slot, 0, fieldEvolutionForce === 1 && context.forceEvolution,
      fieldEvolutionLinkState === context.linkState,
      readJoypad, noNewMove);
  },
  playDefaultMusic: () => { const track = getDefaultMapMusic(currentMapName); if (track) playDefaultMusic(track); },
};

const fieldEvolution: FieldEvolutionPort = {
  *present(party, slot, curItem, force, read, _press, learnMove) {
    yield* runFieldEvolution(party, slot, curItem, force, false, read, learnMove);
  },
  render: renderFieldEvolutionOverlay,
};
bagMenu.setEvolutionPort(fieldEvolution);

function* runPartyTradeRestore(action: Extract<TradeAction, { type: 'restoreTradePartyScreen' }>): Generator<void> {
  const field = tradeField(action.saved);
  tradeRender = () => field.render();
  for (const _ of restoreTradeField(field, action.saved.cells)) { void _; field.frame(); yield; }
  action.finish();
}

function* runPartyFieldRestore(action: Extract<TradeAction, { type: 'restoreFieldPartyScreen' }>): Generator<void> {
  const field = tradeField(action.saved);
  tradeRender = () => field.render();
  for (const _ of restoreFieldScreen(field, action.saved.cells)) { void _; field.frame(); yield; }
  action.finish();
}

function* runNameRaterScreenReturn(action: Extract<ScriptAction, { type: 'nameRaterNamingScreen' }>,
  name: string | null, field: FieldScreenDisplay): Generator<void> {
  for (const _ of restoreFieldScreen(field, action.saved.cells)) { void _; field.frame(); yield; }
  action.finish(name);
}

function beginNameRaterScreenReturn(action: Extract<ScriptAction, { type: 'nameRaterNamingScreen' }>,
  name: string | null): void {
  if (tradeFrames || tradeLoading) throw new Error('field screen return already active');
  const field = tradeField(action.saved);
  tradeRender = () => field.render();
  tradeFrames = runNameRaterScreenReturn(action, name, field);
  uiEntry.opened(true);
  state = 'trade';
  tickTrade();
}

function* runTradeMovie(action: Extract<TradeAction, { type: 'tradeAnimation' }>,
  media: Awaited<ReturnType<typeof loadLiveTradeMedia>>): Generator<void> {
  const surface = new TradeMovieSurface(media.assets);
  for (const _ of surface.loadHpBarAndStatusTilePatterns(media.assets.extra)) { void _; surface.vblank(); yield; }
  const pending = action.pending();
  const movie = startLiveTradeMovie(pending, media, packOptions(optionMenu.options), surface);
  tradeRender = movie.render;
  while (true) {
    const step = movie.movie.advance();
    if (step.kind === 'frame') { yield; continue; }
    if (step.kind !== 'done') throw new Error('trade movie lost its completion result');
    const field = tradeField(action.saved, movie);
    const returning = new TradeReturnProgram(step.result, pending, action.saved.cells, field, tradeEvolution);
    tradeRender = () => { field.render(); renderFieldEvolutionOverlay(); };
    while (true) {
      const next = returning.advance();
      if (next.kind === 'frame') { yield; continue; }
      if (next.kind !== 'done') throw new Error('trade field return lost its completion result');
      advanceActiveScript();
      return;
    }
  }
}

function beginTradeAction(action: TradeAction): void {
  if (tradeFrames || tradeLoading) throw new Error('trade display already active');
  state = 'trade';
  if (action.type === 'restoreTradePartyScreen') {
    tradeFrames = runPartyTradeRestore(action);
    tickTrade();
    return;
  }
  if (action.type === 'restoreFieldPartyScreen') {
    tradeFrames = runPartyFieldRestore(action);
    tickTrade();
    return;
  }
  tradeRender = () => { renderOverworldScene(player.getCameraX(), player.getCameraY()); textBox.render(); };
  const loading: { error?: unknown } = {};
  tradeLoading = loading;
  void loadLiveTradeMedia(action.species).then(media => {
    tradeFrames = runTradeMovie(action, media);
    tradeLoading = null;
  }, error => { loading.error = error; });
}

function tickTrade(): void {
  if (!tradeFrames) throw new Error('trade frame program missing');
  try {
    if (!tradeFrames.next().done) return;
  } catch (error) {
    tradeLoading = { error };
    throw error;
  }
  tradeFrames = null;
  state = 'script';
  updateScriptState(false, true);
}

/**
 * Map name → music track. Derived from data/maps/songs.asm.
 * Indoor maps inherit their parent town's music unless they have specific music.
 */
const MAP_MUSIC: Record<string, string> = {
  // Towns & cities
  PalletTown: 'pallettown',
  ViridianCity: 'cities1',
  PewterCity: 'cities1',
  CeruleanCity: 'cities2',
  // F1 checkpoint-03: Fuchsia and its in-scope buildings (data/maps/songs.asm).
  FuchsiaCity: 'cities2',
  FuchsiaGym: 'gym',
  FuchsiaMart: 'pokecenter',
  FuchsiaBillsGrandpasHouse: 'cities2',
  FuchsiaPokecenter: 'pokecenter',
  FuchsiaMeetingRoom: 'cities2',
  FuchsiaGoodRodHouse: 'cities2',
  WardensHouse: 'cities2',
  // H2 checkpoint-01: the island and both buildings (data/maps/songs.asm).
  CinnabarIsland: 'cinnabar',
  CinnabarGym: 'gym',
  CinnabarPokecenter: 'pokecenter',
  CinnabarMart: 'pokecenter',
  CinnabarLab: 'cinnabar',
  CinnabarLabTradeRoom: 'cinnabar',
  CinnabarLabMetronomeRoom: 'cinnabar',
  CinnabarLabFossilRoom: 'cinnabar',
  // H2 checkpoint-03a: the four Mansion floors (data/maps/songs.asm).
  PokemonMansion1F: 'cinnabarmansion',
  PokemonMansion2F: 'cinnabarmansion',
  PokemonMansion3F: 'cinnabarmansion',
  PokemonMansionB1F: 'cinnabarmansion',
  // G1 checkpoint-01: Saffron City and its four ordinary buildings (data/maps/songs.asm).
  SaffronCity: 'cities1',
  SaffronPokecenter: 'pokecenter',
  SaffronMart: 'pokecenter',
  SaffronPidgeyHouse: 'cities1',
  MrPsychicsHouse: 'cities1',
  CopycatsHouse1F: 'cities1',
  CopycatsHouse2F: 'cities1',
  FightingDojo: 'cities1',
  SaffronGym: 'gym',
  SilphCo1F: 'silphco',
  SilphCo2F: 'silphco',
  SilphCo3F: 'silphco',
  SilphCo4F: 'silphco',
  SilphCo5F: 'silphco',
  SilphCo6F: 'silphco',
  SilphCo7F: 'silphco',
  SilphCo8F: 'silphco',
  SilphCo9F: 'silphco',
  SilphCo10F: 'silphco',
  SilphCo11F: 'silphco',
  SilphCoElevator: 'silphco',
  SafariZoneGate: 'cities2',
  SafariZoneCenter: 'safarizone',
  SafariZoneEast: 'safarizone',
  SafariZoneNorth: 'safarizone',
  SafariZoneWest: 'safarizone',
  SafariZoneCenterRestHouse: 'safarizone',
  SafariZoneSecretHouse: 'safarizone',
  SafariZoneWestRestHouse: 'safarizone',
  SafariZoneEastRestHouse: 'safarizone',
  SafariZoneNorthRestHouse: 'safarizone',
  CeladonCity: 'celadon',
  GameCorner: 'gamecorner',
  RocketHideoutB1F: 'dungeon1',
  RocketHideoutB2F: 'dungeon1',
  RocketHideoutB3F: 'dungeon1',
  RocketHideoutB4F: 'dungeon1',
  RocketHideoutElevator: 'dungeon1',
  GameCornerPrizeRoom: 'celadon',
  CeladonMansion1F: 'celadon',
  CeladonMansion2F: 'celadon',
  CeladonMansion3F: 'celadon',
  CeladonMansionRoof: 'celadon',
  CeladonMansionRoofHouse: 'celadon',
  CeladonMart1F: 'pokecenter',
  CeladonMart2F: 'pokecenter',
  CeladonMart3F: 'pokecenter',
  CeladonMart4F: 'pokecenter',
  CeladonMart5F: 'pokecenter',
  CeladonMartRoof: 'pokecenter',
  CeladonMartElevator: 'pokecenter',
  LavenderTown: 'lavender',
  LavenderPokecenter: 'pokecenter',
  LavenderMart: 'pokecenter',
  MrFujisHouse: 'lavender',
  LavenderCuboneHouse: 'lavender',
  NameRatersHouse: 'cities2',
  PokemonTower1F: 'pokemontower',
  PokemonTower2F: 'pokemontower',
  PokemonTower3F: 'pokemontower',
  PokemonTower4F: 'pokemontower',
  PokemonTower5F: 'pokemontower',
  PokemonTower6F: 'pokemontower',
  PokemonTower7F: 'pokemontower',
  // Routes
  Route1: 'routes1',
  Route22: 'routes3',
  Route22Gate: 'dungeon2',
  Route23: 'indigoplateau',
  IndigoPlateau: 'indigoplateau',
  // I2 checkpoint-01 (data/maps/songs.asm).
  IndigoPlateauLobby: 'indigoplateau',
  LoreleisRoom: 'gym',
  BrunosRoom: 'dungeon1',
  AgathasRoom: 'pokemontower',
  // I2 checkpoint-02 (data/maps/songs.asm:116,123): both rooms play the Indigo Plateau song.
  LancesRoom: 'indigoplateau',
  ChampionsRoom: 'indigoplateau',
  // I1 checkpoint-04a: the three Victory Road floors (data/maps/songs.asm, dungeon3).
  VictoryRoad1F: 'dungeon3',
  VictoryRoad2F: 'dungeon3',
  VictoryRoad3F: 'dungeon3',
  Route3: 'routes3',
  Route4: 'routes3',
  Route9: 'routes3',
  Route10: 'routes3',
  Route16: 'routes3',
  Route17: 'routes3',
  Route18: 'routes3',
  Route11: 'routes4',
  Route12: 'routes4',
  Route13: 'routes4',
  Route14: 'routes4',
  Route15: 'routes4',
  Route12SuperRodHouse: 'celadon',
  // data/maps/songs.asm: both Route 16 Gate floors use MUSIC_CITIES1.
  Route16Gate1F: 'cities1',
  Route16Gate2F: 'cities1',
  Route16FlyHouse: 'celadon',
  Route18Gate1F: 'cities1',
  Route18Gate2F: 'cities1',
  Route12Gate1F: 'cities1',
  Route12Gate2F: 'cities1',
  Route15Gate1F: 'cities1',
  Route15Gate2F: 'cities1',
  Route11Gate1F: 'vermilion',
  Route11Gate2F: 'vermilion',
  // Note 249 (data/maps/songs.asm:35): Route 21, the strip Pallet's south edge shows, is MUSIC_ROUTES3.
  Route21: 'routes3',
  // H1 checkpoint-01: the sea routes and the Summer Beach House use MUSIC_ROUTES3.
  Route19: 'routes3',
  Route20: 'routes3',
  SummerBeachHouse: 'routes3',
  // H1 checkpoint-02a (data/maps/songs.asm:162-165, 195): the five Seafoam Islands floors use MUSIC_DUNGEON2.
  SeafoamIslands1F: 'dungeon2',
  SeafoamIslandsB1F: 'dungeon2',
  SeafoamIslandsB2F: 'dungeon2',
  SeafoamIslandsB3F: 'dungeon2',
  SeafoamIslandsB4F: 'dungeon2',
  // C1 checkpoint-01 (data/maps/songs.asm:19,73,74): Route 5 and its gate and Underground Path
  Route5: 'routes3',
  Daycare: 'cities1',
  Route5Gate: 'cities1',
  UndergroundPathRoute5: 'cities1',
  // C1 checkpoint-02 (data/maps/songs.asm:20,76,77,122): Route 6 and its gate, the Underground Path and the tunnel
  Route6: 'routes3',
  Route6Gate: 'cities1',
  UndergroundPathRoute6: 'cities1',
  UndergroundPathNorthSouth: 'routes1',
  // D3 checkpoint-01 (data/maps/songs.asm): Routes 7–8 and the gates, entrance buildings and west–east tunnel.
  Route7: 'routes3',
  Route8: 'routes3',
  Route7Gate: 'cities1',
  Route8Gate: 'cities1',
  UndergroundPathRoute7: 'cities1',
  UndergroundPathRoute8: 'cities1',
  UndergroundPathWestEast: 'routes1',
  Route24: 'routes2',
  Route25: 'routes2',
  MtMoon1F: 'dungeon3',
  MtMoonB1F: 'dungeon3',
  MtMoonB2F: 'dungeon3',
  RockTunnel1F: 'dungeon3',
  RockTunnelB1F: 'dungeon3',
  // Indoor — Pallet
  RedsHouse1F: 'pallettown',
  RedsHouse2F: 'pallettown',
  BluesHouse: 'pallettown',
  OaksLab: 'oakslab',
  // Indoor — Viridian
  ViridianPokecenter: 'pokecenter',
  ViridianMart: 'pokecenter',
  ViridianSchoolHouse: 'cities1',
  ViridianNicknameHouse: 'cities1',
  ViridianGym: 'gym',
  // Route 2 + Viridian Forest
  Route2: 'routes1',
  Route2Gate: 'cities1',
  Route2TradeHouse: 'cities1',
  BillsHouse: 'cities2',
  DiglettsCaveRoute2: 'dungeon2',
  DiglettsCave: 'dungeon2',
  DiglettsCaveRoute11: 'dungeon2',
  ViridianForest: 'dungeon2',
  ViridianForestSouthGate: 'cities1',
  ViridianForestNorthGate: 'cities1',
  // Pewter (data/maps/songs.asm)
  PewterNidoranHouse: 'cities1',
  PewterMart: 'pokecenter',
  PewterSpeechHouse: 'cities1',
  PewterPokecenter: 'pokecenter',
  MtMoonPokecenter: 'pokecenter',
  RockTunnelPokecenter: 'pokecenter',
  CeruleanPokecenter: 'pokecenter',
  CeladonPokecenter: 'pokecenter',
  CeladonDiner: 'celadon',
  CeladonChiefHouse: 'celadon',
  CeladonHotel: 'celadon',
  CeruleanMart: 'pokecenter',
  VermilionCity: 'vermilion',
  VermilionDock: 'ssanne',
  SSAnne1F: 'ssanne',
  SSAnne1FRooms: 'ssanne',
  SSAnne2F: 'ssanne',
  SSAnne2FRooms: 'ssanne',
  SSAnneCaptainsRoom: 'ssanne',
  SSAnne3F: 'ssanne',
  SSAnneBow: 'ssanne',
  SSAnneB1F: 'ssanne',
  SSAnneB1FRooms: 'ssanne',
  SSAnneKitchen: 'ssanne',
  VermilionPokecenter: 'pokecenter',
  VermilionMart: 'pokecenter',
  PokemonFanClub: 'vermilion',
  // C1 checkpoint-04: the Pidgey house and the trade house use MUSIC_VERMILION; the Old Rod house MUSIC_CITIES2 (songs.asm).
  VermilionPidgeyHouse: 'vermilion',
  VermilionOldRodHouse: 'cities2',
  VermilionTradeHouse: 'vermilion',
  CeruleanTrashedHouse: 'cities2',
  CeruleanBadgeHouse: 'cities1',
  CeruleanMelaniesHouse: 'cities2',
  CeruleanGym: 'gym',
  BikeShop: 'cities2',
  // V3 (data/maps/songs.asm:55-57)
  Museum1F: 'cities1',
  Museum2F: 'cities1',
  PewterGym: 'gym',
  VermilionGym: 'gym',
  CeladonGym: 'gym',
};

/** Get the music track for a map, or null if unknown. */
export function getMapMusic(mapName: string): string | null {
  return MAP_MUSIC[mapName] ?? null;
}

/** PlayDefaultMusic's bike override, except on CheckForNoBikingMusicMap destinations. */
function getDefaultMapMusic(mapName: string): string | null {
  if (getWalkBikeSurfState() === 2) return 'surfing';
  return isBikeRiding() && !isNoBikingMusicMap(mapName) ? 'bikeriding' : getMapMusic(mapName);
}

function playDefaultMapMusic(mapName: string): void {
  const track = getDefaultMapMusic(mapName);
  if (track) playDefaultMusic(track);
}

/** IsSurfingAllowed, before ItemUseSurfboard examines the tile. */
function surfRefusal(): 'CyclingIsFunText' | 'CurrentTooFastText' | null {
  if (isAlwaysOnBike()) return 'CyclingIsFunText';
  if (currentMapName === 'SeafoamIslandsB4F' && player.mapStepX === 7 && player.mapStepY === 11
    && !(hasFlag('EVENT_SEAFOAM4_BOULDER1_DOWN_HOLE') && hasFlag('EVENT_SEAFOAM4_BOULDER2_DOWN_HOLE')))
    return 'CurrentTooFastText';
  return null;
}

/** ItemUseSurfboard; the caller already checked the badge and IsSurfingAllowed. */
function useSurf(starter: boolean): 'get-on' | 'get-off' | 'no-place' | 'failed' {
  player.surfPikachuInParty = playerParty.some(mon => mon.species.id === 25 && mon.moves.some(move => move.id === 'SURF'));
  player.surfPlayerState = starter ? 2 : 1;
  const facing = player.getFacingTile();
  const standing = gameMap.getTileAt(player.tileX, player.tileY + 1);
  const ahead = gameMap.getTileAt(facing.tx, facing.ty + 1);
  const pair = waterTilePairCollision(gameMap.mapData?.tileset, standing, ahead);
  const noConnection = (facing.tx < 0 && !gameMap.getConnection('west'))
    || (facing.tx >= gameMap.widthTiles && !gameMap.getConnection('east'))
    || (facing.ty < 0 && !gameMap.getConnection('north'))
    || (facing.ty >= gameMap.heightTiles && !gameMap.getConnection('south'));
  if (getWalkBikeSurfState() !== 2) {
    if (noConnection || pair || !isNextTileShoreOrWater(gameMap.mapData?.tileset ?? '', ahead)) {
      player.surfPlayerState = 0;
      return 'failed';
    }
    ow.surfStep = player.direction;
    setWalkBikeSurfState(2);
    pikachuFollower.visible = false;
    return 'get-on';
  }
  if (noConnection || pair || spriteInFront(spriteTable(player, npcs, pikachuFollower), player.direction)
    || !gameMap.isWalkable(facing.tx, facing.ty)) return 'no-place';
  ow.surfStep = player.direction;
  ow.pikachuDeferredSpawn = true;
  pikachuFollower.surfDismountPending = true;
  setWalkBikeSurfState(0);
  setJoyIgnore('all');
  return 'get-off';
}

/** PlayDefaultMusicFadeOutCurrent for the map: the cartridge's own same-song / bank rules decide
 *  whether anything happens (wLastMusicSoundID lives in the audio request state). */
function playMapMusic(mapName: string, afterBattle = false): void {
  const track = getDefaultMapMusic(mapName);
  if (track) playDefaultMusicFadeOutCurrent(track, afterBattle);
}

/** DECISIONS #68: the warp's request waits until the door sound has finished, as on the cartridge, where the
 *  loader runs after the sound has ended. Any later music request (battle, blackout, another load) supersedes it. */
let pendingWarpMusic: string | null = null;
function cancelPendingMapMusic(): void { pendingWarpMusic = null; }
function tickPendingMapMusic(): void {
  if (pendingWarpMusic === null || !isSoundFinished()) return;
  const map = pendingWarpMusic;
  pendingWarpMusic = null;
  loadMapMusic(map);
}

/** LoadMapData's music: UpdateMusic6Times, then the fade request; both skipped by BIT_NO_MAP_MUSIC. */
function loadMapMusic(mapName: string, afterBattle = false): void {
  if (isNoMapMusic()) return;
  updateMusic6Times();
  playMapMusic(mapName, afterBattle);
}

/** Transition to a new map via warp (entering/exiting buildings).
 *  forceStepDown: if true, always auto-step down from warp tile (for blackout). */
function warpToMap(
  destMapName: string, destWarpId: number, forceStepDown = false, stepPos?: { x: number; y: number }, sound: string | null = null,
): void {
  const sourceTileset = gameMap.mapData?.tileset ?? '';
  const sourceOutside = isOutsideMap(sourceTileset);
  const previousOffset = getMapPalOffset();
  const enteringTunnel = sourceOutside && destMapName === 'RockTunnel1F';
  if (enteringTunnel) setMapPalOffset(6);
  const instantDarkWarp = previousOffset === 6 && !enteringTunnel;
  const instantPicture = instantDarkWarp ? captureNative(() => {
    clear();
    renderOverworldScene(player.getCameraX(), player.getCameraY());
  }) : null;
  state = 'transition';
  fadeDir = null;
  fadeAlpha = 0;
  fadeCallback = null;
  const current: WarpTransition = {
    phase: instantDarkWarp ? 'instant-loading' : 'fade', frame: 0, capture: null, screen: null, pending: null,
    instantPicture, loadComplete: false, sound, soundAtFadeEnd: enteringTunnel && sound !== null,
    load: () => handleWarpLoad(destMapName, destWarpId, stepPos, forceStepDown, sourceTileset, previousOffset),
  };
  warpTransition = current;
  if (instantDarkWarp) {
    if (sound) void playSFX(sound);
    current.pending = current.load().then(() => {
      if (warpTransition !== current) return;
      if (state !== 'transition') {
        warpTransition = null;
        clearHalfSecondInputIgnore();
        return;
      }
      setHalfSecondInputIgnore(WARP_INPUT_FRAMES_AFTER_LOAD);
      current.loadComplete = true;
    });
  } else if (sound && !current.soundAtFadeEnd) {
    void playSFX(sound);
  }
}

/** HandleFlyWarpOrDungeonWarp after a successful Escape Rope closes START. */
function beginEscapeRope(hideDepartureSprites = false): void {
  clearAlwaysOnBike(); // HandleFlyWarpOrDungeonWarp clears BIT_ALWAYS_ON_BIKE before LeaveMapAnim.
  escapeRopeSavedOffset = getMapPalOffset();
  setMapPalOffset(0); // HandleFlyWarpOrDungeonWarp clears the selector without reloading registers.
  closeForEscapeRope = false;
  cancelPendingMapMusic();
  escapeRopeWarpPadTarget = null;
  escapeRopeTransitionCapture = null;
  escapeRopePending = null;
  const onWarpPad = gameMap.isWarpPad(player.tileX, player.tileY);
  // The bike stays on through LeaveMapAnim: StopBikeSurf runs after the spin (loadEscapeRopeDestination).
  updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower);
  if (escapeRopePreviousImageIndex === undefined) escapeRopePreviousImageIndex = player.imageIndexOverride;
  escapeRope = new EscapeRopeAnimation(player.direction, hideDepartureSprites, onWarpPad ? 'pad-item' : 'ordinary');
  if (onWarpPad) pikachuFollower.visible = false;
  escapeRopeLoading = false;
  state = 'escape_rope';
}

/** WarpFound2's pad branch starts LeaveMapAnim on the pass that steps onto the tile. */
function beginWarpPadDeparture(mapName: string, warpId: number): void {
  closeForEscapeRope = false;
  escapeRopeSavedOffset = getMapPalOffset();
  cancelPendingMapMusic();
  escapeRopeWarpPadTarget = { mapName, warpId, sourceTileset: gameMap.mapData?.tileset ?? '' };
  escapeRopeTransitionCapture = null;
  escapeRopePending = null;
  if (escapeRopePreviousImageIndex === undefined) escapeRopePreviousImageIndex = player.imageIndexOverride;
  pikachuFollower.visible = false;
  escapeRope = new EscapeRopeAnimation(player.direction, false, 'warp-pad');
  escapeRopeLoading = false;
  fadeAlpha = 0;
  state = 'escape_rope';
  tickEscapeRope(); // The first rise and TELEPORT_EXIT_1 are part of the pad step's tick.
}

/** HandleFlyWarpOrDungeonWarp for a hole, started by the pass that finds the player on it (IsPlayerOnDungeonWarp). A
 *  map-script action ends the pass before its joypad read (home/overworld.asm:1579-1587), so the read belongs here,
 *  before the fall. Pikachu stays up: _LeaveMapAnim asks for it to be hidden, but LeaveMapThroughHoleAnim sets
 *  wUpdateSpritesEnabled to $ff, so its picture is not taken down before the fade. */
function beginDungeonWarp(destMap: string, which: number): void {
  readOverworldJoypad(surfInputMasked());
  clearAlwaysOnBike(); // HandleFlyWarpOrDungeonWarp clears BIT_ALWAYS_ON_BIKE before LeaveMapAnim.
  escapeRopeSavedOffset = getMapPalOffset();
  setMapPalOffset(0);
  cancelPendingMapMusic();
  escapeRopeWarpPadTarget = null;
  escapeRopeTransitionCapture = null;
  escapeRopePending = null;
  dungeonWarpTarget = { destMap, which, ...dungeonWarpSquare(destMap, which) };
  updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower); // UpdateSprites, then Delay3
  if (escapeRopePreviousImageIndex === undefined) escapeRopePreviousImageIndex = player.imageIndexOverride;
  escapeRope = new EscapeRopeAnimation(player.direction, false, 'hole');
  escapeRopeLoading = false;
  state = 'escape_rope';
  tickEscapeRope(); // this pass's frame is the first of the three Delay3 frames (P in notes/414 §14.3)
}

/** A lost battle on a hole (H2 checkpoint-03b). AllPokemonFainted's RunMapScript set BIT_DUNGEON_WARP and the hole's
 *  destination, so LoadSpecialWarpData (PrepareForSpecialWarp in HandleBlackOut) takes the hole's floor, not the last
 *  Pokécenter. The blackout has already faded, halved the money, healed the party and asked for the song. From the entry's
 *  last tick this is beginDungeonWarp without its joypad read, its UpdateSprites and its white. The load starts on this
 *  tick, as the ordinary blackout's does. */
function beginBlackoutHoleFall(hole: DungeonWarpAction): void {
  blackout = null;
  clearAlwaysOnBike(); // ResetStatusAndHalveMoneyOnBlackout has done it already
  escapeRopeSavedOffset = 0;
  setMapPalOffset(0);
  cancelPendingMapMusic();
  escapeRopeWarpPadTarget = null;
  escapeRopeTransitionCapture = null;
  escapeRopePending = null;
  dungeonWarpTarget = { destMap: hole.destMap, which: hole.which, ...dungeonWarpSquare(hole.destMap, hole.which) };
  if (escapeRopePreviousImageIndex === undefined) escapeRopePreviousImageIndex = player.imageIndexOverride;
  escapeRope = new EscapeRopeAnimation(player.direction, false, 'hole-blackout');
  escapeRopeLoading = false;
  state = 'escape_rope';
  tickEscapeRope();
}

/** ChooseFlyDestination's successful A path, after its field-move return. */
function beginFlyDeparture(): void {
  if (!flyDestinationMap) {
    state = 'overworld';
    loadMapPalette();
    return;
  }
  clearAlwaysOnBike(); // HandleFlyWarpOrDungeonWarp clears BIT_ALWAYS_ON_BIKE, not the riding state.
  flySavedMapPalOffset = getMapPalOffset();
  setMapPalOffset(0);
  cancelPendingMapMusic();
  pikachuFollower.visible = false; // EnableHidePikachuWhileLeavingMap.
  updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower);
  flyAnimation = new FlyAnimation(player.direction);
  flyLoading = false;
  state = 'fly_animation';
}

/** LoadSpecialWarpData for the selected FLY square. StopBikeSurf happens after LeaveMapAnim. */
async function loadFlyDestination(): Promise<void> {
  const destination = flyDestinationMap;
  if (!destination) throw new Error('FLY destination is missing');
  const stepPos = flyWarpSquare(destination);
  if (!stepPos) throw new Error(`FLY destination ${destination} has no FlyWarpData square`);
  flyLoading = true;
  setWalkBikeSurfState(0); // StopBikeSurf, after the departure bird has left the screen.
  try {
    setSpritesUpdateEnabled(true);
    const result = await performWarpLoad(
      destination, 0, gameMap, player, pikachuFollower, playerParty, defeatedTrainers, stepPos,
    );
    if (!result) throw new Error('FLY destination map could not be loaded');
    flyBirdSheet = await loadSprite('/gfx/sprites/bird.png'); // LoadBirdSpriteGraphics uses the destination map palette.
    currentMapName = destination;
    setStrengthActive(false); // HandleFlyWarpOrDungeonWarp enters through EnterMap.
    checkForcedBikeOrSurfOnMapEntry();
    loadMapPalette();
    setSpritesUpdateEnabled(true);
    ow.destinationWarpId = 0xff; // LoadSpecialWarpData.
    npcs = result.npcs;
    Object.assign(ow, enterMapCounters(ow));
    ow.justWarped = false;
    ow.doorExitStep = false;
    ow.standingOnWarp = false;
    ow.curMapLoaded1 = true;
    ow.curMapLoaded2 = true;
    setNoNpcFacePlayer(false);
    ow.pikachuDeferredSpawn = false;
    player.showFacing('down'); // SpecialEnterMap's ResetPlayerSpriteData.
    pikachuFollower.visible = false; // EnterMapAnim re-enables Pikachu after the landing.
    flyAnimation?.loaded();
    flyLoading = false;
  } catch (error) {
    console.error('FLY warp failed', error);
    if (flyAnimation) player.direction = flyAnimation.direction;
    flyAnimation = null;
    flyLoading = false;
    fadeAlpha = 0;
    restoreMapPalOffset(flySavedMapPalOffset);
    loadMapPalette();
    pikachuFollower.visible = shouldPikachuFollow(playerParty);
    flyDestinationMap = null;
    state = 'overworld';
    loadMapMusic(currentMapName);
  }
}

/** Successful DIG and TELEPORT set their fly/escape flags after the move text. */
function prepareFieldWarpMove(move: 'DIG' | 'TELEPORT'): void {
  pikachuFollower.visible = false; // EnableHidePikachuWhileLeavingMap
  if (move === 'DIG') escapeRopeItemUse();
  else fieldWarpMoveUse(); // TELEPORT clears BIT_NO_BATTLES but has no Safari reset.
  clearAlwaysOnBike(); // HandleFlyWarpOrDungeonWarp clears bit 5 for DIG and TELEPORT.
}

/** StartMenu_Pokemon's successful field move leaves through .goBackToMap, then CloseTextDisplay. */
function beginFieldMoveReturn(move: 'DIG' | 'TELEPORT' | 'FLASH' | 'STRENGTH' | 'SURF' | 'FLY', prepared = false): void {
  const warp = move === 'DIG' || move === 'TELEPORT' || move === 'FLY';
  if ((move === 'DIG' || move === 'TELEPORT') && !prepared) prepareFieldWarpMove(move);
  const n = currentMapCloseFrames(currentMapName, { x: player.mapStepX, y: player.mapStepY });
  const closeFrames = Math.max(1, n - (warp ? 4 : 0)); // BIT_FLY_WARP skips LoadPlayerSpriteGraphics.
  fieldMoveReturnMove = move;
  fieldMoveReturn = new FieldMoveReturn(closeFrames, gameMap,
    () => { player.syncBikeSprite(); updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower); });
  state = 'field_move_return';
}

player.onSurfWalkOff = () => {
  ow.surfWalkOffPending = true;
  pikachuFollower.surfDismountPending = true;
};

function restoreEscapeRopePlayerImage(): void {
  if (escapeRopePreviousImageIndex !== undefined) player.imageIndexOverride = escapeRopePreviousImageIndex;
  escapeRopePreviousImageIndex = undefined;
}

/** ItemUseBicycle's reload, default-music selection and temporary GotOn text state. */
function beginBicycleUse(action: 'get-on' | 'get-off'): void {
  loadCurrentMapViewOverMenus(); // ItemUseBicycle's ItemUseReloadOverworldData
  updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower);
  if (action === 'get-on') {
    setWalkBikeSurfState(1);
    playDefaultMapMusic(currentMapName);
    // GotOnBicycleText closes while walking so the first sprite reload is Red, as in the ASM.
    setWalkBikeSurfState(0);
    player.syncBikeSprite();
    return;
  }
  // The bike sheet stays up through GotOffBicycleText; its CloseTextDisplay reloads Red (text_script.asm:130).
  setWalkBikeSurfState(0);
  pikachuFollower.visible = shouldPikachuFollow(playerParty);
  if (pikachuFollower.visible) pikachuFollower.spawnAtState(player.x, player.y, player.direction, 0);
  playDefaultMapMusic(currentMapName);
}

/** After PrintText. Get-off: the text close's LoadPlayerSpriteGraphics draws Red. Get-on: that close also drew Red
 *  (state 0); state 1 returns afterwards, and the bike sheet first appears at CloseStartMenu's reload. */
function completeBicycleUseText(action: 'get-on' | 'get-off'): void {
  setWalkBikeSurfState(action === 'get-on' ? 1 : 0);
  if (action === 'get-off') player.syncBikeSprite();
}

/** LoadSpecialWarpData: BIT_ESCAPE_WARP chooses the last blackout town's FlyWarpData row. */
async function loadEscapeRopeDestination(): Promise<void> {
  escapeRopeLoading = true;
  // HandleFlyWarpOrDungeonWarp: LeaveMapAnim, then StopBikeSurf stores 0 (home/overworld.asm:772-791). No sprite
  // reload here; the destination's LoadPlayerSpriteGraphics (performWarpLoad) draws the walking sheet.
  setWalkBikeSurfState(0);
  try {
    const destination = escapeRopeDestination(lastBlackoutWarp);
    if (!destination) throw new Error('Escape Rope destination warp is missing');
    setSpritesUpdateEnabled(true);
    const result = await performWarpLoad(
      destination.destMap, lastBlackoutWarp.destWarpId,
      gameMap, player, pikachuFollower, playerParty, defeatedTrainers,
      destination.stepPos,
    );
    if (!result) throw new Error('Escape Rope destination map could not be loaded');
    currentMapName = destination.destMap;
    setStrengthActive(false); // HandleFlyWarpOrDungeonWarp enters through EnterMap.
    checkForcedBikeOrSurfOnMapEntry();
    loadMapPalette();
    setSpritesUpdateEnabled(true);
    ow.destinationWarpId = 0xff; // LoadSpecialWarpData
    npcs = result.npcs;
    Object.assign(ow, enterMapCounters(ow));
    ow.justWarped = false;
    ow.doorExitStep = false;
    ow.standingOnWarp = false;
    ow.curMapLoaded1 = true; // EnterMap: Vermilion's first Lock Trash Can roll.
    ow.curMapLoaded2 = true; // EnterMap's map callbacks.
    setNoNpcFacePlayer(false); // EnterMap clears BIT_NO_NPC_FACE_PLAYER.
    ow.pikachuDeferredSpawn = false;
    player.showFacing('down'); // SpecialEnterMap -> ResetPlayerSpriteData before EnterMapAnim.
    pikachuFollower.visible = false; // EnterMapAnim re-enables it after the spin
    escapeRope?.loaded(gameMap.isWarpPad(player.tileX, player.tileY));
    escapeRopeLoading = false;
  } catch (error) {
    console.error('Escape Rope warp failed', error);
    if (escapeRope) player.direction = escapeRope.departureDirection;
    restoreEscapeRopePlayerImage();
    escapeRope = null;
    escapeRopeLoading = false;
    fadeAlpha = 0;
    restoreMapPalOffset(escapeRopeSavedOffset);
    loadMapPalette();
    pikachuFollower.visible = shouldPikachuFollow(playerParty);
    state = 'overworld';
    loadMapMusic(currentMapName);
  }
}

/** LoadSpecialWarpData for a hole, once the screen is white (HandleFlyWarpOrDungeonWarp, home/overworld.asm:761-791).
 *  StopBikeSurf runs first, on the map being left: a ride ends, and the song it asks for starts that map's music again.
 *  The load asks for no music (LoadMapData skips it for a dungeon warp) and checks no ride: both come at the landing. */
async function loadDungeonWarpDestination(): Promise<void> {
  escapeRopeLoading = true;
  const target = dungeonWarpTarget;
  if (!target) throw new Error('Dungeon warp destination is missing');
  if (getWalkBikeSurfState() !== 0) { // StopBikeSurf: any ride ends, and a dungeon warp plays the map's music
    setWalkBikeSurfState(0);
    playDefaultMapMusic(currentMapName);
  }
  try {
    setSpritesUpdateEnabled(true);
    const result = await performWarpLoad(
      target.destMap, 0xff, gameMap, player, pikachuFollower, playerParty, defeatedTrainers,
      { x: target.x, y: target.y },
    );
    if (!result) throw new Error('Dungeon warp destination map could not be loaded');
    currentMapName = target.destMap;
    setStrengthActive(false); // HandleFlyWarpOrDungeonWarp enters through EnterMap
    loadMapPalette();
    setSpritesUpdateEnabled(true);
    ow.destinationWarpId = 0xff; // LoadSpecialWarpData
    npcs = result.npcs;
    Object.assign(ow, enterMapCounters(ow));
    ow.justWarped = false;
    ow.doorExitStep = false;
    ow.standingOnWarp = false;
    ow.curMapLoaded1 = true;
    ow.curMapLoaded2 = true;
    setNoNpcFacePlayer(false);
    ow.pikachuDeferredSpawn = false;
    player.showFacing('down'); // ResetPlayerSpriteData, before EnterMapAnim
    pikachuFollower.visible = false; // the landing shows it again
    escapeRope?.loaded(false);
    escapeRopeLoading = false;
  } catch (error) {
    console.error('Dungeon warp failed', error);
    // No map changed, so the player is still on the hole: the next pass must not start the fall again until they step off.
    holdDungeonWarpUntilSteppedOff(currentMapName, player.mapStepX, player.mapStepY);
    if (escapeRope) player.direction = escapeRope.departureDirection;
    restoreEscapeRopePlayerImage();
    escapeRope = null;
    escapeRopeLoading = false;
    dungeonWarpTarget = null;
    fadeAlpha = 0;
    restoreMapPalOffset(escapeRopeSavedOffset);
    loadMapPalette();
    pikachuFollower.visible = shouldPikachuFollow(playerParty);
    setJoyIgnore('none'); // a lost battle's fall came through the blackout, which masked the pad (resetOnBlackout)
    state = 'overworld';
    loadMapMusic(currentMapName);
  }
}

/** Pad warp's EnterMap path: no SpecialEnterMap wait, input lock, or map-music request. */
async function loadWarpPadDestination(): Promise<void> {
  const target = escapeRopeWarpPadTarget;
  const animation = escapeRope;
  if (!target || !animation) return;
  escapeRopeLoading = true;
  player.direction = animation.departureDirection; // RestoreFacingDirectionAndYScreenPos before EnterMap.
  let loaded = false;
  try {
    loaded = await handleWarpLoad(target.mapName, target.warpId, undefined, false,
      target.sourceTileset, escapeRopeSavedOffset, false, true);
  } catch (error) {
    console.error('Warp pad load failed', error);
  }
  escapeRopeLoading = false;
  if (loaded) {
    pikachuFollower.visible = false; // performWarpLoad places Pikachu; EnterMapAnim keeps him hidden until landing.
    animation.loaded(gameMap.isWarpPad(player.tileX, player.tileY));
    return;
  }
  // The destination isn't extracted yet: hand everything back on the pad.
  player.direction = animation.departureDirection;
  restoreEscapeRopePlayerImage();
  escapeRope = null;
  escapeRopeWarpPadTarget = null;
  escapeRopeTransitionCapture = null;
  fadeAlpha = 0;
  restoreMapPalOffset(escapeRopeSavedOffset);
  loadMapPalette();
  pikachuFollower.visible = shouldPikachuFollow(playerParty);
  setJoyIgnore('none');
  state = 'overworld';
}

/** FadePal4 → FadePal1, home/fade.asm:49-74; each triple is held for eight frames. */
const BLACKOUT_FADE = FADE_TO_BLACK; // overworld/gb_fade.ts, shared with the script's GBFadeOutToBlack (B1 06b)
let blackout: {
  phase: 'fade' | 'audio' | 'entry' | 'loading' | 'dark'; frame: number; battle: boolean;
  capture: TransitionCapture | null; screen: TransitionScreen | null; pending: Promise<void> | null;
  /** A lost battle on a hole (H2 checkpoint-03b): the fall replaces the load at the end of the entry. */
  hole: DungeonWarpAction | null;
} | null = null;

const WARP_IGNORE_INPUT_FRAMES = 30;
const MAP_LOAD_PALETTE_SERVICE_FRAMES = 3;
const PLAYER_GRAPHICS_COPY_FRAMES = 4;
const WARP_DARK_TICKS = 2;
const WARP_INPUT_FRAMES_AFTER_LOAD = WARP_IGNORE_INPUT_FRAMES - MAP_LOAD_PALETTE_SERVICE_FRAMES - PLAYER_GRAPHICS_COPY_FRAMES;
interface WarpTransition {
  phase: 'fade' | 'loading' | 'dark' | 'instant-loading' | 'instant-landed';
  frame: number;
  capture: TransitionCapture | null;
  screen: TransitionScreen | null;
  pending: Promise<void> | null;
  instantPicture: HTMLCanvasElement | null;
  loadComplete: boolean;
  sound: string | null;
  soundAtFadeEnd: boolean;
  load(): Promise<boolean>;
}
let warpTransition: WarpTransition | null = null;
// Simulated pushPlayer streams continue after door step-out, but a non-door warp cancels the remainder.
let resumePushPlayerAfterWarp = false;
let resumePushPlayerAfterDoorExit = false;

/** Blackout uses the destination town's FlyWarpData position (not a door warp), unless the lost battle's map script left a
 *  hole: then the blackout's entry ends in that hole's fall (H2 checkpoint-03b, beginBlackoutHoleFall). */
function handleBlackoutWarp(battle = false, hole: DungeonWarpAction | null = null): void {
  state = 'transition'; fadeDir = null; fadeAlpha = 0;
  blackout = { phase: 'fade', frame: 0, battle, capture: null, screen: null, pending: null, hole };
}

async function blackoutAfterFade(): Promise<void> {
  // HandleBlackOut: StopMusic(8) waits out its fade, StopAllSounds, then the first
  // PlayDefaultMusicFadeOutCurrent still reads the departed map's song (note 63 §10.5)
  fadeOutAndStopMusic(8);
  while (isAudioFadingOut()) await new Promise(resolve => setTimeout(resolve, 16));
  if (!blackout) return;
  stopAllSounds();
  resetOnBlackout();
  playMapMusic(currentMapName);
  blackout.phase = 'entry';
  blackout.frame = 0; // SpecialEnterMap's DelayFrames(20)
}

async function blackoutEnterMap(): Promise<void> {
  const destination = escapeRopeDestination(lastBlackoutWarp);
  if (!destination) throw new Error(`No blackout FlyWarpData for ${lastBlackoutWarp.destMap}`);
  const { destMap, stepPos } = destination;
  setSpritesUpdateEnabled(true);
  const result = await performWarpLoad(
    destMap, 0,
    gameMap, player, pikachuFollower, playerParty, defeatedTrainers, stepPos,
  );
  if (!result) {
    blackout = null;
    setJoyIgnore('none');
    state = "overworld";
    return;
  }
  currentMapName = destMap;
  setStrengthActive(false); // SpecialEnterMap clears STRENGTH after a blackout.
  checkForcedBikeOrSurfOnMapEntry();
  setSpritesUpdateEnabled(true);
  ow.destinationWarpId = 0xff; // LoadSpecialWarpData
  npcs = result.npcs;
  Object.assign(ow, enterMapCounters(ow));
  ow.curMapLoaded1 = true; // EnterMap: Vermilion's first Lock Trash Can roll.
  ow.curMapLoaded2 = true; // EnterMap's map callbacks.
  setNoNpcFacePlayer(false); // EnterMap clears BIT_NO_NPC_FACE_PLAYER.

  // SpecialEnterMap's ResetPlayerSpriteData faces the player down, then EnterMap's UpdateSprites (home/overworld.asm:36)
  // turns them the way last pressed: HandleBlackOut never clears wPlayerMovingDirection (O-61).
  player.faceAfterSpecialWarp();

  // The special position is below the door and is not itself a warp tile.
  ow.justWarped = false;
  ow.doorExitStep = false;
  ow.standingOnWarp = false;

  // HandleBlackOut clears BIT_BATTLE_OVER_OR_BLACKOUT before LoadMapData, so
  // SchedulePikachuSpawnForAfterText enables following even after a disabled state.
  enablePikachuFollowing();
  pikachuFollower.visible = followerCanDraw();
  if (pikachuFollower.visible) pikachuFollower.spawnAtState(player.x, player.y, player.direction, 0);
  ow.pikachuDeferredSpawn = false;

  loadMapMusic(currentMapName);
  setJoyIgnore('none'); // EnterMap clears wJoyIgnore after UpdateSprites.
  if (!blackout) return;
  blackout.phase = 'dark';
  // Loading resolves between ticks: the next two serviced ticks are the two
  // OverworldLoop DelayFrames, and each must still render the dark palette.
  blackout.frame = -1;
}

function tickBlackout(): boolean {
  const current = blackout;
  if (!current) return false;
  textBgTransfer.tick(); // DelayFrames and StopMusic's wait continue to service VBlank.
  if (current.phase === 'fade' && ++current.frame === GB_FADE_FRAMES) {
    current.phase = 'audio';
    current.pending = blackoutAfterFade();
  } else if (current.phase === 'entry' && ++current.frame === 20) {
    if (current.hole) { beginBlackoutHoleFall(current.hole); return false; }
    current.phase = 'loading';
    current.pending = blackoutEnterMap();
  } else if (current.phase === 'dark' && ++current.frame === WARP_DARK_TICKS) {
    blackout = null;
    state = 'overworld';
    checkMapEntryScripts();
    if (state === 'overworld') {
      // The two OverworldLoop delays just elapsed. Resume their pass now, then
      // leave the clock at the start of the next two-frame pair.
      passClock.reset();
      prevTickInPassState = true;
      return runOverworldFrame(true);
    }
  }
  return false;
}

function tickWarpTransition(): boolean {
  const current = warpTransition;
  if (!current) return false;
  textBgTransfer.tick(); // FadePal DelayFrames continue to service VBlank.
  if (current.phase === 'instant-loading') {
    if (current.loadComplete) {
      current.phase = 'instant-landed';
      current.frame = 1; // tick 1 is the first scanout of the newly loaded map
    }
    return false;
  }
  if (current.phase === 'instant-landed' && ++current.frame === WARP_DARK_TICKS) {
    warpTransition = null;
    state = 'overworld';
    checkMapEntryScripts();
    if (resumePushPlayerAfterWarp) {
      resumePushPlayerAfterWarp = false;
      if (state === 'overworld') {
        if (ow.doorExitStep) resumePushPlayerAfterDoorExit = true;
        else {
          resumePushPlayerAfterDoorExit = false;
          cancelRemainingPushPlayerCommandsAfterWarp();
          state = 'script';
        }
      }
    }
    if (state === 'overworld') {
      passClock.reset();
      prevTickInPassState = true;
      return runOverworldFrame(true);
    }
    return false;
  }
  if (current.phase === 'fade' && ++current.frame === GB_FADE_FRAMES) {
    if (current.soundAtFadeEnd && current.sound) void playSFX(current.sound);
    current.phase = 'loading';
    current.pending = current.load().then(() => {
      if (warpTransition !== current) return;
      // LoadMapData services three frames after its palette command, then each
      // 12-tile player graphics copy services two more (note 287 §11.4, #73).
      // The port leaves those load frames to J2 and carries the remaining count.
      if (state !== 'transition') {
        warpTransition = null;
        clearHalfSecondInputIgnore();
        return; // UnknownMap_*: no lock, no entry scripts or music request.
      }
      setHalfSecondInputIgnore(WARP_INPUT_FRAMES_AFTER_LOAD);
      current.phase = 'dark';
      // Black has been on screen since the tick that started the load. The first DelayFrame ends on the next tick;
      // the second ends on the one after, which runs LoadGBPal and the first pass (note 287 §14).
      current.frame = 0;
    });
  } else if (current.phase === 'dark' && ++current.frame === WARP_DARK_TICKS) {
    warpTransition = null;
    state = 'overworld';
    checkMapEntryScripts();
    if (resumePushPlayerAfterWarp) {
      resumePushPlayerAfterWarp = false;
      if (state === 'overworld') {
        if (ow.doorExitStep) resumePushPlayerAfterDoorExit = true;
        else {
          resumePushPlayerAfterDoorExit = false;
          cancelRemainingPushPlayerCommandsAfterWarp();
          state = 'script';
        }
      }
    }
    if (state === 'overworld') {
      passClock.reset();
      prevTickInPassState = true;
      return runOverworldFrame(true);
    }
  }
  return false;
}

/** The scene a script's GB fade draws over, taken for the fade object it belongs to (a later fade takes its own). */
let scriptGbCapture: { owner: ScriptGbFade; capture: TransitionCapture; screen: TransitionScreen } | null = null;

/**
 * GBFadeOutToBlack / GBFadeInFromBlack (the script's `gbFade`): the scene as it was when the fade began, drawn with
 * the palette of the step it is on, the way the blackout draws its own fade. True while a fade runs.
 */
function renderScriptGbFade(): boolean {
  const fade = getScriptGbFade();
  if (!fade) {
    if ((isScriptGbFadeWhiteHeld() || isScriptGbFadeBlackHeld()) && scriptGbCapture) {
      const { capture, screen } = scriptGbCapture;
      const held = isScriptGbFadeBlackHeld() ? 0xff : 0x00;
      drawOverworldTransitionPalette(capture, screen, [held, held, held], false);
      return true;
    }
    scriptGbCapture = null;
    return false;
  }
  if (scriptGbCapture?.owner !== fade) {
    if (fade.palette === 'white' && fade.direction === 'in' && isScriptGbFadeWhiteHeld() && scriptGbCapture) {
      scriptGbCapture.owner = fade;
    } else {
      const capture = captureOverworldTransition();
      scriptGbCapture = { owner: fade, capture, screen: new TransitionScreen(capture.slots, getSpriteIndex()) };
    }
  }
  const { capture, screen } = scriptGbCapture;
  drawOverworldTransitionPalette(capture, screen, gbFadeTriple(fade.direction, fade.elapsed, fade.palette), false);
  return true;
}

function renderBlackout(): void {
  const current = blackout!;
  if (current.phase === 'dark') {
    drawTransitionBlack(getPaletteColors(getActivePalette()));
    return;
  }
  const index = current.phase === 'fade' ? Math.min(3, Math.floor(current.frame / GB_FADE_STEP_FRAMES)) : 3;
  const palette = BLACKOUT_FADE[index];
  if (current.battle) {
    const colour = getPaletteColors('PAL_BLACK')[palette[0] & 3];
    const ctx = getCtx(), scale = getScale();
    ctx.fillStyle = `rgb(${colour.join(',')})`;
    ctx.fillRect(0, 0, 160 * scale, 144 * scale);
    return;
  }
  if (!current.capture) {
    current.capture = captureOverworldTransition();
    current.screen = new TransitionScreen(current.capture.slots, getSpriteIndex());
  }
  drawOverworldTransitionPalette(current.capture, current.screen!, palette, false);
}

function renderWarpTransition(): void {
  const current = warpTransition;
  if (!current) return;
  if (current.phase === 'instant-loading') {
    if (current.instantPicture) getCtx().drawImage(current.instantPicture, 0, 0, 160 * getScale(), 144 * getScale());
    return;
  }
  if (current.phase === 'instant-landed') {
    clear();
    renderOverworldScene(player.getCameraX(), player.getCameraY());
    return;
  }
  if (current.phase !== 'fade') {
    drawTransitionBlack(current.capture?.palette ?? getPaletteColors(getActivePalette()));
    return;
  }
  if (!current.capture) {
    current.capture = captureOverworldTransition();
    current.screen = new TransitionScreen(current.capture.slots, getSpriteIndex());
  }
  const index = Math.min(FADE_TO_BLACK.length - 1, Math.floor(current.frame / GB_FADE_STEP_FRAMES));
  current.capture = drawOverworldTransitionPalette(current.capture, current.screen!, FADE_TO_BLACK[index], true);
}

/** Warp to a specific step position on a map (no warp ID needed). */
/** Load destination map and apply result to game state.
 *  forceStepDown: if true, always auto-step down from the warp tile and hide
 *  Pikachu until the step completes (used for blackout warps). */
async function handleWarpLoad(
  destMapName: string,
  destWarpId: number,
  stepPos?: { x: number; y: number },
  forceStepDown = false,
  sourceTileset?: string,
  previousOffset?: 0 | 6,
  requestMapMusic = true,
  deferEntryPostAnimation = false,
): Promise<boolean> {
  const carriedStandingBit = ow.warpStandingBit;
  ow.warpStandingBit = null;
  setSpritesUpdateEnabled(true);
  const result = await performWarpLoad(
    destMapName, destWarpId,
    gameMap, player, pikachuFollower, playerParty, defeatedTrainers,
    stepPos
  );
  if (!result) {
    if (previousOffset !== undefined) {
      restoreMapPalOffset(previousOffset);
      loadMapPalette();
    }
    state = 'overworld';
    return false;
  }
  currentMapName = destMapName;
  setStrengthActive(false); // ordinary warp EnterMap, with no battle-over marker
  if (!deferEntryPostAnimation) checkForcedBikeOrSurfOnMapEntry();
  if (sourceTileset !== undefined && previousOffset !== undefined) {
    if (isOutsideMap(sourceTileset) && destMapName === 'RockTunnel1F') setMapPalOffset(6);
    else if (!isOutsideMap(sourceTileset) && isOutsideMap(gameMap.mapData?.tileset ?? '')) setMapPalOffset(0);
  }
  setSpritesUpdateEnabled(true);
  ow.destinationWarpId = destWarpId;
  if (!deferEntryPostAnimation) setNoNpcFacePlayer(false); // EnterMap clears BIT_NO_NPC_FACE_PLAYER before map scripts run.
  npcs = result.npcs;
  Object.assign(ow, enterMapCounters(ow));
  ow.curMapLoaded1 = true; // EnterMap
  ow.curMapLoaded2 = true; // EnterMap
  setJoyIgnore('none'); // EnterMap ends with wJoyIgnore = 0
  enablePikachuFollowing(); // SchedulePikachuSpawnForAfterText: enable unless BIT_BATTLE_OVER_OR_BLACKOUT
  if (requestMapMusic) pendingWarpMusic = destMapName; // after the door sound (DECISIONS #68)
  ow.justWarped = true;
  ow.doorExitStep = result.doorExitStep || forceStepDown;
  // Between two ExtraWarpCheck maps the bit is the cartridge's own (see OverworldState.warpStandingBit);
  // a door step-out clears it at the step's end. Other maps keep the landing-tile approximation (J2).
  const landingBit = carriedStandingBit !== null && gameMap.usesExtraWarpCheck()
    ? carriedStandingBit && !result.doorExitStep
    : result.standingOnWarp;
  ow.standingOnWarp = landingBit && !forceStepDown;
  ow.pikachuDeferredSpawn = false; // performWarpLoad placed Pikachu already (spawn states)
  // For forced step-down (blackout): hide Pikachu, defer spawn until step completes
  if (forceStepDown && shouldPikachuFollow(playerParty)) {
    pikachuFollower.visible = false;
    ow.pikachuDeferredSpawn = true;
  }
  // warpToMap owns the remaining black ticks and the first map pass.
  return true;
}

/** Transition to a connected map (walking off map edge). */
async function connectToMap(
  destMapName: string,
  connectionDir: "north" | "south" | "east" | "west",
  offset: number
): Promise<void> {
  state = "transition";
  setSpritesUpdateEnabled(true);
  npcs = await performMapConnection(
    destMapName, connectionDir, offset,
    gameMap, player, pikachuFollower, playerParty, defeatedTrainers
  );
  currentMapName = destMapName;
  setSpritesUpdateEnabled(true); // LoadMapData updates sprites, but does not run EnterMap.
  playMapMusic(destMapName);
  state = "overworld";
}

// Frame rate — the Game Boy's by default (DECISIONS #33); adjustable with -/+
// keys, persisted in localStorage
const FPS_KEY = "p151-f";
let targetFps = (() => {
  const saved = localStorage.getItem(FPS_KEY);
  if (saved) {
    const n = Number(saved);
    if (n >= MIN_FPS && n <= MAX_FPS) return n;
  }
  return GB_FPS;
})();
const tickClock = new TickClock(targetFps);

// The overworld's pass: everything that moves advances once every two frames, as the
// ASM's OverworldLoop does (overworld/walk_pace.ts, DECISIONS #36). Text, waits, fades,
// audio and battles keep counting frames.
const passClock = new PassClock();
let spinnerPassContinuation: (() => void) | null = null;
let surfWalkOffMusicPending = false;
const PASS_STATES: ReadonlySet<GameState> = new Set<GameState>(["overworld", "script"]);

function deferSpinnerPass(frames: number, continuation: () => void): void {
  if (spinnerPassContinuation) throw new Error('spinner pass is already waiting on tile copies');
  spinnerPassContinuation = continuation;
  passClock.delay(frames);
}
let prevTickInPassState = false;

let fpsDisplayTimer = 0;
function setTargetFps(fps: number): void {
  targetFps = Math.max(MIN_FPS, Math.min(MAX_FPS, fps));
  tickClock.setFps(targetFps);
  localStorage.setItem(FPS_KEY, String(targetFps));
  fpsDisplayTimer = targetFps * 2; // show for ~2 seconds
}

window.addEventListener("keydown", (e) => {
  if (e.key === "-" || e.key === "_") {
    setTargetFps(stepFps(targetFps, -1));
  }
  if (e.key === "=" || e.key === "+") {
    setTargetFps(stepFps(targetFps, 1));
  }
});

/** The Lab gift disables drawing until Pikachu's post-rival escape scene. */
function followerCanDraw(): boolean {
  return shouldPikachuFollow(playerParty) &&
    !(currentMapName === 'OaksLab' && hasFlag('GOT_STARTER') && !hasFlag('BATTLED_RIVAL_IN_OAKS_LAB'));
}

function overworldDeps(): OverworldDeps {
  return {
    player, gameMap, npcs, pikachuFollower, playerParty, playerBag, currentMapName, findNpc,
    defeatedTrainers,
    // ChampionsRoom's SetBattleAnimation: the live options with animations ON (packOptions reads them at the next battle).
    setBattleAnimationOn: () => optionMenu.restore({ ...optionMenu.getOptions(), animation: 'ON' }),
    getPlayerCoins: () => playerCoins,
    getMoney: () => playerMoney,
    setMoney: amount => { playerMoney = amount; },
    onPokecenterHeal: () => {
      // SetLastBlackoutMap: the Pokécenter door points to the town's destination.
      const doorWarp = gameMap.getWarpByIndex(0);
      if (doorWarp) lastBlackoutWarp = { destMap: doorWarp.destMap, destWarpId: doorWarp.destWarpId };
    },
  };
}

/**
 * ReloadMapData (home/reload_tiles.asm:2-14): tile patterns and the map view, nothing else. It sets no map-loaded bit, so
 * no door callback reruns. SetMapSpecificScriptFlagsOnMapReload (Bit5Maps) is only reached from the Game Boy Printer and
 * the Surfing minigame (FinishReloadingMap, home/overworld.asm:2019), which the port doesn't have.
 */
function reloadMapDataForMenu(): void {
  gameMap.reloadTilePatterns();
}

/**
 * ItemUseReloadOverworldData's LoadCurrentMapView (home/overworld.asm) copies the map view over all of
 * wTileMap, so the start menu and the bag's windows go: the bag's leave through the BG transfer it
 * presents each frame, and the start menu's, which nothing presents in the bag, go at once. The next
 * PrintText draws its box over the map (E2 walkthrough, 2026-12-22).
 */
function loadCurrentMapViewOverMenus(): void {
  startMenu.tiles.reset();
  bagMenu.tiles.release(0, 0, 18, 20);
}

/** ItemUseReloadOverworldData: LoadCurrentMapView, then UpdateSprites. */
function reloadFieldItemOverworldData(): void {
  reloadMapDataForMenu();
  loadCurrentMapViewOverMenus();
  updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower);
}

// Trainer sight (A1c): the bubble over the engaged trainer, and the walk-up to start when
// it ends (CheckFightingMapTrainers after EmotionBubble).
const emotionBubble = new EmotionBubble();
let pendingEngage: { npc: Npc; steps: number; facing: Direction } | null = null;
let blackoutAfterTrainerEngage = false;

/** DisplayTextID(0), shared by the overworld and script free-movement dispatch. */
function openStartMenu(): void {
  setSpriteIndex(0); // OverworldLoop: TEXT_START_MENU aliases hSpriteIndex
  state = 'start_menu';
  startMenu.open(hasFlag('GOT_POKEDEX'), getPlayerName(), mapAutoTextBox(currentMapName));
}

function returnToStart(kind: StartReturn): void {
  state = 'start_menu';
  startMenu.redisplay(kind);
  fadeAlpha = startMenu.paletteWhite ? 1 : 0;
}

function bagMenuPaletteIsLit(): boolean {
  return bagMenu.paletteWhite || bagMenu.medicineShowsParty || bagMenu.machineShowsParty || bagMenu.stoneEvolutionVisible;
}

function captureCurrentUi(draw: () => void): () => void {
  let dark = getMapPalOffset() === 6;
  if (state === 'party_menu' || state === 'trainer_card' || state === 'dex' || state === 'field_pokedex' || state === 'town_map')
    dark = false;
  if (state === 'option_menu' && stateBeforeMenu !== 'start_menu') dark = false;
  if (state === 'item_menu' && bagMenuPaletteIsLit()) dark = false;
  if (state === 'start_menu' && startMenu.paletteWhite) dark = false;
  const portraitRegion = dark && state === 'pikachu_emotion' && pikachuEmotionPhase() === 'portrait'
    ? [{ x: 56, y: 48, width: 40, height: 40, palette: getPaletteColors('PIKACHU_PORTRAIT') }] : [];
  const scriptFade = getScriptGbFade();
  const uiShade = scriptFade ? gbFadeTriple(scriptFade.direction, scriptFade.elapsed, scriptFade.palette)[0]
    : isScriptGbFadeWhiteHeld() ? 0x00 : isScriptGbFadeBlackHeld() ? 0xff : dark ? getMapPaletteRegisters().rBGP : 0xe4;
  return captureUi(draw, uiShade, portraitRegion);
}

/** Finish a pass after the map script/read, including a resumed spotting pass. */
function restOfPass(deps: OverworldDeps): void {
  try { restOfPassBody(deps); } finally {
    // The pass is over even when START or a suppressed interaction returned before PlayerWalk.pass():
    // the next pass prepares (HandleMidJump) afresh. Only the bubble's suspension keeps a prepared pass.
    player.cancelPrepared();
  }
}

function restOfPassBody(deps: OverworldDeps): void {
  if (state !== 'overworld') return;
  if (!player.isBusy && isPassPressed("start")) {
    // BIT_SEEN_BY_TRAINER: .displayDialogue runs UpdateSprites and opens nothing
    if (ow.seenByTrainer) {
      seenStartPressed(deps);
      return;
    }
    openStartMenu();
  } else {
    const action = runOverworld(deps, ow);
    if (player.takeSurfWalkOffCopyRequest()) {
      surfWalkOffMusicPending = true;
      deferSpinnerPass(4, () => restOfPass(deps));
      return;
    }
    if (player.takeSpinnerCopyDelayRequest()) {
      deferSpinnerPass(4, () => restOfPass(deps));
      return;
    }
    if (action) handleOverworldAction(action);
    if (resumePushPlayerAfterDoorExit && state === 'overworld' && !ow.doorExitStep) {
      resumePushPlayerAfterDoorExit = false;
      state = 'script';
      return;
    }
    passClock.delay(player.takeFrameDelay()); // Delay3 after a ledge hop lands
  }
}

/** JoypadOverworld → Joypad → ForceBikeDown, before Player.update reads hJoyHeld. */
function readOverworldJoypad(masked = false): void {
  readJoypad(masked);
  if (safariZoneCheckFrame()) {
    handleOverworldAction({ type: 'safariGameOver' });
    return;
  }
  if (state !== 'overworld') return;
  if (currentMapName === 'Route17' && !ow.seenByTrainer && !ow.engagedNpc)
    forceJoypadDownIfIdle();
}

function surfInputMasked(): boolean {
  return player.simulating || ow.surfStep !== null || ow.surfStepInProgress || ow.surfClearPass;
}

/** Run the overworld state body, including the pass that can follow a blackout reveal. */
function runOverworldFrame(isPass: boolean): boolean {
  const debugWarp = consumeDebugWarp();
  if (debugWarp) {
    ow.warpOrigin = null; // Debug placement does not run WarpFound2.
    warpToMap(debugWarp.map, debugWarp.warpId, false, debugWarp.stepPos);
    return true;
  }
  if (isPass) {
    loadMapPalette(); // OverworldLoop calls LoadGBPal before every pass (home/overworld.asm:43-60).
    player.finishLanding();
  }
  const deps = overworldDeps();
  if (isPass) player.preparePass();
  if (isPass && player.mapScriptBoundary) {
    const mapAction = runMapScript(deps, ow);
    if (mapAction) {
      handleOverworldAction(mapAction);
      if (mapAction.type !== 'vermilionGymDoorRedraw' && mapAction.type !== 'mapBlockRedraw'
        && mapAction.type !== 'mapBlocksRedraw' && mapAction.type !== 'boulderDust' && !pendingEngage) player.cancelPrepared();
      return true;
    }
    // ForceBikeOrSurf's copy (B4F's script 3) and PlayDefaultMusic come before the pass's presses: the last press lands on land.
    const forcedSurfCopy = player.takeForcedSurfCopyRequest();
    if (forcedSurfCopy) surfWalkOffMusicPending = true;
    if (forcedSurfCopy || player.takeSpinnerCopyDelayRequest()) {
      deferSpinnerPass(4, () => {
        readOverworldJoypad(surfInputMasked());
        restOfPass(deps);
      });
      return true;
    }
    readOverworldJoypad(surfInputMasked());
  }
  if (isPass) restOfPass(deps);
  return false;
}

/** Continue the same prepared pass after RedrawMapView's last DelayFrame. */
function finishVermilionGymDoorPass(): void {
  const deps = overworldDeps();
  const mapAction = player.mapScriptBoundary ? runMapScript(deps, ow, false, false, false) : null;
  if (mapAction) {
    handleOverworldAction(mapAction);
    if (mapAction.type !== 'vermilionGymDoorRedraw' && mapAction.type !== 'mapBlockRedraw'
      && mapAction.type !== 'mapBlocksRedraw' && mapAction.type !== 'boulderDust' && !pendingEngage) player.cancelPrepared();
    return;
  }
  readOverworldJoypad(surfInputMasked());
  restOfPass(deps);
}

/** Continue the map-script pass after ReplaceTileBlock's final RedrawMapView delay. */
function finishMapBlockRedrawPass(): void {
  state = 'overworld';
  const deps = overworldDeps();
  const mapAction = runMapScript(deps, ow, true, false, false);
  if (mapAction) {
    handleOverworldAction(mapAction);
    if (mapAction.type !== 'vermilionGymDoorRedraw' && mapAction.type !== 'mapBlockRedraw'
      && mapAction.type !== 'mapBlocksRedraw' && mapAction.type !== 'boulderDust' && !pendingEngage)
      player.cancelPrepared();
    return;
  }
  readOverworldJoypad(surfInputMasked());
  restOfPass(deps);
}

/** EnterMap's UpdateSprites after a battle (.battleOccurred → EnterMap): sprites aren't
 *  re-initialized, so this refreshes their images before the first pass (A1c). */
function enterMapAfterBattle(): void {
  ow.curMapLoaded1 = true; // .battleOccurred -> EnterMap; EndTrainerBattle also sets it
  ow.curMapLoaded2 = true; // .battleOccurred -> EnterMap; EndTrainerBattle also sets it
  ow.destinationWarpId = 0xff; // battle return runs EnterMap without a destination warp
  checkForcedBikeOrSurfOnMapEntry();
  setSpritesUpdateEnabled(true);
  updateSprites(npcs, gameMap, player, pikachuFollower);
}

function beginSlotMachineAction(action: Extract<ScriptAction, { type: 'slotMachine' }>): void {
  if (slotMachineRuntime) throw new Error('Slot Machine is already active');
  useSlotMachinePaletteAssets();
  setNoTextDelay(true);
  setMapPaletteRegisters([0xff, 0xff, 0xff]);
  slotMachineRuntime = { chance: action.chance, stage: 'whiteIn', frames: 3, screen: null, session: null };
  state = 'slot_machine';
}

function tickSlotMachine(): void {
  const runtime = slotMachineRuntime;
  if (!runtime) throw new Error('Slot Machine state has no runtime');
  if (runtime.stage === 'whiteIn') {
    if (--runtime.frames === 0) {
      gbPalNormal();
      const screen = new SlotMachineScreen(getSlotMachineData(), playerCoins, runtime.chance);
      const session = new SlotMachineSession(screen, textBox, {
        random: carryIn => overworldRandom(carryIn),
        playSfx: sound => playSFX(sound),
        soundFinished: () => isSoundFinished(),
        readJoypad,
        coinsChanged: coins => { playerCoins = coins; },
        setMuteAudioAndPauseMusic,
      });
      runtime.screen = screen;
      runtime.session = session;
      runtime.stage = 'playing';
    }
    return;
  }
  if (runtime.stage === 'playing') {
    if (!runtime.session || !runtime.screen) throw new Error('Slot Machine screen/session missing');
    const phase = runtime.session.phase;
    const textIsPrinting = ['betText', 'notEnoughText', 'startText', 'notThisTimeText', 'yeahText', 'yeahPause',
      'linedUpText', 'linedUpWait', 'outOfCoinsText', 'oneMoreText'].includes(phase);
    const textWasComplete = textBox.isComplete;
    runtime.session.tick();
    // AutoBgMapTransfer keeps copying the retained text window during the slot loop.
    // TextBox.update() owns that VBlank while a program is printing; every other
    // session frame, and the frame after a completed program, still needs one copy.
    if (!textIsPrinting || textWasComplete) textBox.updateDisplay();
    if (runtime.session.done) {
      runtime.screen.allowMatchesCounter = 0;
      setNoTextDelay(false);
      setMapPaletteRegisters([0xff, 0xff, 0xff]);
      runtime.stage = 'whiteOut';
      runtime.frames = 3;
    }
    return;
  }
  if (runtime.stage === 'whiteOut') {
    if (--runtime.frames === 0) {
      setSpritesUpdateEnabled(true);
      setActivePalette(getMapPalette(currentMapName));
      loadMapPalette();
      gameMap.reloadTilePatterns();
      player.syncBikeSprite();
      updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower);
      runtime.stage = 'restoring';
      void reloadBorderTiles().then(() => {
        if (slotMachineRuntime === runtime) {
          runtime.stage = 'returnDelay';
          runtime.frames = 3;
        }
      });
    }
    return;
  }
  if (runtime.stage === 'returnDelay' && --runtime.frames === 0) {
    gbPalNormal();
    setNoTextDelay(false);
    slotMachineRuntime = null;
    state = 'script';
    advanceActiveScript();
  }
}

function renderSlotMachineState(): void {
  const runtime = slotMachineRuntime;
  if (runtime?.stage !== 'playing' || !runtime.screen) {
    const ctx = getCtx();
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 160, 144);
    return;
  }
  const pixels = new Uint8ClampedArray(160 * 144 * 4);
  pixels.set(runtime.screen.renderPixels());
  getCtx().putImageData(new ImageData(pixels, 160, 144), 0, 0);
}

/** One game tick — all update logic (no rendering). */
function tickEscapeRope(): void {
  const animation = escapeRope;
  if (!animation) throw new Error('Escape Rope animation state is missing');
  animation.tick(isAudioFadingOut());
  if (animation.takeStartMusic()) fadeOutAndStopMusic(4); // after UpdateSprites + Delay3
  player.showFacing(animation.direction);
  player.imageIndexOverride = animation.standingDownPicture ? 0 : escapeRopePreviousImageIndex ?? null;
  // The fades are palette steps (renderEscapeRopeScene). The overlay is only the solid white between them.
  fadeAlpha = animation.whiteFade ? 0 : animation.white;
  const sound = animation.takeSound();
  if (sound) void playSFX(sound);
  if (animation.loading && !escapeRopeLoading) {
    if (escapeRopeWarpPadTarget) player.direction = animation.departureDirection;
    const pending = escapeRopeWarpPadTarget ? loadWarpPadDestination()
      : animation.isHole ? loadDungeonWarpDestination() : loadEscapeRopeDestination();
    escapeRopePending = pending;
    void pending.finally(() => { if (escapeRopePending === pending) escapeRopePending = null; });
  }
  // A hole's landing needs no sound and does not wait for one (EnterMapAnim's dungeon branch, notes/414 §14.1 trap 3).
  if (animation.isHole) {
    if (animation.complete) landDungeonWarp();
    return;
  }
  // EnterMapAnim waits for its sound on ordinary landings; a pad returns at TELEPORT_ENTER_2.
  if (animation.complete && (animation.landsOnWarpPad || isSoundFinished())) {
    const landsOnWarpPad = animation.landsOnWarpPad, leftByWarpPad = escapeRopeWarpPadTarget !== null;
    if (!leftByWarpPad) player.faceAfterSpecialWarp(); // a pad's EnterMap has no ResetPlayerSpriteData
    escapeRope = null;
    escapeRopeWarpPadTarget = null;
    escapeRopeTransitionCapture = null;
    restoreEscapeRopePlayerImage();
    fadeAlpha = 0;
    pikachuFollower.visible = shouldPikachuFollow(playerParty);
    if (pikachuFollower.visible) pikachuFollower.spawnAtState(player.x, player.y, player.direction, landsOnWarpPad ? 0 : 1);
    enablePikachuFollowing();
    if (leftByWarpPad) { // the rest of EnterMap, which handleWarpLoad left for after the animation
      setNoBattles(false);
      checkForcedBikeOrSurfOnMapEntry();
      setNoNpcFacePlayer(false);
      // EnterMap calls UpdateSprites twice here (home/overworld.asm:23, :36). The first only initialises the
      // people, which the Npc constructor has already done; this is the second, which draws them.
      updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower);
    }
    setJoyIgnore('none');
    state = 'overworld';
    if (!landsOnWarpPad) playDefaultMapMusic(currentMapName);
    checkMapEntryScripts();
  }
}

/** EnterMap after EnterMapAnim's fall (home/overworld.asm:22-36), on the landing square. The boulders and Pikachu come
 *  back and the ride is checked. On B3F and B4F the state stays escape_rope for ForceBikeOrSurf's four-frame copy of the
 *  surfing sheet, and the sheet and song come on the fourth (notes/414 §14.3). The first pass follows two ticks later. */
function landDungeonWarp(): void {
  if (dungeonLanding === null) {
    escapeRopeTransitionCapture = null;
    restoreEscapeRopePlayerImage();
    fadeAlpha = 0;
    pikachuFollower.visible = shouldPikachuFollow(playerParty);
    if (pikachuFollower.visible) pikachuFollower.spawnAtState(player.x, player.y, player.direction, 0); // PIKACHU_SPAWN_DEFAULT
    enablePikachuFollowing();
    setNoBattles(false);
    const mode = checkForcedBikeOrSurfState(); // the state changes here; the sheet waits for the copy below
    setNoNpcFacePlayer(false);
    updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower);
    discardButtonPresses(); // a button held through the fall is not newly pressed on the first pass (trap 6)
    dungeonLanding = { frames: mode === 'surf' ? 4 : 0, surf: mode === 'surf' };
  }
  if (dungeonLanding.frames > 0) { dungeonLanding.frames--; return; }
  const surf = dungeonLanding.surf;
  dungeonLanding = null;
  escapeRope = null;
  dungeonWarpTarget = null;
  if (surf) applyForcedBikeOrSurf(); // ForceBikeOrSurf's sheet and song, after its four frames
  setJoyIgnore('none');
  state = 'overworld';
  checkMapEntryScripts(); // no map music: the landing does not ask for it (trap 4)
}

function gameTick(): void {
  // Waiting for committed assets costs no cartridge VBlanks, RNG draws or audio updates.
  if (state === 'trade' && tradeLoading) {
    if (tradeLoading.error) throw tradeLoading.error;
    holdAudioClock();
    return;
  }
  pageTicks++;
  // PlayPikachuSoundClip between `di` and `ei` (core/cpu_freeze.ts): no VBlank and no program. The hardware clock
  // above still counts. Play time is wall-clock (V5f ruling 2), so the next serviced tick adds the whole span.
  if (takeFrozenFrame()) { holdAudioClock(); return; }
  tickHalfSecondInputIgnore();
  // Accumulate play time (only during gameplay, not title/menu screens)
  const now = Date.now();
  const timerCounting = state !== "title_screen" && state !== "main_menu" && state !== "oak_speech" && state !== "naming_screen" && state !== "intro_entry" && state !== "intro_exit";
  vblankRandomCarry = timerCounting ? 1 : 0;
  // The title's LCD-off span (note 114 §2.3): no VBlank, so no Random, no joypad read and no audio update; the
  // audio clock is re-based so the next serviced frame runs one update, not the span's catch-up.
  // Boot's `di` and LCD-off spans (opening checkpoint-08a) are dark the same way.
  const titleDark = (state === "title_screen" && titleScreen.darkFrame) || (state === "boot" && boot.darkFrame);
  const titleNoVBlank = (state === "title_screen" || state === "boot") && (titleDark || isVBlankHeld());
  // TrackPlayTime normally returns carry from CP 60 while counting, otherwise from AND A.
  // The wall-clock play-time model lacks its frame/max counters, so rollover/max cases remain approximate.
  // A palette command's held frame has no VBlank (core/vblank_hold.ts): no Random. Audio still updates below.
  // ReadJoypad is skipped too, but every screen that holds a frame owns its own read, so main's sync isn't reached.
  const battleFrame = state === 'battle' ? currentSession?.pendingFrame : null;
  const ownsVBlank = mainOwnsRandom(battleFrame, isVBlankHeld(), titleDark);
  if (ownsVBlank)
    sessionRandom.vblank(vblankRandomCarry);
  const skipLateTileVBlank = Boolean(walkingPoison?.lateVBlank);
  if (serviceTileAnimationVBlank(ownsVBlank, skipLateTileVBlank ? 0x8f : 0x90)) {
    const { pixels } = getTileAnimationState();
    setAnimatedTilePixels(pixels.flower, pixels.water);
  }
  if (ownsVBlank && skipLateTileVBlank) walkingPoison!.lateVBlank = false;
  if (timerCounting) {
    playTimeMs += now - lastPlayTimeUpdate;
  }
  lastPlayTimeUpdate = now;

  // Tick the audio engine every frame. No VBlank while the LCD is off (note 79 §8.2).
  if (titleDark) holdAudioClock();
  else if (battleFrame !== 'dark' && battleFrame !== 'serviced') tickAudio();
  tickPendingMapMusic();

  // Is this frame an overworld pass? Entering the overworld from a menu, a text box or a
  // battle restarts the pair (jp OverworldLoop). Elsewhere the joypad is read every frame.
  // ApplyPikachuMovementData blocks the loop: no pass runs while it does, and the next one
  // comes two frames after it returns (the caller's jp OverworldLoop).
  const inPassState = PASS_STATES.has(state);
  const movementBlocking = pikachuFollower.movementActive;
  if (inPassState && (!prevTickInPassState || movementBlocking)) passClock.reset();
  prevTickInPassState = inPassState;
  const isPass = inPassState && !movementBlocking && passClock.tick();
  if (state === 'overworld' && isPass && landingSpritesSuppressed) landingSpritesSuppressed = false;
  // EmotionBubble's DelayFrames read nothing. item_menu owns its own joypad read.
  const sessionOwnInput = state === 'dex' || state === 'slot_machine' || state === 'fly_map'
    || (state === 'party_menu' && partyMenu.ownsInput)
    || (state === 'pikachu_emotion' && pikachuEmotionPhase() !== 'portrait');
  // ChangeBGPalColor0_4Frames does not read the joypad. The faint text's own PrintLetterDelay still does.
  if (!inPassState && state !== "emotion_bubble" && state !== 'menu_closing' && state !== 'field_move_return' && state !== 'escape_rope' && state !== 'gym_door_redraw' && state !== 'map_block_redraw' && state !== 'boulder_dust' && state !== 'oak_speech' && state !== 'clear_save' && state !== 'intro_entry' && state !== 'intro_exit' && state !== 'item_menu' && state !== 'start_menu' && state !== 'save_menu' && state !== 'battle' && state !== 'cut' && state !== 'walking_poison' && !blackout && !warpTransition && !sessionOwnInput && !textBox.active && !titleNoVBlank) syncJoypadRead();

  if (spinnerPassContinuation && passClock.delayRemaining === 0 && (!surfWalkOffMusicPending || isSoundFinished())) {
    if (surfWalkOffMusicPending) {
      surfWalkOffMusicPending = false;
      playDefaultMapMusic(currentMapName);
    }
    const resume = spinnerPassContinuation;
    spinnerPassContinuation = null;
    resume();
    return;
  }
  if (spinnerPassContinuation && surfWalkOffMusicPending) return;

  if (state === "splash") {
    // Waiting for mouse click — no game logic
    return;
  } else if (state === "boot") {
    // Init's tail: `jp PrepareTitleScreen`, in the step that jumps.
    if (boot.update() === 'title') { titleScreen.start(); state = "title_screen"; }
  } else if (state === "title_screen") {
    const exit = titleScreen.update();
    if (exit === 'reset') {
      cartridgeInit(() => titleScreen.render()); // jp Init
    } else if (exit === 'clear_save') {
      // farjp DoClearSaveDialogue, in the step that jumps (opening checkpoint-07b).
      clearSaveDialogue.start();
      state = "clear_save";
    } else if (exit === 'main_menu') {
      // Title music keeps playing through main menu (matches original game)
      // MainMenu's InitOptions sets BIT_FAST_TEXT_DELAY (PrepareTitleScreen had cleared the byte).
      setFastTextDelay(true);
      optionMenu.restore();
      restoreSavedSettings(loadGame());
      mainMenu.show(hasSavedGame());
      state = "main_menu";
    }
  } else if (state === "clear_save") {
    // Both answers end in `jp Init`.
    if (clearSaveDialogue.update()) cartridgeInit(() => clearSaveDialogue.render());
  } else if (state === "main_menu") {
    const action = mainMenu.update();
    if (action === 'continue') {
      // Fade out then load saved game
      // MainMenu never stops TitleScreen: the loader's fade carries it into the map's song
      fadeDir = "out";
      fadeCallback = () => {
        loadSavedGame().then(() => {
          loadMapMusic(currentMapName);
          state = "overworld";
          lastPlayTimeUpdate = Date.now();
          fadeDir = "in";
        });
      };
      state = "transition";
    } else if (action === 'new_game') {
      cancelPendingMapMusic();
      introFrames = 20; state = 'intro_entry';
    } else if (action === 'new_game_quick') {
      cancelPendingMapMusic(); stopMusic();
      initPlayerId();
      setPlayerName('YELLOW');
      setRivalName('BLUE');
      fadeDir = "out";
      fadeCallback = () => {
        startNewGame().then(() => {
          // Non-vanilla shortcut keeps its immediate start
          const track = getMapMusic('RedsHouse2F');
          if (track) playDefaultMusic(track);
          state = "overworld";
          lastPlayTimeUpdate = Date.now();
          fadeDir = "in";
        });
      };
      state = "transition";
    } else if (action === 'option') {
      optionMenu.show();
      stateBeforeMenu = "main_menu";
      state = "option_menu";
    } else if (action === 'back') {
      // HandleMenuInput's B: `jp nz, DisplayTitleScreen`, with the title song still playing.
      setTileAnimationFlag(0);
      titleScreen.display();
      state = "title_screen";
    }
  } else if (state === 'intro_entry') {
    textBgTransfer.tick();
    if (--introFrames === 0) {
      initPlayerId();
      setTileAnimationFlag(0);
      oakSpeech.start(mainMenu.saveTiles()); state = 'oak_speech';
    }
  } else if (state === 'intro_exit') {
    textBgTransfer.tick();
    if (introFrames > 0) introFrames--;
    if (introFrames === 0 && introMapReady) {
      loadMapMusic('RedsHouse2F'); state = 'overworld';
      lastPlayTimeUpdate = Date.now(); fadeAlpha = 1; fadeDir = 'in';
    }
  } else if (state === "oak_speech") {
    const oakAction = oakSpeech.update();
    if (oakAction) {
      if (oakAction.type === 'openNamingScreen') {
        namingScreen.show(oakAction.target);
        state = "naming_screen";
      } else if (oakAction.type === 'done') {
        // Speech already faded and cleared. Load during the two 20-frame white holds.
        introFrames = 40; introMapReady = false; state = 'intro_exit';
        startNewGame().then(() => { introMapReady = true; });
      }
    }
  } else if (state === "naming_screen") {
    const namingResult = namingScreen.update();
    if (namingResult === 'done' && nameRaterScreen) {
      const action = nameRaterScreen;
      nameRaterScreen = null;
      beginNameRaterScreenReturn(action, namingScreen.result || null);
    } else if (namingResult === 'done' && nicknameFinish) {
      // AskName returns into the retained DisplayTextID of the script that asked: no new DisplayTextIDInit.
      const finish = nicknameFinish;
      nicknameFinish = null;
      finish(namingScreen.result || null);
      uiEntry.opened(true);
      state = "script";
      advanceActiveScript();
    } else if (namingResult === 'done') {
      const name = namingScreen.result;
      if (name) {
        oakSpeech.continueAfterNaming(name);
      }
      state = "oak_speech";
    }
  } else if (state === "overworld") {
    if (runOverworldFrame(isPass)) return;
  } else if (state === "emotion_bubble") {
    // EmotionBubble holds everything for 61 frames (no passes, no joypad read). Then, in the
    // same frame: its UpdateSprites and the walk-up, and the rest of the spotting pass.
    if (emotionBubble.tick() && pendingEngage) {
      const engage = pendingEngage;
      pendingEngage = null;
      const deps = overworldDeps();
      finishTrainerEngage(deps, engage);
      if (blackoutAfterTrainerEngage) {
        blackoutAfterTrainerEngage = false;
        handleBlackoutWarp(true);
        return;
      }
      state = "overworld";
      readOverworldJoypad(surfInputMasked());
      restOfPass(deps);
    }
  } else if (state === "start_menu") {
    const whiteBefore = startMenu.paletteWhite;
    const returningBefore = startMenu.returnScreen;
    const action = startMenu.frame(readJoypad);
    fadeAlpha = startMenu.paletteWhite ? 1 : 0;
    if (getMapPalOffset() === 6 && ((whiteBefore && !startMenu.paletteWhite) ||
        (returningBefore === 'dex' && startMenu.returnScreen === null))) loadMapPalette();
    if (action === "dex") {
      pokedexMenu.show(currentMapName);
      gbPalNormal();
      state = "dex";
    } else if (action === "party") {
      if (playerParty.length === 0) { startMenu.redisplay(); return; }
      partyMenu.open(playerParty); // DisplayPartyMenu: PartyMenu owns the hTileAnimations save/zero/restore
      gbPalNormal();
      state = "party_menu";
    } else if (action === "save") {
      const badgeCount = BADGE_FLAGS.filter(f => hasFlag(f)).length;
      saveMenu.open({ player: getPlayerName(), badges: badgeCount, owned: getOwnedCount(), playTimeMs });
      state = "save_menu";
    } else if (action === "item") {
      bagMenu.open(playerBag, playerParty, {
        mapName: currentMapName,
        tileset: gameMap.mapData?.tileset ?? '',
        playerCoins,
        // ItemUseEscapeRope: BIT_NO_BATTLES is reset (item_effects.asm:1655), with the warp flags set
        onEscapeRopeStart: () => { pikachuFollower.visible = false; escapeRopeItemUse(); loadCurrentMapViewOverMenus(); },
        onBicycleUse: action => beginBicycleUse(action),
        onBicycleTextComplete: completeBicycleUseText,
        fishing: {
          getState: () => ({
            mapName: currentMapName,
            tileset: gameMap.mapData?.tileset ?? '',
            tileInFront: getTileInFrontOfPlayer(gameMap, player.getFacingTile()),
            facing: player.direction,
            surfing: getWalkBikeSurfState() === 2,
            inBattle: false,
          }),
          reloadOverworldData: reloadFieldItemOverworldData,
          random: carryIn => overworldRandom(carryIn),
          beginAnimation: () => {
            fishingSavedWalkBikeSurfState = getWalkBikeSurfState();
            setWalkBikeSurfState(0);
          },
          beginCastSprites: () => {
            const walking = player.walkingSpriteSheet;
            if (!walking) throw new Error('FishingAnim: Red walking graphics are not loaded');
            player.spriteSheet = createFishingPlayerSheet(walking);
            player.setFishingAnimationActive(true);
          },
          finishAnimation: () => {
            player.setFishingAnimationActive(false);
            player.setFishingYOffset(0);
            if (fishingSavedWalkBikeSurfState !== null) setWalkBikeSurfState(fishingSavedWalkBikeSurfState);
            fishingSavedWalkBikeSurfState = null;
            player.syncBikeSprite();
          },
        },
        itemFinder: {
          getState: () => ({ playerX: player.mapStepX, playerY: player.mapStepY,
            hiddenItems: (gameMap.mapData?.hiddenEvents ?? []).flatMap(event =>
              event.item && event.flag ? [{ x: event.x, y: event.y, item: event.item, flag: event.flag }] : []),
            isObtained: flag => hasFlag(flag) }),
          reloadOverworldData: reloadFieldItemOverworldData,
        },
        pokeFlute: {
          getState: () => ({ mapName: currentMapName, playerX: player.mapStepX, playerY: player.mapStepY,
            beatRoute12Snorlax: hasFlag('EVENT_BEAT_ROUTE12_SNORLAX'),
            beatRoute16Snorlax: hasFlag('EVENT_BEAT_ROUTE16_SNORLAX'),
            followingDisabled: isPikachuFollowingDisabled(),
            pikachuX: pikachuFollower.mapStepX, pikachuY: pikachuFollower.mapStepY }),
          reloadMapData: reloadFieldItemOverworldData,
          setFlag,
          stopAllMusic,
          playFlute: () => { void playMusicSfx('pokeflute'); },
          isChannelActive: isAudioChannelActive,
          playDefaultMusic: () => playDefaultMapMusic(currentMapName),
        },
      });
      state = "item_menu";
    } else if (action === "trainer") {
      const badges = BADGE_FLAGS.map(f => hasFlag(f));
      trainerCardTileAnimationRestore = suspendTileAnimations();
      trainerCard.show(getPlayerName(), playerMoney, playTimeMs, badges);
      gbPalNormal();
      state = "trainer_card";
    } else if (action === "option") {
      optionMenu.show();
      stateBeforeMenu = "start_menu";
      state = "option_menu";
    } else if (action === "exit") {
      closingSave = false;
      // StartMenuSession already ran CloseStartMenu's read and five-frame copy.
      const closeCost = currentMapCloseFrames(getMapName(), { x: player.mapStepX, y: player.mapStepY });
      menuClose = new CloseSequence(closeForEscapeRope ? closeCost - 4 : closeCost,
        () => { player.syncBikeSprite(); updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower); });
      state = 'menu_closing';
    }
  } else if (state === 'menu_closing') {
    if (menuClose!.firstFrame) textBgTransfer.tick();
    menuClose!.advance();
    if (menuClose!.complete) {
      menuClose = null; textBox.dismiss();
      if (closeForEscapeRope) beginEscapeRope();
      else {
        loadMapPalette();
        const encounter = pendingFishingEncounter;
        pendingFishingEncounter = null;
        if (encounter) {
          const wild = createPokemon(encounter.pokemon, encounter.level);
          if (!wild) throw new Error(`Fishing encounter has unknown species ${encounter.pokemon}`);
          startBattle(wild, true);
        } else state = 'overworld';
      }
    }
  } else if (state === "party_menu") {
    const wasStatusScreen = partyMenu.statusScreenActive;
    const facing = player.getFacingTile();
    const tileInFront = getTileInFrontOfPlayer(gameMap, facing);
    const partyResult = partyMenu.update(isPressed, {
      hasBadge: flag => hasFlag(flag),
      mapName: gameMap.mapData?.name ?? currentMapName,
      tileset: gameMap.mapData?.tileset ?? '',
      tileInFront,
      surfAllowed: surfRefusal,
      useSurf,
      surfSoundFinished: isSoundFinished,
      surfStartMusic: () => playDefaultMapMusic(currentMapName),
      surfReloadWalkingSheet: () => player.syncBikeSprite(),
    });
    const cutMonName = partyMenu.takeCutMonName();
    const fieldMoveSelected = partyMenu.takeFieldMoveSelected();
    const fieldMovePreparation = partyMenu.takeFieldMovePreparation();
    const fieldMove = partyMenu.takeFieldMoveSuccess();
    if (fieldMoveSelected === 'FLASH') setMapPalOffset(0); // .flash clears wMapPalOffset before PrintText (start_sub_menus.asm:211-223).
    if (fieldMovePreparation !== null) prepareFieldWarpMove(fieldMovePreparation);
    if (cutMonName !== null) {
      cutSequence = new CutSequence(gameMap, facing.tx, facing.ty, cutMonName, tileInFront === 0x52,
        () => playSFX('cut'),
        () => currentMapCloseFrames(currentMapName, { x: player.mapStepX, y: player.mapStepY }),
        () => { player.syncBikeSprite(); updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower); });
      state = 'cut';
    } else if (fieldMove === 'FLY') {
      setNoBattles(false); // ChooseFlyDestination clears BIT_NO_BATTLES as the map opens.
      flyDestinationMap = null;
      gbPalNormal();
      void flyTownMap.show(currentMapName, getTownVisitedFlags(), player.townMapSpritePath);
      state = 'fly_map';
    } else if (fieldMove !== null) {
      beginFieldMoveReturn(fieldMove, fieldMove === 'TELEPORT');
    } else if (partyResult === "close") {
      returnToStart('party');
    } else if (wasStatusScreen && !partyMenu.statusScreenActive) {
      // StartMenu_Pokemon .choseStats calls ReloadMapData, then StartMenu_Pokemon's DisplayPartyMenu, which
      // zeroes hTileAnimations again (PartyMenu.updateStats did, on the same frame; no VBlank runs between).
      reloadMapDataForMenu();
    }
  } else if (state === 'cut') {
    cutSequence!.frame();
    if (cutSequence!.complete) { cutSequence = null; state = 'overworld'; }
  } else if (state === 'field_move_return') {
    const sequence = fieldMoveReturn;
    if (!sequence) throw new Error('field-move return sequence is missing');
    sequence.frame();
    if (sequence.complete) {
      const move = fieldMoveReturnMove;
      fieldMoveReturn = null;
      fieldMoveReturnMove = null;
      if (move === 'DIG' || move === 'TELEPORT') beginEscapeRope(true);
      else if (move === 'FLY') beginFlyDeparture();
      else { loadMapPalette(); landingSpritesSuppressed = true; state = 'overworld'; }
    }
  } else if (state === 'fly_map') {
    const result = flyTownMap.frame(readJoypad);
    if (flyTownMap.departureBird) flyBirdSheet = flyTownMap.departureBird;
    if (result.kind === 'back') {
      flyPartyReturnFrames = 20; // GBPalWhiteOutWithDelay3 + LoadFontTilePatterns (17 frames).
      state = 'fly_party_return';
    } else if (result.kind === 'fly') {
      if (!result.mapName) {
        flyPartyReturnFrames = 20;
        state = 'fly_party_return';
      } else {
        flyDestinationMap = result.mapName;
        pikachuFollower.visible = false;
        beginFieldMoveReturn('FLY'); // The map's final Delay3 is this return's first three frames.
      }
    }
  } else if (state === 'fly_party_return') {
    if (--flyPartyReturnFrames <= 0) {
      gbPalNormal();
      partyMenu.reopenAfterFly();
      state = 'party_menu';
    }
  } else if (state === 'fly_animation') {
    const animation = flyAnimation;
    if (!animation) throw new Error('FLY animation state is missing');
    const phaseBeforeTick = animation.phase;
    animation.tick(isAudioFadingOut(), isSoundFinished());
    if (phaseBeforeTick !== 'fadeOut' && animation.phase === 'fadeOut') gbPalNormal();
    if (animation.takeStopMusic()) fadeOutAndStopMusic(4); // after LeaveMapAnim's 5-frame prelude.
    const sound = animation.takeSound();
    if (sound) void playSFX(sound);
    player.showFacing(animation.direction);
    fadeAlpha = animation.white;
    if (animation.loading && !flyLoading) void loadFlyDestination();
    if (animation.complete && isSoundFinished()) {
      flyAnimation = null;
      flyDestinationMap = null;
      fadeAlpha = 0;
      player.faceAfterSpecialWarp();
      pikachuFollower.visible = shouldPikachuFollow(playerParty);
      if (pikachuFollower.visible) pikachuFollower.spawnAtState(player.x, player.y, player.direction, 1);
      enablePikachuFollowing();
      setJoyIgnore('none');
      state = 'overworld';
      playDefaultMapMusic(currentMapName);
      checkMapEntryScripts();
    }
  } else if (state === "item_menu") {
    const paletteWasLit = bagMenuPaletteIsLit();
    const third = textBgTransfer.enabled ? textBgTransfer.nextPortion : null;
    const bagShown = bagMenu.tiles.saveVisibleTiles();
    const itemResult = bagMenu.frame(readJoypad, () => { playSFX('press_ab'); });
    fadeAlpha = bagMenu.paletteWhite ? 1 : 0;
    const paletteIsLit = bagMenuPaletteIsLit();
    if (!paletteWasLit && paletteIsLit) gbPalNormal();
    else if (paletteWasLit && !paletteIsLit) loadMapPalette();
    if (third !== null) startMenu.tiles.copyShownThird(third); // same VBlank, retained START beneath ITEM
    if (itemResult === "closed") {
      startMenu.tiles.restoreVisibleTiles(bagShown);
      returnToStart('item');
    }
    else if (itemResult === "town_map") {
      townMapFromBag = true;
      gbPalNormal();
      state = "town_map";
      townMap.show(currentMapName);
    } else if (itemResult === 'escape_rope') {
      startMenu.tiles.restoreVisibleTiles(bagShown);
      startMenu.closeAfterItemUse();
      closeForEscapeRope = true;
      state = 'start_menu';
    } else if (itemResult === 'bicycle') {
      startMenu.tiles.restoreVisibleTiles(bagShown);
      startMenu.closeAfterItemUse();
      state = 'start_menu';
    } else if (itemResult === 'poke_flute') {
      startMenu.tiles.restoreVisibleTiles(bagShown);
      startMenu.closeAfterItemUse();
      state = 'start_menu';
    } else if (itemResult === 'poke_flute_wake') {
      startMenu.tiles.restoreVisibleTiles(bagShown);
      closeStartMenuAfterFluteEmotion = true;
      pikachuEmotionFromScript = false;
      startPikachuEmotion(playerParty, currentMapName, pikachuFollower.direction);
      state = 'pikachu_emotion';
    } else if (itemResult === 'fishing') {
      startMenu.tiles.restoreVisibleTiles(bagShown);
      pendingFishingEncounter = bagMenu.takeFishingEncounter();
      startMenu.closeAfterItemUse();
      state = 'start_menu';
    } else if (itemResult === 'itemfinder') {
      startMenu.tiles.restoreVisibleTiles(bagShown);
      startMenu.closeAfterItemUse();
      state = 'start_menu';
    }
  } else if (state === 'gym_door_redraw') {
    const redraw = vermilionGymDoorRedraw;
    if (!redraw) throw new Error('Vermilion Gym door redraw state is missing');
    if (redraw.tick()) {
      vermilionGymDoorRedraw = null;
      state = 'overworld';
      if (vermilionGymDoorPassPending) {
        vermilionGymDoorPassPending = false;
        finishVermilionGymDoorPass();
      }
    }
  } else if (state === 'map_block_redraw') {
    const redraw = mapBlockRedraw;
    if (!redraw) throw new Error('map block redraw state is missing');
    if (redraw.tick()) {
      mapBlockRedraw = null;
      const resume = mapBlockRedrawResume;
      mapBlockRedrawResume = null;
      if (resume === 'script') state = 'script';
      else finishMapBlockRedrawPass();
    }
  } else if (state === 'escape_rope') {
    tickEscapeRope();
  } else if (state === "trainer_card") {
    if (trainerCard.update()) {
      trainerCard.close();
      reloadMapDataForMenu();
      trainerCardTileAnimationRestore?.();
      trainerCardTileAnimationRestore = null;
      returnToStart('trainer');
    }
  } else if (state === "option_menu") {
    if (optionMenu.update()) {
      if (stateBeforeMenu === 'start_menu') returnToStart('option');
      else state = stateBeforeMenu;
    }
  } else if (state === "save_menu") {
    if (saveMenu.frame(readJoypad) === 'close') {
      closingSave = true;
      menuClose = new CloseSequence(currentMapCloseFrames(getMapName(), { x: player.mapStepX, y: player.mapStepY }),
        () => { player.syncBikeSprite(); updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower); });
      state = 'menu_closing';
    }
  } else if (state === "dex") {
    if (pokedexMenu.update() === "closed") {
      reloadMapDataForMenu();
      returnToStart('dex');
    }
  } else if (state === 'field_pokedex') {
    const page = fieldPokedex;
    if (!page) throw new Error('DisplayPokedex page missing');
    if (page.phase === 'loading' && page.ready) {
      page.phase = 'intro';
      page.frames = 3; // GBPalWhiteOutWithDelay3
    } else if (page.phase === 'intro' && --page.frames === 0) {
      setNoAudioFadeOut(true);
      setMasterVolume(3, 3);
      pokedexMenu.showData(page.dex, { owned: isOwned(page.dex),
        pressSound: () => playSFX('press_ab'), cry: playCry });
      pokedexMenu.startDataCry();
      page.phase = 'page';
    } else if (page.phase === 'page' && pokedexMenu.update() === 'closed') {
      setNoAudioFadeOut(false);
      setMasterVolume(7, 7);
      fadeAlpha = 0;
      reloadMapDataForMenu();
      loadMapPalette();
      page.frames = 10; // ReloadMapData, then DelayFrames 10 before FlagAction(SEEN).
      state = 'field_pokedex_return';
    }
  } else if (state === 'field_pokedex_return') {
    const page = fieldPokedex;
    if (!page) throw new Error('DisplayPokedex return missing');
    if (--page.frames === 0) {
      markSeen(page.dex);
      fieldPokedex = null;
      state = 'script';
      advanceActiveScript(); // LoadScreenTilesFromBuffer2 is the next script command.
    }
  } else if (state === "town_map") {
    if (townMap.update() !== "closed") {
      // still open
    } else if (townMapFromBag) {
      // ItemUseTownMap returns to ItemMenuLoop. ExitTownMap has already cleared the screen.
      loadMapPalette();
      townMapFromBag = false;
      state = "item_menu";
      bagMenu.returnFromTownMap();
    } else if (townMapFromScript) {
      // DisplayTownMap returns into TownMapText's handler, whose display is still open. That
      // is no new DisplayTextIDInit: keep the UI-entry edge from firing an opening UpdateSprites.
      townMapFromScript = false;
      loadMapPalette();
      uiEntry.opened(true);
      state = "script";
      advanceActiveScript();
    } else {
      state = "overworld";
    }
  } else if (state === "trade") {
    tickTrade();
  } else if (state === 'slot_machine') {
    tickSlotMachine();
  } else if (state === "script") {
    updateScriptState(isPass);
  } else if (state === "pikachu_emotion") {
    if (isPikachuEmotionActive()) {
      if (pikachuEmotionPhase() === 'mapview' || pikachuEmotionPhase() === 'closing') {
        if (tickPikachuEmotionExit(pikachuExitDeps())) {
          clearPikachuEmotion();
          if (pikachuEmotionFromScript) {
            pikachuEmotionFromScript = false;
            state = 'script';
            advanceActiveScript();
          } else if (closeStartMenuAfterFluteEmotion) {
            closeStartMenuAfterFluteEmotion = false;
            startMenu.closeAfterItemUse();
            state = 'start_menu';
          } else state = 'overworld';
        }
      } else if (pikachuEmotionPhase() !== 'portrait') {
        // The movement prelude and the border: nothing reads input, nothing can close it
        tickPikachuEmotionEntry({
          follower: pikachuFollower,
          player,
          playerFacing: player.direction,
          inGrass: () => gameMap.isGrassTile(pikachuFollower.tileX, pikachuFollower.tileY),
          captureBorder: () => { captureCurrentUi(drawUiLayer); },
          coveredUpdate: () => fontLoadedUpdateSprites(player, gameMap, uiTiles.tileAt, pikachuFollower),
        });
        const cry = takeBillEmotionCry();
        if (cry !== null) void loadPikachuClip(cry).then(() => startPikachuClip(cry));
      } else if (isPressed('a') || isPressed('b') || isPikachuEmotionExpired()) {
        if (pikachuEmotionNumber() === 26 || pikachuEmotionNumber() === 23 || pikachuEmotionNumber() === 30 || pikachuEmotionNumber() === 31) {
          beginPikachuEmotionExit(pikachuExitDeps());
          return;
        }
        // A press is an edge (input.ts): A or B held since the prelude closes nothing
        state = pikachuEmotionFromScript ? 'script' : 'overworld';
        if (pikachuEmotionFromScript) {
          pikachuEmotionFromScript = false;
          advanceActiveScript();
        }
        clearPikachuEmotion();
        pikachuFollower.cancelMovement();
      } else {
        updatePikachuEmotionAnim();
        if ((pikachuEmotionNumber() === 26 || pikachuEmotionNumber() === 23 || pikachuEmotionNumber() === 30 || pikachuEmotionNumber() === 31) && isPikachuEmotionExpired()) beginPikachuEmotionExit(pikachuExitDeps());
      }
    }
  } else if (state === "textbox") {
    if (mapDialogue.update()) {
      loadMapPalette(); // CloseTextDisplay restores the map palette (home/text_script.asm:104-134).
      // CloseTextDisplay restores the facing saved AFTER MakeNPCFacePlayer.
      // Keep it; fixed STAY sprites turn back through their own random cycle.
      ow.interactedNpc = null;
      if (pendingTrainer) {
        const { npc } = pendingTrainer;
        pendingTrainer = null;
        startTrainerBattle(npc.data.trainerClass!, npc.data.trainerParty!, {
          endBattleLabels: npc.data.endBattleTextLabels,
          engaged: npc,
        });
        return;
      }
      state = stateBeforeMenu;
    }
  } else if (state === 'transition' && blackout) {
    if (tickBlackout()) return;
  } else if (state === 'transition' && warpTransition) {
    if (tickWarpTransition()) return;
  } else if (state === "battle_return") {
    battleReturn!.program.next();
  } else if (state === "walking_poison") {
    walkingPoison?.program.next();
  } else if (state === 'boulder_dust') {
    if (!boulderDust) throw new Error('boulder dust state has no animation');
    boulderDust.animation.advance();
    if (boulderDust.animation.complete) finishBoulderDustPass();
  } else if (state === "battle_transition") {
    tickBattleEntry();
  } else if (state === "battle") {
    if (currentSession) {
      currentSession.tick();
      if (currentSession.done) {
        const result = currentSession.finish();
        restoreBattleTileAnimations();
        const plan = applyBattleOutcome(result.outcome, {party:playerParty,boxes:pcBoxes,bag:playerBag,
          setMoney:value => {playerMoney=value;}, restorePokedex, restorePikachuHappiness, setPikachuEmotionModifier,
          setLastBattleWon, setLastBattleResult, setSafariBalls:value => { setNumSafariBalls(value); }},
          {...battleInput!,blackoutCarry:result.blackoutCarry});
        ow.encounterCooldown = 3; // EndOfBattle sets BIT_WILD_ENCOUNTER_COOLDOWN
        Object.assign(ow, enterMapCounters(ow));
        // EndTrainerBattle: flag the trainer as fought unless the battle was lost
        if (engagedTrainer && plan.trainerDefeated) {
          engagedTrainer.data.defeated = true;
          markDefeated(engagedTrainer.data.id);
          // PrintEndBattleText → SetEnemyTrainerToStayAndFaceAnyDirection, on the live
          // sprite only. Nothing on the map updates between the end text and here.
          engagedTrainer.stayAndFaceAnyDirection(getMapName());
        }
        engagedTrainer = null;
        // The champion's RIVAL3 win sets wStatusFlags7's BIT_NO_MAP_MUSIC in the battle (battle_faint.ts, TrainerBattleVictory):
        // propagate it to the field before battle return requests music. Only ever set here; a zero clears nothing.
        // Some battle doubles have no WRAM state; a missing state reads as no bit, the same as a zero byte.
        const battleFlags7 = currentSession?.state?.mem[D.wStatusFlags7] ?? 0;
        if (battleFlags7 & 2) setNoMapMusic(true);

        currentSession = null;
        battleInput = null;

        if (plan.blackout) {
          // ResetStatusAndHalveMoneyOnBlackout stores 0 in wBattleResult (black_out.asm:6).
          setLastBattleResult(0);
          cancelPendingMapMusic();
          discardButtonPresses(); // .battleOccurred zeroes hJoyHeld before AllPokemonFainted: the map script sees no direction
          // .battleOccurred sets BIT_CUR_MAP_LOADED_2 before AllPokemonFainted runs the map script (there is no EnterMap on
          // this path), so VermilionGym_Script swaps the door block once more, without a redraw.
          if (currentMapName === 'VermilionGym' || currentMapName === 'Route23') ow.curMapLoaded2 = true;
          // A scripted battle's loss never returns to its script (the blackout loads a map), so the scene ends first.
          if (isScriptBattlePending()) abandonActiveScript();
          // AllPokemonFainted invokes the current map script, which may be the trainer
          // sight check after a wild battle, rather than always EndTrainerBattle.
          const action = runMapScript(overworldDeps(), ow, true, true);
          if (action?.type === 'trainerEngage') {
            blackoutAfterTrainerEngage = true;
            handleOverworldAction(action);
          } else if (action?.type === 'dungeonWarp') {
            // H2 checkpoint-03b: a hole the battle was lost on. The blackout ends in its fall, whichever way the battle went.
            handleBlackoutWarp(true, action);
          } else {
            if (action) throw new Error(`Unsupported blackout map-script action: ${action.type}`);
            handleBlackoutWarp(true);
          }
        } else {
          // Victory fanfare is already playing (owned by the session)
          // Re-evaluate Pikachu visibility (Pikachu may have fainted)
          pikachuFollower.visible = followerCanDraw();
          // EndOfBattle has already run EvolutionAfterBattle against the session's WRAM,
          // then updated Pikachu's mood. Apply the completed party bytes before map return.
          const resume = isScriptBattlePending() && getActiveScript() ? 'script' : 'overworld';
          clearScriptBattlePending();
          startBattleReturn(resume);
        }
      }
    }
  }

  // Update fade transition
  if (fadeDir === "out") {
    fadeAlpha += 1 / FADE_FRAMES;
    if (fadeAlpha >= 1) {
      fadeAlpha = 1;
      fadeDir = null;
      if (fadeCallback) {
        const cb = fadeCallback;
        fadeCallback = null;
        cb();
      }
    }
  } else if (fadeDir === "in") {
    fadeAlpha -= 1 / FADE_FRAMES;
    if (fadeAlpha <= 0) {
      fadeAlpha = 0;
      fadeDir = null;
      if (fadeCallback) {
        const cb = fadeCallback;
        fadeCallback = null;
        cb();
      }
    }
  }
}

function setTrainerBeaten(npcId: string): void {
  const npc = npcs.find(n => n.data.id === npcId);
  if (!npc) throw new Error(`missing trainer ${npcId}`);
  npc.data.defeated = true;
  markDefeated(npcId);
}

function updateScriptState(isPass: boolean, displayAdvanced = false): void {
  const scriptDeps: ScriptDeps = {
    textBox, player, gameMap, npcs, playerParty, playerBag,
    pcItems,
    pcStorage: { party: playerParty, boxes: pcBoxes, getCurrentBox: () => currentPcBox,
      setCurrentBox: index => { currentPcBox = index; }, withdraw: withdrawMon, boxStats: boxStatsMon, hasFlag,
      saveGame: writeSave, isPikachuFollowingDisabled, reloadMapTilePatterns: reloadMapDataForMenu },
    getMoney: () => playerMoney,
    setMoney: amount => { playerMoney = amount; },
    getCoins: () => playerCoins,
    setCoins: amount => { playerCoins = amount; },
    restoreMapMusic: entry => {
      const track = getDefaultMapMusic(currentMapName);
      if (!track) return;
      if (entry === 'nurse') restoreNurseMusic(track);
      else if (entry === 'pn') void playMusicNew(track);
      else playDefaultMusic(track);
    },
    resetPassClock: () => passClock.reset(),
    setTrainerBeaten,
    setAutoBGTransfer: enabled => {
      textBgTransfer.enabled = enabled;
    },
    pikachuTile: pikachuFollower.visible ? { x: pikachuFollower.tileX, y: pikachuFollower.tileY } : undefined,
    pikachuFollower,
    onElevatorFloorSelected: floorIndex => {
      const config = elevatorConfig(currentMapName);
      if (!config) throw new Error(`elevator selection outside configured map ${currentMapName}`);
      selectElevatorFloor(gameMap, config, floorIndex);
      ow.elevatorShakeArmed = true;
    },
  };
  const stepsBefore = player.stepsCompleted;
  const displayWasActive = textBox.active;
  const scriptAction = runScript(scriptDeps, isPass, displayAdvanced);
  if (displayWasActive && !textBox.active) loadMapPalette(); // CloseTextDisplay's LoadGBPal.
  if (isPass) passClock.delay(player.takeFrameDelay()); // a pushed hop lands too
  if (player.stepsCompleted !== stepsBefore && player.stepWasHop && scriptAction?.type !== 'overworldStep') {
    const action = handleStepComplete(overworldDeps(), ow, true);
    if (action) {
      handleOverworldAction(action);
      return;
    }
  }
  if (scriptAction) {
    switch (scriptAction.type) {
      case 'mapBlockRedraw':
      case 'mapBlocksRedraw':
        beginMapBlockRedraw(scriptAction, 'script');
        break;
      case 'overworldStep': {
        const action = handleStepComplete(overworldDeps(), ow, true);
        if (action) handleOverworldAction(action);
        break;
      }
      case 'overworldCollisionWarp':
        ow.standingOnWarp = false;
        ow.warpStandingBit = gameMap.usesExtraWarpCheck() ? true : null;
        handleOverworldAction({ type: 'warp', destMap: scriptAction.map, destWarpId: scriptAction.warpId,
          source: { mapName: scriptAction.sourceMap, warpId: scriptAction.sourceWarpId } });
        break;
      case 'pikachuEmotion':
        pikachuEmotionFromScript = true;
        startPikachuEmotion(playerParty, currentMapName, pikachuFollower.direction,
          { script: getMapScript('BillsHouse'), metBill2: hasFlag('MET_BILL_2') });
        state = 'pikachu_emotion';
        break;
      case 'scriptEnded': {
        state = 'overworld';
        applyStory();
        const wasVis = pikachuFollower.visible;
        pikachuFollower.visible = followerCanDraw();
        if (pikachuFollower.visible && !wasVis) {
          pikachuFollower.spawn(player.x, player.y, player.direction);
        }
        // `.checkForOpponent` follows DisplayTextID in the same pass (home/overworld.asm:112-122): a standing Pokemon's
        // battle starts as its box closes, as a talked-to trainer's does.
        const standing = standingBattleAction(currentMapName);
        if (standing) {
          handleOverworldAction(standing);
          break;
        }
        if (scriptAction.resumePass) {
          readOverworldJoypad();
          restOfPass(overworldDeps());
        }
        break;
      }
      case 'catchDemo': {
        // ViridianCity.asm / PalletTown.asm set wBattleType (BATTLE_TYPE_OLD_MAN 1 / BATTLE_TYPE_PIKACHU 4),
        // wCurOpponent and wCurEnemyLevel: a wild battle on the battle engine, which runs the simulated
        // input and ItemUseBall's demo branches (A5f checkpoint-04).
        const enemy = createPokemon(scriptAction.species, scriptAction.level);
        if (!enemy) {
          console.error(`catchDemo: unknown species ${scriptAction.species}`);
          advanceActiveScript();
          break;
        }
        const encounter: LiveBattleEncounter = {kind:'demo', battleType:scriptAction.battleType === 'OLD_MAN' ? 1 : 4,
          species:enemy.species.id, level:enemy.level};
        beginBattleEntry(false, enemy.level, POKEDEX_ORDER.indexOf(enemy.species.id)+1, 0, () => {
          currentSession!.start();
          state = 'battle';
        }, encounter);
        break;
      }
      case 'startBattleTransition':
        startTrainerBattle(scriptAction.trainerClass, scriptAction.partyIndex, {
          endBattleLabels: scriptAction.endBattleLabels,
          gymLeaderNo: scriptAction.gymLeaderNo,
          engaged: scriptAction.engaged,
        });
        break;
      case 'startWildBattle': {
        // The map script writes an internal species byte (wCurOpponent), as the original
        // Marowak event does; live party factories take the corresponding Pokédex number.
        const species = typeof scriptAction.species === 'number'
          ? POKEDEX_ORDER[scriptAction.species - 1]
          : scriptAction.species;
        if (species === undefined) throw new RangeError(`startWildBattle: invalid internal species ${scriptAction.species}`);
        const enemy = createPokemon(species, scriptAction.level);
        if (!enemy) throw new Error(`startWildBattle: unknown species ${scriptAction.species}`);
        startBattle(enemy);
        break;
      }
      case 'warp':
        warpToMap(scriptAction.map, scriptAction.warpId, false, undefined, 'go_inside'); // Oak's PlayMapChangeSound.
        break;
      case 'openStartMenu':
        openStartMenu();
        break;
      case 'tradeAnimation':
      case 'restoreTradePartyScreen':
      case 'restoreFieldPartyScreen':
        beginTradeAction(scriptAction);
        break;
      case 'slotMachine':
        beginSlotMachineAction(scriptAction);
        break;
      case 'nicknameScreen':
        nicknameFinish = scriptAction.finish;
        namingScreen.show('nickname', { speciesName: scriptAction.speciesName, dex: scriptAction.dex });
        state = "naming_screen";
        break;
      case 'nameRaterNamingScreen':
        nameRaterScreen = scriptAction;
        namingScreen.show('nickname', { speciesName: scriptAction.speciesName, dex: scriptAction.dex });
        state = 'naming_screen';
        break;
      case 'townMap':
        // TownMapText's farcall DisplayTownMap, inside its retained display
        townMapFromScript = true;
        gbPalNormal();
        state = "town_map";
        townMap.show(currentMapName);
        break;
      case 'displayPokedex':
        openFieldPokedex(scriptAction.species);
        break;
    }
  }
  const sfa = getScriptFadeAlpha();
  if (sfa !== null) fadeAlpha = sfa;
}

/** Run the game ticks due at `now`. Returns false if none were due. */
/** The boxes and menus drawn over the map in the current state (the UI layer). */
function drawUiLayer(): void {
  if (state === 'script' && isScriptMenuFullScreen()) { renderMenuSession(); return; }
  switch (state) {
    case 'item_menu':
      if (bagMenu.machineShowsParty) {
        bagMenu.renderMachine();
        textBox.render();
      } else if (bagMenu.medicineOpen && bagMenu.medicineShowsParty) {
        bagMenu.renderMedicine();
        textBox.render();
      } else { startMenu.paint(); textBox.render(); bagMenu.paint(); }
      break;
    case 'save_menu': saveMenu.paint(); break;
    case 'pikachu_emotion': renderPikachuEmotionBox(); break;
    case 'start_menu':
      if (startMenu.returnScreen === 'dex') pokedexMenu.render();
      else if (startMenu.returnScreen === 'option') optionMenu.render();
      else startMenu.paint();
      break;
    case 'menu_closing':
      // Retain the image latch's old coverage until the final UpdateSprites.
      if (menuClose?.firstFrame) { if (closingSave) saveMenu.paint(); else startMenu.paint(); }
      else uiTiles.cover(80, 0, 80, hasFlag('GOT_POKEDEX') ? 128 : 112);
      break;
    case 'cut':
      // VBlank's OAM DMA runs before PrepareOAMData (home/vblank.asm:31-38): E's UpdateSprites, held twice, shows at E+4.
      if (cutSequence && cutSequence.age >= 44 &&
          (cutSequence.postAge < 0 || cutSequence.postAge < cutSequence.endPostAge + 4))
        uiTiles.cover(0, 96, 160, 48);
      break;
    case 'field_move_return': break;
    case 'slot_machine':
      if (slotMachineRuntime?.stage === 'playing' && slotMachineRuntime.screen) {
        textBox.render(slotMachineRuntime.screen.textPalette());
        drawSlotMachineUi(slotMachineRuntime.screen, slotMachineRuntime.session?.betCursor ?? null);
        slotMachineRuntime.screen.drawWinningSymbol();
        slotMachineRuntime.session?.renderMoreGo();
      }
      break;
    case 'overworld':
    case 'script':
    case 'emotion_bubble':
    case 'walking_poison':
    case 'map_block_redraw': // a redraw inside a text box keeps the box on the screen
    case 'textbox': renderScriptMenu(); textBox.render(); renderScriptMenuOverText(); renderMenuSession(); renderScriptYesNo(); break;
  }
}

/**
 * A text box or menu opened over the map this tick: DisplayTextIDInit draws it, then runs
 * UpdateSprites with the font loaded (overworld/ui_entry.ts). The boxes are captured here,
 * in the tick, so the result never depends on rendering.
 */
const uiEntry = new UiEntry();
let lastDisplayRevision = 0;
function checkUiEntry(): void {
  const rising = uiEntry.opened(overworldUiOpen(state, textBox.active));
  const newDisplay = textBox.active && textBox.displaySession && textBox.displayRevision !== lastDisplayRevision;
  lastDisplayRevision = textBox.displayRevision;
  // START owns both DisplayTextIDInit and RedisplayStartMenu sprite hooks.
  // Still latch the opening so submenu transitions cannot add a second rising edge.
  if (state === 'trade') { uiEntry.opened(true); return; }
  if (state === 'slot_machine') { uiEntry.opened(true); return; }
  if (state === 'start_menu' || state === 'save_menu' || state === 'menu_closing') return;
  if (!rising && !newDisplay) return;
  // The faint text's DisplayTextIDInit UpdateSprites: ShouldPikachuSpawn's .dont_spawn.
  if (reconcilePoisonFaint) {
    reconcilePoisonFaint = false;
    pikachuFollower.reconcileStorageParty(playerParty);
  }
  openOverworldUi(state, player, gameMap, pikachuFollower, () => { captureCurrentUi(drawUiLayer); }, npcs);
}

function runDueTicks(now: number): boolean {
  // Run multiple update ticks if targetFps exceeds monitor refresh rate
  const ticks = tickClock.due(now);
  if (ticks === 0) return false;

  for (let tick = 0; tick < ticks; tick++) runTick();
  return true;
}

/** One tick of the page. A frozen frame reads no joypad: a key pressed during it is an edge at the next read. */
function runTick(): void {
  const frozen = isCpuFrozen();
  if (!frozen) updateInput();
  gameTick();
  if (!frozen) checkUiEntry();
}

// Browsers stop requestAnimationFrame in background tabs, which froze the whole
// game — music included. A worker timer (not throttled like main-thread timers)
// keeps the game ticking whenever rAF has gone idle; drawing resumes with rAF.
const BACKGROUND_TICK_MS = 8;
const RAF_IDLE_MS = 100;
let lastRafTime = 0;

function startBackgroundTicker(): void {
  const src = `setInterval(() => postMessage(0), ${BACKGROUND_TICK_MS});`;
  const worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
  worker.onmessage = () => {
    const now = performance.now();
    if (paused || now - lastRafTime < RAF_IDLE_MS) return;
    runDueTicks(now);
  };
}

function renderLiveBattle(): void {
  const session = currentSession;
  if (!session) return;
  switch (session.foreground) {
    case 'battle': {
      const raster = session.introRaster;
      presentBattleScreen(session.screen, session.renderTiles, false, raster ? live => raster.compose(live) : undefined);
      break;
    }
    case 'party': session.party.render(); break;
    case 'partyItem':
      if (session.screen.bgp === 0) presentBattleScreen(session.screen,session.renderTiles);
      else {
        session.party.render();
        presentBattleScreen(session.screen,session.renderTiles,true);
      }
      break;
    case 'status': session.statusView!.render(); break;
    case 'naming': session.naming.render(); break;
    case 'pokedex': session.pokedex.render(); break;
    default: throw new Error(`unknown battle foreground ${session.foreground}`);
  }
}

function gameLoop(now = 0): void {
  requestAnimationFrame(gameLoop);
  lastRafTime = performance.now();

  if (paused) return;
  if (!runDueTicks(now)) return;

  // Update debug panel (HTML, outside canvas)
  updateDebugPanel(currentSession?.state ?? null, playerBag, player, gameMap, playerParty, currentSession?.foreground);

  // DisplayTextIDInit checks sprite availability after the UI has written its
  // tiles. Capture those boxes first, then composite them over the scene once.
  const drawUi = captureCurrentUi(drawUiLayer);

  // Render
  if (state === "splash") {
    renderSplash();
  } else if (state === "boot") {
    boot.render();
  } else if (state === "title_screen") {
    titleScreen.render();
  } else if (state === "clear_save") {
    clearSaveDialogue.render();
  } else if (state === "main_menu" || state === "intro_entry") {
    clear();
    mainMenu.render();
  } else if (state === "oak_speech") {
    oakSpeech.render();
  } else if (state === "intro_exit") {
    clear(); drawFadeOverlay(1);
  } else if (state === "naming_screen") {
    namingScreen.render();
  } else if (state === "battle_transition") {
    clear();
    renderBattleEntry();
  } else if (state === "battle") {
    renderLiveBattle();
  } else if (state === "trade") {
    tradeRender();
  } else if (state === 'slot_machine') {
    renderSlotMachineState();
  } else if (state === "battle_return") {
    renderBattleReturn();
  } else if (state === 'emotion_bubble' && blackoutAfterTrainerEngage) {
    // EndOfBattle's GBPalWhiteOut still owns BG and OBJ while RunMapScript runs.
    clear(); drawFadeOverlay(1, '#ffffff');
  } else if (state === "walking_poison") {
    renderWalkingPoison();
  } else if (state === 'cut') {
    renderCutScene();
  } else if (state === 'boulder_dust') {
    renderBoulderDustScene();
  } else if (state === 'field_move_return') {
    renderFieldMoveReturn();
  } else if (state === 'gym_door_redraw') {
    renderOverworldScene(player.getCameraX(), player.getCameraY());
  } else if (state === 'map_block_redraw') {
    renderOverworldScene(player.getCameraX(), player.getCameraY());
  } else if (state === 'escape_rope') {
    renderEscapeRopeScene();
  } else if (state === "party_menu") {
    partyMenu.render();
  } else if (state === "item_menu") {
    const camX = player.getCameraX();
    const camY = player.getCameraY();
    clear();
    renderOverworldScene(camX, camY);
  } else if (state === "trainer_card") {
    clear();
    trainerCard.render();
  } else if (state === "option_menu") {
    clear();
    renderOptionMenu();
  } else if (state === "save_menu") {
    const camX = player.getCameraX();
    const camY = player.getCameraY();
    clear();
    renderOverworldScene(camX, camY);
  } else if (state === "dex") {
    clear();
    pokedexMenu.render();
  } else if (state === 'field_pokedex') {
    clear();
    if (fieldPokedex?.phase === 'page') pokedexMenu.render();
    else drawFadeOverlay(1); // GBPalWhiteOutWithDelay3 before ShowPokedexData.
  } else if (state === 'field_pokedex_return') {
    const camX = player.getCameraX();
    const camY = player.getCameraY();
    clear();
    renderOverworldScene(camX, camY, false, 0, { drawActors: false });
  } else if (state === "town_map") {
    clear();
    townMap.render();
  } else if (state === 'fly_map') {
    flyTownMap.render();
  } else if (state === 'fly_party_return') {
    clear();
    drawFadeOverlay(1);
  } else if (state === 'fly_animation') {
    renderFlyAnimationScene();
  } else if (state === "pikachu_emotion") {
    clear();
    renderPikachuEmotionScene();
  } else if (state === 'transition' && blackout) {
    renderBlackout();
  } else if (state === 'transition' && warpTransition) {
    renderWarpTransition();
  } else if (state === "transition" && fadeAlpha >= 1) {
    // Fully faded out — draw white screen while loading
    clear();
    drawFadeOverlay(1);
  } else if (state !== "transition" && renderScriptGbFade()) {
    // GBFadeOutToBlack / GBFadeInFromBlack own the screen while they run
  } else if (state !== "transition") {
    // Camera follows player at fixed screen offset (no clamping — border blocks shown at edges)
    const camX = player.getCameraX();
    const camY = player.getCameraY();

    clear();
    renderOverworldScene(camX, camY);
    const registers = getMapPaletteRegisters();
    const mapColors = getPaletteColors(getActivePalette());
    withOverworldObjectPalette(registers.rOBP0, mapColors, () => {
      renderHealingMachine();
      renderScriptExclamation(camX, camY, player, npcs, pikachuFollower);
    });
    // EmotionBubble's OAM entries come first: over every sprite
    const bubble = state === 'emotion_bubble' ? emotionBubble.showing : null;
    if (bubble) withOverworldObjectPalette(registers.rOBP0, mapColors,
      () => drawExclamationBubble(bubble.x - camX, bubble.y - camY - 4));
  }

  drawUi();

  // FPS display toast
  if (fpsDisplayTimer > 0) {
    fpsDisplayTimer--;
    const ctx = getCtx();
    const s = getScale();
    const text = `FPS: ${Math.round(targetFps * 100) / 100}`;
    ctx.font = `${8 * s}px monospace`;
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    const w = ctx.measureText(text).width + 6 * s;
    ctx.fillRect(2 * s, 2 * s, w, 10 * s);
    ctx.fillStyle = "#fff";
    ctx.fillText(text, 5 * s, 9 * s);
  }

  // Draw fade overlay on top of everything (during fade-out or fade-in)
  if (fadeAlpha > 0) {
    drawFadeOverlay(fadeAlpha);
  }
}

function renderCutScene(): void {
  clear();
  if (cutSequence!.white) { drawFadeOverlay(1); return; }
  const sequence = cutSequence!, camX = player.getCameraX(), camY = player.getCameraY();
  const grass = sequence.copyFrames === 4;
  const sprites = cutSpriteTiles(sequence.postAge, grass, player.direction,
    player.x - camX, player.y - camY - 4, getCutData().offsets);
  renderOverworldScene(camX, camY, false, 0, {
    drawActors: sequence.age >= 45, // U+44's VBlank prepares them after its OAM DMA.
    beforeBlock: sequence.postAge >= sequence.copyFrames
      ? { ...sequence.beforeBlock, thirds: sequence.oldThirdMask } : undefined,
    beforeActors: () => renderCutSprites(sprites, grass),
  });
  if (sequence.visibleBox) sequence.text.renderRetained();
}

function renderFieldMoveReturn(): void {
  const sequence = fieldMoveReturn;
  if (!sequence) return;
  clear();
  if (sequence.white) { drawFadeOverlay(1); return; }
  renderOverworldScene(player.getCameraX(), player.getCameraY(), false, 0, { drawActors: false });
}

function renderOptionMenu(): void {
  optionMenu.render();
  if (stateBeforeMenu === 'start_menu' && getMapPalOffset() === 6) applyBgShades(getCtx(), getMapPaletteRegisters().rBGP,
    getPaletteColors(getActivePalette()));
}

function renderEscapeRopeScene(): void {
  const animation = escapeRope;
  if (animation?.dark) {
    // A lost battle's fall: the blackout's black until the fade in, never the map (EscapeRopeAnimation.dark).
    escapeRopeTransitionCapture = null;
    drawTransitionBlack(getPaletteColors(getActivePalette()));
    return;
  }
  const whiteFade = animation?.whiteFade ?? null;
  if (whiteFade) {
    if (!escapeRopeTransitionCapture || escapeRopeTransitionCapture.direction !== whiteFade.direction) {
      // The player is off the screen and Pikachu hidden. After the load no one has a picture yet, so none is taken.
      // A hole's fade out keeps Pikachu: LeaveMapThroughHoleAnim takes away the player's own picture only.
      const capture = captureOverworldTransition({ player: false, pikachu: animation?.isHole === true && whiteFade.direction === 'out' });
      escapeRopeTransitionCapture = { direction: whiteFade.direction, capture,
        screen: new TransitionScreen(capture.slots, getSpriteIndex()) };
    }
    clear();
    const { capture, screen } = escapeRopeTransitionCapture;
    // The actors stay as captured; the map view is taken again, so water and flowers keep moving.
    drawOverworldTransitionPalette(capture, screen, gbFadeTriple(whiteFade.direction, whiteFade.elapsed - 1, 'white'), true);
    return;
  }
  escapeRopeTransitionCapture = null;
  clear();
  // Solid white between the fades (render's overlay). Nothing goes under it: while the load runs, the old map's
  // tiles are already paired with the new map's palette.
  if (animation?.white === 1) return;
  if (animation?.isHole) { renderHoleScene(animation); return; }
  renderOverworldScene(player.getCameraX(), player.getCameraY(), false, animation?.offsetY ?? 0,
    { drawActors: !animation?.hideDepartureSprites });
}

/** A hole's pictures outside the fades: the upper half of the player (holeHalf), the map alone until S+50 (holeEnterWait),
 *  then the ordinary scene. In the fall that is the player alone: no one else has a picture before the landing's UpdateSprites. */
function renderHoleScene(animation: EscapeRopeAnimation): void {
  const camX = player.getCameraX(), camY = player.getCameraY();
  if (animation.phase === 'holeEnterWait') renderOverworldScene(camX, camY, false, 0, { drawActors: false });
  else renderOverworldScene(camX, camY, false, animation.offsetY, { playerHalf: animation.phase === 'holeHalf' });
}

function renderFlyAnimationScene(): void {
  const animation = flyAnimation;
  clear();
  if (!animation) return;
  const camX = player.getCameraX(), camY = player.getCameraY();
  const oldDisabled = player.imageDisabled;
  player.imageDisabled = animation.birdVisible || animation.phase === 'fadeOut' || animation.phase === 'load'
    || animation.phase === 'entryDelay' || animation.phase === 'fadeIn';
  try { renderOverworldScene(camX, camY); }
  finally { player.imageDisabled = oldDisabled; }
  if (animation.birdVisible && flyBirdSheet) {
    player.renderExternalSprite(flyBirdSheet, animation.direction, animation.walkingPicture,
      animation.offsetX, animation.offsetY, camX, camY);
    if (animation.grassOverBird)
      gameMap.renderGrassOverlay(player.x, player.y, camX, camY,
        (tileset, tileId, x, y) => drawTileRemapped(tileset, tileId, x, y,
          getMapPaletteRegisters().rBGP, getPaletteColors(getActivePalette())));
  }
  if (animation.white > 0) drawFadeOverlay(animation.white);
}

/**
 * The map and its sprites, lowest OAM priority drawn first, each with its grass priority;
 * then the OAM shadows, under every sprite pixel. Ordinarily the NPCs, Pikachu, then the
 * player (slot 0) on top. While ApplyPikachuMovementData has swapped Pikachu into slot 0,
 * the player (slot 15) goes first and Pikachu last; its grass priority is the one latched
 * at the call (zero under the shadow). Draws latched state only — it advances nothing.
 */
interface ScenePicture {
  drawActors?: boolean;
  beforeActors?: () => void;
  beforeBlock?: { bx: number; by: number; id: number; thirds: number };
  /** A hole's half picture: the player's top eight rows, eight pixels lower (renderHoleScene). */
  playerHalf?: boolean;
}
function renderOverworldScene(camX: number, camY: number, invertBg = false, playerOffsetY = 0, picture?: ScenePicture): void {
  const drawActors = picture?.drawActors !== false && !landingSpritesSuppressed;
  // The departure's BG0 lives only until the Dock is left: a later visit loads a fresh map view.
  if (currentMapName !== 'VermilionDock' && getDockDepartureVisual()) clearDockDepartureVisual();
  if (currentMapName === 'VermilionDock') {
    const dockDeparture = getDockDepartureVisual();
    const stage = dockDeparture?.model.stage;
    if (dockDeparture && (stage === 'scrolling' || stage === 'erase') && dockDepartureSmoke && gameMap.tileset) {
      renderDockDepartureOverlay(dockDeparture.model, gameMap.tileset, dockDepartureSmoke);
      return;
    }
    if (stage === 'departed' || (!dockDeparture && hasFlag('SS_ANNE_LEFT'))) {
      renderDockDepartureMap(gameMap, camX, camY, stage === 'departed' ? dockDeparture?.model : undefined);
      if (drawActors) renderFieldActors(camX, camY, invertBg, playerOffsetY, picture?.beforeActors, picture?.playerHalf);
      else { applyOverworldBackgroundPalette(invertBg); picture?.beforeActors?.(); }
      return;
    }
  }
  renderElevatorScene(
    (x, y) => {
      gameMap.render(x, y);
      if (picture?.beforeBlock && picture.beforeBlock.thirds) {
        const ctx = getCtx(), scale = getScale();
        for (let third = 0; third < 3; third++) if (picture.beforeBlock.thirds & (1 << third)) {
          ctx.save();
          // The port draws the field 4 px above the cartridge, so its BG thirds meet at y = 44 and 92.
          const top = third === 0 ? 0 : third * 48 - 4, bottom = third === 2 ? 144 : third * 48 + 44;
          ctx.beginPath(); ctx.rect(0, top * scale, 160 * scale, (bottom - top) * scale); ctx.clip();
          gameMap.renderBlockSnapshot(x, y, picture.beforeBlock.bx, picture.beforeBlock.by, picture.beforeBlock.id);
          ctx.restore();
        }
      }
    },
    (x, y) => {
      if (drawActors) renderFieldActors(x, y, invertBg, playerOffsetY, picture?.beforeActors, picture?.playerHalf);
      else { applyOverworldBackgroundPalette(invertBg); picture?.beforeActors?.(); }
    },
    camX, camY, getElevatorBackgroundScrollY(),
  );
}

function applyOverworldBackgroundPalette(invertBg: boolean): void {
  const bgp = invertBg ? (walkingPoison?.bgp ?? getMapPaletteRegisters().rBGP) : getMapPaletteRegisters().rBGP;
  if (bgp !== 0xe4) applyBgShades(getCtx(), bgp, getPaletteColors(getActivePalette()));
}

function renderFieldActors(camX: number, camY: number, invertBg = false, playerOffsetY = 0, beforeActors?: () => void,
  playerHalf = false): void {
  const registers = getMapPaletteRegisters();
  const bgp = invertBg ? (walkingPoison?.bgp ?? registers.rBGP) : registers.rBGP;
  const colors = getPaletteColors(getActivePalette());
  const palette = bgp === 0xe4 ? null : colors;
  const applyBackgroundPalette = (): void => { if (palette) applyBgShades(getCtx(), bgp, palette); };
  const fishingView = state === 'item_menu' ? bagMenu.fishingView : null;
  applyFishingPlayerOffset(player, fishingView);
  beginSpriteLog();
  const pikachuOnTop = pikachuFollower.movementSwapped;
  const grass = palette === null ? undefined
    : (tileset: HTMLCanvasElement, tileId: number, x: number, y: number): void => {
      drawTileRemapped(tileset, tileId, x, y, bgp, palette);
    };
  const drawPlayer = (): void => {
    player.render(camX, camY - playerOffsetY, playerHalf);
    // The grass overlay does not apply to the half picture (14.4).
    if (playerOffsetY === 0 && !playerHalf) gameMap.renderGrassOverlay(player.x, player.y, camX, camY, grass);
  };
  const drawPikachu = (): void => {
    if (!pikachuFollower.visible) return;
    pikachuFollower.render(camX, camY);
    if (pikachuFollower.movementGrassPriority !== false) {
      gameMap.renderGrassOverlay(pikachuFollower.x, pikachuFollower.y, camX, camY, grass);
    }
  };
  const drawNpcs = (): void => {
    for (const npc of [...npcs, ...getScriptNpcs()]) {
      npc.render(camX, camY);
      gameMap.renderGrassOverlay(npc.x, npc.y, camX, camY, grass);
    }
  };
  const draw = { player: drawPlayer, npcs: drawNpcs, pikachu: drawPikachu };
  const drawActors = (): void => { for (const sprite of spriteDrawOrder(pikachuOnTop)) draw[sprite](); };
  const drawScene = (): void => {
    if (fishingView) drawFishingRod(fishingView); // OAM 39 is behind every ordinary actor.
    drawActors();
    if (fishingView?.bubble) drawExclamationBubble(player.x - camX, player.y - camY - 4);
  };
  drawBehindActors(applyBackgroundPalette, beforeActors ?? (() => {}), () => {
    if (registers.rOBP0 === 0xfe) withOverworldObjectPalette(registers.rOBP0, colors, drawScene);
    else drawScene();
  });
  const sprites = endSpriteLog();
  player.renderLedgeShadow(camX, camY);
  pikachuFollower.renderMovementShadow(camX, camY, sprites);
}

function renderWalkingPoison(): void {
  clear();
  renderOverworldScene(player.getCameraX(), player.getCameraY(), true);
}

function renderBoulderDustScene(): void {
  clear();
  const camX = player.getCameraX(), camY = player.getCameraY();
  // OAM slots 36-39: over the map, behind every actor (the boulder stands on this square).
  renderOverworldScene(camX, camY, false, 0, { beforeActors: () => drawBoulderDust(camX, camY) });
}

function drawBoulderDust(camX: number, camY: number): void {
  const dust = boulderDust;
  if (!dust || !boulderDustSmoke || !dust.animation.smokeVisible) return;
  // The source alternates OBP1 between $e4 and $80 after each one-pixel OAM update.
  const palette = getPaletteColors(getActivePalette());
  const sourcePalette = getPaletteColors('ROUTE');
  // The player's sprite is drawn 4 px above the step square (Player.render), as renderCutScene passes it.
  for (const tile of boulderDustTiles(dust.direction, dust.animation.step, player.x - camX, player.y - camY - 4))
    drawTileRemapped(boulderDustSmoke, 0, tile.x, tile.y,
      dust.animation.objectPalette, palette, sourcePalette);
}

/** The bubble has OAM priority over the map sprites; the portrait UI follows it. */
function renderPikachuEmotionScene(): void {
  const camX = player.getCameraX(), camY = player.getCameraY();
  renderOverworldScene(camX, camY);
  const bubble = pikachuEmotionBubble();
  if (bubble) {
    const x = bubble.x - camX, y = bubble.y - camY - 4;
    const registers = getMapPaletteRegisters();
    withOverworldObjectPalette(registers.rOBP0, getPaletteColors(getActivePalette()), () => {
      if (pikachuEmotionBubbleKind() === 'heart') drawHeartBubble(x, y);
      else drawZzzBubble(x, y);
    });
  }
}

/** Handle an action returned by the overworld controller. */
function beginMapBlockRedraw(options: MapBlockRedrawOptions | MapBlocksRedrawOptions, resume: 'script' | 'mapScript'): void {
  mapBlockRedraw = new MapBlockRedraw(gameMap, player, options);
  mapBlockRedrawResume = resume;
  state = 'map_block_redraw';
}

function beginBoulderDust(boulder: Npc, direction: Direction): void {
  if (boulderDust) throw new Error('boulder dust animation is already active');
  boulderDust = { animation: new BoulderDustAnimation(), boulder, direction,
    spritesWereEnabled: areSpritesUpdateEnabled() };
  setSpritesUpdateEnabled(false); // AnimateBoulderDust saves and holds wUpdateSpritesEnabled.
  state = 'boulder_dust';
}

/** Resume the standing pass after DoBoulderDustAnimation's last Delay3. */
function finishBoulderDustPass(): void {
  const dust = boulderDust;
  if (!dust) throw new Error('boulder dust animation is missing');
  boulderDust = null;
  setSpritesUpdateEnabled(dust.spritesWereEnabled);
  finishBoulderPushDust(dust.boulder); // reset dust/tried, set BIT_PUSHED_BOULDER, restore byte 2=$10
  discardButtonPresses();
  setJoyIgnore('none');
  playSFX('cut');
  state = 'overworld';
  const deps = overworldDeps();
  const action = runMapScript(deps, ow, true, false, false);
  if (action) {
    handleOverworldAction(action);
    if (action.type !== 'vermilionGymDoorRedraw' && action.type !== 'mapBlockRedraw' && action.type !== 'mapBlocksRedraw'
      && action.type !== 'boulderDust' && !pendingEngage)
      player.cancelPrepared();
    return;
  }
  readOverworldJoypad(surfInputMasked());
  restOfPass(deps);
}

function handleOverworldAction(action: OverworldAction): void {
  switch (action.type) {
    case 'safariGameOver':
      startScript(safariZoneGameOverScript());
      break;
    case 'vermilionGymDoorRedraw':
      vermilionGymDoorRedraw = new VermilionGymDoorRedraw(gameMap, player, action.open);
      if (vermilionGymDoorRedraw.done) throw new Error('visible Vermilion Gym door redraw completed before it started');
      vermilionGymDoorPassPending = true;
      state = 'gym_door_redraw';
      break;
    case 'mapBlockRedraw':
    case 'mapBlocksRedraw':
      beginMapBlockRedraw(action, action.resume === 'mapScript' ? 'mapScript' : 'script');
      break;
    case 'boulderDust':
      beginBoulderDust(action.boulder, action.direction);
      break;
    case 'pikachuEmotion':
      startPikachuEmotion(playerParty, currentMapName, pikachuFollower.direction,
        currentMapName === 'BillsHouse' ? { script: getMapScript('BillsHouse'), metBill2: hasFlag('MET_BILL_2') } : undefined);
      state = 'pikachu_emotion';
      break;
    case 'textbox':
      mapDialogue.show(action.text, { kind: action.call, autoBox: action.autoBox, program: action.program });
      stateBeforeMenu = 'overworld';
      state = 'textbox';
      break;
    case 'script':
      startScript(action.commands);
      break;
    case 'startBattle':
      startBattle(action.pokemon);
      break;
    case 'talkToTrainer':
      engageTrainer(action.npc, false);
      break;
    case 'dungeonWarp':
      beginDungeonWarp(action.destMap, action.which);
      break;
    case 'warp':
      if (action.source) ow.warpOrigin = action.source;
      const activeScript = getActiveScript();
      if (state === 'script' && activeScript?.commands[activeScript.index]?.type === 'pushPlayer') {
        resumePushPlayerAfterWarp = true;
      }
      if (gameMap.isWarpPad(player.tileX, player.tileY)) {
        beginWarpPadDeparture(action.destMap, action.destWarpId);
      } else {
        // PlayMapChangeSound: the tile under the player on the warp square picks the sound (V5g3 checkpoint-01).
        warpToMap(action.destMap, action.destWarpId, false, undefined,
          mapChangeSound(gameMap.mapData?.tileset ?? '', gameMap.getTileAt(player.tileX, player.tileY)));
      }
      break;
    case 'connectToMap':
      connectToMap(action.destMap, action.dir, action.offset);
      break;
    case 'trainerEngage': {
      // TrainerEngage → EngageMapTrainer → PlayTrainerMusic, before the bubble
      const music = meetMusicFor(action.npc.data.trainerClass!);
      if (music) {
        cancelPendingMapMusic(); stopMusic();
        playMusic(music);
      }
      pendingEngage = { npc: action.npc, steps: action.steps, facing: action.facing };
      emotionBubble.start(action.npc);
      state = 'emotion_bubble';
      break;
    }
    case 'trainerText':
      // DisplayEnemyTrainerTextAndStartBattle: the text (no music), then StartTrainerBattle
      engageTrainer(action.npc, true);
      break;
    case 'walkingPoison':
      startWalkingPoison(action.first, action.steps);
      break;
    case 'repelExpired':
      const bgp = getMapPaletteRegisters().rBGP;
      walkingPoison = { program: repelExpiredProgram(), bgp, originalBGP: bgp, lateVBlank: false };
      state = 'walking_poison';
      walkingPoison.program.next();
      break;
  }
}

/** Emotion 26's source exit commands; map/UI and sprite updates stay owned by main. */
function pikachuExitDeps() {
  return {
    follower: pikachuFollower,
    playerFacing: player.direction,
    showMapView: () => { captureCurrentUi(drawUiLayer); },
    fontLoadedUpdate: () => fontLoadedUpdateSprites(player, gameMap, uiTiles.tileAt, pikachuFollower),
    closeFrames: () => currentMapCloseFrames(currentMapName, { x: player.mapStepX, y: player.mapStepY }),
    updateSprites: () => { player.syncBikeSprite(); updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower); },
  };
}

/** Start a scripted cutscene — thin wrapper around script controller. */
function startScript(commands: ScriptCommand[]): void {
  initScript(commands);
  ow.doorExitStep = false; // prevent stale auto-step after script ends
  state = "script";
  // Migrated pickups/handlers enter DisplayTextIDInit in the dispatch CPU tick.
  // Scripts that begin with movement retain their verified dispatch frame.
  if (commands[0]?.type === 'npcMovementScript') {
    // RunNPCMovementScript function 0 and JoypadOverworld consume entry 1 in this pass.
    runScript({ textBox, player, gameMap, npcs, playerParty, playerBag, pikachuFollower,
      resetPassClock: () => passClock.reset() }, true);
  } else if (commands[0]?.type === 'displayOpen' || commands[0]?.type === 'monSpritePopup' ||
      (commands[0]?.type === 'callback' && commands.some(cmd => cmd.type === 'displayOpen'))) {
    // Run an instantaneous migrated map-script prefix into its opening in this CPU tick.
    // A movement/async/wait command keeps its index and ends the dispatch here.
    let index: number;
    do {
      index = getActiveScript()!.index;
      runScript({
        textBox, player, gameMap, npcs, playerParty, playerBag, pikachuFollower,
        pcItems,
        getMoney: () => playerMoney, setMoney: amount => { playerMoney = amount; },
        getCoins: () => playerCoins, setCoins: amount => { playerCoins = amount; },
        setTrainerBeaten,
        resetPassClock: () => passClock.reset(),
      }, false);
    } while (getActiveScript() && getActiveScript()!.index !== index);
  } else if (commands[0]?.type === 'wait' && commands[0].native) {
    // DelayFrames starts in the map-script dispatch tick, then services exactly N VBlanks.
    runScript({ textBox, player, gameMap, npcs, playerParty, playerBag, pikachuFollower,
      resetPassClock: () => passClock.reset() }, false);
  }
}

/** Find an NPC by ID (checks both map NPCs and script-created NPCs). */
function findNpc(id: string): Npc | undefined {
  return lookupNpc(id, npcs);
}

/** Check for story triggers when entering a map. */
function checkMapEntryScripts(): void {
  if (currentMapName === "OaksLab" && !hasFlag("GOT_STARTER")) {
    if (hasFlag("OAK_ASKED_TO_CHOOSE_MON")) {
      // Mid-scene: Oak already spoke, player needs to interact with ball
      startScript(buildOaksLabAwaitBallScript());
    } else if (hasFlag("FOLLOWED_OAK_INTO_LAB")) {
      // Player just entered lab — run full intro cutscene
      startScript(buildOaksLabIntroScript());
    }
  }

  // Viridian Mart: ViridianMartScript2 — after the first catch demo, the walking old
  // man replaces OLD_MAN2 in the city (EVENT_SPAWNED_OLD_MAN_1)
  if (currentMapName === "ViridianMart" && martSpawnsOldMan(hasFlag)) {
    setFlag("SPAWNED_OLD_MAN_1");
    hideObject(TOGGLE.OLD_MAN_2);
    showObject(TOGGLE.OLD_MAN_1);
  }

  // Viridian Mart: parcel quest on first visit
  if (currentMapName === "ViridianMart" && !hasFlag("GOT_OAKS_PARCEL")) {
    // ViridianMartDefaultScript's UpdateSprites precedes DisplayTextIDInit.
    updateSprites([...npcs, ...getScriptNpcs()], gameMap, player, pikachuFollower);
    startScript(buildViridianMartParcelScript());
  }
}

export function showStartupError(err: unknown): void {
  console.error("Failed to initialize:", err);
  const msg = err instanceof Error ? err.message : String(err);
  const errorText = document.createElement("pre");
  errorText.style.cssText = "color:white;padding:20px";
  errorText.textContent = `Error: ${msg}`;
  document.body.replaceChildren(errorText);
}

init().catch(showStartupError);
