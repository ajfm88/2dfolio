import type { Direction } from '../core';
import { TILE_SIZE } from '../core';
import { drawSprite, loadSprite, getCtx, getScale } from '../renderer';
import { isHeld, isPassPressed, joyHeldAtRead } from '../input';
import { GameMap } from './map';
import type { Npc } from './npc';
import { playSFX, isSfxPlaying } from '../audio';
import { isNoClip } from '../debug';
import { setJoyIgnore } from '../input/joy_ignore';
import { takeTurnCheckClear } from '../input/turn_check';
import { isPikachuFollowingDisabled } from '../pikachu/pikachu_following';
import { PlayerWalk, HOP_LANDING_FRAMES, FRAMES_PER_PASS, walkFrame } from './walk_pace';
import type { StepCheck } from './walk_pace';
import {
  collisionMask, spriteInFront, pikachuInFront, DIRECTION_BIT, PIKACHU_SLOT, PLAYER_SLOT,
  PLAYER_SCREEN_X, PLAYER_SCREEN_Y,
} from './sprite_collision';
import type { CollisionSprite } from './sprite_collision';
import { setSpriteIndex } from './sprite_index';
import { landTilePairCollision, waterTilePairCollision } from './tile_pair_collision';
import { bikeSpeedupAllowed, isBikeRiding, getWalkBikeSurfState, setWalkBikeSurfState } from './bicycle';
import { isNextTileShoreOrWater } from './field_fishing';
import { decodeRle, SimulatedJoypad } from './simulated_joypad';
import { rotateSpinnerFacing } from './spinners';
import { loadFishingVisualAssets } from './fishing_visual';
import { cardKeyDoorInFront } from './silph_co_doors';

// Sprite frame layout in red.png (16x96):
// y=0:  Standing Down    y=48: Walking Down
// y=16: Standing Up      y=64: Walking Up
// y=32: Standing Left    y=80: Walking Left  (flip horizontally for Right)
interface FrameSet { stand: number; walk: number }

const FRAMES: Record<Direction, FrameSet> = {
  down:  { stand: 0,  walk: 48 },
  up:    { stand: 16, walk: 64 },
  left:  { stand: 32, walk: 80 },
  right: { stand: 32, walk: 80 }, // drawn flipped
};

const MOVE_DISTANCE = 16;  // pixels per step (2 tiles)

const noSprites = (): void => {};

/**
 * What A finds (OverworldLoop). `preDialogue`: a hidden event or a bookshelf, found by
 * CheckForHiddenEventOrBookshelfOrCardKeyDoor before `.displayDialogue` — the gate that
 * BIT_SEEN_BY_TRAINER closes (A1c). Hidden items and hidden-event scripts come from there too.
 * `program` is a plain predef (`text_far` + `text_end`).
 */
export type Interaction = { npc: Npc }
  | { text: string; preDialogue?: true; textId?: number }
  | { item: string; flag: string }
  | { scriptId: string; argument?: number; eventIndex?: number }
  | { program: string; preDialogue: true };

/** PrintBookshelfText's predef, as the interaction the shared display builder runs. */
function bookshelfInteraction(predef: string | null): Interaction | null {
  if (predef === 'TownMapText') return { scriptId: 'TOWN_MAP_TEXT' };
  if (predef === 'BookOrSculptureText') return { scriptId: 'BOOK_OR_SCULPTURE' };
  if (predef === 'IndigoPlateauStatues') return { scriptId: 'INDIGO_PLATEAU_STATUES' };
  if (predef) return { program: predef, preDialogue: true };
  return null;
}

type PlayerSheetName = 'red' | 'red_bike' | 'seel' | 'surfing_pikachu';

/**
 * The player. Movement runs once per overworld pass (two frames) through PlayerWalk,
 * the ASM's loop (walk_pace.ts): walking is 2 px a pass and 8 passes a step; biking is
 * 4 px and 4 passes except during ledge hops or an active NPC movement script.
 */
export class Player {
  x = 0;
  y = 0;
  spriteSheet: HTMLCanvasElement | null = null;
  private walkingSheet: HTMLCanvasElement | null = null;
  private bikeSheet: HTMLCanvasElement | null = null;
  private seelSheet: HTMLCanvasElement | null = null;
  private surfPikachuSheet: HTMLCanvasElement | null = null;
  surfPlayerState: 0 | 1 | 2 = 0;
  surfPikachuInParty = false;
  onSurfWalkOff: (() => void) | null = null;
  private surfWalkOffCopyPending = false;
  takeSurfWalkOffCopyRequest(): boolean {
    const pending = this.surfWalkOffCopyPending;
    this.surfWalkOffCopyPending = false;
    return pending;
  }
  private shadowSheet: HTMLCanvasElement | null = null;
  private shadowCanvas: HTMLCanvasElement | null = null;
  private fishingYOffset: 0 | 1 = 0;
  private fishingAnimationActive = false;
  /** Current map header name for DoBikeSpeedup, including scripted movement passes. */
  private currentMapName = '';

  /** True for the pass that completed a step. */
  justFinishedStep = false;

