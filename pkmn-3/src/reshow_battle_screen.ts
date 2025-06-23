/**
 * src/game/reshow_battle_screen.ts — STRICT 1:1 MIRROR of `reshow_battle_screen.c`
 * (refs/pokeemeraude/src/reshow_battle_screen.c). MOVED from
 * src/engine/battle/reshow-battle-screen.ts (now a re-export shim) on 2026-06-09.
 *
 * Rebuilds the battle screen after a SUB-SCREEN (bag/party/summary) has destroyed it
 * via a scene swap (CB2_InitPartyMenu / GoToBagMenu / Summary). Called as the exit
 * callback of these screens: `CB2_SetUpReshowBattleScreenAfterMenu`
 * (battle_controller_player.c:1550) → `SetMainCallback2(ReshowBattleScreenAfterMenu)`.
 *
 * ⚠️ NOT to be confused with the ad-hoc "reshow-pump" of `battle-flow.ts` (path V,
 *    NON-1:1, `_reshowPumpCB2`; the 1:1 switch globals = gPartyMenuUseExitCallback/
 *    gSelectedMonPartyId, party_menu batch 7). THIS is the REAL decomp reshow, for
 *    path L. (User 2026-06-05: "don't take V over blindly".)
 *
 * V/L divergences, accepted and documented:
 *  - Asset loads in L are ASYNC (vs the sync GBA ROM). The state machine keeps its
 *    1:1 STRUCTURE (same cases/order, one step per frame); the cases that load an
 *    asset set `_reshowBusy=true` and the next frame waits (the runtime re-ticks the
 *    CB2 as long as it is `gMain.callback2`). Same observable effect.
 *  - Pure GBA registers (SetGpuReg MOSAIC, SetHBlankCallback, gBattle_BG*_X scroll,
 *    gReservedSpritePaletteCount, CpuFastFill VRAM) = abstracted/no-op by the web
 *    runtime → omitted with a note (the BG/sprite reload + the fade cover the visible effect).
 */

import { ResetSpriteData } from './sprite';
import { getRuntime, FreeAllSpritePalettes, ResetPaletteFade, setReservedSpritePaletteCount } from '../harness/runtime/decomp-globals';
import { gBattlersCount, gBattleEnvironment, gBattlerPartyIndexes } from './engine/battle/state';
import { loadBattleTextboxAndBackground, BattleInitBgsAndWindows } from './battle_bg';

import { _loadAndCreateBattlerMonSprite } from './battle_controller_opponent';
// Healthbox: DIRECT from the battle_interface mirror (same folder) — benefit of the
// consolidation: reshow_battle_screen.c includes battle_interface.h, same here.
import {
  CreateBattlerHealthboxSprites, InitBattlerHealthboxCoords, UpdateHealthboxAttribute,
  SetHealthboxSpriteVisible, SetHealthboxSpriteInvisible, gHealthboxSpriteIds,
  BattleLoadAllHealthBoxesGfx,
} from './battle_interface';
import { BattleMainCB2 } from './battle_main';
import { VBlankCB_Battle } from './engine/battle/battle-vblank-helpers';
import { BeginHardwarePaletteFade } from './palette';
import { ActionSelectionCreateCursorAt } from './battle_controller_player';
import { GET_BATTLER_SIDE, B_SIDE_PLAYER } from './engine/battle/constants';
import { gPlayerParty, gEnemyParty } from './engine/battle/party-storage';
import { ClearSpritesHealthboxAnimData, isBattlerDataInvisible } from './engine/battle/battle-sprites-data';
import { FillAroundBattleWindows } from './battle_gfx_sfx_util';

/** 1:1 decomp `HEALTHBOX_ALL` (battle_interface.h) — refresh all the elements. */
const HEALTHBOX_ALL = 0;

/** Access to `gBattleScripting.reshowMainState` (real struct field, memory-map.ts:209). */
function _reshowMain(): number {
  return (globalThis as { __battleState?: { gBattleScripting?: { reshowMainState?: number } } })
    .__battleState?.gBattleScripting?.reshowMainState ?? 0;
}
function _setReshowMain(v: number): void {
  const bs = (globalThis as { __battleState?: { gBattleScripting?: { reshowMainState?: number } } })
    .__battleState?.gBattleScripting;
  if (bs) bs.reshowMainState = v & 0xFF;
}

/** Async guard: a case that loads an asset sets it; the next frame waits. */
let _reshowBusy = false;

/** 1:1 decomp `void ReshowBattleScreenAfterMenu(void)` (reshow_battle_screen.c:31).
 *  Disables the palette transfer, inits the state machine's states, and installs
 *  `CB2_ReshowBattleScreenAfterMenu` as the CB2. (HBlank/VBlank/Mosaic = GBA registers
 *  abstracted by the runtime → only bufferTransferDisabled is relevant.) */
