// Overworld controller — per-frame overworld update logic.
//
// Returns an OverworldAction describing what main.ts should do next (state
// transition, battle start, etc.), or null when no action is needed.

import { overworldRandom } from './overworld_random';
import type { Direction } from '../core';

import type { Player, Interaction } from './player';
import type { GameMap } from './map';
import type { Npc } from './npc';
import { mapTextKind, mapTextCall } from '../text/map_text_calls';
import { getTextProgramData } from '../text/program_data';
import type { PikachuFollower } from '../pikachu/pikachu_follower';
import type { BattlePokemon } from '../battle';
import type { Bag } from '../items';
import type { ScriptCommand } from '../script';
import { isPassPressed, joyHeld } from '../input';
import { updateSprites, recordStepForPikachu, spriteTable } from './sprites';
import { hasFlag, setFlag, getMapScript, setMapScript, isPikachuMapScriptActive,
  setPikachuMapScriptActive } from '../events';
import { setJoyIgnore } from '../input/joy_ignore';
import { getWalkBikeSurfState, isForcedWarp } from './bicycle';
import { playSFX } from '../audio';
import { itemBallScript, hiddenItemScript } from './item_pickup';
import { TOGGLE, toggleableObjectIndex } from './toggleable_objects';
import { encounterStep } from '../battle/encounter';
import { isNoEncounters } from '../debug';
import { shouldPikachuFollow } from '../pikachu';
import { incrementDaycareMonExp } from '../daycare_state';
import { isFieldStatusStarter } from '../pokemon_storage';
import { isPikachuFollowingDisabled } from '../pikachu/pikachu_following';
import { updatePikachuWalking } from '../pikachu/pikachu_happiness';
import { countStep, runStepEnd } from './step_end';
import type { StepCounters, StepEndCheck } from './step_end';
import { beginWalkingPoison } from './walking_poison';
import type { WalkingPoisonPending } from './walking_poison';
import '../story/small_text_handlers';
import '../story/cinnabar_lab';
import '../story/cerulean_small_buildings';
import '../story/summer_beach_house';
import '../story/vermilion_city';
import '../story/ss_anne_kitchen';
import '../story/ss_anne';
import '../story/safari_zone_secret_house';
import '../story/wardens_house';
import '../story/vermilion_small_houses';
import '../story/route12_super_rod_house';
import '../story/fuchsia';
import '../story/saffron';
import '../story/copycats_house';
import { FIGHTING_DOJO } from '../story/fighting_dojo';
import { silphCo1FScript } from '../story/silph_co';
import '../story/magikarp_salesman';
import '../story/machine_gifts';
import '../story/celadon_gifts';
import '../story/celadon_mansion';
import '../story/celadon_mart';
import '../story/rocket_hideout_b4f';
import '../story/pokemon_tower_7f';
import '../story/pewter_gym';
import '../story/cerulean_gym';
import '../story/celadon_gym';
import '../story/fuchsia_gym';
import '../story/saffron_gym';
import '../story/cinnabar_gym';
import '../story/viridian_gym';
import { VERMILION_GYM, vermilionGymSurgeAfterBattle } from '../story/vermilion_gym';
import '../story/route24';
import { ROUTE22_GATE, route22GateScript } from '../story/route22_gate';
import { ROUTE_23, route23Script, route23VictoryRoadReset } from '../story/route23';
import '../story/route16_gate';
import '../story/route16_fly_house';
import '../story/route18_gate';
import '../story/bills_house';
import { billsHouseMapScript, route25ToggleBillsScript } from '../story/bills_house';
import '../story/pokemon_fan_club';
import { POKEMON_FAN_CLUB, pokemonFanClubMapScript } from '../story/pokemon_fan_club';
import '../story/lab_text_handlers';
import '../story/pokecenter';
import '../story/pewter_pokecenter';
import '../story/mart';
import { getTextHandler, getTextScript, displayTextID } from '../story/text_handlers';
import { mapAutoTextBox, applyMapAutoTextBox } from '../text/auto_text_box';
import type { TextHandlerContext } from '../story/text_handlers';
import { getOwnedCount } from '../pokedex_state';
import { bookshelfContext, interactionDisplay } from '../story/hidden_events';
import { buildOakGrassScript, palletTownScript } from '../story/pallet_town';
import { PEWTER_CITY, pewterCityScript } from '../story/pewter_city';
import { MUSEUM_1F, museum1FScript } from '../story/museum_1f';
import { SAFARI_ZONE_GATE, safariZoneGateMapScript, safariZoneCheckStep } from '../story/safari_zone';
import { PEWTER_GYM, pewterGymBrockPostBattle } from '../story/pewter_gym';
import { CERULEAN_GYM, ceruleanGymMistyPostBattle } from '../story/cerulean_gym';
import { CELADON_GYM, celadonGymErikaPostBattle } from '../story/celadon_gym';
import { FUCHSIA_GYM, fuchsiaGymKogaPostBattle } from '../story/fuchsia_gym';
import { SAFFRON_GYM, saffronGymSabrinaPostBattle } from '../story/saffron_gym';
import { VIRIDIAN_GYM, viridianGymGiovanniPostBattle } from '../story/viridian_gym';
import { ROUTE_24, ROUTE24_AFTER_ROCKET, ROUTE24_PLAYER_MOVING, route24RocketText, route24RocketWon } from '../story/route24';
import { SAFFRON_GATES, SAFFRON_GATE_DEFAULT, SAFFRON_GATE_PLAYER_MOVING, saffronGatePlayerMovingEnd, saffronGateTrigger }
  from '../story/saffron_gate';
import {
  VIRIDIAN_CITY, viridianCityStep, buildSleepingOldManScript, buildGymLockedScript,
  buildOldMan2Script,
} from '../story/viridian_city';
import { TRAINER_MAPS, TRAINER_SCRIPT, trainerMapScript, trainerTalkedTo, startTrainerWalkUp } from './map_trainers';
import { replaceVermilionGymDoorBlock } from './vermilion_gym_door';
import { mtMoonB2FScript } from './mt_moon_b2f';
import { rocketHideoutB4FScript } from './rocket_hideout_b4f';
import { ceruleanCityScript } from './cerulean_city';
import { vermilionCityScript } from './vermilion_city';
import { canRunVermilionDockMapScript, vermilionDockMapScript, ssAnne2FScript, ssAnneCaptainRoomMapScript } from './ss_anne';
import { route22Script } from './route22';
import { POKEMON_TOWER_2F, pokemonTower2FScript } from './pokemon_tower_2f';
import { pokemonTower5FScript } from './pokemon_tower_5f';
import { pokemonTower6FScript } from './pokemon_tower_6f';
import { pokemonTower7FScript } from './pokemon_tower_7f';
import { VERMILION_CITY } from '../story/vermilion_city';
import { CINNABAR_ISLAND, cinnabarIslandScript } from '../story/cinnabar_island';
import { noBattles } from './no_battles';
import type { TrainerSightState, TrainerScriptAction } from './map_trainers';
import { setSpriteIndex } from './sprite_index';
import { tryPushingBoulder, boulderReadyForDust } from './boulder';
import { route20SeafoamReset, seafoamB3FTable, seafoamB4FTable, seafoamFloorScript, type CurrentDeps } from './seafoam_islands';
import type { DungeonWarpAction } from './dungeon_warp';
import {
  buildOaksLabRivalBattleScript,
} from '../story/oaks_lab';
import { elevatorConfig, initializeElevatorMats, type ElevatorWarpOrigin } from './elevator';
import { GAME_CORNER_ROCKET_BATTLE, GAME_CORNER_ROCKET_EXIT, gameCornerRocketWonScript,
  selectLuckySlotHiddenEventIndex } from '../story/game_corner';
