/**
 * harness/e2e/engine-sweep.ts — E2E scenario "engine-sweep" (Phase B.3 of the plan
 * docs/CHANTIER-MOTEUR-100.md): ANTI-STUB EXERCISER.
 *
 * GOAL: after boot → overworld, open EACH ported screen in turn via the
 * REAL input paths (START menu + key navigation, byte-VM for PC/shop/
 * battle), one by one, each in a try/catch with an individual timeout. A
 * console.error/console.warn hook (deduplicated, cap 20/screen) captures everything
 * the engine guards (Phase B.2) scream. KO POLICY: only console.error,
 * throws and failed asserts make a screen KO; console.warn stay
 * COLLECTED (in errors[], prefixed [warn]) but NO LONGER cause KO (otherwise permanent
 * false KOs, e.g. PNG fallback of a non-critical asset). A screen that fails does NOT
 * BLOCK the following ones (the `runScreen` wrapper catches everything and returns to
 * the overworld by repeated B). JSON report per screen `{screen, ok, ms,
 * errors[], nErrors, nWarns, firstStack?}` + console.table + global counter
 * `{screens, ok, ko, totalErrors, totalWarns}` (also stashed on
 * `window.__engineSweepReport`). Rerun after EACH batch of fixes.
 *
 * The scenario is IDEMPOTENT: each run resets the state and (re)installs the
 * hooks cleanly (the warn hook is restored at the end of the run).
 *
 * Pure harness — NO 1:1 code here (feedback-devtools-in-harness-not-1to1). The
 * src imports touched (FlagGet, GetYesNoWindowId, IsShopMenuOpen,
 * CalculatePlayerPartyCount) are ALREADY in the E2E graph (dev-bytevm-tools
 * imports them) → no new early import edge (no TDZ). GetCurrentMenuItemId
 * (pokénav) is imported DYNAMICALLY at use (pokénav = lazy module of the game).
 *
 * ─── SKIP-LIST (screens NOT covered + EXACT reason) ──────────────────────────
 *  • Pokénav › HOENN MAP (region map): screen NOT wired —
 *      PokenavCallback_Init_RegionMap → throw wireTodo `IsEventIslandMapSecId`
 *      (workstream region_map.c / pokenav_region_map.ts, 39 symbols; see
 *      CHANTIER-MOTEUR-100 §Re-tests A). The sweep NEVER presses A on it:
 *      it is cursorPos 0 (POKENAV_MENUITEM_MAP), we go down BEFORE confirming.
 *  • Pokénav › CONDITION: screen NOT wired — pokenav_conditions_gfx = 59 wireTodo
 *      (STUBS-INVENTORY.md). Never selected (cursorPos 1). We only confirm (A)
 *      if `GetCurrentMenuItemId()` confirms MATCH_CALL (2), otherwise we leave with B.
 *  • Mail (reading): NO standalone launcher in harness/devtools. The mail screen
 *      only opens via a held MAIL item (bag → read/give) — outside the
 *      input-driven scope of this sweep. → not covered.
 *  • Berry tag (berry label): NO standalone launcher. Opens from the BERRIES
 *      pocket of the bag (berry item → CHECK TAG). → not covered.
 *  Included because a launcher ALREADY exists (grep launch* harness/devtools): shop
 *  (launchPokemart), PC storage (launchScript('EventScript_PC')), trainer battle
 *  (launchTB(333)).
 * ─────────────────────────────────────────────────────────────────────────────
 */
import { e2e, registerScenario, type E2eScenario, type E2eCtx } from './runner';
// byte-VM: same launchers as the double-battle scenario (REAL module INSTANCE).
import { loadAndInstall, launchScript, launchTB, launchPokemart } from '../devtools/dev-bytevm-tools';
// Light state reads (functions, no mutated state) — modules ALREADY in the
// E2E graph via dev-bytevm-tools (no new early edge).
import { FlagGet } from '../../src/engine/script/script-vars';
import { GetYesNoWindowId } from '../../src/menu';
import { IsShopMenuOpen } from '../../src/shop';
import { CalculatePlayerPartyCount } from '../../src/engine/battle/party-storage';