export function ReshowBattleScreenAfterMenu(): void {
  const rt = getRuntime();
  if (rt?.gPaletteFade) rt.gPaletteFade.bufferTransferDisabled = true;
  // Immediate BLACK screen (BLDCNT=all layers bright-dec, BLDY=16) while the scene
  // is rebuilt. 1:1 in spirit with the decomp: bufferTransferDisabled keeps the screen black
  // until the final fade; here we do it via the hardware blend (which UpdatePaletteFade then
  // animates, BeginHardwarePaletteFade in the default case). Without it, the elements reappear one by one.
  rt?.SetGpuReg?.(0x050, 0x00FF);
  rt?.SetGpuReg?.(0x054, 16);
  _setReshowMain(0);
  const bsHelper = (globalThis as { __battleState?: { gBattleScripting?: { reshowHelperState?: number } } })
    .__battleState?.gBattleScripting;
  if (bsHelper) bsHelper.reshowHelperState = 0;
  _reshowBusy = false;
  rt?.SetMainCallback2?.(CB2_ReshowBattleScreenAfterMenu);
}

/** 1:1 decomp `static void CB2_ReshowBattleScreenAfterMenu(void)`
 *  (reshow_battle_screen.c:42). State machine (cases 0-19 + default) ticked each
 *  frame. Rebuilds BG/textbox → sprite-data reset → combatant sprites →
 *  healthboxes → cursor, then fade-in and return to BattleMainCB2. */