import '../story/game_corner_prize_room';
import { route16Script, ROUTE_16 } from '../story/route16';
import { ROUTE16_GATE_1F, route16Gate1FScript } from '../story/route16_gate';
import { ROUTE18_GATE_1F, route18Gate1FScript } from '../story/route18_gate';
import { route12Script, ROUTE_12 } from '../story/route12';
import { cardKeyDoorInFront, silphCoGateCallback } from './silph_co_doors';
import { pokemonMansion3FHoleFall, pokemonMansionDoorCallback } from './pokemon_mansion';
import type { MansionDoorWrite } from './pokemon_mansion';
// I1 checkpoint-04a: Victory Road's switch doors and its floor script (victory_road.ts).
import {
  VICTORY_ROAD_FLOORS, victoryRoad3FHoleCheck, victoryRoadBattleResult, victoryRoadDoorCallback, victoryRoadSwitchPass,
  type VictoryRoadDoorWrite,
} from './victory_road';
import { ELITE_FOUR_ROOMS, eliteFourDoorCallback, eliteFourScript, indigoPlateauLobbyReset } from './elite_four';
import { LANCES_ROOM, lancesRoomBlockCallback, lancesRoomScript } from './lances_room';
import type { LancesRoomBlockWrite } from './lances_room';
import { CHAMPIONS_ROOM, championsRoomScript } from './champions_room';
import { silphCo7FScript } from './silph_co_7f';
import { silphCo11FScript } from './silph_co_11f';
import { fightingDojoScript } from './fighting_dojo';
import { cinnabarGymScript } from './cinnabar_gym';
import { CINNABAR_GYM } from '../story/cinnabar_gym';
import type { MapBlock } from './map_block_redraw';
import type { SilphCoDoor } from './silph_co_doors';
import '../story/route12_gate';
import '../story/route11_gate';
import '../story/route15_gate';

// ── Types ─────────────────────────────────────────────────────────────

/** Mutable state tracked across overworld frames. `seenByTrainer` / `engagedNpc` are
 *  BIT_SEEN_BY_TRAINER and wSpriteIndex (map_trainers.ts). */
export interface OverworldState extends StepCounters, TrainerSightState {
  /** wCurrentMapScriptFlags BIT_CUR_MAP_LOADED_1: EnterMap and battles set it; a connection does not (home/overworld.asm).
   *  Vermilion City's trash roll consumes it. */
  curMapLoaded1: boolean;
  /** wCurrentMapScriptFlags BIT_CUR_MAP_LOADED_2: EnterMap/battle set; Route 25 and Vermilion City consume it. */
  curMapLoaded2: boolean;
  /** wLuckySlotHiddenEventIndex, drawn on GameCorner's BIT_CUR_MAP_LOADED_2 callback; not saved. */
  luckySlotHiddenEventIndex: number;
  /** wDestinationWarpID (wram.asm, inside wMainDataStart..wMainDataEnd); connections retain it. */
  destinationWarpId: number;
  /** WarpFound2's last walking source, zero-based like the ROM warp table. */
  warpOrigin: ElevatorWarpOrigin | null;
  /** BIT_CUR_MAP_USED_ELEVATOR, consumed by the next map-script pass. */
  elevatorShakeArmed: boolean;
  doorExitStep: boolean;
  surfStep: Direction | null;
  surfStepInProgress: boolean;
  surfClearPass: boolean;
  surfWalkOffPending: boolean;
  justWarped: boolean;
  pikachuDeferredSpawn: boolean;
  standingOnWarp: boolean;
  /** BIT_STANDING_ON_WARP as the warp just taken leaves it, on maps that run ExtraWarpCheck
   *  (null elsewhere, and once handleWarpLoad consumes it). The collision path keeps it
   *  (CheckWarpsCollision → WarpFound2); the no-collision path keeps it for a door or an
   *  extra-check tile and clears it for a non-door warp tile (IsPlayerStandingOnDoorTileOrWarpTile). */
  warpStandingBit: boolean | null;
  interactedNpc: Npc | null;
  /** wCardKeyDoor{X,Y}, retained until the loaded-map callback consumes the opened door. */
  cardKeyDoor: SilphCoDoor | null;
  /** Locked doors still queued for this floor's sequential loaded-map redraw. */
  silphCoDoorsToClose: SilphCoDoor[];
  /** Pokémon Mansion blocks still queued for this floor's sequential redraw (pokemon_mansion.ts). */
  mansionDoorWrites: MansionDoorWrite[];
  /** Victory Road blocks still queued for this floor's sequential redraw: only the open doors (victory_road.ts). */
  victoryRoadDoorWrites: VictoryRoadDoorWrite[];
  /** Lance's entrance blocks still queued for LancesRoom's sequential redraw, (2,6) then (3,6) (lances_room.ts). */
  lancesRoomBlockWrites: LancesRoomBlockWrite[];
}

/** Dependencies passed from main.ts each frame. */
export interface OverworldDeps {
  player: Player;
  gameMap: GameMap;
  npcs: Npc[];
  pikachuFollower: PikachuFollower;
  playerParty: BattlePokemon[];
  playerBag: Bag;
  getPlayerCoins?: () => number;
  getMoney?: () => number;
  setMoney?: (amount: number) => void;
  defeatedTrainers?: Set<string>;
  /** The ChampionsRoom's SetBattleAnimation: wOptions' BIT_BATTLE_ANIMATION cleared, so animations are ON (main.ts's options). */
  setBattleAnimationOn?: () => void;
  currentMapName: string;
  findNpc: (id: string) => Npc | undefined;
  onPokecenterHeal?: () => void;
}

/** Actions returned to main.ts for state transitions. */
export type OverworldAction =
  | { type: 'safariGameOver' }
  | { type: 'repelExpired' }
  | { type: 'vermilionGymDoorRedraw'; open: boolean }
  | { type: 'mapBlockRedraw'; x: number; y: number; block: number; sound?: string; soundAfter?: string; resume: 'mapScript' }
  | { type: 'mapBlocksRedraw'; blocks: readonly MapBlock[]; resume: 'mapScript' }
  | { type: 'boulderDust'; boulder: Npc; direction: Direction }
  | { type: 'pikachuEmotion' }
  | { type: 'textbox'; text: string; call?: 'text' | 'printText'; autoBox?: boolean; program?: string }
  | { type: 'script'; commands: ScriptCommand[] }
  | DungeonWarpAction
  | { type: 'startBattle'; pokemon: BattlePokemon }
  | { type: 'talkToTrainer'; npc: Npc }
  | { type: 'warp'; destMap: string; destWarpId: number; source?: ElevatorWarpOrigin }
  | { type: 'connectToMap'; destMap: string; dir: 'north' | 'south' | 'east' | 'west'; offset: number }
  | ({ type: 'walkingPoison' } & WalkingPoisonPending)
  | TrainerScriptAction
  ;

// Direction-to-connection mapping
const DIR_TO_CONN = {
  up: 'north',
  down: 'south',
  left: 'west',
  right: 'east',
} as const;
const ROCKET_HIDEOUT_PLAYER_SPINNING = 3;
const VIRIDIAN_GYM_PLAYER_SPINNING = 4;

/** Create a fresh OverworldState. */
export function createOverworldState(): OverworldState {
  return {
    curMapLoaded1: true,
    curMapLoaded2: true,
    luckySlotHiddenEventIndex: 0,
    destinationWarpId: 0,
    warpOrigin: null,
    elevatorShakeArmed: false,
    doorExitStep: false,
    surfStep: null,
    surfStepInProgress: false,
    surfClearPass: false,
    surfWalkOffPending: false,
    justWarped: false,
    pikachuDeferredSpawn: false,
    standingOnWarp: false,
    warpStandingBit: null,
    stepCounter: 0,
    encounterCooldown: 0,
    interactedNpc: null,
    cardKeyDoor: null,
    silphCoDoorsToClose: [],
    mansionDoorWrites: [],
    victoryRoadDoorWrites: [],
    lancesRoomBlockWrites: [],
    seenByTrainer: false,
    engagedNpc: null,
  };
}

// ── Main update ───────────────────────────────────────────────────────

