/**
 * GameScene — ⚠️ ARCHIVE (legacy 3-scene path, available via `?no-un`).
 * The DEFAULT boot is the UNIFIED HOST (OverworldScene introMode, user decision
 * 2026-07-10): this scene runs the intro in ITS runtime, then scene.start runs
 * the OW in a NEW runtime → RNG/seed/boot state lost at the transition
 * (not 1:1). Kept working as a fallback/comparison path.
 *
 * 1:1 decomp `AgbMain` (src/main.c):
 *   while (1) {
 *     gMain.callback2();    // = current scene state machine (CB2_*)
 *     RunTasks();            // = gTasks iterates
 *     AnimateSprites();      // = sprite anim cycle + sprite CB
 *     BuildOamBuffer();      // = sync sprite → OAM
 *   }
 *
 * Our engine = `rt.tickFixed(dt)`, which does exactly that at 60Hz.
 *
 * This Phaser scene is just the HOST of the canvas. No game logic here.
 * All the logic is in the `CB2_*`/`Task_*`/`SpriteCB_*` mechanically transcribed
 * from the decomp (auto/src/*-callbacks-auto.ts), run by DecompRuntime.tickFixed.
 *
 * PHASE 0b (current state): we skip the copyright (already available in TestGba) and
 * directly launch Task_Scene1_Load (1:1 transcribed). If the state machine
 * runs correctly, we chain automatically Scene 1 → Scene 2 → Scene 3
 * → Title via the transcribed inter-task transitions.
 *
 * Phase 0c (next): implement the real CB2_InitCopyrightScreenAfterBootup chain
 * → SetUpCopyrightScreen state machine → SetMainCallback2(MainCB2_Intro) +
 * CreateTask(Task_Scene1_Load).
 */
import Phaser from 'phaser';
import { GAME_W, GAME_H } from '../config';
import { Gba } from '../gba/gba';
import { GbaPhaserBridge } from '../gba/phaser-bridge';
import { DecompRuntime, InitKeys } from '../runtime/decomp-runtime';
import { CB2_NewGame, CB2_ContinueSavedGame } from '../../src/overworld';
import { setGlobalRuntime, resetObjAllocations, lz77Trace, assetCache } from '../runtime/decomp-globals';
import { exposeGbaGlobals } from '../runtime/gba-global-scope';
import { installEngineDevtools } from '../devtools/engine-devtools';
import { installInputHandlers, setHeldKeysOverride } from '../runtime/input-handler';
// Workstream "c" Step 2.1: intro boot extracted → intro-host.ts (callbacks + preload +
// SetMainCallback2(CB2_InitCopyrightScreenAfterBootup)), reusable by the single scene.
import { registerIntroSpriteCallbacks, bootIntroSequence } from '../boot/intro-host';

export class GameScene extends Phaser.Scene {
  private gba!: Gba;
  private rt!: DecompRuntime;
  private bridge!: GbaPhaserBridge;
  private statusText?: Phaser.GameObjects.Text;
  private booted = false;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;

  constructor() { super({ key: 'GameScene' }); }