  /** True for the pass that completed a ledge hop. */
  wasHopping = false;

  /** True for the pass a step began; its first movement portion is already taken. */
  justStartedStep = false;

  /** True for the pass a ledge hop's movement began. */
  startedHop = false;

  /** True when the player pressed a direction but couldn't move (collision). */
  justCollided = false;
  /** NewBattle also runs on a turning pass. */
  justTurned = false;
  /** StepCountCheck skips simulated inputs, including both halves of a hop. */
  stepWasSimulated = false;
  stepWasHop = false;
  /** Lets script passes distinguish a new boundary from stale per-pass flags. */
  stepsCompleted = 0;

  /** Where the movement began; stable map coordinates and deferred spawn use this. */
  stepStartX = 0;
  stepStartY = 0;

  private readonly walk = new PlayerWalk();
  private frameDelay = 0;
  private spinnerJoypad: SimulatedJoypad | null = null;
  /** A simulated walk without a spinner (the Seafoam current): the presses alone, no spinning (H1 checkpoint-03). */
  private walkJoypad: SimulatedJoypad | null = null;
  /** ForceBikeOrSurf's copy after a forced surf ends (B4F's script 3): taken before the last press (main.ts). */
  private forcedSurfCopyPending = false;
  private spinnerCompletionPass = false;
  private spinnerImageFacing: Direction | null = null;
  private spinnerMovementPassReady = false;
  private spinnerCopyDelayRequested = false;

  // Scripted movement state
  private scriptedPath: Direction[] = [];
  private scriptedPathIndex = 0;
  scriptedMoveDone = false;

  /** The facing the sprite shows (wSpritePlayerStateData1FacingDirection). */
  get direction(): Direction { return this.walk.facing; }
  set direction(dir: Direction) { this.walk.turnTo(dir); }
  /** The independently rotating IMAGEINDEX while BIT_SPINNING is set. */
  get spinnerImageDirection(): Direction { return this.spinnerImageFacing ?? this.direction; }

  async loadSprite(): Promise<void> {
    // FishingAnim pastes RedFishingTiles over the walking sheet: colour both in the same palette.
    [this.walkingSheet, this.bikeSheet, this.seelSheet, this.surfPikachuSheet] = await Promise.all([
      loadSprite('/gfx/sprites/red.png'), loadSprite('/gfx/sprites/red_bike.png'),
      loadSprite('/gfx/sprites/seel.png'), loadSprite('/gfx/sprites/surfing_pikachu.png'), loadFishingVisualAssets(),
    ]);
    this.syncBikeSprite();
    this.shadowSheet = await loadSprite('/gfx/overworld/shadow.png');
  }

  /** LoadPlayerSpriteGraphics selects RedBikeSprite or RedSprite from wWalkBikeSurfState. */
  syncBikeSprite(): void {
    if (getWalkBikeSurfState() === 0) this.surfPlayerState = 0; // LoadWalkingPlayerSpriteGraphics
    this.bikeSheetShown = isBikeRiding();
    this.shownSheetName = this.selectedSheetName;
    this.spriteSheet = { red: this.walkingSheet, red_bike: this.bikeSheet, seel: this.seelSheet,
      surfing_pikachu: this.surfPikachuSheet }[this.shownSheetName];
  }

  /** The sheet LoadPlayerSpriteGraphics picks for the current state. */
  private get selectedSheetName(): PlayerSheetName {
    if (getWalkBikeSurfState() === 2)
      return this.surfPlayerState === 2 || (this.surfPlayerState === 0 && this.surfPikachuInParty) ? 'surfing_pikachu' : 'seel';
    return this.bikeSheetShown ? 'red_bike' : 'red';
  }
  private shownSheetName: PlayerSheetName = 'red';
  /** The art file of the sheet on screen. Battle transitions and warp fades recolour its raw pixels. */
  get sheetName(): PlayerSheetName { return this.shownSheetName; }

  get walkingSpriteSheet(): HTMLCanvasElement | null { return this.walkingSheet; }
  /** The same sheet LoadPlayerSpriteGraphics selected, recoloured for the FLY town-map palette. */
  get townMapSpritePath(): string { return `/gfx/sprites/${this.selectedSheetName}.png`; }

  /** Draw a scripted field sprite at the player's screen anchor (the FLY bird uses this). */
  renderExternalSprite(sheet: HTMLCanvasElement, direction: Direction, walking: boolean,
    offsetX: number, offsetY: number, cameraX: number, cameraY: number): void {
    const frame = FRAMES[direction];
    const frameY = walking ? frame.walk : frame.stand;
    drawSprite(sheet, 0, frameY, this.x - cameraX + offsetX, this.y - cameraY - 4 + offsetY, direction === 'right');
  }
  setFishingYOffset(value: 0 | 1): void { this.fishingYOffset = value; }
  setFishingAnimationActive(active: boolean): void { this.fishingAnimationActive = active; }
  get isFishingAnimationActive(): boolean { return this.fishingAnimationActive; }