/**
 * Run one overworld pass (every two frames, walk_pace.ts), after main.ts has read the
 * joypad (readJoypad on standing passes). Returns an action for main.ts, or null. The
 * NPCs and Pikachu update inside the player's pass, where the ASM's loop calls
 * UpdateSprites.
 */
export function updateOverworld(
  deps: OverworldDeps,
  ow: OverworldState,
): OverworldAction | null {
  const { player, gameMap, npcs, pikachuFollower } = deps;
  player.finishLanding();
  const sprites = (): void => updateSprites(npcs, gameMap, player, pikachuFollower);

  // Door exit auto-step: after warping onto a door tile, walk one step down
  // before resuming normal player control (matches assembly PlayerStepOutFromDoor).
  if (ow.doorExitStep) {
    if (player.isMoving) {
      player.update(gameMap, npcs, null, sprites);
      if (player.justFinishedStep) {
        const action = handleStepComplete(deps, ow, true);
        ow.doorExitStep = false;
        if (ow.pikachuDeferredSpawn) {
          pikachuFollower.visible = true;
          pikachuFollower.spawn(player.x, player.y, player.direction);
          ow.pikachuDeferredSpawn = false;
        }
        return action;
      }
    } else {
      // PlayerStepOutFromDoor uses one simulated DOWN press; GetSimulatedInput clears
      // wSimulatedJoypadStatesIndex before CollisionCheckOnLand, so walls and sprites
      // still block it and run the ordinary one-shot collision sound path.
      player.update(gameMap, npcs, 'down', sprites, () => spriteTable(player, npcs, pikachuFollower));
      // A visible follower tracks the door step just like an ordinary simulated step.
      if (player.justStartedStep && pikachuFollower.visible) recordStepForPikachu(player, pikachuFollower);
      if (player.justCollided) {
        // A blocked simulated press turns the player down and returns to normal control.
        ow.doorExitStep = false;
        if (ow.pikachuDeferredSpawn) {
          pikachuFollower.visible = true;
          pikachuFollower.spawn(player.x, player.y, player.direction);
          ow.pikachuDeferredSpawn = false;
        }
      }
    }
    return null;
  }

  // Check for NPC/sign/item interaction first (takes priority over Pikachu)
  const interaction = player.checkInteraction(gameMap, npcs, hasFlag, deps.playerBag.getCount('COIN_CASE') > 0);
  if (interaction) {
    // BIT_SEEN_BY_TRAINER closes .displayDialogue (signs, sprites) after its UpdateSprites;
    // hidden events and bookshelves are found before it (A1c, an adjacent trainer only)
    if (ow.seenByTrainer && !foundBeforeDialogue(interaction)) {
      sprites();
      return null;
    }
    return handleInteraction(interaction, deps, ow);
  }

  // Check for Pikachu interaction only if no other interaction found
  if (isPassPressed('a') && !player.isBusy && pikachuFollower.visible) {
    const facing = player.getFacingTile();
    const px = pikachuFollower.tileX, py = pikachuFollower.tileY;
    if (facing.tx >= px && facing.tx < px + 2 &&
        facing.ty >= py && facing.ty < py + 2) {
      if (ow.seenByTrainer) {
        sprites();
        return null;
      }
      // IsSpriteInFrontOfPlayer sets its BIT_FACE_PLAYER; the box's UpdateSprites turns it
      setSpriteIndex(15);
      pikachuFollower.requestFacePlayer();
      return { type: 'pikachuEmotion' };
    }
  }

  if (player.isSpinnerCompletionPass) {
    player.finishSpinner();
    player.runSpinnerCompletionPass(sprites);
    setMapScript(deps.currentMapName, TRAINER_SCRIPT.DEFAULT);
  } else if (player.isSpinning && !player.isMoving) {
    const input = player.nextSpinnerInput();
    if (!input) throw new Error('spinner script reached input with no simulated direction remaining');
    player.simulatedPass(input.entry, input.collide, sprites, gameMap, npcs,
      () => spriteTable(player, npcs, pikachuFollower));
  } else if (player.isSimulatedWalk && !player.isMoving) {
    // A current's presses (GetSimulatedInput without a spinner). A press is read on a standing pass. Once the presses
    // have run out, the next standing pass is AreInputsSimulated's .doneSimulating: one empty pass, no movement.
    const input = player.nextSimulatedWalkInput();
    if (input) {
      // CollisionCheckOnWater returns at once while the walk runs; on land only the last press tests collision.
      player.simulatedPass(input.entry, input.collide && getWalkBikeSurfState() !== 2, sprites, gameMap, npcs,
        () => spriteTable(player, npcs, pikachuFollower));
    } else {
      player.endSimulatedWalk();
      player.update(gameMap, npcs, null, sprites, () => spriteTable(player, npcs, pikachuFollower));
    }
  } else if (ow.surfStep !== null || ow.surfStepInProgress) {
    if (ow.surfStep !== null) {
      const direction = ow.surfStep;
      ow.surfStep = null;
      ow.surfStepInProgress = true;
      player.simulatedPass(direction, getWalkBikeSurfState() !== 2, sprites, gameMap, npcs,
        () => spriteTable(player, npcs, pikachuFollower));
    } else {
      player.update(gameMap, npcs, null, sprites, () => spriteTable(player, npcs, pikachuFollower));
    }
    if (player.justFinishedStep || player.justCollided) {
      ow.surfStepInProgress = false;
      ow.surfClearPass = true;
      if (ow.pikachuDeferredSpawn) {
        pikachuFollower.surfDismountPending = false;
        pikachuFollower.visible = shouldPikachuFollow(deps.playerParty);
        if (pikachuFollower.visible) pikachuFollower.spawnAtState(player.x, player.y, 'down', 0);
        ow.pikachuDeferredSpawn = false;
      }
    }
  } else if (ow.surfClearPass) {
    player.update(gameMap, npcs, null, sprites, () => spriteTable(player, npcs, pikachuFollower));
    ow.surfClearPass = false;
    setJoyIgnore('none');
  } else {
    if (player.isSpinning && player.isMoving && !player.consumeSpinnerMovementPassReady()) {
      player.spinnerArrowTick(gameMap, true);
      return null; // CopyVideoData's four DelayFrames finish before this movement pass resumes.
    }
    player.update(gameMap, npcs, undefined, sprites, () => spriteTable(player, npcs, pikachuFollower));
  }

  if (ow.surfWalkOffPending && player.justFinishedStep) {
    ow.surfWalkOffPending = false;
    pikachuFollower.surfDismountPending = false;
    pikachuFollower.visible = shouldPikachuFollow(deps.playerParty);
    if (pikachuFollower.visible) pikachuFollower.spawnAtState(player.x, player.y, 'down', 0);
  }

  // Deferred Pikachu spawn: show Pikachu on the player's first step after a blackout warp
  // (doorExitStep handles this for normal door exits, but blackout skips that system)
  if (ow.pikachuDeferredSpawn && player.justStartedStep && !ow.surfStepInProgress) {
    pikachuFollower.visible = true;
    pikachuFollower.spawn(player.stepStartX, player.stepStartY, player.direction);
    ow.pikachuDeferredSpawn = false;
  }

  // Pikachu follows each step from where it started
  if (player.startedFollowStep && pikachuFollower.visible) {
    recordStepForPikachu(player, pikachuFollower);
  }

  // Collision-based warp: player is on a non-instant warp tile and pressed into
  // a wall/edge. Apply the function 2 carpet test to the supported ship path and B1F.
  if (ow.standingOnWarp && player.justCollided && getWalkBikeSurfState() !== 2) {
    const warp = gameMap.getWarpAt(player.tileX, player.tileY);
    const extraCheck = gameMap.usesFunction1WarpCheck()
      ? gameMap.isFacingOutOfMap(player.tileX, player.tileY, player.direction)
      : gameMap.usesFunction2CarpetCheck()
        ? gameMap.isExtraWarpTileInFrontOfPlayer(player.tileX, player.tileY, player.direction)
        : !gameMap.usesExtraWarpCheck()
          || gameMap.isExtraWarpTileInFrontOfPlayer(player.tileX, player.tileY, player.direction);
    if (warp && extraCheck) {
      ow.standingOnWarp = false;
      ow.warpStandingBit = gameMap.usesExtraWarpCheck() ? true : null;
      const index = gameMap.getWarpIndexAt(player.tileX, player.tileY);
      return { type: 'warp', destMap: warp.destMap, destWarpId: warp.destWarpId,
        ...(index < 0 ? {} : { source: { mapName: deps.currentMapName, warpId: index } }) };
    }
  }

  // NewBattle runs on a turning pass too; turns do not count down the cooldown.
  if (player.justTurned) {
    const action = checkEncounter(deps, ow);
    if (action) return action;
  }

  // Each ordinary step, and each simulated half of a ledge hop.
  if (player.justFinishedStep) {
    // StepCountCheck skips a step while BIT_SCRIPTED_MOVEMENT_STATE is set: a current's walk runs with it set until its
    // empty pass, and the step that ends on the walk's last press is one of its steps. stepWasSimulated only covers the
    // pass that starts a step, so the walk's own flag is read here as well.
    const stepAction = handleStepComplete(deps, ow, player.stepWasSimulated || player.isSimulatedWalk);
    if (stepAction) return stepAction;
  }

  return null;
}

