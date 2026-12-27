// Shared type definitions for the entire game

export interface MapConnection {
  direction: 'north' | 'south' | 'east' | 'west';
  mapName: string;
  offset: number;
}

export interface WarpData {
  x: number;
  y: number;
  destMap: string;
  destWarpId: number;
}

export interface SignData {
  textId?: number;     // 1-based cartridge TextPointers index; absent on synthetic data
  x: number;
  y: number;
  text: string;
}

export interface NpcData {
  textId?: number;     // 1-based cartridge TextPointers index; absent on scripted-only NPCs
  objectId?: number;   // 1-based object_event place (sprite slot, toggle object id); absent on script NPCs. V5c checkpoint-02, unread until 03
  id: string;
  sprite: string;      // filename without extension, e.g. "oak" → /gfx/sprites/oak.png
  x: number;           // tile x (in 2-tile units, same as map object coords)
  y: number;           // tile y
  movement: 'stay' | 'walk';
  /** Nonstandard object-event movement byte 2 preserved by the ROM map extractor. */
  movementByte2?: number;
  walkDir?: 'any' | 'up_down' | 'left_right';  // constraint for walk movement (default: 'any')
  direction?: Direction;
  dialogue: string;    // auto-wrapped to text box width
  // Trainer NPC fields (optional)
  trainerClass?: string;    // e.g. "BROCK", "YOUNGSTER"
  trainerParty?: number;    // party index (0-based) within the trainer class
  trainerName?: string;     // display name override
  sightRange?: number;      // how many steps (16px) the trainer can see (default 0 = talk only)
  defeated?: boolean;        // set to true after losing to player
  endBattleText?: string;    // printed after "CLASS: " when the player wins (trainer header won text)
  endBattleTextLabels?: { win: string; lose: string }; // saved trainer-header pointers, resolved by bank/address
  afterBattleText?: string;  // what a beaten trainer says when talked to (trainer header after text)
  shopItems?: string[];      // mart inventory (item IDs)
  item?: string;             // PickUpItemText object: item constant, extracted since V1a
  object?: boolean;           // inanimate object (item on table, etc.) — doesn't face player
}

export interface HiddenEvent {
  x: number;           // step coords (same as signs)
  y: number;
  text?: string;       // text to display (omit for item events)
  item?: string;       // hidden item ID (e.g., "POTION") — gives item on interaction
  flag?: string;       // event flag to track collection (item is gone once set)
  facing?: Direction;  // the facing the event's own routine requires before it does anything (omit = it has no such test)
  argument?: number;   // hidden-event argument byte, e.g. Vermilion Gym's trash-can index
  /** Plain predef (`text_far` + `text_end`) printed by this hidden event. */
  program?: string;
  scriptId?: string;   // triggers a named script instead of simple text (e.g., "VIRIDIAN_SCHOOL_NOTEBOOK")
}

export interface MapData {
  name: string;
  width: number;
  height: number;
  tileset: string;
  connections: MapConnection[];
  blocks: number[];
  borderBlock: number;
  warps: WarpData[];
  signs: SignData[];
  npcs: NpcData[];
  hiddenEvents?: HiddenEvent[];
}

/** A blockset: array of blocks, each block is 16 tile IDs (4x4 grid) */
export type Blockset = number[][];

/** Collision data: tileset name -> array of walkable tile IDs */
export type CollisionData = Record<string, number[]>;

export type Direction = 'up' | 'down' | 'left' | 'right';

export type GameButton = 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | 'start' | 'select';