  create() {
    console.log('[GameScene] create()');
    this.cameras.main.setBackgroundColor('#000000');

    // Engine GBA pixel-perfect + bridge Phaser
    this.gba = new Gba();
    this.bridge = new GbaPhaserBridge(this, this.gba, 'game-frame');
    this.rt = new DecompRuntime(this.gba);

    // Wire the runtime singleton (used by decomp-globals helpers from the Tasks)
    setGlobalRuntime(this.rt);
    resetObjAllocations();
    exposeGbaGlobals();

    // 1:1 decomp src/main.c:99 AgbMain: `InitKeys()` called BEFORE
    // `InitMainCallbacks`, which sets the 1st CB2. Init gKeyRepeatStartDelay=40 +
    // gKeyRepeatContinueDelay=5 + clear heldKeys/newKeys/keyRepeatCounter.
    // Without this call: the gKeyRepeat values were the const-defaults, which
    // worked by accident, but naming_screen.c:484 sets gKeyRepeatStartDelay=16
    // then restores it via keyRepeatStartDelayCopy at cleanup → if ever re-init,
    // restore to an arbitrary value.
    InitKeys(this.rt);

    // Registers the intro/title/credits sprite callbacks (extracted → intro-host.ts,
    // workstream "c" Step 2.1: reusable by the single host scene).
    registerIntroSpriteCallbacks(this.rt);

    // Exposes debug for inspection in the console: window.debug.rt, debug.gba etc.
    (window as unknown as { debug: unknown }).debug = {
      rt: this.rt, gba: this.gba,
      lz77Trace,                                       // array of all the LZ77 calls
      assetCache,                                      // Map of the preloaded assets
      cacheKeys: () => Array.from(assetCache.keys()),
      assetLen: (sym: string) => assetCache.get(sym)?.length ?? -1,
      bg0vram: () => Array.from(this.gba.bg(0).vram.subarray(0, 32)),
      bg0tilemap: () => Array.from(this.gba.bg(0).tilemap.subarray(0, 16)),
      bg0visible: () => this.gba.bg(0).config.visible,
      bg0cnt: () => this.gba.bg(0).config,
      bgPal0: () => Array.from({ length: 16 }, (_, i) => this.gba.palette.getBgRgba(0, i, 0)),
      brightness: () => this.gba.blend.brightness,
      blendMode: () => this.gba.blend.mode,

      // ─── F tool: dump runtime state for diff vs VBA-M GDB dump ───────
      // Returns base64-encoded snapshots of VRAM/PLTT/OAM + register values
      // matching VBA-M GDB layout. Used by scripts/diff-vbam/diff-vbam-vs-ours.py.
      dumpState: () => {
        const gba = this.gba;
        const rt = this.rt;
        // Helper: Uint8Array → base64
        const b64 = (arr: Uint8Array): string => {
          let bin = '';
          for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
          return btoa(bin);
        };
        // VRAM 96KB (= unified BG+OBJ).
        const vram = b64(gba.vram);
        // PLTT 1KB (= 256 BG + 256 OBJ entries, u16 each).
        const pltt = new Uint8Array(0x400);
        for (let i = 0; i < 256; i++) {
          const bgEntry = rt.gPlttBufferFaded.get(i);
          pltt[i * 2] = bgEntry & 0xFF;
          pltt[i * 2 + 1] = (bgEntry >> 8) & 0xFF;
          const objEntry = rt.gPlttBufferFaded.get(256 + i);
          pltt[0x200 + i * 2] = objEntry & 0xFF;
          pltt[0x200 + i * 2 + 1] = (objEntry >> 8) & 0xFF;
        }
        const plttB64 = b64(pltt);
        // OAM 1KB (= 128 sprites × 8 bytes).
        const oam = new Uint8Array(0x400);
        for (let i = 0; i < 128; i++) {
          const o = gba.oam[i];
          if (!o.visible) continue;
          // Reconstruct OAM attr0/1/2 from our struct
          const y = o.y & 0xFF;
          const affineMode = o.affineMode & 3;
          const objMode = o.objMode & 3;
          const bpp = o.paletteMode & 1;
          const shape = o.shape & 3;
          const attr0 = y | (affineMode << 8) | (objMode << 10) | (bpp << 13) | (shape << 14);
          const x = o.x & 0x1FF;
          const flipH = (o.flipH ? 1 : 0) << 12;
          const flipV = (o.flipV ? 1 : 0) << 13;
          const size = (o.size & 3) << 14;
          const attr1 = x | flipH | flipV | size;
          const tileId = o.tileId & 0x3FF;
          const prio = (o.priority & 3) << 10;
          const palBank = (o.paletteBank & 0xF) << 12;
          const attr2 = tileId | prio | palBank;
          oam[i * 8 + 0] = attr0 & 0xFF;
          oam[i * 8 + 1] = (attr0 >> 8) & 0xFF;
          oam[i * 8 + 2] = attr1 & 0xFF;
          oam[i * 8 + 3] = (attr1 >> 8) & 0xFF;
          oam[i * 8 + 4] = attr2 & 0xFF;
          oam[i * 8 + 5] = (attr2 >> 8) & 0xFF;
        }
        const oamB64 = b64(oam);

        // IO Registers (= reconstruct DISPCNT/BGxCNT/etc. from our config).
        const ioregs = new Uint8Array(0x60);
        // DISPCNT @ 0x000
        let dispcnt = 0;
        for (let bg = 0; bg < 4; bg++) {
          if (gba.bg(bg as 0 | 1 | 2 | 3).config.visible) dispcnt |= (1 << (8 + bg));
        }
        // OBJ_ON if any sprite visible
        if (Array.from(gba.oam).some(o => o.visible)) dispcnt |= (1 << 12);
        ioregs[0] = dispcnt & 0xFF;
        ioregs[1] = (dispcnt >> 8) & 0xFF;
        // BGxCNT @ 0x008-0x00F
        for (let bg = 0; bg < 4; bg++) {
          const cfg = gba.bg(bg as 0 | 1 | 2 | 3).config;
          const cnt = (cfg.priority & 3)
            | ((cfg.charBaseIndex & 3) << 2)
            | ((cfg.paletteMode & 1) << 7)
            | ((cfg.mapBaseIndex & 0x1F) << 8)
            | ((cfg.screenSize & 3) << 14);
          ioregs[8 + bg * 2] = cnt & 0xFF;
          ioregs[8 + bg * 2 + 1] = (cnt >> 8) & 0xFF;
        }
        // BGxHOFS/VOFS @ 0x010-0x01F
        for (let bg = 0; bg < 4; bg++) {
          const cfg = gba.bg(bg as 0 | 1 | 2 | 3).config;
          ioregs[0x10 + bg * 4] = cfg.hofs & 0xFF;
          ioregs[0x10 + bg * 4 + 1] = (cfg.hofs >> 8) & 0xFF;
          ioregs[0x10 + bg * 4 + 2] = cfg.vofs & 0xFF;
          ioregs[0x10 + bg * 4 + 3] = (cfg.vofs >> 8) & 0xFF;
        }
        // BLDCNT/BLDALPHA/BLDY @ 0x050-0x055
        const blend = gba.blend;
        const bldcnt = (blend.target1 & 0x3F) | ((blend.mode & 3) << 6) | ((blend.target2 & 0x3F) << 8);
        ioregs[0x50] = bldcnt & 0xFF;
        ioregs[0x51] = (bldcnt >> 8) & 0xFF;
        const bldalpha = (blend.alpha1 & 0x1F) | ((blend.alpha2 & 0x1F) << 8);
        ioregs[0x52] = bldalpha & 0xFF;
        ioregs[0x53] = (bldalpha >> 8) & 0xFF;
        ioregs[0x54] = blend.brightness & 0x1F;
        const ioregsB64 = b64(ioregs);

        return {
          version: 1,
          callback2: rt.gMain.callback2?.name ?? 'anon',
          frameCounter: rt.gIntroFrameCounter ?? 0,
          taskCount: rt.GetTaskCount(),
          vram: vram,
          pltt: plttB64,
          oam: oamB64,
          ioregs: ioregsB64,
        };
      },
    };

    // Devtools: unified window.dev (= see src/engine/engine-devtools.ts).
    // Any scene based on DecompRuntime can call installEngineDevtools(rt);
    // the helpers (frame control, savestate, pixelTrace, hookFn, dumps, etc.)
    // are identical. ?pause/?seekTo/?slow query params handled inside (idempotent).
    installEngineDevtools(this.rt, {
      setHeldKeys: (mask) => setHeldKeysOverride(this.rt, mask),
      sceneName: 'GameScene',
    });

    const frameImg = this.add.image(0, 0, 'game-frame').setOrigin(0, 0);
    if (GAME_W !== 240 || GAME_H !== 160) {
      frameImg.setPosition((GAME_W - 240) / 2, (GAME_H - 160) / 2);
    }

    // Audio: no priming here. Our homemade M4A engine (`src/engine/m4a/`)
    // is lazy-initialized via m4aSongNumStart() at the moment a song is requested
    // by the decomp Tasks (= 1:1 ROM behavior). No more SpessaSynth.

    // Preloads the assets async (intro + fonts), then sets up Task_Scene1_Load
    void this.bootIntro();

    // Skip intro: A/B/START/SELECT at any time before the title screen
    // NOTE: disabled because it interferes with the Title Screen (resets CB2_InitTitleScreen)
    // The intro runs correctly up to the Title Screen naturally.
    // this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
    //   const k = e.key.toLowerCase();
    //   if (k === 'w' || k === 'x' || k === 'b' || k === 'n' || k === 'enter' || k === ' ') {
    //     if (this.rt.gMain.callback2 === this.mainCb2Intro) {
    //       console.log('[GameScene] Skip intro → CB2_InitTitleScreen');
    //       this.rt.SetMainCallback2(CB2_InitTitleScreen);
    //     }
    //   }
    // });

    // Skip via input (reboot ROM = restart GameScene)
    this.input.keyboard?.on('keydown-ESC', () => {
      console.log('[GameScene] ESC → GameScene (reboot)');
      this.scene.start('GameScene');
    });
    this.input.on('pointerdown', () => {
      console.log('[GameScene] click | tasks:', this.rt.GetTaskCount(),
                  '| sprites:', this.rt.gSprites.filter(Boolean).length,
                  '| frame:', this.rt.gIntroFrameCounter);
    });

    this.createKeys();
    console.log('[GameScene] create() done — preloading assets...');
  }

