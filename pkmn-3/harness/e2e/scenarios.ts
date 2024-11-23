/**
 * harness/e2e/scenarios.ts — pilot E2E scenarios (v1).
 *
 * Each scenario = documented preconditions (boot) + steps + assertions.
 * Conventions: steps must be ROBUST to variable speeds
 * (until/frames, never a long blind sleep) and each assertion names what
 * it checks (the report must read without context).
 *
 * v1 pilots: boot → overworld (the absolute critical path) and
 * opening the Start menu + bag (typical UI navigation). The workstreams to
 * come (Pokénav, contests, frontier) will add theirs here.
 */
import { e2e, registerScenario, type E2eCtx } from './runner';
// Double battle (scenario `double-battle`): load + launch via the REAL module
// INSTANCE of the byte-VM (instruction: import the function, never via window.__byteVm
// — same singleton as the game, already evaluated at boot by the devtools panels).
import { loadAndInstall, launchTB } from '../devtools/dev-bytevm-tools';
// engine-sweep (Phase B.3 CHANTIER-MOTEUR-100): multi-screen anti-stub exerciser.
import { engineSweepScenario } from './engine-sweep';

registerScenario({
  id: 'boot-overworld',
  description: 'Boot (?nointro, existing save) → overworld: CB2, native BGM, screen rendered, zero console errors.',
  boot: '?nointro (with a valid save — the harness autoboot poll)',
  steps: [
    {
      name: 'wait for the overworld (MainCB2_Overworld2)',
      run: async (ctx) => {
        await ctx.until('cb2 = MainCB2_Overworld2', () => e2e.cb2Name() === 'MainCB2_Overworld2', 30000);
      },
    },
    {
      name: 'the game is running (60 frames elapse)',
      run: async (ctx) => {
        await ctx.frames(60);
      },
    },
    {
      name: 'the native BGM is playing',
      run: async (ctx) => {
        await ctx.until('BGM active', () => e2e.bgmPlaying(), 10000);
        ctx.note(`songHeader=0x${e2e.bgmSongHeader()}`);
      },
    },
    {
      name: 'the screen renders (not black)',
      run: (ctx) => {
        ctx.assert(e2e.screenNotBlack(), 'canvas uniformly black');
      },
    },
  ],
});

registerScenario({
  id: 'menu-bag',
  description: 'From the overworld: Start → menu → BAG → the bag screen opens → back to the overworld.',
  boot: 'from boot-overworld (the overworld must be active)',
  steps: [
    {
      name: 'precondition: overworld active',
      run: (ctx) => {
        ctx.assert(e2e.cb2Name() === 'MainCB2_Overworld2', `cb2=${e2e.cb2Name()} (run boot-overworld first)`);
      },
    },
    {
      name: 'open the Start menu',
      run: async (ctx) => {
        await ctx.press('start');
        // The Start menu is an overworld window (no CB2 change):
        // we check that one more task is active (Task_ShowStartMenu).
        await ctx.frames(20);
      },
    },
    {
      name: 'navigate to BAG and open',
      run: async (ctx) => {
        // Menu order: Pokédex, Pokémon, BAG… (depending on the save's flags).
        // Robust descent: we look for the bag's CB2 by trying the positions.
        for (let i = 0; i < 6 && e2e.cb2Name() !== 'MainCB2_BagMenuRun'; i++) {
          await ctx.press('down');
          await ctx.frames(6);
          await ctx.press('a');
          await ctx.until('transition', () => true, 100);
          await ctx.frames(30);
          if (e2e.cb2Name() === 'MainCB2_BagMenuRun') break;
          // Not the bag: if we left the overworld for another screen, B to return.
          if (e2e.cb2Name() !== 'MainCB2_Overworld2') {
            await ctx.press('b');
            await ctx.until('back to overworld', () => e2e.cb2Name() === 'MainCB2_Overworld2', 15000);
            await ctx.press('start');
            await ctx.frames(20);
          }
        }
        ctx.assert(e2e.cb2Name() === 'MainCB2_BagMenuRun', `bag not opened (cb2=${e2e.cb2Name()})`);
        ctx.assert(e2e.screenNotBlack(), 'bag screen black');
      },
    },
    {
      name: 'close and return to the overworld',
      run: async (ctx) => {
        await ctx.press('b');
        await ctx.until('back to overworld', () => e2e.cb2Name() === 'MainCB2_Overworld2', 20000);
        await ctx.press('b'); // closes the leftover Start menu
        await ctx.frames(10);
      },
    },
  ],
});

