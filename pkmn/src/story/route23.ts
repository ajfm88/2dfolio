// scripts/Route23.asm, text/Route23.asm, and engine/events/hidden_events/indigo_plateau_hq.asm.
import { clearFlag, hasFlag, setMapScript } from '../events';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';
import { hideObject, showObject, TOGGLE } from '../overworld/toggleable_objects';

export const ROUTE_23 = 'Route23';
export const ROUTE23_DEFAULT = 0;
export const ROUTE23_PLAYER_MOVING = 1;
export const ROUTE23_RESET_TO_DEFAULT = 2;

export interface Route23BadgeCheck {
  y: number;
  npcId: string;
  textId: number;
  badge: string;
  name: string;
  event: string;
  /** The source has only one x-side exception: the exit side of row 35. */
  xLessThan?: number;
}

/** The descending Route23DefaultScript rows: text IDs increase while badge/event indices decrease. */
export const ROUTE23_BADGE_CHECKS: readonly Route23BadgeCheck[] = [
  { y: 35, npcId: 'guard1', textId: 1, badge: 'BADGE_8', name: 'EARTHBADGE', event: 'EVENT_PASSED_EARTHBADGE_CHECK', xLessThan: 14 },
  { y: 56, npcId: 'guard2', textId: 2, badge: 'BADGE_7', name: 'VOLCANOBADGE', event: 'EVENT_PASSED_VOLCANOBADGE_CHECK' },
  { y: 85, npcId: 'swimmer1', textId: 3, badge: 'BADGE_6', name: 'MARSHBADGE', event: 'EVENT_PASSED_MARSHBADGE_CHECK' },
  { y: 96, npcId: 'swimmer2', textId: 4, badge: 'BADGE_5', name: 'SOULBADGE', event: 'EVENT_PASSED_SOULBADGE_CHECK' },
  { y: 105, npcId: 'guard3', textId: 5, badge: 'BADGE_4', name: 'RAINBOWBADGE', event: 'EVENT_PASSED_RAINBOWBADGE_CHECK' },
  { y: 119, npcId: 'guard4', textId: 6, badge: 'BADGE_3', name: 'THUNDERBADGE', event: 'EVENT_PASSED_THUNDERBADGE_CHECK' },
  { y: 136, npcId: 'guard5', textId: 7, badge: 'BADGE_2', name: 'CASCADEBADGE', event: 'EVENT_PASSED_CASCADEBADGE_CHECK' },
];

const print = (program: string, bindings?: { nameBuffer: string }): ScriptCommand => ({
  type: 'printText', program, ...(bindings ? { bindings } : {}),
});

/** Route23CheckForBadgeScript. Talks always check the badge, including after the row event is set. */
export function route23BadgeText(row: Route23BadgeCheck, ctx: TextHandlerContext): ScriptCommand[] {
  const [open, close] = displayTextID([], { textId: row.textId });
  const bindings = { nameBuffer: row.name };
  if (ctx.hasFlag(row.badge)) {
    return [open, print('Route23OhThatIsTheBadgeText', bindings),
      { type: 'setFlag', flag: row.event },
      { type: 'setMapScript', map: ROUTE_23, state: ROUTE23_RESET_TO_DEFAULT }, close];
  }
  return [open, print('Route23YouDontHaveTheBadgeYetText', bindings),
    { type: 'sound', name: 'denied', waitForCurrent: true },
    { type: 'setMapScript', map: ROUTE_23, state: ROUTE23_PLAYER_MOVING }, close,
    { type: 'pushPlayer', direction: 'down' },
    { type: 'setMapScript', map: ROUTE_23, state: ROUTE23_DEFAULT },
  ];
}

/** Route23DefaultScript: passed events suppress only the automatic row check. */
export function route23Script(state: number, x: number, y: number, ctx: TextHandlerContext,
  battleLost: boolean): ScriptCommand[] | null {
  if (battleLost) return null;
  // Route23ResetToDefaultScript (and PlayerMovingScript once the push is over) only writes the byte: the same pass still reads the joypad.
  if (state !== ROUTE23_DEFAULT) {
    setMapScript(ROUTE_23, ROUTE23_DEFAULT);
    return null;
  }
  const row = ROUTE23_BADGE_CHECKS.find(check => check.y === y
    && (check.xLessThan === undefined || x < check.xLessThan));
  if (!row || hasFlag(row.event)) return null;
  return route23BadgeText(row, ctx);
}

/** Route23SetVictoryRoadBoulders, before the door-exit guard on every Route23 pass. */
export function route23VictoryRoadReset(mapName: string, state: { curMapLoaded2: boolean },
  updateSprites: () => void): boolean {
  if (mapName !== ROUTE_23 || !state.curMapLoaded2) return false;
  state.curMapLoaded2 = false;
  clearFlag('EVENT_VICTORY_ROAD_2_BOULDER_ON_SWITCH1');
  clearFlag('EVENT_VICTORY_ROAD_2_BOULDER_ON_SWITCH2');
  clearFlag('EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH1');
  clearFlag('EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH2');
  showObject(TOGGLE.VICTORY_ROAD_3F_BOULDER);
  updateSprites();
  hideObject(TOGGLE.VICTORY_ROAD_2F_BOULDER);
  updateSprites();
  return true;
}

for (const row of ROUTE23_BADGE_CHECKS) registerTextHandler(ROUTE_23, row.textId, ctx => route23BadgeText(row, ctx));