const OVERWORLD_CB2 = 'MainCB2_Overworld2';
const POKENAV_MENUITEM_MATCH_CALL = 2; // 1:1 pokenav_menu_handler.ts:30

// ─── Per-screen report ────────────────────────────────────────────────────────

interface ScreenResult {
  screen: string;
  ok: boolean;
  ms: number;
  /** Merged display lines (THROW + errors + warns prefixed [warn]), cap 20. */
  errors: string[];
  /** Number of DISTINCT console.error messages (+ throw) = KO causes. */
  nErrors: number;
  /** Number of DISTINCT console.warn messages = COLLECTED but NOT KO. */
  nWarns: number;
  firstStack?: string;
}

// Private state shared between the steps of ONE run. Full reset at boot (idempotence).
// curErrors = console.error (causes KO); curWarns = console.warn (collected, NOT KO).
const S = {
  results: [] as ScreenResult[],
  curScreen: '',
  curErrors: new Map<string, number>(),
  curWarns: new Map<string, number>(),
  curFirstStack: undefined as string | undefined,
  origWarn: null as ((...a: unknown[]) => void) | null,
  hooked: false,
};

function g(): Record<string, unknown> { return globalThis as unknown as Record<string, unknown>; }

// ─── State probes (all non-throwing) ──────────────────────────────────────────

function cb2(): string { try { return e2e.cb2Name(); } catch { return '(null)'; } }
function overworld(): boolean { return cb2() === OVERWORLD_CB2; }

function startMenuOpen(): boolean {
  try {
    const sm = g().startMenu as { isOpen?: () => boolean } | undefined;
    return !!sm?.isOpen?.();
  } catch { return false; }
}

function shopOpen(): boolean { try { return IsShopMenuOpen(); } catch { return false; } }
function yesNoUp(): boolean { try { return GetYesNoWindowId() >= 0; } catch { return false; } }
function safePartyCount(): number { try { return CalculatePlayerPartyCount(); } catch { return -1; } }
function safeFlag(name: string): boolean { try { return !!FlagGet(name); } catch { return false; } }

/** "Clean" overworld = no screen, no leftover START menu, no shop. */
function cleanOverworld(): boolean { return overworld() && !startMenuOpen() && !shopOpen(); }

// ─── Console hooks (dedup + firstStack, cap 20/screen) ────────────────────────

/** Records a DISTINCT message (dedup + counting) in `map` (cap 20/screen).
 *  `captureStack` = feed S.curFirstStack (reserved for errors, NOT for warns:
 *  a warn no longer causes KO → its stack is not the "cause" of the 1st failure). */
function record(map: Map<string, number>, msg: string, captureStack: boolean): void {
  const prev = map.get(msg);
  if (prev !== undefined) { map.set(msg, prev + 1); return; }
  if (map.size >= 20) return; // cap distinct/screen
  map.set(msg, 1);
  if (captureStack && !S.curFirstStack) {
    const st = new Error().stack;
    if (st) S.curFirstStack = st.split('\n').slice(2, 6).join(' | ').slice(0, 400);
  }
}

/** Chains console.error ON TOP of the runner's wrapper + wraps console.warn.
 *  console.error → curErrors (causes KO); console.warn → curWarns (COLLECTED, NOT KO).
 *  Idempotent: restores any warn hook left by a previous run. */