// ─── double-battle (DOUBLE battle Gabby & Ty) ─────────────────────────────────
// Validation loop for 2v2 battles (end-of-budget plan: the agents that
// repair the double anims/UI validate themselves with THIS scenario, without a human eye).
// Battle boot via byte-VM (launchTB 51 = TRAINER_GABBY_AND_TY_1, double id),
// then:
//   INTRO  → 4 battlers, BATTLE_TYPE_DOUBLE, 4 species>0, 4 mon sprites + 4
//            healthboxes at distinct+visible positions, zero tickFixed exception.
//   ACTION → drive FIGHT + target selection (UI specific to doubles),
//            for both player mons (needed for the turn to execute).
//   TURN   → the turn runs, the 4 mon sprites survive, zero exception.
// LIVE handles (globalThis, never an src/ import to READ the state — see runner):
//   __battleState  (src/engine/battle/state.ts:1142): gBattleMons, gBattlersCount,
//     gBattleTypeFlags, gActiveBattler, gBattlerControllerFuncs, getBattleOutcome.
//   __battleHealthbox (src/battle_interface.ts:1354): gHealthboxSpriteIds[4].
//   __battleControllerOpponent.getBattlerMonSpriteId (src/battle_controller_opponent.ts:546)
//     = SHARED `_battlerMonSpriteIds` registry, populated for all 4 battlers. The
//     __battleControllerPlayer bridge does NOT expose the fn (obj :2945) → we read all 4
//     via the opponent bridge (safeguard: observable substitution handle).
//   __rt.gSprites: { x, y, x2, y2, invisible, inUse } (battle_gfx_sfx_util.ts:469).
// Exception detection: per-frame CB1/CB2 throws are caught and logged
// `console.error('[TestOverworld.update] tickFixed THREW:', e)` (TestOverworld:1013)
// → a chained console.error wrapper (counter) attributes them per phase; a PER-frame
// crash also freezes gIntroFrameCounter (incremented at end of frame, decomp-runtime:2074)
// → _awaitBattle detects it as FROZEN. The controller function names survive
// (`function` declarations, Vite dev not minified) → comparison by `.name`.

// BATTLE_TYPE_DOUBLE = (1 << 0) — include/battle.ts:72. Commented local literal
// (harness: the runner already uses raw masks, no constant imports).
const BATTLE_TYPE_DOUBLE = 1;
// TRAINER_GABBY_AND_TY_1: first double battle of the game (id 51 for launchTB).
const TRAINER_GABBY_AND_TY_1 = 51;

interface DbSprite { x: number; y: number; x2: number; y2: number; invisible: boolean; inUse: boolean; }
interface DbMon { species: number; hp: number; maxHP: number; level: number; }
interface DbBattleState {
  gBattleMons: Array<DbMon | null>;
  gBattlerControllerFuncs: Array<(() => void) | null>;
  readonly gBattleTypeFlags: number;
  readonly gBattlersCount: number;
  readonly gActiveBattler: number;
  getBattleOutcome: () => number;
}