/** CheckForHiddenEventOrBookshelfOrCardKeyDoor's finds, which come before `.displayDialogue`. */
function foundBeforeDialogue(interaction: Interaction): boolean {
  return 'item' in interaction || 'scriptId' in interaction || 'program' in interaction
    || ('text' in interaction && interaction.preDialogue === true);
}

/**
 * START while BIT_SEEN_BY_TRAINER is set: `.displayDialogue` runs UpdateSprites, then sees the
 * bit and ends the pass (no menu). Only reachable with an adjacent trainer (A1c).
 */
export function seenStartPressed(deps: OverworldDeps): void {
  setSpriteIndex(0);
  updateSprites(deps.npcs, deps.gameMap, deps.player, deps.pikachuFollower);
}

/**
 * The end of the spotting pass after EmotionBubble (CheckFightingMapTrainers): its
 * UpdateSprites, then the walk-up (TrainerWalkUpToPlayer) and the joypad mask. The caller
 * then runs the rest of the pass under that mask.
 */
export function finishTrainerEngage(
  deps: OverworldDeps,
  engage: { npc: Npc; steps: number; facing: Direction },
): void {
  updateSprites(deps.npcs, deps.gameMap, deps.player, deps.pikachuFollower);
  startTrainerWalkUp(engage.npc, engage.steps, engage.facing, deps.player);
}

// ── Interaction handling ──────────────────────────────────────────────

function textContext(deps: OverworldDeps, shopItems?: string[], ow?: OverworldState, eventIndex?: number,
  textId?: number): TextHandlerContext {
  return { hasFlag, bag: deps.playerBag, ownedCount: getOwnedCount(),
    party: deps.playerParty, facing: deps.player.direction, findNpc: deps.findNpc,
    step: { x: deps.player.mapStepX, y: deps.player.mapStepY }, onHeal: deps.onPokecenterHeal, shopItems,
    ...(eventIndex === undefined ? {} : { eventIndex }),
    ...(textId === undefined ? {} : { textId }),
    ...(ow ? { luckySlotHiddenEventIndex: ow.luckySlotHiddenEventIndex } : {}),
    ...(deps.getPlayerCoins ? { playerCoins: deps.getPlayerCoins() } : {}),
    ...(deps.getMoney ? { getMoney: deps.getMoney } : {}),
    ...(deps.setMoney ? { setMoney: deps.setMoney } : {}),
    ...(ow ? { onMapLoaded1: () => { ow.curMapLoaded1 = true; }, onMapLoaded2: () => { ow.curMapLoaded2 = true; } } : {}) };
}

/** `ow` for people, as for hidden events: a text may set BIT_CUR_MAP_LOADED_1 (Blaine's second TM38 offer). */
function handlerAction(textId: number | undefined, deps: OverworldDeps, shopItems?: string[], ow?: OverworldState): OverworldAction | null {
  const alternate = deps.currentMapName === 'OaksLab' ? hasFlag('PALLET_AFTER_GETTING_POKEBALLS_2')
    : deps.currentMapName === 'ViridianMart' && hasFlag('OAK_GOT_PARCEL');
  const call = mapTextCall(deps.currentMapName, textId, undefined, alternate);
  // A table entry that prints a text_far and then continues in text_asm or sound_cry_pidgeot is code too:
  // its registered handler runs the whole entry. So is a text_asm PrintText wrapper (the Bike Shop woman) on a
  // map with auto text boxes, where the textbox path below has no program. Without a handler, both keep that path.
  const hasCodeTail = call?.call === 'text'
      && getTextProgramData().programs[call.program]?.some(op => op.op === 'asm' || op.op === 'cry');
  const handler = call?.call === 'handler' || call?.call === 'printText' || hasCodeTail ? getTextHandler(deps.currentMapName, textId)
    : call?.call === 'script' ? getTextScript(call.script) : undefined;
  if (!handler) return null; // unmigrated/excluded callers retain their existing path
  return { type: 'script', commands: applyMapAutoTextBox(handler(textContext(deps, shopItems, ow, undefined, textId)), deps.currentMapName) };
}

/** Handle a player interaction (NPC talk, sign read, item pickup, script trigger). */
function handleInteraction(interaction: Interaction, deps: OverworldDeps, ow: OverworldState): OverworldAction | null {
  const { currentMapName } = deps;

  if ('scriptId' in interaction && interaction.scriptId === 'CARD_KEY_DOOR') {
    const door = cardKeyDoorInFront(deps.gameMap, currentMapName, deps.player);
    if (!door) return null;
    if (deps.playerBag.getCount('CARD_KEY') === 0)
      return { type: 'script', commands: displayTextID([{ type: 'printText', program: 'CardKeyFailText', box: 'keep' }]) };

    deps.player.clearMovingDirection();
    return { type: 'script', commands: [
      ...displayTextID([{ type: 'printText', program: 'CardKeySuccessText', box: 'keep' }]),
      { type: 'redrawBlock', x: door.x, y: door.y, block: door.openBlock ?? 0x0e, soundAfter: 'go_inside' },
      { type: 'callback', fn: () => { ow.cardKeyDoor = door; ow.curMapLoaded1 = true; } },
    ] };
  }

  if ('npc' in interaction) {
    ow.interactedNpc = interaction.npc;
    const npcData = interaction.npc.data;

    // Starter/story balls have no item and keep their own handlers.
    if (npcData.item && !interaction.npc.hidden) {
      // PickUpItem: the sprite's entry in wToggleableObjectList. Every item ball has one.
      const toggle = npcData.objectId === undefined ? null : toggleableObjectIndex(currentMapName, npcData.objectId);
      if (toggle === null) throw new Error(`item ball ${currentMapName}:${npcData.id} has no toggle`);
      return { type: 'script', commands: itemBallScript(toggle, npcData.item) };
    }

    // Trainer not yet beaten: before-battle text, then the battle (home/trainers.asm
    // TalkToTrainer). The beaten flag is set only after a win (EndTrainerBattle).
    if (npcData.trainerClass && npcData.trainerParty !== undefined && !npcData.defeated) {
      trainerTalkedTo(currentMapName);
      return { type: 'talkToTrainer', npc: interaction.npc };
    }

    const handler = handlerAction(npcData.textId, deps, npcData.shopItems, ow);
    if (handler) return handler;
    // Table 1's clerk still says the parcel reminder. Table 2 is the mart script.
    if (currentMapName === 'ViridianMart' && npcData.textId === 1 && !hasFlag('OAK_GOT_PARCEL'))
      return { type: 'script', commands: displayTextID([{ type: 'printText', program: 'ViridianMartClerkSayHiToOakText', box: 'keep' }]) };

    // A beaten trainer says their after-battle text (TalkToTrainer, flag set).
    const text = npcData.defeated ? (npcData.afterBattleText ?? npcData.dialogue) : npcData.dialogue;
    const alternate = currentMapName === 'OaksLab' ? hasFlag('PALLET_AFTER_GETTING_POKEBALLS_2')
      : currentMapName === 'ViridianMart' && hasFlag('OAK_GOT_PARCEL');
    const call = mapTextKind(currentMapName, npcData.textId, undefined, alternate);
    const noAuto = !mapAutoTextBox(currentMapName);
    const pointerCall = mapTextCall(currentMapName, npcData.textId, undefined, alternate);
    const directPointer = pointerCall?.call === 'text' || pointerCall?.call === 'printText' ? pointerCall : undefined;
    const programCall = directPointer && (noAuto || currentMapName === 'DiglettsCaveRoute11' || currentMapName === 'Route16' || !text)
      ? directPointer : undefined;
    // Rocket Hideout B4F's James/Jessie pointers 2 and 3 and Tower 7F's pointers 1 and 2 are bare text_end calls.
    // They still run DisplayTextID and close the empty box, even though the extracted dialogue strings are empty.
    const emptyJessieJamesText =
      (currentMapName === 'RocketHideoutB4F' && (npcData.textId === 2 || npcData.textId === 3)) ||
      (currentMapName === 'PokemonTower7F' && (npcData.textId === 1 || npcData.textId === 2));
    // Unhandled empty NPC entries have no display program. The Route 2 trade kid
    // returns above through its registered text handler.
    if (!text && !programCall && !emptyJessieJamesText) {
      ow.interactedNpc = null;
      return null;
    }
    return { type: 'textbox', text, ...(call ? { call } : {}), ...(noAuto ? { autoBox: false } : {}),
      ...(programCall ? { program: programCall.program } : {}) };
  }

  if ('scriptId' in interaction || 'program' in interaction) {
    const commands = interactionDisplay(interaction,
      textContext(deps, undefined, ow, 'eventIndex' in interaction ? interaction.eventIndex : undefined),
      bookshelfContext(deps.player, deps.gameMap));
    return commands ? { type: 'script', commands } : null;
  }

  if ('item' in interaction) {
    return { type: 'script', commands: hiddenItemScript(interaction.flag, interaction.item) };
  }

  // Sign or bookshelf text
  const handler = handlerAction(interaction.textId, deps);
  if (handler) return handler;
  const call = mapTextKind(currentMapName, interaction.textId);
  return { type: 'textbox', text: interaction.text, ...(call ? { call } : {}) };
}

