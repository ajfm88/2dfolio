// DisplayTextID's text_asm dispatch. Conditions are evaluated when the player talks.
import type { Direction } from '../core';
import type { Bag } from '../items';
import type { BattlePokemon } from '../battle';
import type { ScriptCommand } from '../script/types';
import type { Npc } from '../overworld/npc';

export interface TextHandlerContext {
  hasFlag: (flag: string) => boolean;
  bag: Bag;
  ownedCount: number;
  facing: Direction;
  step: { x: number; y: number };
  party: BattlePokemon[];
  findNpc?: (id: string) => Npc | undefined;
  /** SetLastBlackoutMap belongs to the Pokécenter nurse only; Mom must not call this. */
  onHeal?: () => void;
  /** DisplayTextID's zero-based ROM-order hidden-event row, where a script uses one. */
  eventIndex?: number;
  /** GameCornerSelectLuckySlotMachine's transient wLuckySlotHiddenEventIndex. */
  luckySlotHiddenEventIndex?: number;
  /** Current wPlayerCoins for interaction checks that happen before a script opens. */
  playerCoins?: number;
  /** Live wPlayerMoney for map-script branches that calculate a cartridge-specific fee. */
  getMoney?: () => number;
  setMoney?: (amount: number) => void;
  /** DisplayTextID's hTextID, passed to scripts that multiplex one call across table entries. */
  textId?: number;
  /** The talked-to clerk's inventory. DisplayPokemartDialogue's LoadItemList. */
  shopItems?: string[];
  /** VermilionGym_Script's BIT_CUR_MAP_LOADED_2, set by opening lock two before its text. */
  onMapLoaded2?: () => void;
  /** BIT_CUR_MAP_LOADED_1, set by the Pokémon Mansion switch's YES so the next map-script pass writes the doors. */
  onMapLoaded1?: () => void;
}
export type TextHandler = (ctx: TextHandlerContext) => ScriptCommand[];
const handlers = new Map<string, TextHandler>();
const scripts = new Map<string, TextHandler>();

export function registerTextScript(script: string, builder: TextHandler): void {
  if (scripts.has(script)) throw new Error(`duplicate text script ${script}`);
  scripts.set(script, builder);
}
export function getTextScript(script: string): TextHandler | undefined { return scripts.get(script); }

export function registerTextHandler(map: string, textId: number, handler: TextHandler): void {
  const key = `${map}:${textId}`;
  if (handlers.has(key)) throw new Error(`duplicate text handler ${key}`);
  handlers.set(key, handler);
}
export function getTextHandler(map: string, textId: number | undefined): TextHandler | undefined {
  return textId === undefined ? undefined : handlers.get(`${map}:${textId}`);
}
/** DisplayTextIDInit -> handler -> AfterDisplayingTextID/Hold -> CloseTextDisplay. */
export function displayTextID(body: ScriptCommand[], opts: { autoBox?: boolean; outerWait?: boolean; textId?: number; playerFacing?: Direction } = {}): ScriptCommand[] {
  return [{ type: 'displayOpen', autoBox: opts.autoBox ?? true,
    ...(opts.textId === undefined ? {} : { spriteIndex: opts.textId }),
    ...(opts.playerFacing ? { playerFacing: opts.playerFacing } : {}) }, ...body,
    { type: 'displayClose', outerWait: opts.outerWait ?? true }];
}
