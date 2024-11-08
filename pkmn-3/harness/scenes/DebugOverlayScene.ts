import Phaser from 'phaser';
import { getRuntime } from '../runtime/decomp-globals';
import { gSpriteCoordOffset, GetCameraTopLeftCoords, GetCameraOffsetWithPan } from '../../src/field_camera';

/**
 * Debug overlay displayed on ALL scenes.
 * Replaces GameScene's local green statusText with a global overlay.
 *
 * HIDDEN BY DEFAULT (otherwise it covers the game's real title bar and
 * skews visual / A/B comparison against the ROM).
 *
 * Keys (= number row, unshifted):
 *   « 1 » — toggle dev menu visibility.
 *   « 2 » — freeze / unfreeze the current frame (= `runtime.paused`).
 *           Active only when the dev menu is visible. Useful for
 *           freezing a visual bug and showing it without it moving.
 *   « 3 » — toggle noclip (= player walks through everything). Active
 *           only when the dev menu is visible. Bypasses
 *           `player-avatar.checkPlayerCollision` via the global flag
 *           `__devNoclip`.
 *   « 4 » — starts a TEST battle on path L (Treecko Lv5 vs
 *           Poochyena Lv5) via bootDecompBattleLoop. Active only
 *           when the dev menu is open. For iterating quickly on battle bugs.
 */
export class DebugOverlayScene extends Phaser.Scene {
  private statusText!: Phaser.GameObjects.Text;
  private _visible = false;
  private _keyHandler?: (e: KeyboardEvent) => void;

  constructor() {
    super({ key: 'DebugOverlayScene', active: true });
  }