// ── Step-complete checks ──────────────────────────────────────────────

/** RunMapScript, before Joypad, on every standing pass. */
export function runMapScript(deps: OverworldDeps, ow: OverworldState, force = false, battleLost = false,
  tryBoulder = true): OverworldAction | null {
  const { player, npcs, pikachuFollower, playerParty, currentMapName } = deps;
  if (!force && !player.mapScriptBoundary) return null;

  // RunMapScript always tries the generic strength boulder before NPC movement and map scripts.
  if (tryBoulder) tryPushingBoulder({ player, gameMap: deps.gameMap, npcs, pikachuFollower });
  const boulder = boulderReadyForDust(npcs);
  if (boulder) return { type: 'boulderDust', boulder, direction: player.direction };

  // BluesHouse_Script and PalletTown_Script's resting bodies have no trigger square: they run on every
  // zero-counter pass, the arrival pass on a door included (JoypadOverworld precedes PlayerStepOutFromDoor).
  // BluesHouse_Script dispatches with `xor a`, so its default script runs every pass (note 93 §22.1).
  if (currentMapName === 'BluesHouse') setFlag('ENTERED_BLUES_HOUSE');
  if (currentMapName === 'PalletTown') {
    palletTownScript(() => updateSprites(npcs, deps.gameMap, player, pikachuFollower));
  }
  silphCo1FScript(currentMapName, npcs, () => updateSprites(npcs, deps.gameMap, player, pikachuFollower));
  // H1 checkpoint-02a: Route20_Script's reset comes first, before doorExitStep and the trainers; a Seafoam floor's boulder check.
  const seafoamUpdate = () => updateSprites(npcs, deps.gameMap, player, pikachuFollower);
  route20SeafoamReset(currentMapName, npcs, seafoamUpdate);
  route23VictoryRoadReset(currentMapName, ow, seafoamUpdate);
  // H2 checkpoint-01: CinnabarIsland_Script resets its two events on every pass, the arrival pass on a door included.
  if (currentMapName === CINNABAR_ISLAND) {
    const commands = cinnabarIslandScript({ x: player.mapStepX, y: player.mapStepY }, deps.playerBag);
    if (commands) return { type: 'script', commands };
  }
  // H1 checkpoint-02b: a hole's fall ends the script here (IsPlayerOnDungeonWarp is the floor script's last call).
  const floor = seafoamFloorScript(currentMapName, npcs, seafoamUpdate, { x: player.mapStepX, y: player.mapStepY }, battleLost);
  if (floor.fall) return floor.fall;
  // The current (H1 checkpoint-03): B3F's table runs after a drop or a pass with no push and no fall; B4F's on every pass.
  const current: CurrentDeps = { player, ow, npcs, updateSprites: seafoamUpdate, pikachu: pikachuFollower, party: playerParty, battleLost };
  if (floor.table && currentMapName === 'SeafoamIslandsB3F') seafoamB3FTable(current);
  if (currentMapName === 'SeafoamIslandsB4F') seafoamB4FTable(current);
  if (currentMapName === 'GameCorner') {
    if (ow.curMapLoaded2) {
      ow.curMapLoaded2 = false;
      ow.luckySlotHiddenEventIndex = selectLuckySlotHiddenEventIndex(overworldRandom(0));
    }
    if (ow.curMapLoaded1) {
      ow.curMapLoaded1 = false;
      if (!hasFlag('EVENT_FOUND_ROCKET_HIDEOUT'))
        return { type: 'mapBlockRedraw', x: 8, y: 2, block: 0x2a, resume: 'mapScript' };
    }
    const mapScript = getMapScript('GameCorner');
    if (mapScript === GAME_CORNER_ROCKET_BATTLE) {
      if (battleLost) {
        setJoyIgnore('none');
        setMapScript('GameCorner', 0);
        return null;
      }
      return { type: 'script', commands: gameCornerRocketWonScript(player.mapStepX, player.mapStepY) };
    }
    if (mapScript === GAME_CORNER_ROCKET_EXIT) {
      const rocket = npcs.find(npc => npc.data.id === 'rocket');
      if (rocket?.movement.scripted) return null;
      return { type: 'script', commands: [
        { type: 'joyIgnore', mask: 'none' },
        { type: 'hideObject', toggle: TOGGLE.GAME_CORNER_ROCKET },
        { type: 'callback', fn: () => {
          ow.curMapLoaded1 = true;
          ow.curMapLoaded2 = true;
          setMapScript('GameCorner', 0);
        } },
      ] };
    }
  }
  if (currentMapName === 'RocketHideoutB1F' && ow.curMapLoaded1) {
    ow.curMapLoaded1 = false;
    const entered = hasFlag('EVENT_ENTERED_ROCKET_HIDEOUT');
    const defeatedRocket5 = hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_1_TRAINER_4');
    return { type: 'mapBlockRedraw', x: 12, y: 8, block: entered || defeatedRocket5 ? 0x0e : 0x54,
      ...(defeatedRocket5 && !entered ? { sound: 'go_inside' } : {}), resume: 'mapScript' };
  }
  if (currentMapName === 'RocketHideoutB2F' || currentMapName === 'RocketHideoutB3F' || currentMapName === 'ViridianGym') {
    const spinningScript = currentMapName === 'ViridianGym'
      ? VIRIDIAN_GYM_PLAYER_SPINNING : ROCKET_HIDEOUT_PLAYER_SPINNING;
    const script = getMapScript(currentMapName);
    if (script === spinningScript) {
      if (player.spinnerDone) {
        setJoyIgnore('none');
        player.beginSpinnerCompletionPass();
      } else {
        player.spinnerArrowTick(deps.gameMap);
      }
      return null;
    }
    if (script === TRAINER_SCRIPT.DEFAULT) {
      const movement = deps.gameMap.getSpinnerMovementAt(player.mapStepX, player.mapStepY);
      if (movement) {
        player.startSpinner(movement);
        playSFX('arrow_tiles');
        setMapScript(currentMapName, spinningScript);
        return null;
      }
    }
  }
  const silphDoorAction = silphCoGateCallback(deps, ow, battleLost);
  if (silphDoorAction) return silphDoorAction;
  // H2 checkpoint-03a: the Mansion's doors come before the staircase's step-out and before the trainers (trap 3).
  const mansionDoorAction = pokemonMansionDoorCallback(deps, ow, battleLost);
  if (mansionDoorAction) return mansionDoorAction;
  // I1 checkpoint-04a: Victory Road's doors come after the Mansion's, before the step-out (scripts/VictoryRoad*F.asm).
  const victoryRoadDoorAction = victoryRoadDoorCallback(deps, ow, battleLost);
  if (victoryRoadDoorAction) return victoryRoadDoorAction;
  if (currentMapName === 'IndigoPlateauLobby') indigoPlateauLobbyReset(ow, deps.defeatedTrainers);
  const eliteFourDoorAction = eliteFourDoorCallback(deps, ow, battleLost);
  if (eliteFourDoorAction) return eliteFourDoorAction;
  // I2 checkpoint-02: LancesRoom_Script's entrance call runs before its script table, and before the door step's return.
  if (currentMapName === LANCES_ROOM) {
    const lanceBlocksAction = lancesRoomBlockCallback(deps, ow, battleLost);
    if (lanceBlocksAction) return lanceBlocksAction;
  }
  if (ow.doorExitStep) return null;
  // Lance's script returns even when null, so the generic trainer check further down cannot run a second time on this pass.
  if (currentMapName === LANCES_ROOM) return lancesRoomScript(deps, ow, battleLost);
  // ChampionsRoom's script runs after the door step, and on a lost battle's pass too (scripts/ChampionsRoom.asm).
  if (currentMapName === CHAMPIONS_ROOM) return championsRoomScript(deps, battleLost);
  if (ELITE_FOUR_ROOMS.some(room => room.map === currentMapName)) {
    const eliteFourAction = eliteFourScript(deps, ow, battleLost);
    if (eliteFourAction) return eliteFourAction;
  }
  const elevator = elevatorConfig(currentMapName);
  if (elevator) {
    if (ow.curMapLoaded1) {
      ow.curMapLoaded1 = false;
      initializeElevatorMats(deps.gameMap, elevator, ow.warpOrigin);
    }
    if (ow.elevatorShakeArmed) {
      ow.elevatorShakeArmed = false;
      return { type: 'script', commands: [{ type: 'elevatorShake' }] };
    }
  }
  if (currentMapName === 'SilphCo7F') return silphCo7FScript(player, npcs, ow, battleLost);
  if (currentMapName === 'SilphCo11F') return silphCo11FScript(player, npcs, ow, battleLost);
  if (currentMapName === FIGHTING_DOJO) return fightingDojoScript(player, npcs, ow, battleLost);
  if (currentMapName === 'RocketHideoutB4F') return rocketHideoutB4FScript(player, npcs, ow, battleLost);
  if (currentMapName === 'VermilionGym' && ow.curMapLoaded2) {
    ow.curMapLoaded2 = false; // VermilionGym_Script clears BIT_CUR_MAP_LOADED_2 before ReplaceTileBlock.
    const open = hasFlag('EVENT_2ND_LOCK_OPENED');
    if (player.mapStepY <= 9 && !battleLost) return { type: 'vermilionGymDoorRedraw', open };
    replaceVermilionGymDoorBlock(deps.gameMap, open); // off-screen ReplaceTileBlock returns without waiting
  }
  if (currentMapName === 'VermilionDock') {
    if (!hasFlag('STARTED_WALKING_OUT_OF_DOCK')
      && !canRunVermilionDockMapScript(hasFlag('GOT_HM01'))) return null;
    return vermilionDockMapScript(player, deps.gameMap, ow.destinationWarpId, pikachuFollower);
  }
  if (currentMapName === 'PewterPokecenter') setPikachuMapScriptActive(true);
  if (currentMapName === PEWTER_CITY) setPikachuMapScriptActive(false);

  // PewterGymBrockPostBattle branches on LOST_BATTLE before its reward script.
  if (currentMapName === PEWTER_GYM && getMapScript(PEWTER_GYM) === TRAINER_SCRIPT.BROCK_POST_BATTLE) {
    if (battleLost) {
      setJoyIgnore('none');
      setMapScript(PEWTER_GYM, TRAINER_SCRIPT.DEFAULT);
      return null;
    }
    return { type: 'script', commands: pewterGymBrockPostBattle() };
  }
  if (currentMapName === CERULEAN_GYM && getMapScript(CERULEAN_GYM) === TRAINER_SCRIPT.BROCK_POST_BATTLE) {
    if (battleLost) {
      setJoyIgnore('none');
      setMapScript(CERULEAN_GYM, TRAINER_SCRIPT.DEFAULT);
      return null;
    }
    return { type: 'script', commands: ceruleanGymMistyPostBattle() };
  }
  if (currentMapName === VERMILION_GYM && getMapScript(VERMILION_GYM) === TRAINER_SCRIPT.BROCK_POST_BATTLE) {
    if (battleLost) {
      setJoyIgnore('none');
      setMapScript(VERMILION_GYM, TRAINER_SCRIPT.DEFAULT);
      return null;
    }
    return { type: 'script', commands: vermilionGymSurgeAfterBattle() };
  }
  if (currentMapName === CELADON_GYM && getMapScript(CELADON_GYM) === TRAINER_SCRIPT.ERIKA_POST_BATTLE) {
    if (battleLost) {
      setJoyIgnore('none');
      setMapScript(CELADON_GYM, TRAINER_SCRIPT.DEFAULT);
      return null;
    }
    return { type: 'script', commands: celadonGymErikaPostBattle() };
  }
  if (currentMapName === FUCHSIA_GYM && getMapScript(FUCHSIA_GYM) === TRAINER_SCRIPT.KOGA_POST_BATTLE) {
    if (battleLost) {
      setJoyIgnore('none');
      setMapScript(FUCHSIA_GYM, TRAINER_SCRIPT.DEFAULT);
      return null;
    }
    return { type: 'script', commands: fuchsiaGymKogaPostBattle() };
  }
  if (currentMapName === SAFFRON_GYM && getMapScript(SAFFRON_GYM) === TRAINER_SCRIPT.SABRINA_POST_BATTLE) {
    if (battleLost) {
      setJoyIgnore('none');
      setMapScript(SAFFRON_GYM, TRAINER_SCRIPT.DEFAULT);
      return null;
    }
    return { type: 'script', commands: saffronGymSabrinaPostBattle() };
  }
  if (currentMapName === VIRIDIAN_GYM && getMapScript(VIRIDIAN_GYM) === TRAINER_SCRIPT.GIOVANNI_POST_BATTLE) {
    if (battleLost) {
      setJoyIgnore('none');
      setMapScript(VIRIDIAN_GYM, TRAINER_SCRIPT.DEFAULT);
      return null;
    }
    return { type: 'script', commands: viridianGymGiovanniPostBattle() };
  }

  // Route5/6/7/8GateDefaultScript and their PLAYER_MOVING scripts (story/saffron_gate.ts). A gate's
  // PLAYER_MOVING can be armed by the other gate's guard (a talk in Route 6's gate arms Route 5's), so its end runs here.
  for (const gate of SAFFRON_GATES) {
    if (currentMapName !== gate.map) continue;
    const state = getMapScript(gate.map);
    if (state === SAFFRON_GATE_PLAYER_MOVING) return { type: 'script', commands: saffronGatePlayerMovingEnd(gate) };
    if (state === SAFFRON_GATE_DEFAULT) {
      const commands = saffronGateTrigger(gate, textContext(deps), player.mapStepX, player.mapStepY);
      if (commands) return { type: 'script', commands };
    }
  }

  if (currentMapName === ROUTE_24) {
    const state = getMapScript(ROUTE_24);
    if (state === ROUTE24_AFTER_ROCKET) {
      if (battleLost) {
        setJoyIgnore('none');
        setMapScript(ROUTE_24, TRAINER_SCRIPT.DEFAULT);
        return null;
      }
      return { type: 'script', commands: route24RocketWon(textContext(deps)) };
    }
    if (state === ROUTE24_PLAYER_MOVING) return null; // pushPlayer's script waits for the step and Delay3.
    if (state === TRAINER_SCRIPT.DEFAULT && !hasFlag('GOT_NUGGET')
      && player.mapStepX === 10 && player.mapStepY === 15) {
      return { type: 'script', commands: route24RocketText(textContext(deps)) };
    }
  }

  if (currentMapName === ROUTE22_GATE) {
    const commands = route22GateScript(getMapScript(ROUTE22_GATE), player.mapStepX, player.mapStepY, textContext(deps));
    return commands ? { type: 'script', commands } : null;
  }
  if (currentMapName === ROUTE_23) {
    const commands = route23Script(getMapScript(ROUTE_23), player.mapStepX, player.mapStepY, textContext(deps), battleLost);
    return commands ? { type: 'script', commands } : null;
  }

  if (currentMapName === ROUTE_16) return route16Script(player, npcs, ow, battleLost);

  if (currentMapName === ROUTE_12) return route12Script(player, npcs, ow, battleLost);

  if (currentMapName === ROUTE16_GATE_1F) {
    const commands = route16Gate1FScript(getMapScript(ROUTE16_GATE_1F), deps.playerBag,
      player.mapStepX, player.mapStepY, textContext(deps));
    return commands ? { type: 'script', commands } : null;
  }

  if (currentMapName === ROUTE18_GATE_1F) {
    const commands = route18Gate1FScript(getMapScript(ROUTE18_GATE_1F), deps.playerBag,
      player.mapStepX, player.mapStepY, textContext(deps));
    return commands ? { type: 'script', commands } : null;
  }

  // The trainer trio: CheckFightingMapTrainers / DisplayEnemyTrainerTextAndStartBattle /
  // EndTrainerBattle (map_trainers.ts, A1c)
  // A trainer may spot the player at a ledge hop's midpoint (V4 checkpoint-04): the boundary
  // check above is the zero-counter test, so no busy guard is needed here.
  if (currentMapName === 'MtMoonB2F') return mtMoonB2FScript(player, npcs, ow, textContext(deps), battleLost);
  if (currentMapName === 'CeruleanCity') return ceruleanCityScript(player, npcs, textContext(deps), battleLost);
  if (currentMapName === 'SSAnne2F') return ssAnne2FScript(player, npcs, battleLost);
  if (currentMapName === 'Route22') return route22Script(player, npcs, battleLost);
  if (currentMapName === POKEMON_TOWER_2F) return pokemonTower2FScript(player, npcs, textContext(deps), battleLost);
  if (currentMapName === 'PokemonTower5F') return pokemonTower5FScript(player, npcs, ow, battleLost);
  if (currentMapName === 'PokemonTower6F') return pokemonTower6FScript(player, npcs, ow, battleLost);
  if (currentMapName === 'PokemonTower7F') return pokemonTower7FScript(player, npcs, ow, battleLost);
  if (currentMapName === 'SSAnneCaptainsRoom') {
    ssAnneCaptainRoomMapScript(hasFlag('GOT_HM01'));
    return null;
  }
  if (currentMapName === VERMILION_CITY) return vermilionCityScript(player, ow, textContext(deps));
  if (currentMapName === POKEMON_FAN_CLUB) {
    const commands = pokemonFanClubMapScript({
      starterSpawned: pikachuFollower.visible,
      starterHasStatus: !!playerParty.find(isFieldStatusStarter)?.status,
    });
    return commands ? { type: 'script', commands } : null;
  }
  if (currentMapName === 'BillsHouse') {
    const commands = billsHouseMapScript({ facing: player.direction,
      starterSpawned: pikachuFollower.visible,
      starterStatus: !!playerParty.find(isFieldStatusStarter)?.status,
      followingDisabled: isPikachuFollowingDisabled(), party: playerParty, text: textContext(deps) });
    return commands ? { type: 'script', commands } : null;
  }
  if (currentMapName === 'Route25') {
    const trainerAction = trainerMapScript(currentMapName, player, npcs, ow);
    route25ToggleBillsScript(ow.curMapLoaded2);
    ow.curMapLoaded2 = false;
    return trainerAction;
  }
  // H2 checkpoint-03b: 3F's holes come after its doors and before its trainers (scripts/PokemonMansion3F.asm:40-82).
  const mansionHole = pokemonMansion3FHoleFall(currentMapName, getMapScript(currentMapName), player.mapStepX, player.mapStepY);
  if (mansionHole) return mansionHole;
  if (currentMapName === CINNABAR_GYM) return cinnabarGymScript(ow, textContext(deps), battleLost);
  // I1 checkpoint-04a/04b: a Victory Road floor's script 0 checks its switches and, on 3F, its hole before the trainers (the hole's
  // fall is the pass's action). Script 2 takes the standing battle that just ended (MOLTRES) before EndTrainerBattle; script 1 never does.
  if (VICTORY_ROAD_FLOORS.includes(currentMapName)) {
    const victoryRoadScript = getMapScript(currentMapName);
    if (victoryRoadScript === TRAINER_SCRIPT.DEFAULT) {
      if (victoryRoadSwitchPass(currentMapName, player, npcs, ow, seafoamUpdate)) return null;
      const hole = victoryRoad3FHoleCheck(currentMapName, player.mapStepX, player.mapStepY);
      if (hole !== 'trainers') return hole;
    } else if (victoryRoadScript === TRAINER_SCRIPT.END_BATTLE) {
      victoryRoadBattleResult(currentMapName, npcs, seafoamUpdate, battleLost);
    }
  }
  if (TRAINER_MAPS.has(currentMapName)) return trainerMapScript(currentMapName, player, npcs, ow);

  if (currentMapName === PEWTER_CITY) {
    const commands = pewterCityScript(textContext(deps));
    return commands ? { type: 'script', commands } : null;
  }

  // Museum1F_Script: the ticket trigger on (9,4)/(10,4) (story/museum_1f.ts), with the map's no-auto-box default
  if (currentMapName === MUSEUM_1F) {
    const commands = museum1FScript(textContext(deps));
    return commands ? { type: 'script', commands: applyMapAutoTextBox(commands, MUSEUM_1F) } : null;
  }

  if (currentMapName === SAFARI_ZONE_GATE) {
    const commands = safariZoneGateMapScript(getMapScript(SAFARI_ZONE_GATE), player.mapStepX, player.mapStepY,
      textContext(deps, undefined, ow));
    return commands ? { type: 'script', commands: applyMapAutoTextBox(commands, SAFARI_ZONE_GATE) } : null;
  }

  // Story trigger: Pallet Town north exit without Pokemon → Oak grass event
  if (
    currentMapName === 'PalletTown' &&
    !hasFlag('FOLLOWED_OAK_INTO_LAB')
  ) {
    if (player.mapStepY === 0) {
      return { type: 'script', commands: buildOakGrassScript(player.tileX) };
    }
  }

  // Story trigger: Viridian City's map script — the old men at (19, 9) and the Gym
  // door at (32, 8), dispatched on wViridianCityCurScript (story/viridian_city.ts)
  if (currentMapName === VIRIDIAN_CITY) {
    const stepX = Math.round(player.x / 16);
    const stepY = Math.round(player.y / 16);
    const step = viridianCityStep(getMapScript(VIRIDIAN_CITY), stepX, stepY, hasFlag);
    if (step.openGym) setFlag('VIRIDIAN_GYM_OPEN');
    if (step.trigger === 'sleepingOldMan') {
      return { type: 'script', commands: buildSleepingOldManScript() };
    }
    if (step.trigger === 'gymLocked') {
      return { type: 'script', commands: buildGymLockedScript() };
    }
    if (step.trigger === 'waitingOldMan') {
      return { type: 'script', commands: buildOldMan2Script(true, { x: stepX, y: stepY }) };
    }
  }

  // Story trigger: Oak's Lab — rival challenges player near door
  // Assembly: OaksLabRivalChallengesPlayerScript triggers at step Y=6
  if (
    currentMapName === 'OaksLab' &&
    hasFlag('GOT_STARTER') &&
    !hasFlag('BATTLED_RIVAL_IN_OAKS_LAB')
  ) {
    const stepY = Math.round(player.y / 16);
    if (stepY === 6) {
      const rival = npcs.find(n => n.data.id === 'rival');
      if (rival && !rival.hidden) {
        const rivalStepX = Math.round(rival.x / 16);
        const rivalStepY = Math.round(rival.y / 16);
        const playerStepX = Math.round(player.x / 16);
        return {
          type: 'script',
          commands: buildOaksLabRivalBattleScript(
            rivalStepX, rivalStepY, playerStepX, stepY,
            () => {
              pikachuFollower.visible = shouldPikachuFollow(playerParty);
              if (pikachuFollower.visible) {
                pikachuFollower.spawn(player.x, player.y, player.direction);
              }
            },
          ),
        };
      }
    }
  }

  return null;
}