  /** Which sheet the last LoadPlayerSpriteGraphics chose (tests pin when the reload happens). */
  private bikeSheetShown = false;
  get showsBikeSheet(): boolean { return this.bikeSheetShown; }

  setTilePosition(tileX: number, tileY: number): void {
    this.x = tileX * TILE_SIZE;
    this.y = tileY * TILE_SIZE;
  }

  /** wPlayerMovingDirection. On a turning pass it is already the new direction, and `direction` still the old one. */
  get movingDirection(): Direction | null { return this.walk.movingDirection; }
  get lastStopDirection(): Direction | null { return this.walk.lastStopDirection; }
  /** A script's wPlayerMovingDirection write (walk_pace.ts). */
  setMovingDirection(dir: Direction): void { this.walk.setMovingDirection(dir); }
  /** The picture's facing alone, as a warp's animation and ResetPlayerSpriteData write it: wPlayerMovingDirection stays. */
  showFacing(dir: Direction): void { this.walk.facing = dir; }
  /** SpecialEnterMap and EnterMap: ResetPlayerSpriteData faces the player down, then UpdateSprites (home/overworld.asm:23,
   *  :36) turns them the way wPlayerMovingDirection says, if a press is still there (O-61, O-62). */
  faceAfterSpecialWarp(): void { this.walk.facing = this.walk.movingDirection ?? 'down'; }
  /** CONTINUE: the save's two bytes, then the same facing. */
  restoreDirections(moving: Direction | null, lastStop: Direction | null): void {
    this.walk.restoreDirections(moving, lastStop);
    this.faceAfterSpecialWarp();
  }
  /** PrintCardKeyText clears only wPlayerMovingDirection. */
  clearMovingDirection(): void { this.walk.clearMovingDirection(); }

  get isMoving(): boolean { return this.walk.moving; }
  get isLanding(): boolean { return this.walk.landingPending; }
  get mapScriptBoundary(): boolean { return this.walk.mapScriptBoundary; }
  /** HandleMidJump and the zero-counter vector clear, ahead of RunMapScript (walk_pace.ts). */
  preparePass(): void { this.walk.preparePass(); }
  /** The prepared pass was taken over by a script: give its jump tick back. */
  cancelPrepared(): void { this.walk.cancelPrepared(); }
  /** The ledge or spinner's simulated presses mask the physical joypad read. */
  get simulating(): boolean {
    return this.walk.simulating || this.spinnerJoypad !== null || this.spinnerCompletionPass || this.walkJoypad !== null;
  }
  get isSpinning(): boolean { return this.spinnerJoypad !== null; }
  get spinnerIndex(): number { return this.spinnerJoypad?.index ?? 0; }
  get spinnerDone(): boolean { return this.spinnerJoypad?.done ?? false; }
  get isSpinnerCompletionPass(): boolean { return this.spinnerCompletionPass; }
  get isSpinnerFlagSet(): boolean { return this.walk.spinning; }
  get walkingAnimationFrame(): number { return this.walk.anim.frame; }

  /** StartSimulatingJoypadStates: DecodeRLEList counts its sentinel; the index excludes it. */
  startSpinner(list: readonly number[]): void {
    const decoded = decodeRle(list);
    this.spinnerJoypad = new SimulatedJoypad({ entries: decoded.entries, index: decoded.count - 1 });
    this.spinnerCompletionPass = false;
    this.spinnerImageFacing = this.direction;
    this.spinnerMovementPassReady = false;
    this.spinnerCopyDelayRequested = false;
    this.walk.spinning = true;
    setJoyIgnore('all');
  }

  /** AreInputsSimulated / GetSimulatedInput reads the expanded list from its end. */
  nextSpinnerInput(): { entry: Direction | null; collide: boolean } | null {
    return this.spinnerJoypad?.next() ?? null;
  }

  /** StartSimulatingJoypadStates for a walk that is not a spinner: the presses only. No walk.spinning, no arrow tiles,
   *  no spinnerImageFacing, no wJoyIgnore change. DecodeRLEList's count includes the sentinel, the index does not. */
  startSimulatedWalk(list: readonly number[]): void {
    const decoded = decodeRle(list);
    this.walkJoypad = new SimulatedJoypad({ entries: decoded.entries, index: decoded.count - 1 });
  }
  get isSimulatedWalk(): boolean { return this.walkJoypad !== null; }
  /** wSimulatedJoypadStatesIndex: the presses still to read, 0 when no walk runs (the script's index tests). */
  get simulatedWalkIndex(): number { return this.walkJoypad?.index ?? 0; }
  /** GetSimulatedInput: the next press, or null once the presses have run out (the pass AreInputsSimulated ends on). */
  nextSimulatedWalkInput(): { entry: Direction | null; collide: boolean } | null {
    return this.walkJoypad?.next() ?? null;
  }
  /** AreInputsSimulated's .doneSimulating: the walk is over, and its one empty pass is the caller's. */
  endSimulatedWalk(): void { this.walkJoypad = null; }
  /** ForceBikeOrSurf at the end of a forced surf (B4F's script 3 at index 1, doneForcedSurfMovement): the state is 0
   *  and the walking sheet is loaded. The four copy frames and the song come before the pass's last press. */
  beginForcedSurfEnd(): void {
    setWalkBikeSurfState(0);
    this.surfPlayerState = 0;
    this.syncBikeSprite();
    this.forcedSurfCopyPending = true;
  }
  takeForcedSurfCopyRequest(): boolean {
    const pending = this.forcedSurfCopyPending;
    this.forcedSurfCopyPending = false;
    return pending;
  }