function CB2_ReshowBattleScreenAfterMenu(): void {
  if (_reshowBusy) return;   // waiting on an async load (platform divergence)
  const rt = getRuntime();
  const state = _reshowMain();

  // Keeps the BLACK screen for the WHOLE (re)creation (cases 0-19) — re-asserted each
  // frame because BattleInitBgsAndWindows/ResetPaletteFade can reset the blend to 0. The
  // default case (state >= 20) starts BeginHardwarePaletteFade → UpdatePaletteFade animates
  // BLDY 16→0 (synchronised fade). See ReshowBattleScreenAfterMenu.
  if (state <= 19) {
    rt?.SetGpuReg?.(0x050, 0x00FF);
    rt?.SetGpuReg?.(0x054, 16);
  }

  switch (state) {
    case 0:
      // 1:1: ScanlineEffect_Clear + BattleInitBgsAndWindows + ShowBg(0..3) +
      // ResetPaletteFade + BG scroll reset (reshow_battle_screen.c:56-63).
      BattleInitBgsAndWindows();
      ResetPaletteFade();
      // 1:1 gBattle_BG0_X/Y = 0 (+BG1/2) — WITHOUT this reset, the BG0 scroll stays
      // at 160 (ACTION group of the 32x64 tilemap) -> the action menu's boxes
      // EMPTY (text tiles wiped) stay visible during the whole fade-in of the
      // bag/party return (user bug 2026-06-10 "the menu shows up in the fading, empty" —
      // capture frames n1720/n1725).
      {
        const vb = (globalThis as { __battleVBlankHelpers?: { battleVBlankState?: Record<string, number> } }).__battleVBlankHelpers;
        const st = vb?.battleVBlankState;
        if (st) {
          st.bg0_x = 0; st.bg0_y = 0;
          if ('bg1_x' in st) { st.bg1_x = 0; st.bg1_y = 0; }
          if ('bg2_x' in st) { st.bg2_x = 0; st.bg2_y = 0; }
        }
      }
      break;
    case 1:
      // 1:1: CpuFastFill(0, VRAM, VRAM_SIZE) — clear VRAM (implicit in L via the
      // BG/sprite reload below).
      break;
    case 2:
      // 1:1: LoadBattleTextboxAndBackground (ASYNC in L).
      _reshowBusy = true;
      void loadBattleTextboxAndBackground(gBattleEnvironment).then(() => { _reshowBusy = false; });
      break;
    case 3:
      ResetSpriteData();
      break;
    case 4:
      // 1:1: FreeAllSpritePalettes + gReservedSpritePaletteCount=MAX_BATTLERS_COUNT.
      // ⚠️ This 2nd call is NOT a no-op in L: it reserves the OBJ slots 0-3 for the
      // combatant sprites (= like the battle-init:368 boot). Without it → Pokémon
      // palettes corrupted after reshow (verified at runtime).
      FreeAllSpritePalettes();
      setReservedSpritePaletteCount(4 /* MAX_BATTLERS_COUNT */);
      break;
    case 5:
      ClearSpritesHealthboxAnimData();
      break;
    case 6:
      // 1:1: BattleLoadAllHealthBoxesGfx (reshow_battle_screen.c:82) — (re)allocates the
      // healthbox gfx in OBJ VRAM, HERE, BEFORE the (re)creation of the mon sprites
      // (cases 7-10). Case 3 (ResetSpriteData) emptied the alloc bitmap → if we
      // skip this step, the mons take the low tiles (0..127) and the healthbox
      // re-blit (stale offset) overwrites them → mons "orange blocks" after reshow (#8).
      // ASYNC in L (assets) → _reshowBusy like the other loading cases.
      _reshowBusy = true;
      void BattleLoadAllHealthBoxesGfx().then(() => { _reshowBusy = false; });
      break;
    case 7:
    case 8:
    case 9:
    case 10: {
      // 1:1: LoadBattlerSpriteGfx(battler) → delegates to BattleLoad{Opponent,Player}
      // MonSpriteGfx (battle_gfx_sfx_util mirror, via _loadAndCreateBattlerMonSprite
      // which chains load THEN create). Cases 7-10 AND 11-14 of the decomp merged
      // (platform async) → cases 11-14 (CreateBattlerSprite) become no-op.
      const battler = state - 7;
      if (battler < gBattlersCount) {
        const isOpp = GET_BATTLER_SIDE(battler) !== B_SIDE_PLAYER;
        // 1:1 decomp CreateBattlerSprite (reshow_battle_screen.c:221/257):
        // `if (GetMonData(mon, MON_DATA_HP) == 0) return;` — a fainted battler is
        // NOT re-created at the reshow (return from the party menu post-faint). Without this check:
        // a zombie sprite never registered (the next send-out re-registers
        // over it) nor destroyed, which redisplays the VRAM tiles of the next back
        // = "ghost sprite" at every post-faint send-out (A/B 2026-07-04).
        const reshowMon = (isOpp ? gEnemyParty : gPlayerParty)[gBattlerPartyIndexes[battler] ?? 0];
        if (((reshowMon as { hp?: number } | undefined)?.hp ?? 0) === 0) break;
        _reshowBusy = true;
        // reshow:true → static mon (1:1 CreateBattlerSprite), not the intro slide-in/emerge
        // → the enemy no longer "re-scrolls" as if it were reappearing (#2).
        void _loadAndCreateBattlerMonSprite(battler, isOpp, { reshow: true }).then(() => {
          // 1:1 decomp CreateBattlerSprite (reshow_battle_screen.c:272):
          // sprite.invisible = battlerData[battler].invisible — a mon in Fly/Dig
          // STAYS invisible after the party menu (field written by CopyBattleSpriteInvisibility).
          const g = globalThis as {
            __battleControllerPlayer?: { getBattlerMonSpriteId?: (b: number) => number };
            __battleControllerOpponent?: { getBattlerMonSpriteId?: (b: number) => number };
          };
          const getId = battler % 2 === 0
            ? g.__battleControllerPlayer?.getBattlerMonSpriteId
            : g.__battleControllerOpponent?.getBattlerMonSpriteId;
          const monId = getId ? getId(battler) : -1;
          const spr = monId >= 0 ? getRuntime()?.gSprites[monId] : undefined;
          if (spr) (spr as { invisible: boolean }).invisible = isBattlerDataInvisible(battler);
          _reshowBusy = false;
        });
      }
      break;
    }
    case 11:
    case 12:
    case 13:
    case 14:
      // 1:1: CreateBattlerSprite(battler) — MERGED into cases 7-10 in L (no-op).
      break;
    case 15:
    case 16:
    case 17:
    case 18:
      // 1:1: CreateHealthboxSprite(battler) (reshow_battle_screen.c:268, ASYNC in L).
      _reshowBusy = true;
      void CreateHealthboxSprite(state - 15).then(() => { _reshowBusy = false; });
      break;
    case 19: {
      // 1:1 reshow_battle_screen.c:132-157: LoadAndCreateEnemyShadowSprites +
      // SetBattlerShadowSpriteCallback(opp, species) + ActionSelectionCreateCursorAt
      // + wireless indicator (skipped: gWirelessCommType=0 here).
      // Shadows: battle_gfx_sfx_util.c NOT migrated → optional structural hook (1:1 call
      // graph present, no-op as long as the module does not expose the functions).
      const gfx = (globalThis as {
        __battleGfxSfxUtil?: {
          LoadAndCreateEnemyShadowSprites?: () => void;
          SetBattlerShadowSpriteCallback?: (battler: number, species: number) => void;
        };
      }).__battleGfxSfxUtil;
      gfx?.LoadAndCreateEnemyShadowSprites?.();
      if (gfx?.SetBattlerShadowSpriteCallback) {
        // 1:1 :139-141: opponentBattler = GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT)
        // = battler 1 in single; species of the current opposing mon.
        const oppMon = gEnemyParty[gBattlerPartyIndexes[1] ?? 0];
        const species = (oppMon as { species?: number } | undefined)?.species ?? 0;
        gfx.SetBattlerShadowSpriteCallback(1, species);
      }
      // 1:1 :150: ActionSelectionCreateCursorAt(gActionSelectionCursor[gBattlerInMenuId], 0)
      // — single: cursor of battler 0; position 0 = default (gActionSelectionCursor
      // not exposed here; minor divergence: cursor reset to top-left at the reshow).
      ActionSelectionCreateCursorAt(0, 0);
      break;
    }
    default:
      // 1:1 : SetVBlankCallback(VBlankCB_Battle) + ClearBattleBgCntBaseBlocks +
      // BeginHardwarePaletteFade(0xFF,0,0x10,0,1) + bufferTransferDisabled=0 +
      // SetMainCallback2(BattleMainCB2) + FillAroundBattleWindows.
      rt?.SetVBlankCallback?.(VBlankCB_Battle);
      ClearBattleBgCntBaseBlocks();   // 1:1 :161 (no-op on the platform, see doc)
      if (rt?.gPaletteFade) rt.gPaletteFade.bufferTransferDisabled = false;
      BeginHardwarePaletteFade(0xFF, 0, 0x10, 0, 1);
      rt?.SetMainCallback2?.(BattleMainCB2);
      FillAroundBattleWindows();      // 1:1 :165 (stub, debt battle_gfx_sfx_util)
      // Signal "reshow done" for the controllers (WaitForMonSelection) =
      // L sync/cycle-free equivalent of the decomp check `gMain.callback2 == BattleMainCB2`.
      (globalThis as { __battleReshowDone?: boolean }).__battleReshowDone = true;
      return;   // 1:1: no increment after the default (we left the CB2)
  }

  _setReshowMain(state + 1);
}