/** NewBattle → DetermineWildOpponent → TryDoWildEncounter. */
function checkEncounter(deps: OverworldDeps, ow: OverworldState): OverworldAction | null {
  const { player, gameMap } = deps;
  const x = player.mapStepX * 2;
  const y = player.mapStepY * 2;
  const wild = encounterStep({
    inGrass: gameMap.isGrassTile(x, y),
    inWater: gameMap.getTileAt(x, y + 1) === 0x14,
    indoor: gameMap.isIndoor,
    forest: gameMap.mapData?.tileset === 'FOREST',
    controlled: ow.doorExitStep || player.stepWasSimulated,
    movementBlocked: player.isBusy,
    onDoorOrWarp: gameMap.isInstantWarpTile(x, y),
    outsideMap: !gameMap.isInBounds(x, y),
    cooldown: ow.encounterCooldown,
    disabled: isNoEncounters(),
    noBattles: noBattles(),
  }, deps.playerParty[0]?.level ?? 0);
  if (wild === 'repelExpired') return { type: 'repelExpired' };
  return wild ? { type: 'startBattle', pokemon: wild } : null;
}

/** NewBattle → CheckWarpsNoCollision → CheckMapConnections, after a poison suspension returns. */
export function continueAfterWalkingPoison(deps: OverworldDeps, ow: OverworldState): OverworldAction | null {
  return runStepEnd(false, stage => stepTransition(stage, deps, ow), 'encounter');
}