  private async bootIntro(): Promise<void> {
    try {
      // 1:1 decomp intro boot extracted → intro-host.ts (workstream "c" Step 2.1):
      // preload intro/title/birch assets + strings + cries/MIDIs, then
      // SetMainCallback2(CB2_InitCopyrightScreenAfterBootup) = starts the CB2 chain.
      await bootIntroSequence(this.rt);
      console.log('[GameScene] intro booted (CB2_InitCopyrightScreenAfterBootup set)');
      this.booted = true;
    } catch (e) {
      console.error('[GameScene] bootIntro failed:', e);
    }
  }

  /** Phase 4.10: transition flag. Set true at the 1st tick where callback2 === CB2_NewGame
   *  (= post-Birch cleanup). Prevents the transition from double-firing. */
  private overworldTransitionStarted = false;

  update(_: number, deltaMs: number) {
    if (!this.rt) return;
    // Phase 4.10: detect post-MainMenu CB2 transitions BEFORE tickFixed (=
    // otherwise the auto CB2_ContinueSavedGame fires and crashes on the undefined
    // refs `LoadSaveblockMapHeader`, `Overworld_GetMapHeaderByGroupAndId`, etc.
    // which live in auto/src-all and need the barrel flatten — not available
    // before option-menu-impl is loaded). Our transition to OverworldScene
    // handles the resume natively, so we bypass the auto CB2 entirely.
    // 2 cases handled:
    //   - CB2_NewGame: post-Birch (= NEW_GAME action) → truck cinematic.
    //   - CB2_ContinueSavedGame: Continue action → load + spawn saved map.
    if (!this.overworldTransitionStarted) {
      if (this.rt.gMain.callback2 === CB2_NewGame) {
        // Audit session 126 fix: null out callback2 IMMEDIATELY to prevent
        // tickFixed from running it while transitionToOverworld awaits the fade
        // (= ~1s of frames). Previously: tickFixed kept firing CB2_NewGame /
        // CB2_ContinueSavedGame, which crash on gSaveBlock1Ptr.location undefined
        // → log spam `Cannot read properties of undefined (reading 'mapGroup')`.
        this.rt.gMain.callback2 = null;
        void this.transitionToOverworld('newgame');
        return;
      } else if (this.rt.gMain.callback2 === CB2_ContinueSavedGame) {
        this.rt.gMain.callback2 = null;
        void this.transitionToOverworld('continue');
        return;
      }
    }
    // Skip tickFixed while the transition is in progress (= avoid running
    // any leftover callback2 between detection and scene.start).
    if (this.overworldTransitionStarted) return;
    // Optimization: skip bridge.tick if no logical frame has advanced. See
    // OverworldScene.update().
    let framesProcessed = 0;
    try {
      framesProcessed = this.rt.tickFixed(deltaMs);
    } catch (e) {
      console.error('[GameScene.update] tickFixed THREW:', e);
      console.error('[GameScene.update] stack:', (e as Error).stack);
    }
    if (framesProcessed > 0) {
      try {
        if (this.bridge) this.bridge.tick();
      } catch (e) {
        console.error('[GameScene.update] bridge.tick THREW:', e);
      }
    }
  }

