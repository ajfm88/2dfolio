// Script engine types — commands and runner state for scripted cutscene sequences

import type { Direction } from '../core';
import type { NpcWalkMode, NpcScriptOptions } from '../overworld/walk_pace';
import type { SimulatedJoypadState } from '../overworld/simulated_joypad';
import type { JoyIgnore } from '../input/joy_ignore';
import type { TextBindings } from '../text/text_runner';
import type { GameButton } from '../core';
import type { MenuInputConfig } from '../menus/menu_input';
import type { CloseReload } from '../overworld/sprite_sets';
import type { BattlePokemon } from '../battle';
import type { TradeStep, TradeResult } from '../in_game_trades';
import type { GiveResult } from '../field_give_pokemon';
import type { PikachuMovementProgramId } from '../rom/extractors/pikachu_movement';
import type { MapBlock } from '../overworld/map_block_redraw';
import type { Npc } from '../overworld/npc';

export interface PendingTradeAnimation {
  iterator: Generator<TradeStep, TradeResult>;
  animation: Extract<TradeStep, { kind: 'TradeAnimation' }>;
  selectedSlot: number;
}

/** BATTLE_TYPE_OLD_MAN (1) and BATTLE_TYPE_PIKACHU (4), constants/battle_constants.asm:48-52. */
export type CatchDemoBattleType = 'OLD_MAN' | 'PIKACHU';

/** A box drawn over the map with fixed labels, in tiles; the size includes the border. */
export interface MenuBoxLayout {
  x: number; y: number; width: number; height: number;
  labels: { x: number; y: number; text: string }[];
}

/** A compressed pic and its forced dimension byte ($66, $77): low nibble columns, high nibble rows. */
export interface MonPopupPicture { url: string; dimensions: number }