export function continueAfterRepel(deps: OverworldDeps, ow: OverworldState): OverworldAction | null {
  return runStepEnd(false, stage => stepTransition(stage, deps, ow), 'warp');
}

function stepTransition(stage: StepEndCheck, deps: OverworldDeps, ow: OverworldState): OverworldAction | null {
  switch (stage) {
    case 'safari': return safariZoneCheckStep() ? { type: 'safariGameOver' } : null;
    case 'encounter': return checkEncounter(deps, ow);
    case 'warp': return checkWarp(deps, ow);
    case 'connection': return checkConnection(deps);
    default: return null;
  }
}

/** The pure step-end sequence is shared by ordinary and simulated steps. */
export function handleStepComplete(deps: OverworldDeps, ow: OverworldState, simulated = deps.player.stepWasSimulated): OverworldAction | null {
  return runStepEnd<OverworldAction>(simulated, stage => {
    switch (stage) {
      case 'count':
        Object.assign(ow, countStep(ow));
        return null;
      case 'safari':
        return safariZoneCheckStep() ? { type: 'safariGameOver' } : null;
      case 'pikachu':
        if (isPikachuMapScriptActive()) return null;
        // ApplyOutOfBattlePoisonDamage skips happiness when the party is empty.
        // starterAlive is species-only; the cartridge's OT check stays logged for A3/J2.
        if (deps.playerParty.length > 0) {
          incrementDaycareMonExp(); // poison.asm calls this before updating Pikachu's happiness
          const starterAlive = deps.playerParty.some(mon => mon.species.id === 25 && mon.currentHp > 0);
          updatePikachuWalking(ow.stepCounter, overworldRandom, starterAlive);
        }
        return null;
      case 'poison': {
        if (isPikachuMapScriptActive()) return null;
        // A normal completed step cannot coincide with an active Pikachu map script:
        // movementActive blocks the pass (main.ts). Simulated steps never reach this stage,
        // and the port has no link connection. Both are the cartridge's early returns.
        if (deps.playerParty.length === 0) return null;
        const pending = beginWalkingPoison(ow.stepCounter, deps.playerParty);
        return pending ? { type: 'walkingPoison', ...pending } : null;
      }
      case 'encounter':
      case 'warp':
      case 'connection':
        return stepTransition(stage, deps, ow);
    }
  });
}