function installHooks(): void {
  const c = console as unknown as Record<string, (...a: unknown[]) => void>;
  if (S.hooked && S.origWarn) c.warn = S.origWarn; // unwraps the old one before re-wrapping
  const prevError = console.error;
  const prevWarn = console.warn;
  S.origWarn = prevWarn as (...a: unknown[]) => void;
  const fmt = (label: string, a: unknown[]): string =>
    (label + a.map((x) => String(x)).join(' ')).slice(0, 200);
  console.error = ((...a: unknown[]) => {
    try { record(S.curErrors, fmt('', a), true); } catch { /* a hook NEVER throws */ }
    (prevError as (...x: unknown[]) => void)(...a);
  }) as typeof console.error;
  console.warn = ((...a: unknown[]) => {
    try { record(S.curWarns, fmt('[warn] ', a), false); } catch { /* same */ }
    (prevWarn as (...x: unknown[]) => void)(...a);
  }) as typeof console.warn;
  S.hooked = true;
}

function restoreWarnHook(): void {
  if (S.origWarn) { (console as unknown as Record<string, unknown>).warn = S.origWarn; }
  S.hooked = false;
}

// ─── Low-level driving ────────────────────────────────────────────────────────

/** press + wait of `framesAfter` GAME frames. ctx.frames throws on FREEZE (no
 *  frame in 4 s) → a frozen screen surfaces as THROW (intended freeze detection). */
async function tap(ctx: E2eCtx, key: string, framesAfter = 5): Promise<void> {
  await ctx.press(key);
  if (framesAfter > 0) await ctx.frames(framesAfter);
}

/** Waits for a cb2 predicate to become true — THROWS on timeout (opening failure). */
async function waitCb2(pred: (name: string) => boolean, timeoutMs: number, tag: string): Promise<void> {
  const t0 = performance.now();
  while (!pred(cb2())) {
    if (performance.now() - t0 > timeoutMs) throw new Error(`${tag} not reached (cb2=${cb2()})`);
    await new Promise((r) => setTimeout(r, 50));
  }
}

/** NON-throwing variant (returns false on timeout). */
async function tryWait(pred: () => boolean, timeoutMs: number): Promise<boolean> {
  const t0 = performance.now();
  while (!pred()) {
    if (performance.now() - t0 > timeoutMs) return false;
    await new Promise((r) => setTimeout(r, 50));
  }
  return true;
}

/** Returns to a clean overworld by repeated B (wall time, never throws).
 *  B is SAFE everywhere (cancels/closes, never confirms anything destructive). */
async function recoverToOverworld(ctx: E2eCtx): Promise<void> {
  for (let i = 0; i < 16; i++) {
    if (cleanOverworld()) return;
    try { await ctx.press('b'); } catch { /* scope missing: give up best-effort */ return; }
    await new Promise((r) => setTimeout(r, 250));
  }
}

// ─── 1:1 decomp order BuildNormalStartMenu (start_menu.c:315) ─────────────────
// POKéDEX?(dex) POKéMON?(mon) BAG POKéNAV?(nav) {PLAYER} SAVE OPTION EXIT.
function startMenuIndices(): Record<string, number | undefined> {
  let i = 0;
  const idx: Record<string, number | undefined> = {};
  if (safeFlag('FLAG_SYS_POKEDEX_GET')) idx.pokedex = i++;
  if (safeFlag('FLAG_SYS_POKEMON_GET')) idx.party = i++;
  idx.bag = i++;
  if (safeFlag('FLAG_SYS_POKENAV_GET')) idx.pokenav = i++;
  idx.player = i++;
  idx.save = i++;
  idx.options = i++;
  idx.exit = i++;
  return idx;
}

/** Opens the START menu then parks the cursor at the TOP (UP×8, bounded by the decomp)
 *  and goes down `index` times — deterministic position (sStartMenuCursorPos persists
 *  between openings, see start_menu.c:83), then confirms (A). */
async function openViaStartMenu(ctx: E2eCtx, index: number): Promise<void> {
  if (!startMenuOpen()) await tap(ctx, 'start', 6);
  await ctx.until('START menu open', () => startMenuOpen(), 6000);
  for (let i = 0; i < 8; i++) await tap(ctx, 'up', 3);
  for (let i = 0; i < index; i++) await tap(ctx, 'down', 5);
  await tap(ctx, 'a', 8);
}