  /** The floor's script 3 sees index 0 and schedules AreInputsSimulated's empty pass. */
  beginSpinnerCompletionPass(): void {
    if (!this.spinnerJoypad?.done) throw new Error('cannot finish a spinner before its simulated path ends');
    this.spinnerCompletionPass = true;
  }

  /** Script 3 clears BIT_SPINNING before the final zero-input pass updates sprites. */
  finishSpinner(): void {
    if (!this.spinnerJoypad?.done || !this.spinnerCompletionPass)
      throw new Error('cannot finish a spinner before script 3 schedules its completion pass');
    this.spinnerJoypad = null;
    this.walk.spinning = false;
    this.spinnerImageFacing = null;
    this.spinnerMovementPassReady = false;
  }

  /** IsSpinning calls LoadSpinnerArrowTiles before UpdateSprites on every moving pass.
   *  The picture's facing is a separate IMAGEINDEX and survives movement-facing updates. */
  spinnerArrowTick(gameMap: GameMap, movementPass = false): void {
    if (!this.spinnerJoypad) return;
    this.spinnerImageFacing = rotateSpinnerFacing(this.spinnerImageDirection, gameMap.getSpinnerFacingDirections());
    gameMap.loadSpinnerArrowTiles(this.spinnerJoypad.index);
    this.spinnerCopyDelayRequested = true;
    if (movementPass) this.spinnerMovementPassReady = true;
  }

  /** Consume the four CopyVideoData DelayFrames requested by the last arrow-tile load. */
  takeSpinnerCopyDelayRequest(): boolean {
    const requested = this.spinnerCopyDelayRequested;
    this.spinnerCopyDelayRequested = false;
    return requested;
  }

  /** The movement pass resumes after its four tile-copy frames without loading the tiles twice. */
  consumeSpinnerMovementPassReady(): boolean {
    const ready = this.spinnerMovementPassReady;
    this.spinnerMovementPassReady = false;
    return ready;
  }

  /** AreInputsSimulated's doneSimulating path clears hJoyHeld on one zero-input pass. */
  runSpinnerCompletionPass(updateSprites: () => void): void {
    if (!this.spinnerCompletionPass) return;
    this.runPass(null, true, () => 'walk', updateSprites);
    this.spinnerCompletionPass = false;
  }
  /** MoveSprite_ (a trainer's walk-up) zeroes the pending simulated press. */
  zeroPendingSimulatedPress(): void { this.walk.zeroPendingSimulatedPress(); }
  get ledgeHopFlag(): boolean { return this.walk.ledge; }
  get startedFollowStep(): boolean { return this.walk.startedFollowStep; }
  finishLanding(): void { this.walk.finishLanding(); }
  /** Moving, a ledge hop, or an active/completing spinner simulation. */
  get isBusy(): boolean {
    return this.walk.busy || this.spinnerJoypad !== null || this.spinnerCompletionPass || this.walkJoypad !== null
      || this.fishingAnimationActive;
  }
  get tileX(): number { return Math.round(this.x / TILE_SIZE); }
  get tileY(): number { return Math.round(this.y / TILE_SIZE); }
  /** wXCoord/wYCoord change at step end, never as the pixels interpolate. */
  get mapStepX(): number { return this.mapPosition('x') / MOVE_DISTANCE; }
  get mapStepY(): number { return this.mapPosition('y') / MOVE_DISTANCE; }

  /** wSpritePlayerStateData1CollisionData: the directions blocked by other sprites, set
   *  by UpdatePlayerSprite at the start of UpdateSprites, before the NPCs move. */
  spriteCollisions = 0;

  /** wPikachuCollisionCounter (walk_pace.ts PlayerWalk). */
  get pikachuCollisionCounter(): number { return this.walk.pikachuCollisionCounter; }
  resetPikachuCollisionCounter(): void { this.walk.pikachuCollisionCounter = 0; }

  /** Slot 0 of the sprite table: at screen ($40, $3c), except that _HandleMidJump writes the
   *  jump table into wSpritePlayerStateData1YPixels, which DetectCollisionBetweenSprites reads. */
  collisionSprite(): CollisionSprite {
    return {
      slot: PLAYER_SLOT, available: true, x: PLAYER_SCREEN_X, y: PLAYER_SCREEN_Y + this.walk.hopOffset,
      vx: this.walk.vx, vy: this.walk.vy,
    };
  }

  /** UpdatePlayerSprite → DetectCollisionBetweenSprites. */
  detectSpriteCollisions(table: readonly CollisionSprite[]): void {
    this.spriteCollisions = collisionMask(this.collisionSprite(), table);
  }