function _dbG(): Record<string, unknown> { return globalThis as unknown as Record<string, unknown>; }
function _dbState(): DbBattleState | undefined { return _dbG().__battleState as DbBattleState | undefined; }
function _dbSprites(ctx: E2eCtx): DbSprite[] | undefined {
  return (ctx.rt() as unknown as { gSprites?: DbSprite[] }).gSprites;
}
/** gBattlerSpriteIds[b] via the SHARED registry (opponent.ts) — valid for all 4 battlers. */
function _dbMonSpriteId(b: number): number {
  const co = _dbG().__battleControllerOpponent as { getBattlerMonSpriteId?: (x: number) => number } | undefined;
  const cp = _dbG().__battleControllerPlayer as { getBattlerMonSpriteId?: (x: number) => number } | undefined;
  const fn = co?.getBattlerMonSpriteId ?? cp?.getBattlerMonSpriteId;
  return fn ? fn(b) : -1;
}
function _dbHealthboxIds(): number[] {
  const hb = _dbG().__battleHealthbox as { gHealthboxSpriteIds?: number[] } | undefined;
  return hb?.gHealthboxSpriteIds ?? [];
}
function _dbFnName(f: (() => void) | null | undefined): string { return f?.name ?? ''; }
/** Index of the battler whose current controller is named `name`, otherwise -1. */
function _dbBattlerWithFunc(name: string): number {
  const st = _dbState(); if (!st) return -1;
  for (let i = 0; i < 4; i++) if (_dbFnName(st.gBattlerControllerFuncs?.[i]) === name) return i;
  return -1;
}
function _dbActiveCtrl(): string {
  const st = _dbState(); if (!st) return '(no __battleState)';
  return _dbFnName(st.gBattlerControllerFuncs?.[st.gActiveBattler]) || '(null)';
}
function _dbActionMenuOpen(): boolean { return _dbBattlerWithFunc('HandleInputChooseAction') >= 0; }
function _dbPlayerInputActive(): boolean {
  return _dbBattlerWithFunc('HandleInputChooseAction') >= 0
      || _dbBattlerWithFunc('HandleInputChooseMove') >= 0
      || _dbBattlerWithFunc('HandleInputChooseTarget') >= 0;
}
function _dbBattleEnded(): boolean {
  const st = _dbState();
  if (st && (st.getBattleOutcome?.() ?? 0) !== 0) return true;
  return e2e.cb2Name() === 'MainCB2_Overworld2'; // left the battle = finished
}

/** Waits for `pred` by pumping on the frame clock (like the runner): FAST failure
 *  if gIntroFrameCounter freezes > stallMs (per-frame tickFixed crash), otherwise on timeout. */
async function _dbAwait(
  ctx: E2eCtx, what: string, pred: () => boolean,
  opts: { timeoutMs?: number; stallMs?: number } = {},
): Promise<void> {
  const { timeoutMs = 20000, stallMs = 5000 } = opts;
  const t0 = performance.now();
  let lastFrame = ctx.rt().gIntroFrameCounter;
  let lastFrameAt = t0;
  while (!pred()) {
    const now = performance.now();
    const f = ctx.rt().gIntroFrameCounter;
    if (f !== lastFrame) { lastFrame = f; lastFrameAt = now; }
    else if (now - lastFrameAt > stallMs) {
      throw new Error(`${what}: FROZEN at frame ${f} (no frame in ${stallMs} ms — probable tickFixed crash; cb2=${e2e.cb2Name()}, ctrl=${_dbActiveCtrl()})`);
    }
    if (now - t0 > timeoutMs) {
      throw new Error(`${what}: timeout ${timeoutMs} ms (cb2=${e2e.cb2Name()}, battlers=${_dbState()?.gBattlersCount ?? '?'}, ctrl=${_dbActiveCtrl()})`);
    }
    await new Promise((r) => setTimeout(r, 40));
  }
}

/** Presses `key` until `pred` is true (re-presses periodically to
 *  absorb a missed newKeys edge). Returns false on timeout (no throw). */
async function _dbPressUntil(
  ctx: E2eCtx, key: string, pred: () => boolean,
  opts: { timeoutMs?: number; repressMs?: number } = {},
): Promise<boolean> {
  const { timeoutMs = 9000, repressMs = 1000 } = opts;
  const t0 = performance.now();
  if (pred()) return true;
  await ctx.press(key, 140);
  let lastPress = performance.now();
  while (!pred()) {
    const now = performance.now();
    if (now - t0 > timeoutMs) return false;
    if (now - lastPress > repressMs) { await ctx.press(key, 140); lastPress = now; }
    await new Promise((r) => setTimeout(r, 40));
  }
  return true;
}