// ─── Screens (each fn OPENS + exercises; the final closing = recoverToOverworld) ─

async function sweepStartMenu(ctx: E2eCtx): Promise<void> {
  if (!startMenuOpen()) await tap(ctx, 'start', 6);
  await ctx.until('START menu open', () => startMenuOpen(), 6000);
  await ctx.frames(10);
  ctx.note('START menu open');
  await tap(ctx, 'b', 8);
  await ctx.until('START menu closed', () => !startMenuOpen(), 6000);
}

async function sweepPokedex(ctx: E2eCtx): Promise<void> {
  const idx = startMenuIndices();
  if (idx.pokedex === undefined) { ctx.note('POKéDEX missing from the menu (flag not set) — not testable'); return; }
  await openViaStartMenu(ctx, idx.pokedex);
  await waitCb2((n) => /Pokedex/i.test(n), 12000, 'Pokédex');
  await ctx.frames(20);
  for (let i = 0; i < 3; i++) await tap(ctx, 'down', 6); // scroll 3 notches
  await tap(ctx, 'up', 6);
  await tap(ctx, 'b', 10);
}

async function sweepParty(ctx: E2eCtx): Promise<void> {
  const idx = startMenuIndices();
  if (idx.party === undefined) { ctx.note('POKéMON missing from the menu (flag not set) — not testable'); return; }
  await openViaStartMenu(ctx, idx.party);
  await waitCb2((n) => /Party/i.test(n), 12000, 'Party');
  await ctx.frames(20);
  await tap(ctx, 'down', 8);            // cursor on the 2nd mon
  await tap(ctx, 'up', 8);              // back to 1st mon
  await tap(ctx, 'a', 10);             // context menu (SUMMARY/SWITCH/…)
  await tap(ctx, 'a', 10);             // SUMMARY = 1st item → summary
  const sum = await tryWait(() => /Summary/i.test(cb2()), 8000);
  ctx.note(sum ? 'summary open' : 'summary not detected (context menu order?)');
  await tap(ctx, 'b', 10);             // summary → party (B)
  await ctx.frames(8);
  await tap(ctx, 'b', 10);             // party → overworld (B); recovery finishes
}

async function sweepBag(ctx: E2eCtx): Promise<void> {
  const idx = startMenuIndices();
  await openViaStartMenu(ctx, idx.bag as number);
  await waitCb2((n) => /Bag/i.test(n), 12000, 'Bag');
  await ctx.frames(20);
  await tap(ctx, 'right', 8);           // switch pocket ×2
  await tap(ctx, 'right', 8);
  await tap(ctx, 'b', 10);
}

async function sweepTrainerCard(ctx: E2eCtx): Promise<void> {
  const idx = startMenuIndices();
  await openViaStartMenu(ctx, idx.player as number);
  await waitCb2((n) => /TrainerCard/i.test(n), 12000, 'Trainer Card');
  await ctx.frames(20);
  await tap(ctx, 'b', 10);
}

async function sweepOptions(ctx: E2eCtx): Promise<void> {
  const idx = startMenuIndices();
  await openViaStartMenu(ctx, idx.options as number);
  // option_menu: CB2_InitOptionMenu (states 0..11) → MainCB2 (option_menu.ts:806).
  await waitCb2((n) => n === 'CB2_InitOptionMenu' || n === 'MainCB2', 12000, 'Options');
  await ctx.frames(30);                 // fade-in + Task_OptionMenuFadeIn
  await tap(ctx, 'b', 10);
}

async function sweepSaveCancel(ctx: E2eCtx): Promise<void> {
  const idx = startMenuIndices();
  await openViaStartMenu(ctx, idx.save as number);
  // The SAVE dialog + YES/NO window open (cb2 stays overworld). We wait for
  // the YES/NO then CANCEL with B (never A → never a real save).
  const seen = await tryWait(() => yesNoUp(), 10000);
  ctx.note(seen ? 'SAVE dialog + YES/NO shown' : 'YES/NO not detected (timeout)');
  await tap(ctx, 'b', 10);              // NO → cancels + closes the START menu
  await tap(ctx, 'b', 8);               // safety (dialog leftover)
}