  /** Frames the next pass waits (Delay3 after a hop lands); read once. */
  takeFrameDelay(): number {
    const d = this.frameDelay;
    this.frameDelay = 0;
    return d;
  }

  /** AddDelay3 from a map script, in addition to the landing delay accumulated by a hop. */
  addFrameDelay(frames: number): void {
    this.frameDelay += frames;
  }

  /** Get the tile position the player is facing. */
  getFacingTile(): { tx: number; ty: number } {
    const dx = this.direction === 'left' ? -MOVE_DISTANCE : this.direction === 'right' ? MOVE_DISTANCE : 0;
    const dy = this.direction === 'up' ? -MOVE_DISTANCE : this.direction === 'down' ? MOVE_DISTANCE : 0;
    return {
      tx: Math.round((this.x + dx) / TILE_SIZE),
      ty: Math.round((this.y + dy) / TILE_SIZE),
    };
  }

  /** UpdatePlayerSprite's .disableSprite (IMAGEINDEX $ff): a box covers (8,9) (script/mon_sprite_popup.ts). */
  imageDisabled = false;
  /** Exact IMAGEINDEX 0 (standing down) held by visual-only cutscenes such as the Dock departure. */
  imageIndexOverride: 0 | null = null;

  /** Check if player wants to interact (A button) and return the interacted NPC, sign text, or hidden item. */
  checkInteraction(gameMap: GameMap, npcs: Npc[], hiddenItemFound: (flag: string) => boolean = () => false,
    hasCoinCase = true): Interaction | null {
    if (!isPassPressed('a') || this.isBusy) return null;

    const facing = this.getFacingTile();

    // OverworldLoop: hidden events, bookshelf, signs, sprites. Already-found hidden
    // items go directly to signs/sprites (hItemAlreadyFound), skipping the bookshelf.
    const stepX = Math.floor(facing.tx / 2);
    const stepY = Math.floor(facing.ty / 2);
    const hiddenEvent = gameMap.getHiddenEventAt(stepX, stepY);
    if (hiddenEvent) {
      // The routine's own `cp SPRITE_FACING_*; ret nz` (OpenPokemonCenterPC, GymStatues, DisplayOakLabEmailText,
      // PrintBenchGuyText's table). hItemAlreadyFound stays 0, so OverworldLoop restarts: no bookshelf, sign or sprite.
      if (hiddenEvent.facing && hiddenEvent.facing !== this.direction) return null;
      if (hiddenEvent.scriptId === 'HIDDEN_COINS') {
        const eventIndex = gameMap.getHiddenEventIndexAt(stepX, stepY);
        const coinFlag = `HIDDEN_COINS_${eventIndex - 36}`;
        if (hasCoinCase && eventIndex >= 36 && !hiddenItemFound(coinFlag))
          return { scriptId: hiddenEvent.scriptId, eventIndex,
            ...(hiddenEvent.argument === undefined ? {} : { argument: hiddenEvent.argument }) };
        // HiddenCoins sets hItemAlreadyFound on either failure, so OverworldLoop continues
        // to IsSpriteOrSignInFrontOfPlayer instead of ending the interaction search.
      } else if (hiddenEvent.scriptId) {
        const eventIndex = hiddenEvent.scriptId === 'START_SLOT_MACHINE'
          ? gameMap.getHiddenEventIndexAt(stepX, stepY) : undefined;
        return { scriptId: hiddenEvent.scriptId,
          ...(eventIndex === undefined ? {} : { eventIndex }),
          ...(hiddenEvent.argument === undefined ? {} : { argument: hiddenEvent.argument }) };
      }
      if (hiddenEvent.item && hiddenEvent.flag) {
        if (!hiddenItemFound(hiddenEvent.flag)) return { item: hiddenEvent.item, flag: hiddenEvent.flag };
      } else if (hiddenEvent.program) {
        return { program: hiddenEvent.program, preDialogue: true };
      } else if (hiddenEvent.text) {
        // RedsHouse1FTVText reads the player's facing, not a flattened hidden-event string.
        if (gameMap.mapData?.name === 'RedsHouse1F' && hiddenEvent.x === 3 && hiddenEvent.y === 1)
          return { scriptId: 'REDSHOUSE1F_TV' };
        return { text: hiddenEvent.text, preDialogue: true };
      }
    } else {
      if (this.direction === 'up') {
        // PrintBookshelfText: facing up only, the one tile at screen (8,7) — directly above
        // the player's step. The second tile up is screen (8,6), BookOrSculptureText's Diglett check.
        const shelf = bookshelfInteraction(gameMap.getBookshelfPredef(this.tileX, this.tileY - 1));
        if (shelf) return shelf;
      }
      if (cardKeyDoorInFront(gameMap, gameMap.mapData?.name ?? '', this)) return { scriptId: 'CARD_KEY_DOOR' };
    }
    setSpriteIndex(0); // IsSpriteOrSignInFrontOfPlayer, after hidden events/bookshelves
    const sign = gameMap.mapData?.signs.find(entry => entry.x === stepX && entry.y === stepY);
    const signText = sign?.text ?? gameMap.getSignAt(stepX, stepY);
    if (signText || (sign && sign.textId !== undefined)) {
      const textId = sign?.textId;
      setSpriteIndex(textId ?? 0);
      return { text: signText ?? '', ...(textId === undefined ? {} : { textId }) };
    }

    // Check NPCs (16x16 sprites occupy 2x2 tiles)
    const npcAt = (tx: number, ty: number): Npc | null => {
      for (const npc of npcs) {
        if (npc.hidden) continue;
        if (tx >= npc.tileX && tx < npc.tileX + 2 &&
            ty >= npc.tileY && ty < npc.tileY + 2) {
          return npc;
        }
      }
      return null;
    };

    let found = npcAt(facing.tx, facing.ty);

    // .extendRangeOverCounter: only the tileset's own counter tiles reach two steps ahead
    if (!found && gameMap.isCounterTile(facing.tx, facing.ty)) {
      const dx = this.direction === 'left' ? -MOVE_DISTANCE : this.direction === 'right' ? MOVE_DISTANCE : 0;
      const dy = this.direction === 'up' ? -MOVE_DISTANCE : this.direction === 'down' ? MOVE_DISTANCE : 0;
      const farTx = Math.round((this.x + dx * 2) / TILE_SIZE);
      const farTy = Math.round((this.y + dy * 2) / TILE_SIZE);
      found = npcAt(farTx, farTy);
    }

    if (found) {
      setSpriteIndex(found.data.textId ?? npcs.indexOf(found) + 1);
      if (!found.data.object) {
        // IsSpriteInFrontOfPlayer sets BIT_FACE_PLAYER; DisplayTextIDInit's UpdateSprites
        // services it before the box opens (deferred while BIT_NO_NPC_FACE_PLAYER is set).
        found.requestFacePlayer();
        found.serviceFacePlayer(this.direction);
      }
      return { npc: found };
    }

    return null;
  }