  create() {
    this.statusText = this.add.text(2, 2, 'debug...', {
      fontFamily: 'monospace',
      fontSize: '7px',
      color: '#00FF88',
      backgroundColor: '#00000088',
    }).setScrollFactor(0).setDepth(999999);
    // Hidden by default.
    this.statusText.setVisible(this._visible);

    // Updates every 30 frames (~0.5s) — only when visible.
    // Phaser's scheduler runs on `game.loop`, independently of
    // `runtime.paused` → the [FROZEN] tag keeps displaying correctly
    // when the logical frame is frozen.
    this.time.addEvent({
      delay: 500,
      callback: () => this.updateDebug(),
      loop: true,
    });

    // Window listener (= works regardless of which scene has focus). Cleanup
    // on the scene's SHUTDOWN/DESTROY.
    this._keyHandler = (e: KeyboardEvent): void => {
      // « 1 » — toggle visibility, always active.
      if (e.key === '1') {
        this._visible = !this._visible;
        this.statusText.setVisible(this._visible);
        if (this._visible) this.updateDebug();
        return;
      }
      // « 5 » (number row) — DEV: starts RIVAL BATTLE #1 (May/Flora Route 103)
      // on path L, to A/B compare trainer battle animations (opponent send-out, ball, idle bob...). ALWAYS
      // active (outside battle), like « 1 ». Anti-chain-boot guard (doesn't boot if already in battle).
      if (e.key === '5') {
        const rt0 = getRuntime();
        if (rt0?.gMain?.inBattle) { console.warn('[DebugOverlay] already in battle — 5 (rival) ignored'); return; }
        const dlr = (globalThis as unknown as {
          __decompBattleLoop?: { harnessBootRivalBattle1?: () => Promise<void> };
        }).__decompBattleLoop;
        if (dlr?.harnessBootRivalBattle1) {
          // Sync position for the post-battle overworld return (= as in test battle « 4 »).
          const gg = globalThis as unknown as {
            gSaveBlock1Ptr?: { pos: { x: number; y: number } };
            __gObjectEvents?: Array<{ currentCoordsX: number; currentCoordsY: number } | undefined>;
          };
          const sb1 = gg.gSaveBlock1Ptr; const player = gg.__gObjectEvents?.[0];
          if (sb1 && player && typeof player.currentCoordsX === 'number') {
            sb1.pos.x = player.currentCoordsX - 7; sb1.pos.y = player.currentCoordsY - 7;
          }
          void dlr.harnessBootRivalBattle1();
        } else {
          console.warn('[DebugOverlay] harnessBootRivalBattle1 unavailable');
        }
        return;
      }
      // The commands below = only when the dev menu is open
      // (= avoids accidental triggering during normal gameplay).
      if (!this._visible) return;
      // « 2 » — freeze runtime tick (= rt.paused gate `tickFixed`,
      // see decomp-runtime.ts:1976). Phaser keeps rendering active
      // → the last logical frame stays visible and frozen.
      if (e.key === '2') {
        const rt = getRuntime();
        rt.paused = !rt.paused;
        this.updateDebug();
        return;
      }
      // « 3 » — toggle noclip. Bypasses collisions in player-avatar.ts via the global flag.
      if (e.key === '3') {
        const g = globalThis as unknown as { __devNoclip?: boolean };
        g.__devNoclip = !g.__devNoclip;
        this.updateDebug();
        return;
      }
      // « 4 » — starts a TEST battle on path L (Treecko Lv5 vs Poochyena
      // Lv5) via bootDecompBattleLoop. Sets up party storage + boots via the global bridge
      // __decompBattleLoop (= avoids a direct import of the battle module from
      // a Phaser scene). For iterating quickly on battle bugs. Use from
      // the overworld (not during a battle already in progress).
      if (e.key === '4') {
        // Anti-chain-boot guard (= double-battle blocker): do NOT boot if already in battle
        // (a second boot on top accumulates runtime state -> crash, user's lesson 2026-06-09).
        const rt0 = getRuntime();
        if (rt0?.gMain?.inBattle) { console.warn("[DebugOverlay] already in battle — 4 (wild) ignored"); return; }
        const dl = (globalThis as unknown as {
          __decompBattleLoop?: {
            harnessSetupParties: (...a: unknown[]) => Promise<boolean>;
            bootDecompBattleLoop: (returnToOverworld?: boolean) => void;
          };
        }).__decompBattleLoop;
        if (dl) {
          // DEFENSIVE sync of gSaveBlock1.pos to the player's current position before
          // booting. The post-battle return (ReturnToFieldFromBattleOrMenu) spawns the
          // player at gSaveBlock1.pos. In NORMAL GAMEPLAY this is already correct: gSaveBlock1.pos
          // tracks movement (CameraMove, field-camera.ts:633 mutates _camPos as an alias
          // of gSaveBlock1Ptr.pos at every step) — verified at runtime (walk (5,9)→(5,12),
          // return from battle → exactly (5,12)). So this sync is a no-op in practice; it
          // only ensures a boot triggered MID-STEP (currentCoords is 1 tile ahead of
          // pos, which has not been committed yet) doesn't shift the return position.
          // currentCoords = logical + MAP_OFFSET(7).
          {
            const gg = globalThis as unknown as {
              gSaveBlock1Ptr?: { pos: { x: number; y: number } };
              __gObjectEvents?: Array<{ currentCoordsX: number; currentCoordsY: number } | undefined>;
            };
            const sb1 = gg.gSaveBlock1Ptr;
            const player = gg.__gObjectEvents?.[0];
            if (sb1 && player && typeof player.currentCoordsX === 'number') {
              sb1.pos.x = player.currentCoordsX - 7; // MAP_OFFSET
              sb1.pos.y = player.currentCoordsY - 7;
            }
          }
          // bootDecompBattleLoop(true) = sets the savedCallback for the overworld return (otherwise
          // it freezes at the end of battle: path L outside an encounter has no wired return).
          void dl.harnessSetupParties(
            'SPECIES_TREECKO', 5, 'SPECIES_POOCHYENA', 5,
            { moves: ['MOVE_POUND', 'MOVE_LEER'] }, { moves: ['MOVE_TACKLE'] },
          ).then(() => dl.bootDecompBattleLoop(true));
        } else {
          console.warn('[DebugOverlay] __decompBattleLoop not exposed — test battle unavailable');
        }
        return;
      }
    };
    window.addEventListener('keydown', this._keyHandler);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this._keyHandler) window.removeEventListener('keydown', this._keyHandler);
    });
    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      if (this._keyHandler) window.removeEventListener('keydown', this._keyHandler);
    });
  }

  private updateDebug() {
    if (!this._visible) return;
    try {
      const rt = getRuntime();
      const frozen = rt.paused ? ' [FROZEN]' : '';
      const noclip = (globalThis as unknown as { __devNoclip?: boolean }).__devNoclip
        ? ' [NOCLIP]' : '';
      // ── Warp/camera block: sprite offset + camera top-left + screen Y position
      //    of the player sprite + glitch latch (see scope.coordTrace).
      //    1:1 reminder: off.y = -40 is NORMAL in a stable state (sVerticalCameraPan
      //    = 32). The warp glitch = a transient JUMP in pY.
      let camLine = '';
      try {
        const off = gSpriteCoordOffset;
        const tl = GetCameraTopLeftCoords();
        const pa = (globalThis as unknown as { gPlayerAvatar?: { spriteId?: number } }).gPlayerAvatar;
        const s = (pa && typeof pa.spriteId === 'number') ? rt.gSprites[pa.spriteId] : undefined;
        const ss = s as unknown as { y?: number; y2?: number; coordOffsetEnabled?: boolean } | undefined;
        const pY = (ss && typeof ss.y === 'number')
          ? ss.y + (ss.y2 ?? 0) + (ss.coordOffsetEnabled ? off.y : 0)
          : null;
        const bg = GetCameraOffsetWithPan();
        camLine = `\noff:(${off.x},${off.y}) cam:(${tl.x},${tl.y}) bgV:${bg.y} pY:${pY ?? '?'}`;
      } catch { /* overworld not booted */ }
      const glitch = (globalThis as unknown as { __warpGlitch?: { f: number; dBV?: number; dPY?: number } }).__warpGlitch;
      const glitchLine = glitch
        ? ` !GLITCH@F${glitch.f} dBV${(glitch.dBV ?? 0) >= 0 ? '+' : ''}${glitch.dBV ?? 0} dPY${(glitch.dPY ?? 0) >= 0 ? '+' : ''}${glitch.dPY ?? 0}`
        : '';
      this.statusText.setText(
        `frame:${rt.gIntroFrameCounter} tasks:${rt.GetTaskCount()} sprites:${rt.gSprites.filter(Boolean).length} fps:${Math.round(this.game.loop.actualFps)}${frozen}${noclip}${camLine}${glitchLine}`,
      );
    } catch {
      this.statusText.setText(`fps:${Math.round(this.game.loop.actualFps)}`);
    }
  }
}