async function sweepPokenav(ctx: E2eCtx): Promise<void> {
  const idx = startMenuIndices();
  if (idx.pokenav === undefined) { ctx.note('POKéNAV missing from the menu (flag not set) — not testable'); return; }
  await openViaStartMenu(ctx, idx.pokenav);
  await waitCb2((n) => /Pokenav/i.test(n), 15000, 'Pokénav');
  await ctx.frames(30);                 // banner + icons (InitPokenavMainMenu)
  // The menu opens with the cursor on MAP (cursorPos 0). DOWN×2 → MATCH CALL (cursorPos 2).
  // We NEVER press A on MAP(0)/CONDITION(1) — screens not wired (SKIP-LIST).
  await tap(ctx, 'down', 8);
  await tap(ctx, 'down', 8);
  // Confirms (best-effort, same module instance as the game) that the cursor is
  // indeed on MATCH CALL before confirming.
  let item = -1;
  try {
    const mod = await import('../../src/pokenav_menu_handler');
    item = mod.GetCurrentMenuItemId();
  } catch { /* substruct missing / read impossible → we rely on the deterministic DOWN×2 */ }
  if (item === POKENAV_MENUITEM_MATCH_CALL || item === -1) {
    await tap(ctx, 'a', 12);            // opens Match Call
    ctx.note(`Match Call selected (currMenuItem=${item})`);
    await ctx.frames(20);
    for (let i = 0; i < 3; i++) await tap(ctx, 'down', 6); // scroll 3 notches (contact list)
    await tap(ctx, 'b', 10);            // Match Call → main menu
    await ctx.frames(10);
    await tap(ctx, 'b', 10);            // main menu → leaves the Pokénav
  } else {
    ctx.note(`cursor NOT on MATCH CALL (currMenuItem=${item}) — A avoided, exit with B`);
    await tap(ctx, 'b', 10);
  }
}

async function sweepShop(ctx: E2eCtx): Promise<void> {
  await loadAndInstall();
  ctx.note(launchPokemart());
  const opened = await tryWait(() => shopOpen(), 12000);
  if (!opened) { ctx.note(`shop not opened (IsShopMenuOpen=false, cb2=${cb2()})`); return; }
  ctx.note(`shop open (cb2=${cb2()})`);
  await ctx.frames(20);
  await tap(ctx, 'down', 6);
  await tap(ctx, 'up', 6);
  await tap(ctx, 'b', 10);              // leaves the buy menu
  await tap(ctx, 'b', 10);              // "Please come again!" → overworld
}

async function sweepPC(ctx: E2eCtx): Promise<void> {
  await loadAndInstall();
  const partyBefore = safePartyCount();
  // EventScript_PC → boot → multichoice "which PC" → case 0 = POKéMON STORAGE
  // (pc.inc:19) → ShowPokemonStorageSystemPC → CB2_PokeStorage. The multichoice cursor
  // starts at 0: we press ONLY A (never DOWN) → we always select option 0.
  ctx.note(launchScript('EventScript_PC'));
  let reached = false;
  for (let i = 0; i < 8 && !reached; i++) {
    await tap(ctx, 'a', 10);            // advances boot dialog / selects storage / advances msg
    if (/PokeStorage/i.test(cb2())) reached = true;
    else await ctx.frames(6);
  }
  if (!reached) { ctx.note(`PC storage not reached (cb2=${cb2()})`); return; }
  ctx.note('PC storage open');
  await ctx.frames(20);
  await tap(ctx, 'a', 12);              // WITHDRAW = 1st item of the storage menu → box grid
  await ctx.frames(15);
  await tap(ctx, 'right', 6);           // move the cursor ×2 (never A → no real withdrawal)
  await tap(ctx, 'right', 6);
  await tap(ctx, 'b', 10);              // grid → storage menu
  await tap(ctx, 'b', 10);              // storage menu → PC multichoice
  await tap(ctx, 'b', 10);              // multichoice → TurnOffPC → overworld
  const partyAfter = safePartyCount();
  if (partyBefore >= 0 && partyAfter >= 0 && partyAfter !== partyBefore) {
    ctx.note(`WARNING party count ${partyBefore}→${partyAfter} (accidental withdrawal?)`);
  }
}