  /** Syncs Birch state (playerName, gender) to gameState + starts OverworldScene.
   *  - mode 'newgame': Clear gameState.map → truck cinematic spawn.
   *  - mode 'continue': Keep saved gameState.map → spawn at saved location.
   *
   *  1:1 decomp: main_menu.c:Task_NewGameBirchSpeech_Cleanup waits for the Birch
   *  fade to finish (`!gPaletteFade.active`) before switching CB2.
   *  Our TS must do the same, otherwise scene.start cuts off the Birch fade in progress.
   *  Bug fix session 122: previously scene.start was called synchronously → the
   *  Birch fade was abruptly replaced by the visible OverworldScene. */
  private async transitionToOverworld(mode: 'newgame' | 'continue'): Promise<void> {
    this.overworldTransitionStarted = true;
    console.log(`[GameScene] CB2_${mode === 'continue' ? 'ContinueSavedGame' : 'NewGame'} detected → OverworldScene (${mode})`);
    const { gSaveBlock2Ptr } = await import('../../src/engine/save/save-block-state');
    if (mode === 'continue') {
      // ⚠️ CRITICAL: LOAD the save BEFORE touching gameState. Otherwise
      // gameState is in its empty initial state (= block1.flags={}, vars={}, etc.)
      // and any `gameState.save()` further on would OVERWRITE the existing save
      // with this empty one. Real bug observed 2026-05-10: the counter went from 23
      // to 1 on CONTINUE → the resume cinematic replayed because vars/flags were lost.
      const { LoadGameSave, SAVE_STATUS_OK } = await import('../../src/save');
      const lsMod = await import('../../src/load_save');
      const ok = LoadGameSave() === SAVE_STATUS_OK;
      console.log(`[GameScene continue] LoadGameSave() → ${ok}, map=${JSON.stringify(lsMod.GetCurrentMap())}`);
    } else {
      // 'newgame': the Birch speech has already set name/gender in gSaveBlock2Ptr
      // via auto code. gameState.playerName/gender read gSaveBlock2Ptr directly
      // → no more sync needed (= 1:1 strict).
      // Force truck cinematic via decideBootMode default path.
      const { SetCurrentMap } = await import('../../src/load_save');
      SetCurrentMap(undefined);
      // BUG FIX user 2026-05-20: do NOT auto-save here. 1:1 decomp: the SRAM
      // save persists until the user has explicitly chosen to SAVE (= START
      // menu). Auto-saving here wipes the user's existing save as soon as they
      // start a new game (= user-flagged bug: "Save => Start a new game WITHOUT
      // saving => Reloading the save shows that it is wiped"). If the user
      // presses F5 mid-Birch = 1:1 ROM power off: the previous SRAM save is preserved.
    }
    const _lsMod = await import('../../src/load_save');
    console.log(`[GameScene] start: name='${gSaveBlock2Ptr.playerName ?? ''}' gender=${gSaveBlock2Ptr.playerGender === 1 ? 'FEMALE' : 'MALE'} map=${JSON.stringify(_lsMod.GetCurrentMap())}`);

    // 1:1 decomp Cleanup: waits for the current fade to end, then ensures that
    // Faded is full black before scene.start. The previous code UNCONDITIONALLY
    // launched a NEW fade here when `!active`, which visually FLASHed:
    //   - User-flag 2026-05-20: "Two fade outs are missing" → in reality it is a
    //     stray fade IN (= flash) that eats the previous fade-out.
    //   - Decomp main_menu.c:893 HandleMainMenuInput ALREADY does
    //     BeginNormalPaletteFade ALL TO BLACK (= 8 frames). Task_HandleMainMenuAPressed
    //     waits `!active` then SetMainCallback2(CB2_ContinueSavedGame) (= sync
    //     post-fade-done). Our callback2 === CB2_ContinueSavedGame detection in
    //     GameScene.update fires AFTER = screen ALREADY BLACK.
    //   - 2nd BeginNormalPaletteFade startY=0 → RESETS Faded to Unfaded
    //     (= main menu colors visible) then re-fades → FLASH. 1 frame visible.
    //
    // 1:1 decomp CB2_ContinueSavedGame (overworld.c:1705-1754) does NO
    // new fade — it just sets gFieldCallback = FieldCB_FadeTryShowMapPopup
    // → fade-IN when FieldCB_WarpExitFadeFromBlack fires post-load.
    // So skip the redundant fade here.
    if (this.rt.gPaletteFade.active) {
      let waitFrames = 0;
      while (this.rt.gPaletteFade.active && waitFrames < 60) {
        await new Promise<void>((resolve) => setTimeout(resolve, 16));
        waitFrames++;
      }
    }
    // Force Faded full black (= 1:1 decomp FillPalBufferBlack pattern) to
    // guarantee no non-black pixel before the scene swap. Idempotent if already black.
    const { FillPalBufferBlack } = await import('../runtime/decomp-globals');
    FillPalBufferBlack();
    const waitFrames = 0;
    console.log(`[GameScene] fade complete after ${waitFrames} frames → starting OverworldScene`);
    this.scene.start('OverworldScene');
  }

  // Input handlers: see src/engine/input-handler.ts (= shared between all the
  // runtime scenes, writes directly into rt.gMain.heldKeys).
  private createKeys(): void {
    installInputHandlers(this, this.rt);
  }
}