/** Chooses FIGHT (move 0) for the active player mon, going through the target
 *  selection specific to doubles when it appears. Returns the observed path
 *  (the target only appears if move 0 requires it — otherwise substitution noted). */
async function _dbChooseForActiveMon(ctx: E2eCtx, tag: string): Promise<string> {
  // A → FIGHT → moves menu (HandleInputChooseMove).
  const toMoves = await _dbPressUntil(ctx, 'a', () => _dbBattlerWithFunc('HandleInputChooseMove') >= 0, { timeoutMs: 9000 });
  if (!toMoves) throw new Error(`${tag}: moves menu not reached after A (active ctrl=${_dbActiveCtrl()})`);
  // A → move 0 → either target selection (HandleInputChooseTarget), or direct
  // execution if move 0 self-targets (BOTH/USER/… or only 1 opponent alive).
  await ctx.press('a', 140);
  let targeting = false;
  const t0 = performance.now();
  while (performance.now() - t0 < 5000) {
    if (_dbBattlerWithFunc('HandleInputChooseTarget') >= 0) { targeting = true; break; }
    if (_dbBattlerWithFunc('HandleInputChooseMove') < 0) break; // left the moves menu
    await new Promise((r) => setTimeout(r, 40));
  }
  if (targeting) {
    await ctx.press('a', 140); // confirm the target
    return `${tag}: FIGHT + target selection (HandleInputChooseTarget) OK`;
  }
  return `${tag}: FIGHT (move 0 self-targeted, no HandleInputChooseTarget — substitution observed)`;
}

/** Notes all observed label=value pairs, then throws the LIST of violated ones. */
function _dbCheckAll(ctx: E2eCtx, checks: Array<{ ok: boolean; label: string; obs: string }>): void {
  ctx.note(checks.map((c) => `${c.ok ? 'OK' : 'KO'} ${c.label}=${c.obs}`).join(' | '));
  const violations = checks.filter((c) => !c.ok).map((c) => `${c.label} [${c.obs}]`);
  if (violations.length) throw new Error(`violated invariants: ${violations.join(' ; ')}`);
}