/** 1:1 decomp `static void CreateHealthboxSprite(u8 battler)`
 *  (reshow_battle_screen.c:268). Creates the combatant's healthbox, inits its coords,
 *  makes it visible, refreshes all its elements, and hides it if the mon is fainted. */
async function CreateHealthboxSprite(battler: number): Promise<void> {
  if (battler >= gBattlersCount) return;
  const healthboxSpriteId = await CreateBattlerHealthboxSprites(battler);
  gHealthboxSpriteIds[battler] = healthboxSpriteId;
  InitBattlerHealthboxCoords(battler);
  SetHealthboxSpriteVisible(healthboxSpriteId);

  const isPlayer = GET_BATTLER_SIDE(battler) === B_SIDE_PLAYER;
  const partyIdx = gBattlerPartyIndexes[battler];
  const mon = isPlayer ? gPlayerParty[partyIdx] : gEnemyParty[partyIdx];
  if (mon) {
    UpdateHealthboxAttribute(healthboxSpriteId, mon, HEALTHBOX_ALL);
    // 1:1: hide the healthbox if the mon is fainted (HP == 0).
    if ((mon.hp ?? 0) === 0) SetHealthboxSpriteInvisible(healthboxSpriteId);
  }
}

// (ClearSpritesHealthboxAnimData: imported 1:1 from battle-sprites-data —
//  original decomp file = battle_gfx_sfx_util.c, re-homed at its migration.)

/** 1:1 decomp `void ReshowBattleScreenDummy(void)` (reshow_battle_screen.c:26) —
 *  empty in the decomp too. */
export function ReshowBattleScreenDummy(): void {
  // 1:1: empty body.
}

/** 1:1 decomp `static void ClearBattleBgCntBaseBlocks(void)` (reshow_battle_screen.c:172):
 *  REG_BG1CNT/REG_BG2CNT.charBaseBlock = 0. GBA BG registers — here the renderer
 *  does not model charBaseBlock per BG (the BG tiles are rebuilt by
 *  loadBattleTextboxAndBackground) → documented platform no-op. */
function ClearBattleBgCntBaseBlocks(): void {
  // platform no-op (see doc) — 1:1 call graph kept (default case).
}

// 1:1 decomp `FillAroundBattleWindows`: real body ported in the mirror
// battle_gfx_sfx_util (its original file) — imported at the top of the file.

/** 1:1 decomp `void CB2_SetUpReshowBattleScreenAfterMenu(void)`
 *  (battle_controller_player.c:1550). Exit-callback set by the sub-screens
 *  (InitPartyMenu/GoToBagMenu) → installs ReshowBattleScreenAfterMenu.
 *  ⚠️ Original decomp file = battle_controller_player.c (not reshow) — lives here
 *  until the controller is migrated; re-exported as is (placement debt). */
export function CB2_SetUpReshowBattleScreenAfterMenu(): void {
  getRuntime()?.SetMainCallback2?.(ReshowBattleScreenAfterMenu);
}

// 1:1 alias (battle_controller_player.c:1555) — identical in practice.
export const CB2_SetUpReshowBattleScreenAfterMenu2 = CB2_SetUpReshowBattleScreenAfterMenu;