  /** Cancel any in-progress movement (used when repositioning player on map transitions). */
  cancelMovement(): void {
    this.surfWalkOffCopyPending = false;
    this.forcedSurfCopyPending = false;
    // A warp while the ledge's presses or a trainer's mask are outstanding leaves no joy lock
    if (this.walk.simulating || this.walk.ledge || this.spinnerJoypad || this.spinnerCompletionPass) setJoyIgnore('none');
    this.spinnerJoypad = null;
    this.walkJoypad = null;
    this.spinnerCompletionPass = false;
    this.spinnerImageFacing = null;
    this.spinnerMovementPassReady = false;
    this.spinnerCopyDelayRequested = false;
    this.walk.spinning = false;
    this.walk.cancel();
    this.frameDelay = 0;
  }

  /** Start a scripted walk along a list of directions (simulated presses; like upstream,
   *  no collision). */
  startScriptedMove(path: Direction[]): void {
    this.scriptedPath = path;
    this.scriptedPathIndex = 0;
    this.scriptedMoveDone = path.length === 0;
    this.walk.cancel();
  }

  /** One step with no collision check (PlayerStepOutFromDoor's simulated DOWN press). */
  forceStep(dir: Direction, updateSprites: () => void = noSprites): void {
    this.runPass(dir, true, () => 'walk', updateSprites);
  }

  /** GetSimulatedInput: the remaining index gates the entire land-collision check. */
  simulatedPass(entry: Direction | null, collide: boolean, updateSprites: () => void,
    gameMap: GameMap, npcs: Npc[], sprites?: () => readonly CollisionSprite[], npcMovementScript = false): void {
    this.currentMapName = gameMap.mapData?.name ?? '';
    if (collide) this.update(gameMap, npcs, entry, updateSprites, sprites, npcMovementScript);
    else this.runPass(entry, true, () => 'walk', updateSprites, npcMovementScript);
  }

  /** One pass of a scripted walk. `scriptedMoveDone` is set once the last step has ended. */
  updateScriptedMove(updateSprites: () => void = noSprites): void {
    if (this.scriptedMoveDone) return;
    let input: Direction | null = null;
    if (!this.walk.moving && this.scriptedPathIndex < this.scriptedPath.length) {
      input = this.scriptedPath[this.scriptedPathIndex];
    }
    this.runPass(input, true, () => 'walk', updateSprites);
    if (this.walk.startedStep) this.scriptedPathIndex++;
    if (!this.walk.moving && this.scriptedPathIndex >= this.scriptedPath.length) {
      this.scriptedMoveDone = true;
    }
  }