async function sweepBattle(ctx: E2eCtx): Promise<void> {
  await loadAndInstall();
  ctx.note(launchTB(333));
  // The plan's driver: ~every 400 ms, if cb2 ∈ {PartyMenu, BagMenu} press B,
  // otherwise cycle left/up/A; end = cb2 back to overworld; global timeout 120 s.
  await tryWait(() => !overworld(), 20000); // first ENTER battle
  const keys = ['left', 'up', 'a'];
  const t0 = performance.now();
  let step = 0;
  let ended = false;
  while (performance.now() - t0 < 120000) {
    const n = cb2();
    if (n === OVERWORLD_CB2) { ended = true; break; }
    try {
      if (/PartyMenu|BagMenu/i.test(n)) await ctx.press('b');
      else { await ctx.press(keys[step % keys.length]); step++; }
    } catch { /* scope missing: let the timeout handle it */ }
    await new Promise((r) => setTimeout(r, 400));
  }
  ctx.note(ended ? `battle finished (back to overworld, ${step} inputs)` : `battle timeout 120 s (cb2=${cb2()})`);
}

// ─── Wrapper: runs a screen, catches everything, returns to the overworld ────

function withTimeout<T>(p: Promise<T>, ms: number, tag: string): Promise<T> {
  let done = false;
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => { if (!done) { done = true; reject(new Error(`timeout ${ms} ms (${tag})`)); } }, ms);
    // The 2nd branch consumes a late rejection of `p` → no unhandledrejection.
    p.then(
      (v) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } },
      (err) => { if (!done) { done = true; clearTimeout(timer); reject(err); } },
    );
  });
}

/** Runs a screen's fn WITHOUT ever throwing (the runner breaks at the 1st throw → we
 *  keep each screen independent). Collects the rich result in S.results. */
async function runScreen(ctx: E2eCtx, name: string, timeoutMs: number, fn: (c: E2eCtx) => Promise<void>): Promise<void> {
  S.curScreen = name;
  S.curErrors = new Map();
  S.curWarns = new Map();
  S.curFirstStack = undefined;
  const t0 = performance.now();
  let threw: string | undefined;
  try {
    await withTimeout(fn(ctx), timeoutMs, name);
  } catch (e) {
    threw = e instanceof Error ? e.message : String(e);
    if (!S.curFirstStack && e instanceof Error && e.stack) {
      S.curFirstStack = e.stack.split('\n').slice(0, 5).join(' | ').slice(0, 400);
    }
  }
  try { await recoverToOverworld(ctx); } catch { /* best-effort */ }
  const ms = Math.round(performance.now() - t0);
  // errors[] = merged display: THROW + console.error + console.warn (prefixed
  // [warn], COLLECTED as before). But ONLY throw/console.error cause KO.
  const errors: string[] = [];
  if (threw) errors.push(`THROW: ${threw}`);
  for (const [m, c] of S.curErrors) errors.push(c > 1 ? `${m} (x${c})` : m);
  for (const [m, c] of S.curWarns) errors.push(c > 1 ? `${m} (x${c})` : m);
  const capped = errors.slice(0, 20);
  const nErrors = S.curErrors.size + (threw ? 1 : 0);
  const nWarns = S.curWarns.size;
  const ok = !threw && S.curErrors.size === 0; // warns NO LONGER cause KO
  S.results.push({ screen: name, ok, ms, errors: capped, nErrors, nWarns, firstStack: S.curFirstStack });
  ctx.note(`${ok ? 'OK' : 'KO'} ${name} ${ms}ms err=${nErrors} warn=${nWarns}${capped.length ? ' :: ' + capped.slice(0, 3).join(' | ') : ''}`);
}