export type ScriptCommand = (
  | { type: 'displayOpen'; autoBox?: boolean; spriteUpdate?: boolean; windowUp?: boolean; /** wPlayerMovingDirection, applied by the opening UpdateSprites */ playerFacing?: Direction }
  | { type: 'printText'; program: string; bindings?: TextBindings; box?: 'new' | 'keep'; noDelay?: boolean }
  | { type: 'playCry'; species: number }
  /** PikachuCryN as the PCM frame program, including its frozen-frame audio timing. */
  | { type: 'playPikachuClip'; number: number }
  // DisplayPokemartDialogue_ (engine/events/pokemart.asm), after the greeting PrintText.
  | { type: 'pokemart'; items: string[] }
  | { type: 'badgeList'; offset?: number; item?: number }
  /** CeladonMartElevator's extracted special list; the map supplies its floor rows. */
  | { type: 'elevatorPanel' }
  /** ShakeElevator's frame-by-frame map-script routine. */
  | { type: 'elevatorShake' }
  /** ReplaceTileBlock followed by the cartridge's visible-view redraw. */
  | { type: 'redrawBlock'; x: number; y: number; block: number; sound?: string; soundAfter?: string }
  /** Several block writes, then one RedrawMapView (the Cinnabar Gym's gates). */
  | { type: 'redrawBlocks'; blocks: readonly MapBlock[] }
  | { type: 'pc'; mode: 'direct' | 'generic' }
  | { type: 'fieldPartyChoice'; party: BattlePokemon[]; then: (slot: number | null) => ScriptCommand[]; returnScreen?: 'trade' | 'field' }
  | { type: 'tradeHandoff'; species: readonly number[]; pending: () => PendingTradeAnimation }
  | { type: 'saveFieldScreen' }
  // GivePokemon (home/give.asm, engine/events/give_pokemon.asm): field_give_pokemon's steps as commands; `then` gets the carry
  | { type: 'givePokemon'; species: number; level: number; then: (result: GiveResult) => ScriptCommand[] }
  // The commands that continue a running host, built when this one is reached (after the player's answers)
  | { type: 'expand'; build: () => ScriptCommand[] }
  // AskName's DisplayNamingScreen (NAME_MON_SCREEN): main runs the screen; `finish` gets the typed name, null if empty
  | { type: 'nicknameScreen'; speciesName: string; dex: number; finish: (name: string | null) => void }
  | { type: 'nameRaterNamingScreen'; speciesName: string; dex: number; finish: (name: string | null) => void }
  | { type: 'restoreTradePartyScreen'; then: () => ScriptCommand[] }
  | { type: 'restoreFieldPartyScreen'; then: () => ScriptCommand[] }
  // TextBoxBorder + PlaceString into wTileMap, kept until redrawn; null: LoadScreenTilesFromBuffer1 removed it
  | { type: 'menuBox'; layout: MenuBoxLayout | null; overlay?: boolean }
  // HandleMenuInput_ (menus/menu_input.ts); `then` returns the commands for the keys it read
  | { type: 'menuInput'; menu: MenuInputConfig; then: (keys: GameButton[], item: number) => ScriptCommand[] }
  // LoadScreenTilesFromBuffer1 back to the empty box saved after DisplayTextIDInit: no menu box, blank interior
  | { type: 'restoreSavedScreen' }
  // BillsHousePokemonList saves its drawn list and cursor in wTileMapBackup2.
  | { type: 'saveScreenBuffer2' }
  | { type: 'restoreScreenBuffer2' }
  // DisplayPokedex (home/map_objects.asm) takes an internal species ID.
  | { type: 'displayPokedex'; species: number }
  /** DisplayMonFrontSpriteInBox: a picture in the MON_SPRITE_POPUP box, before DisplayTextID. */
  | { type: 'monSpritePopup'; picture: MonPopupPicture }
  | { type: 'displayClose'; outerWait: boolean; reload?: CloseReload }
  // CloseTextDisplay from inside a handler (TownMapText): the session stays open for Hold
  | { type: 'displayCloseInPlace'; outerWait?: boolean }
  // GBPalWhiteOut (on) until the palette is loaded again (off)
  | { type: 'whiteOut'; on: boolean }
  /** LoadGBPal on the retained map palette; explicit for source-order audits. */
  | { type: 'loadGBPal' }
  // farcall DisplayTownMap: main.ts runs the Town Map screen, then returns into the script
  | { type: 'townMap' }
  | { type: 'displayHide' } // LoadCurrentMapView, retaining the DisplayTextID session.
  | { type: 'yesNoChoice'; yes: ScriptCommand[]; no: ScriptCommand[]; pokeCenter?: boolean }
  | { type: 'emotionBubble'; target: 'player' | string; kind?: 'exclamation' | 'question' | 'happy' }
  | { type: 'setSpriteUpdates'; enabled: boolean }
  /** Write hAutoBGTransferEnabled and the text background transfer host flag. */
  | { type: 'setAutoBGTransfer'; enabled: boolean }
  | { type: 'slotMachine'; chance: number }
  | { type: 'pikachuEmotion' }
  | { type: 'applyPikachuMovement'; program: PikachuMovementProgramId }
  | { type: 'stopPlayer' }
  | { type: 'healJingle' }
  | { type: 'stopAllMusic' }
  /** Play SFX_SAFARI_ZONE_PA through the music-SFX path and wait for CHAN5=$b9 to start. */
  | { type: 'safariZonePA' }
  // TextCommand_SOUND (home/text.asm), optionally PlaySoundWaitForCurrent first.
  | { type: 'sound'; name: string; waitForCurrent?: boolean; waitForFinish?: boolean }
  // WaitForTextScrollButtonPress (home/joypad2.asm): silent, no arrow.
  | { type: 'textButtonWait' }
  // HideObject (engine/overworld/toggleable_objects.asm): the toggle's flag by its TOGGLE_* index, then the
  // current map's sprite if the toggle is one of its rows.
  | { type: 'hideObject'; toggle: number }
  // SetEvent on a trainer's beaten bit, no battle: saved, and the live sprite stops seeing the player.
  | { type: 'setTrainerBeaten'; npcId: string }
  | { type: 'showObject'; toggle: number }
  /** jp OverworldLoop: two frames; optionally finish a no-input pass or end the script into ordinary input (RESET). */
  | { type: 'overworldLoop'; updateSprites?: boolean; resumeInput?: boolean }
  | { type: 'joyIgnore'; mask: JoyIgnore }
  | { type: 'npcMovementScript'; npcId: string; guidePath: Direction[]; joypad: SimulatedJoypadState; music?: string }
  | { type: 'setSpritePosition1'; npcId: string; mapStep: { x: number; y: number }; screenDx?: number; screenDy?: number }
  | { type: 'restoreSpritePosition2'; npcId: string; saved: { x: number; y: number } }
  // MoveSprite: each step normal (1 px a pass) or fast (Yellow's $04–$07, 2 px a pass);
  // `modes` gives each step's mode, missing entries are normal (walk_pace.ts)
  | { type: 'moveNpc'; npcId: string; path: Direction[]; modes?: NpcWalkMode[]; options?: NpcScriptOptions; inPass?: boolean; waitForMovement?: boolean }
  | { type: 'movePlayer'; path: Direction[] }
  | { type: 'faceNpc'; npcId: string; direction: Direction; write?: 'live' | 'image'; restoreAtClose?: boolean }
  | { type: 'facePlayer'; direction: Direction }
  | { type: 'wait'; frames: number; native?: boolean; onFrame?: (elapsed: number) => void }
  // MOVEMENTSTATUS_DELAY ($2, its delay byte kept) and SetSpriteFacingDirection: the sprite rests where it stands (B1 06b)
  | { type: 'restNpc'; npcId: string; facing: Direction }
  // GBFadeOutToBlack / GBFadeInFromBlack, or GBFadeOutToWhite / GBFadeInFromWhite (home/fade.asm; overworld/gb_fade.ts)
  | { type: 'gbFade'; direction: 'out' | 'in'; palette?: 'black' | 'white' }
  // `hide` / `show`: toggle flags written with the event, sprites untouched. The cutscenes still move their
  // sprites with hideNpc / unhideNpc; the cartridge's own HideObject / ShowObject points are the J2 cutscene audit's.
  | { type: 'setFlag'; flag: string; hide?: readonly number[]; show?: readonly number[] }
  | { type: 'clearFlag'; flag: string }
  // w<Map>CurScript's resting value (events.ts setMapScript)
  | { type: 'setMapScript'; map: string; state: number }
  // One simulated joypad step (StartSimulatingJoypadStates): unlike movePlayer it
  // goes through collision, so a blocked step only turns the player.
  // releaseJoyIgnore: AreInputsSimulated's .doneSimulating clears wJoyIgnore when the press runs out
  | { type: 'pushPlayer'; direction: Direction; releaseJoyIgnore?: boolean }
  // TryApplyPikachuMovementData from a map script (try_pikachu_movement.asm): runs the
  // caller's movement program (pikachu_movement.ts) when the starter is out and Pikachu is
  // on the expected side, then refreshes following. Viridian expects RIGHT; Oak's Lab
  // picks its program and side by the player's Y (OaksLabPikachuMovementScript).
  // Mt. Moon B2F's helpers (MtMoonB2F_2.asm) run the same guard and call, but do not refresh: the
  // Dome expects RIGHT (mtMoonAvoidDomeFossil), the Helix LEFT (mtMoonAvoidHelixFossil). B1 checkpoint-05c.
  | { type: 'tryPikachuMovement'; caller: 'viridianStepAside' | 'oaksLab' | 'mtMoonDomeFossil' | 'mtMoonHelixFossil' | 'billsHouseWatchPlayer1' | 'billsHouseWatchPlayer2' | 'pokemonTower2F' | 'gameCornerRocketExit' | 'cinnabarGymRightAndUp' | 'cinnabarGymDownAndLeft' }
  | { type: 'addPokemon'; species: string | number; level: number }
  | { type: 'showNpc'; npcId: string; x: number; y: number; sprite: string; direction?: Direction; textId?: number }
  | { type: 'hideNpc'; npcId: string }
  | { type: 'callback'; fn: () => void }
  | { type: 'warp'; map: string; warpId: number }
  // The catch demos: the script sets wBattleType, wCurOpponent and wCurEnemyLevel
  // (PalletTownPikachuBattleScript, ViridianCity...SetupBattle); main runs a battle session (A5f checkpoint-04)
  | { type: 'catchDemo'; battleType: CatchDemoBattleType; species: string; level: number }
  // An NPC and the player walk at once. `npcInStep`: DoScriptedNPCMovement (2 px a pass,
  // in step with the player); otherwise MoveSprite with `npcModes`. `playerFromNpcStep`:
  // the player's simulated presses start once the NPC has begun that many steps.
  | {
      type: 'moveParallel'; npcId: string; npcPath: Direction[]; playerPath: Direction[];
      npcInStep?: boolean; npcModes?: NpcWalkMode[]; playerFromNpcStep?: number;
    }
  | { type: 'unhideNpc'; npcId: string }
  | { type: 'awaitInteraction'; npcId: string; guardStepY: number; guardProgram: string }
  | { type: 'startBattle'; endBattleLabels?: {win:string;lose:string}; trainerClass: string; partyIndex: number; trainerName?: string; endBattleText?: string; endBattleProgram?: string; gymLeaderNo?: number;
      /** The talked-to sprite, for a map script's trainer: it alone looks around after losing. */
      engaged?: Npc }
  // A scripted, non-random wild battle through main.ts's ordinary wild startBattle path.
  | { type: 'startWildBattle'; species: string | number; level: number }
  // HealParty; `inPass`: the next command runs in the same tick, as the ASM's call returns
  | { type: 'healParty'; inPass?: true }
  | { type: 'restoreMapMusic'; waitForCurrent?: boolean }
  | { type: 'healingMachine' }
  // DisplayPokemonCenterDialogue_'s Pikachu calls (engine/events/pokecenter.asm):
  // LoadCurrentMapView, Delay3, UpdateSprites, then PikachuWalksToNurseJoy's program
  | { type: 'pikachuToNurse' }
  // DisablePikachuOverworldSpriteDrawing / EnablePikachuOverworldSpriteDrawing (with spawn
  // state 5 pending). Enabling draws nothing until something writes the image.
  | { type: 'hidePikachu' }
  | { type: 'showPikachu' }
  // PokemonCenterUpdateSpriteImageIndex(15, 0): Pikachu's facing down, 6 frames, then its standing image written
  | { type: 'pikachuStandDown' }
  // An explicit UpdateSprites with the font loaded (Pikachu: TrySpawnPikachu, then PikachuResumeFollowAfterPause)
  | { type: 'updateSprites'; fontLoaded?: boolean }
  // DisplayTextIDInit saves sprite facings, CloseTextDisplay restores them (Pikachu's)
  | { type: 'pikachuFacing'; action: 'save' | 'restore' }
  // A branch on the starter at the moment it runs: IsStarterPikachuAliveInOurParty, and
  // CheckPikachuFollowingPlayer. following: true = require enabled; false = require disabled.
  | { type: 'ifStarterPikachu'; then: ScriptCommand[]; following?: boolean }
  /** A field handler removed party members; UpdateSprites' ordinary .dont_spawn result. */
  /** Immediately before a PrintText: that PrintText's UpdateSprites, for the follower after a party change. */
  | { type: 'reconcilePikachuParty' }
  // DisplayPokemonCenterDialogue_: map + following bit only; returns before the heal path.
  | { type: 'ifPewterPikachuAsleep'; then: ScriptCommand[] }
  | { type: 'jigglypuffSpin'; npcId: string }
  | { type: 'fadeOut'; frames?: number }
  | { type: 'fadeIn'; frames?: number }
  | { type: 'giveItem'; itemId: string; count?: number; successCommands?: ScriptCommand[]; failCommands?: ScriptCommand[] }
  | { type: 'removeItem'; itemId: string; count?: number }
  // DisplayMoneyBox (engine/menus/text_box.asm): the MONEY box with wPlayerMoney, until the display closes
  | { type: 'moneyBox' }
  /** GameCornerDrawCoinBox: TextBoxBorder at (11,0), with live MONEY and COIN BCD values. */
  | { type: 'coinBox' }
  /** Prize Room's smaller COIN box; redraw appends it after the prize list to match script source order. */
  | { type: 'prizeCoinBox'; redraw?: boolean }
  // HasEnoughMoney (home/money.asm): `yes` when wPlayerMoney >= amount (no carry), else `no`
  | { type: 'ifEnoughMoney'; amount: number; yes: ScriptCommand[]; no: ScriptCommand[] }
  // SubBCDPredef on wPlayerMoney; callers check HasEnoughMoney first
  | { type: 'subtractMoney'; amount: number; stopAtZero?: boolean }
  /** SubBCD on wPlayerCoins; callers check HasEnoughCoins first. */
  | { type: 'subtractCoins'; amount: number }
  | { type: 'ifHasItem'; itemId: string; yes: ScriptCommand[]; no: ScriptCommand[] }
  | { type: 'ifCoins'; relation: 'atLeast' | 'equal'; amount: number; yes: ScriptCommand[]; no: ScriptCommand[] }
  /** AddBCDPredef on wPlayerCoins, saturated at $9999 like the cartridge. */
  | { type: 'addCoins'; amount: number }
) & {
  /** An explicit hSpriteIndex/hTextID write immediately before this command, no frame cost. */
  spriteIndex?: number;
};

export interface ScriptRunner {
  /** The command list. */
  commands: ScriptCommand[];
  /** Current command index. */
  index: number;
  /** Whether this script is actively running. */
  active: boolean;
}