  /**
   * One overworld pass. `simulated` replaces the joypad (null = nothing pressed), as
   * StartSimulatingJoypadStates does: the step still goes through collision and
   * ledges, but a new direction takes no turning pass (.noDirectionChange).
   * `updateSprites` runs the NPCs and Pikachu where the ASM's loop calls UpdateSprites.
   * `sprites` is the live sprite table for the exact-front check (overworld/sprites.ts
   * spriteTable); without it the check sees the player and `npcs` only.
   */
  update(
    gameMap: GameMap,
    npcs: Npc[],
    simulated?: Direction | null,
    updateSprites: () => void = noSprites,
    sprites?: () => readonly CollisionSprite[],
    npcMovementScript = false,
  ): void {
    this.currentMapName = gameMap.mapData?.name ?? '';
    let input: Direction | null;
    if (this.isLanding) {
      input = null;
    } else if (simulated !== undefined) {
      input = simulated;
    } else if (isHeld('up')) input = 'up';
    else if (isHeld('down')) input = 'down';
    else if (isHeld('left')) input = 'left';
    else if (isHeld('right')) input = 'right';
    else input = null;

    const table = sprites ?? ((): CollisionSprite[] => [
      this.collisionSprite(),
      ...npcs.map((npc, i) => npc.collisionSprite(this.x, this.y, i + 1)),
    ]);
    this.runPass(input, simulated !== undefined, dir => this.checkStep(gameMap, table, dir), updateSprites, npcMovementScript);

    // CollisionCheckOnLand: SFX_COLLISION unless it's already the sound playing
    if (this.justCollided && !isSfxPlaying('collision')) playSFX('collision');
    // HandleLedges (ledges.asm:53), inside the same collision check: the pass that arms the hop plays SFX_LEDGE
    if (this.walk.armedHop) playSFX('ledge');
  }

  /**
   * CollisionCheckOnLand, HandleLedges: can the player step that way? First the mask
   * UpdatePlayerSprite took, then the sprite exactly in front (IsSpriteInFrontOfPlayer, at
   * the screen pixels after this pass's sprite updates). The following Pikachu there blocks
   * only while the turn-armed counter runs down, and never with B held. Then the terrain.
   */
  private checkStep(gameMap: GameMap, sprites: () => readonly CollisionSprite[], dir: Direction): StepCheck {
    if (isNoClip()) return 'walk';
    const moveDx = dir === 'left' ? -MOVE_DISTANCE : dir === 'right' ? MOVE_DISTANCE : 0;
    const moveDy = dir === 'up' ? -MOVE_DISTANCE : dir === 'down' ? MOVE_DISTANCE : 0;
    const targetTileX = Math.round((this.x + moveDx) / TILE_SIZE);
    const targetTileY = Math.round((this.y + moveDy) / TILE_SIZE);

    if (getWalkBikeSurfState() === 2) {
      if (this.spriteCollisions & DIRECTION_BIT[dir]) return 'blocked';
      const standing = gameMap.getTileAt(this.tileX, this.tileY + 1);
      const ahead = gameMap.getTileAt(targetTileX, targetTileY + 1);
      if (waterTilePairCollision(gameMap.mapData?.tileset, standing, ahead)) return 'blocked';
      // The port cannot cross into a map it has not extracted.
      if ((targetTileX < 0 && !gameMap.getConnection('west'))
        || (targetTileX >= gameMap.widthTiles && !gameMap.getConnection('east'))
        || (targetTileY < 0 && !gameMap.getConnection('north'))
        || (targetTileY >= gameMap.heightTiles && !gameMap.getConnection('south'))) return 'blocked';
      if (isNextTileShoreOrWater(gameMap.mapData?.tileset ?? '', ahead)) return 'walk';
      if (!gameMap.isWalkable(targetTileX, targetTileY)) return 'blocked';
      setWalkBikeSurfState(0);
      this.surfPlayerState = 0;
      this.syncBikeSprite();
      this.onSurfWalkOff?.();
      this.surfWalkOffCopyPending = true;
      return 'surf-copy';
    }

    if (this.spriteCollisions & DIRECTION_BIT[dir]) return 'blocked';
    setSpriteIndex(0); // CollisionCheckOnLand, after the collision-mask early return
    const front = spriteInFront(sprites(), dir);
    if (front) {
      setSpriteIndex(front.slot); // IsSpriteInFrontOfPlayer, including the Pikachu fallback
      if (front.slot !== PIKACHU_SLOT) return 'blocked';
      // CheckPikachuFollowingPlayer: always blocks when following is disabled (no B-hold pass)
      const gate = pikachuInFront(this.walk.pikachuCollisionCounter, isHeld('b'), isPikachuFollowingDisabled());
      this.walk.pikachuCollisionCounter = gate.counter;
      if (gate.blocked) return 'blocked';
    }

    // CheckForJumpingAndTilePairCollisions with TilePairCollisionsLand: the tile stood on against the tile
    // ahead, before passability. Surf's water table is F2's.
    if (landTilePairCollision(gameMap.mapData?.tileset,
      gameMap.getTileAt(this.tileX, this.tileY + 1), gameMap.getTileAt(targetTileX, targetTileY + 1))) return 'blocked';

    // Check walkability (works for both in-bounds and connected map tiles).
    // For out-of-bounds tiles without a connection, getTileAt returns border block
    // which is typically not walkable, so this naturally prevents walking off edges.
    if (gameMap.isWalkable(targetTileX, targetTileY)) return 'walk';
    if (gameMap.isLedge(this.tileX, this.tileY, dir)) return 'hop';
    return 'blocked';
  }