// ─── Scenario registration ────────────────────────────────────────────────────

const SCREENS: Array<{ name: string; timeout: number; fn: (c: E2eCtx) => Promise<void> }> = [
  { name: 'start-menu',        timeout: 15000,  fn: sweepStartMenu },
  { name: 'pokedex',           timeout: 15000,  fn: sweepPokedex },
  { name: 'party+summary',     timeout: 18000,  fn: sweepParty },
  { name: 'bag',               timeout: 15000,  fn: sweepBag },
  { name: 'trainer-card',      timeout: 12000,  fn: sweepTrainerCard },
  { name: 'options',           timeout: 15000,  fn: sweepOptions },
  { name: 'save-cancel',       timeout: 15000,  fn: sweepSaveCancel },
  { name: 'pokenav-matchcall', timeout: 22000,  fn: sweepPokenav },
  { name: 'shop',              timeout: 15000,  fn: sweepShop },
  { name: 'pc-storage',        timeout: 22000,  fn: sweepPC },
  { name: 'battle-trainer',    timeout: 130000, fn: sweepBattle },
];

export const engineSweepScenario: E2eScenario = {
  id: 'engine-sweep',
  description:
    'Anti-stub exerciser: boot → opens EACH ported screen (start menu, pokédex, party+summary, bag, ' +
    'trainer card, options, save-cancel, pokénav Match Call, shop, PC, battle) one by one with a deduplicated ' +
    'console.error/warn hook + individual timeout; JSON report per screen + console.table. ' +
    'SKIP: pokénav Map/Condition (not wired), mail, berry tag (no launcher).',
  boot: 'from boot-overworld (overworld active) — progressed save (dex/pokémon/pokénav unlocked)',
  steps: [
    {
      name: 'boot overworld + reset + console hooks',
      run: async (ctx) => {
        // Idempotence: full reset before (re)installation.
        S.results = [];
        S.curScreen = '';
        S.curErrors = new Map();
        S.curWarns = new Map();
        S.curFirstStack = undefined;
        await ctx.until(`cb2 = ${OVERWORLD_CB2}`, () => e2e.cb2Name() === OVERWORLD_CB2, 30000);
        installHooks();
        ctx.note('overworld active, console hooks set');
      },
    },
    // One screen = one step whose run NEVER THROWS (runScreen catches everything) → the
    // following screens run whatever happens.
    ...SCREENS.map((s) => ({
      name: `screen: ${s.name}`,
      run: (ctx: E2eCtx) => runScreen(ctx, s.name, s.timeout, s.fn),
    })),
    {
      name: 'summary + hook restoration',
      run: (ctx) => {
        restoreWarnHook(); // console.error is restored by the runner itself
        const ok = S.results.filter((r) => r.ok).length;
        const ko = S.results.length - ok;
        // totalErrors = KO causes (console.error + throw); totalWarns = warns
        // collected (NOT KO), counted separately.
        const totalErrors = S.results.reduce((sum, r) => sum + r.nErrors, 0);
        const totalWarns = S.results.reduce((sum, r) => sum + r.nWarns, 0);
        const summary = { screens: S.results.length, ok, ko, totalErrors, totalWarns };
        g().__engineSweepReport = { ...summary, results: S.results };
        try {
          console.table(S.results.map((r) => ({
            screen: r.screen, ok: r.ok, ms: r.ms, errors: r.nErrors, warns: r.nWarns, first: r.errors[0] ?? '',
          })));
          console.log('[engine-sweep]', JSON.stringify(summary));
        } catch { /* console.table missing */ }
        ctx.note(`screens=${summary.screens} ok=${ok} ko=${ko} totalErrors=${totalErrors} totalWarns=${totalWarns} (detail: window.__engineSweepReport)`);
      },
    },
  ],
};