registerScenario((() => {
  // Private state shared between the steps of ONE run (per-phase exception counter).
  const S = { errNow: 0, introErrBase: 0, turnErrBase: 0 };
  return {
    id: 'double-battle',
    description: 'DOUBLE battle (Gabby & Ty, launchTB 51) via byte-VM: 2v2 intro (4 battlers, distinct sprites+healthboxes), one driven turn (attack + target), the 4 sprites survive — zero exception.',
    boot: 'from boot-overworld (overworld active) — loads the byte-VM then launchTB(51)',
    steps: [
      {
        name: 'precondition: overworld active',
        run: (ctx) => {
          // Chains a console.error counter ON TOP of the runner's wrapper: captures
          // the tickFixed throws (TestOverworld.update:1013) without losing any for the runner.
          S.errNow = 0;
          const prev = console.error;
          console.error = ((...a: unknown[]) => { S.errNow++; (prev as (...x: unknown[]) => void)(...a); }) as typeof console.error;
          ctx.assert(e2e.cb2Name() === 'MainCB2_Overworld2', `cb2=${e2e.cb2Name()} (run boot-overworld first)`);
        },
      },
      {
        name: 'load the byte-VM + launch the double battle (launchTB 51)',
        run: async (ctx) => {
          await loadAndInstall();                       // = __byteVm.load() (real module instance)
          S.introErrBase = S.errNow;
          ctx.note(launchTB(TRAINER_GABBY_AND_TY_1));   // dotrainerbattle async → DoTrainerBattle
        },
      },
      {
        name: 'INTRO PHASE — wait for the action menu (2v2 ready)',
        run: async (ctx) => {
          // 1) the battle initializes (state.ts populated with 4 battlers).
          await _dbAwait(ctx, 'init 2v2 (gBattlersCount=4)', () => (_dbState()?.gBattlersCount ?? 0) === 4, { timeoutMs: 20000, stallMs: 6000 });
          // 2) the intro finishes → interactive action menu (HandleInputChooseAction).
          await _dbAwait(ctx, 'action menu (intro finished)', () => _dbActionMenuOpen(), { timeoutMs: 25000, stallMs: 6000 });
        },
      },
      {
        name: 'INTRO PHASE — 2v2 invariants (battlers, mon sprites, healthbox)',
        run: (ctx) => {
          const st = _dbState();
          if (!st) throw new Error('__battleState missing (the battle did not initialize state.ts)');
          const count = st.gBattlersCount;
          const flags = st.gBattleTypeFlags >>> 0;
          const species = [0, 1, 2, 3].map((b) => st.gBattleMons?.[b]?.species ?? 0);
          // Mon sprites (shared registry): id, x, visibility, existence.
          const mon = [0, 1, 2, 3].map((b) => {
            const id = _dbMonSpriteId(b);
            const s = id >= 0 ? _dbSprites(ctx)?.[id] : undefined;
            return { b, id, x: s?.x ?? NaN, vis: !!s && !s.invisible, use: !!s && s.inUse };
          });
          const monIds = mon.map((m) => m.id);
          const monIdsDistinct = new Set(monIds).size === 4 && monIds.every((id) => id >= 0);
          const monAllVisible = mon.every((m) => m.use && m.vis);
          const playerXDistinct = mon[0].x !== mon[2].x && Number.isFinite(mon[0].x) && Number.isFinite(mon[2].x);
          const oppXDistinct = mon[1].x !== mon[3].x && Number.isFinite(mon[1].x) && Number.isFinite(mon[3].x);
          // Healthbox: 4 sprites, distinct positions.
          const hbIds = _dbHealthboxIds().slice(0, 4);
          const hb = hbIds.map((id) => { const s = id >= 0 ? _dbSprites(ctx)?.[id] : undefined; return { id, x: s?.x ?? NaN, y: s?.y ?? NaN }; });
          const hbIdsOk = hbIds.length === 4 && new Set(hbIds).size === 4 && hbIds.every((id) => id >= 0);
          const hbPosDistinct = hb.length === 4 && new Set(hb.map((h) => `${h.x},${h.y}`)).size === 4 && hb.every((h) => Number.isFinite(h.x));

          _dbCheckAll(ctx, [
            { ok: count === 4, label: 'gBattlersCount', obs: String(count) },
            { ok: (flags & BATTLE_TYPE_DOUBLE) !== 0, label: 'BATTLE_TYPE_DOUBLE', obs: `0x${flags.toString(16)}` },
            { ok: species.every((s) => s > 0), label: 'gBattleMons.species>0', obs: `[${species.join(',')}]` },
            { ok: monIdsDistinct, label: '4 distinct mon sprites', obs: `[${monIds.join(',')}]` },
            { ok: monAllVisible, label: '4 visible mon sprites', obs: mon.map((m) => `${m.b}:${m.use ? (m.vis ? 'vis' : 'inv') : 'empty'}`).join(' ') },
            { ok: playerXDistinct, label: 'distinct player mon x (b0!=b2)', obs: `${mon[0].x}/${mon[2].x}` },
            { ok: oppXDistinct, label: 'distinct enemy mon x (b1!=b3)', obs: `${mon[1].x}/${mon[3].x}` },
            { ok: hbIdsOk, label: '4 distinct healthboxes', obs: `[${hbIds.join(',')}]` },
            { ok: hbPosDistinct, label: '4 distinct healthbox positions', obs: hb.map((h) => `${h.x},${h.y}`).join(' ') },
            { ok: S.errNow === S.introErrBase, label: 'zero tickFixed exception (intro)', obs: `${S.errNow - S.introErrBase} err` },
          ]);
        },
      },
      {
        name: 'ACTION PHASE — player mon 1: attack + target',
        run: async (ctx) => {
          ctx.assert(_dbActionMenuOpen(), `action menu not open (active ctrl=${_dbActiveCtrl()})`);
          ctx.note(await _dbChooseForActiveMon(ctx, 'player mon 1'));
        },
      },
      {
        name: 'ACTION PHASE — player mon 2 (double): attack + target',
        run: async (ctx) => {
          // In doubles, the action menu reopens for the 2nd mon before the turn
          // executes. We wait for it (or the end of the battle), then choose again.
          const t0 = performance.now();
          while (performance.now() - t0 < 12000 && !_dbActionMenuOpen() && !_dbBattleEnded()) {
            await new Promise((r) => setTimeout(r, 50));
          }
          if (_dbActionMenuOpen()) {
            ctx.note(await _dbChooseForActiveMon(ctx, 'player mon 2'));
          } else {
            ctx.note('no 2nd action menu (single battle, or turn already started) — step skipped');
          }
        },
      },
      {
        name: 'TURN PHASE — execution: 4 sprites survive, zero exception (timeout 30 s)',
        run: async (ctx) => {
          S.turnErrBase = S.errNow;
          const t0 = performance.now();
          let lastFrame = ctx.rt().gIntroFrameCounter;
          let lastFrameAt = t0;
          let nextSample = lastFrame;
          let sawTurnRun = false;
          let samples = 0;
          let endReason = '';
          const spriteViolations: string[] = [];
          for (;;) {
            const now = performance.now();
            const f = ctx.rt().gIntroFrameCounter;
            if (f !== lastFrame) { lastFrame = f; lastFrameAt = now; }
            else if (now - lastFrameAt > 5000) { endReason = `FROZEN at frame ${f} (probable tickFixed crash; cb2=${e2e.cb2Name()})`; break; }

            if (S.errNow > S.turnErrBase) { endReason = `exception tickFixed during the turn (${S.errNow - S.turnErrBase})`; break; }
            if (!_dbPlayerInputActive()) sawTurnRun = true; // moves executing (no more player input)

            // Sprite survival, sampled ~30 frames: we require EXISTENCE (inUse);
            // TRANSIENT anim invisibility is tolerated (no .invisible check here).
            if (f >= nextSample) {
              nextSample = f + 30; samples++;
              const gone = [0, 1, 2, 3].filter((b) => { const id = _dbMonSpriteId(b); const s = id >= 0 ? _dbSprites(ctx)?.[id] : undefined; return !s || !s.inUse; });
              if (gone.length) spriteViolations.push(`f${f}:battler[${gone.join(',')}]`);
            }

            if (sawTurnRun && _dbActionMenuOpen()) { endReason = 'back to the action menu (turn finished)'; break; }
            if (_dbBattleEnded()) { endReason = `battle over (outcome=${_dbState()?.getBattleOutcome?.() ?? 0}, cb2=${e2e.cb2Name()})`; break; }
            if (now - t0 > 30000) { endReason = 'timeout 30 s (turn still in progress, healthy)'; break; }
            await new Promise((r) => setTimeout(r, 40));
          }
          const errDelta = S.errNow - S.turnErrBase;
          ctx.note(`end=${endReason} | samples=${samples} | exceptions=${errDelta} | lost-sprites=${spriteViolations.length}${spriteViolations.length ? ' :: ' + spriteViolations.slice(0, 6).join(' ') : ''}`);
          const violations: string[] = [];
          if (endReason.startsWith('FROZEN') || endReason.startsWith('exception')) violations.push(endReason);
          if (spriteViolations.length) violations.push(`sprites gone: ${spriteViolations.slice(0, 6).join(' ')}`);
          if (errDelta > 0) violations.push(`${errDelta} console.error exception(s)`);
          if (violations.length) throw new Error(`TURN PHASE — violated invariants: ${violations.join(' | ')}`);
        },
      },
    ],
  };
})());

// engine-sweep: minimal wiring (the full scenario lives in ./engine-sweep.ts).
registerScenario(engineSweepScenario);