  private runPass(input: Direction | null, simulated: boolean, check: (dir: Direction) => StepCheck,
    updateSprites: () => void, npcMovementScript = false): void {
    const startX = this.x;
    const startY = this.y;
    const bikeSpeedup = isBikeRiding() && bikeSpeedupAllowed(this.currentMapName, joyHeldAtRead());
    if (takeTurnCheckClear()) this.walk.clearTurnCheck();
    this.walk.pass(input, simulated, check, updateSprites, bikeSpeedup, npcMovementScript);
    const w = this.walk;
    this.justStartedStep = w.startedStep;
    this.justFinishedStep = w.finishedStep;
    // The hop's first pass collides too, but SFX_LEDGE is the sound heard (below, V5g3 checkpoint-03)
    this.justCollided = w.collided;
    this.justTurned = w.turned;
    // StepCountCheck: a step is simulated while the ledge's presses run (the hop's two halves);
    // a physical step after they are exhausted, with the jump still going, is an ordinary one
    this.stepWasSimulated = simulated || w.simStepNow || w.landedHop;
    this.stepWasHop = w.simStepNow || w.landedHop;
    // AreInputsSimulated .doneSimulating
    if (w.simExhausted) setJoyIgnore('none');
    if (w.finishedStep) this.stepsCompleted++;
    this.startedHop = w.startedHop;
    this.wasHopping = w.landedHop;
    if (w.startedStep) {
      this.stepStartX = startX;
      this.stepStartY = startY;
    }
    this.x += w.dx;
    this.y += w.dy;
    if (w.landedPass) this.frameDelay += HOP_LANDING_FRAMES - FRAMES_PER_PASS;
  }

  private mapPosition(axis: 'x' | 'y'): number {
    if (!this.walk.moving) return this[axis];
    const completed = Math.floor(this.walk.progress / MOVE_DISTANCE) * MOVE_DISTANCE;
    const dir = this.walk.stepDir;
    const d = axis === 'x' ? (dir === 'left' ? -1 : dir === 'right' ? 1 : 0)
      : (dir === 'up' ? -1 : dir === 'down' ? 1 : 0);
    return (axis === 'x' ? this.stepStartX : this.stepStartY) + d * completed;
  }

  // Original Game Boy: player sprite at screen (X=$40=64, Y=$3c=60)
  // PrepareOAMData adds OAM offsets (+8,+16), hardware subtracts them back
  getCameraX(): number { return this.x - 64; }
  getCameraY(): number { return this.y - 60; }

  /** `upperHalfOnly`: the top eight rows, eight pixels lower, and nothing of the lower half. That is what
   *  LeaveMapThroughHoleAnim leaves on screen (OAM 02 and 03 take the tiles of 00 and 01; notes/414 §14.3). */
  render(cameraX: number, cameraY: number, upperHalfOnly = false): void {
    if (!this.spriteSheet || this.imageDisabled) return;

    const screenX = this.x - cameraX;
    // -4px offset matches original GB sprite positioning; a hop adds the jump table's Y
    const screenY = this.y - cameraY - 4 + this.walk.hopOffset + this.fishingYOffset;
    const imageDirection = this.spinnerImageDirection;
    const frame = FRAMES[imageDirection];
    const { walking, mirrored } = walkFrame(imageDirection, this.walk.anim.frame);
    const frameY = this.imageIndexOverride === 0 ? 0
      : this.imageIndexOverride === null && walking && !this.walk.spinning ? frame.walk : frame.stand;
    const flipX = this.imageIndexOverride === 0 ? false : (imageDirection === 'right') !== mirrored;

    if (upperHalfOnly) drawSprite(this.spriteSheet, 0, frameY, screenX, screenY + 8, flipX, 8);
    else drawSprite(this.spriteSheet, 0, frameY, screenX, screenY, flipX);
  }

  /** OAM 36/37: above all BG, below sprite pixels, including pixels hidden by grass.
   * Only the player can overlap: Pikachu is a step behind and NPCs cannot occupy it. */
  renderLedgeShadow(cameraX: number, cameraY: number): void {
    if (!this.walk.ledge || !this.shadowSheet || !this.spriteSheet) return;
    if (!this.shadowCanvas) {
      this.shadowCanvas = document.createElement('canvas');
      this.shadowCanvas.width = 16;
      this.shadowCanvas.height = 8;
    }
    const ctx = this.shadowCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, 16, 8);
    ctx.drawImage(this.shadowSheet, 0, 0);
    ctx.save();
    ctx.translate(16, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(this.shadowSheet, 0, 0);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const frame = FRAMES[this.direction];
    const { walking, mirrored } = walkFrame(this.direction, this.walk.anim.frame);
    if ((this.direction === 'right') !== mirrored) {
      ctx.translate(16, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(this.spriteSheet, 0, walking ? frame.walk : frame.stand, 16, 16,
      0, -12 + this.walk.hopOffset, 16, 16);
    ctx.restore();
    const scale = getScale();
    getCtx().drawImage(this.shadowCanvas, (this.x - cameraX) * scale,
      (this.y - cameraY + 8) * scale, 16 * scale, 8 * scale);
  }
}