function checkWarp(deps: OverworldDeps, ow: OverworldState): OverworldAction | null {
  const { player, gameMap } = deps;
  if (!ow.justWarped) {
    const warp = gameMap.getWarpAt(player.tileX, player.tileY);
    if (warp) {
      if (gameMap.isInstantWarpTile(player.tileX, player.tileY)) {
        ow.standingOnWarp = false;
        ow.warpStandingBit = gameMap.usesExtraWarpCheck() ? gameMap.isDoorTile(player.tileX, player.tileY) : null;
        const index = gameMap.getWarpIndexAt(player.tileX, player.tileY);
        return { type: 'warp', destMap: warp.destMap, destWarpId: warp.destWarpId,
          ...(index < 0 ? {} : { source: { mapName: deps.currentMapName, warpId: index } }) };
      }
      const function1 = gameMap.usesFunction1WarpCheck();
      const extraCheck = function1
        ? gameMap.isFacingOutOfMap(player.tileX, player.tileY, player.direction)
        : gameMap.isExtraWarpTileInFrontOfPlayer(player.tileX, player.tileY, player.direction);
      // CheckWarpsNoCollision: ExtraWarpCheck first; then BIT_FORCED_WARP (a current's warp needs no held direction, and
      // the simulated press is not one); else the held direction, which wJoyIgnore masks. A simulated step alone is not
      // held hardware input at this check.
      if (extraCheck && (isForcedWarp() || (joyHeld() & 0xF0) !== 0)) {
        ow.standingOnWarp = false;
        ow.warpStandingBit = gameMap.usesExtraWarpCheck() ? true : null;
        const index = gameMap.getWarpIndexAt(player.tileX, player.tileY);
        return { type: 'warp', destMap: warp.destMap, destWarpId: warp.destWarpId,
          ...(index < 0 ? {} : { source: { mapName: deps.currentMapName, warpId: index } }) };
      }
      ow.standingOnWarp = true;
    } else {
      ow.standingOnWarp = false;
    }
  }
  ow.justWarped = false;
  return null;
}

function checkConnection({ player, gameMap }: OverworldDeps): OverworldAction | null {
  if (!gameMap.isInBounds(player.tileX, player.tileY)) {
    const connDir = DIR_TO_CONN[player.direction];
    const conn = gameMap.getConnection(connDir);
    if (conn) {
      return { type: 'connectToMap', destMap: conn.mapName, dir: connDir, offset: conn.offset };
    }
  }

  return null;
}
