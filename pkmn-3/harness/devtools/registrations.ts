/**
 * DEVTOOLS V2 — registration of ALL existing tools in the registry.
 *
 * Single source of parity: each entry here = 1 console command (dev.cmd) + 1
 * sidebar control (panel-v2). Handlers DELEGATE to the historical implementations
 * (window.cheat, __byteVm, dev.gfx, dev.battle, __devGotoMap,
 * window.rng, scope…) — read from globalThis at CLICK time (they are installed at
 * different points during boot; never captured at import time).
 *
 * Migrated from: devtools-panel.ts v1 (archived) — teleport, cheats, battle
 * scenarios, event encounters, Easy Chat, palettes, OAM, BG/blend, battle state,
 * audio monitor, studio (film/text log/transitions) — and
 * harness/util/audio-devtool.ts (BGM/SE picker, absorbed into the Audio category).
 */
import {
  registerCommands, registerView, type DevArgOption,
} from './registry';
import type { DecompRuntime } from '../runtime/decomp-runtime';
import { MAX_SPRITES } from '../runtime/decomp-runtime';
import { getRuntime, m4aSongNumStart, PlaySE, m4aMPlayAllStop } from '../runtime/decomp-globals';
import { m4aMPlayStop, m4aMPlayContinue, gMPlayInfo_BGM } from '../../src/m4a';
import { setMasterVolume } from '../m4a/audio-context';
import { SONG_ID_TO_NAME } from '../../src/engine/decomp-data/src/song-table';
// 1:1 enum of battle transitions (include leaf, static import with no cycle risk).
import { ENUM_B_1 } from '../../include/battle_transition';
import {
  tpToRandomFeebasTile, tpToAlteringCave, cycleAlteringCaveTable,
  getAlteringCaveTable, alteringCaveLabel, loadAlteringCaveSpecies,
} from './dev-encounter-tools';
import { registerNativeAudioDevtools } from './dev-audio-tools';

// ─── Runtime access + helpers (carried over from panel v1) ─────────────────────────────

type GlobalProbe = {
  __rt?: DecompRuntime;
  __devNoclip?: boolean;
  __devGotoMap?: (mapId: string, x: number, y: number) => void;
  __testMoveAnim?: (moveId: string | number) => void;
  __forcedBattleTransition?: number;
  __uiTextLogEnabled?: boolean;
  __uiTextLog?: Array<{ at: number; t: string }>;
  __PlaySE?: ((id: number) => void) & { __dv2Wrapped?: boolean };
  __decompGlobals?: { IsSEPlaying?: () => boolean; IsCryPlaying?: () => boolean };
  __decompBattleLoop?: {
    harnessSetupParties?: (...a: unknown[]) => Promise<boolean>;
    bootDecompBattleLoop?: (returnToOverworld?: boolean) => void;
    harnessBootRivalBattle1?: () => Promise<void>;
    getRecentOpcodes?: () => unknown;
  };
  __battleAnimInterpreter?: { getAttacker?: () => number; getTarget?: () => number };
  __gObjectEvents?: Array<{ currentCoordsX?: number; currentCoordsY?: number } | undefined>;
  gSaveBlock1Ptr?: { pos: { x: number; y: number }; location?: { mapGroup?: number; mapNum?: number } };
  gMapHeader?: { regionMapSectionId?: number; mapLayoutId?: number };
  cheat?: Record<string, (...a: unknown[]) => unknown>;
  rng?: { value?: () => number; value2?: () => number; count?: () => number; SeedRng?: (s: number) => void };
  scope?: { flags?: () => unknown };
  dev?: Record<string, unknown>;
  __byteVm?: Record<string, ((...a: never[]) => unknown) | undefined>;
};

function g(): GlobalProbe { return globalThis as unknown as GlobalProbe; }

function rt(): DecompRuntime | undefined {
  const gg = g();
  if (gg.__rt) return gg.__rt;
  try { return getRuntime(); } catch { return undefined; }
}

function hex(n: number, pad = 2): string {
  return (n < 0 ? (n >>> 0) : n).toString(16).toUpperCase().padStart(pad, '0');
}
function rgb15FromRgba(r: number, gc: number, b: number): number {
  return ((r >> 3) & 0x1F) | (((gc >> 3) & 0x1F) << 5) | (((b >> 3) & 0x1F) << 10);
}
function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Defensive delegation: the target function may not be installed yet (boot). */
function requireFn<T>(v: T | undefined, what: string): T {
  if (!v) throw new Error(`${what} unavailable (game not booted yet?)`);
  return v;
}

/** '288' → 288, 'SPECIES_ZIGZAGOON' → unchanged (targets accept either). */
function numOrString(v: unknown): number | string {
  const s = String(v).trim();
  return /^\d+$/.test(s) ? parseInt(s, 10) : s;
}

const dvGfx = (): Record<string, (...a: never[]) => unknown> =>
  ((g().dev as { gfx?: Record<string, (...a: never[]) => unknown> } | undefined)?.gfx) ?? {};

// ─── v1 data carried over as-is ───────────────────────────────────────

// Towns with Pokémon Centers — coords = door to the PC (see panel v1: extracted from
// decomp map.json via scripts/extract-pc-warps.py), spawn 1 tile to the SOUTH.
// OFFICIAL names verbatim from map-names.json.
const TELEPORT_TOWNS: ReadonlyArray<{ name: string; id: string; pcx: number; pcy: number }> = [
  { name: 'OLDALE TOWN',     id: 'MAP_OLDALE_TOWN',     pcx: 6,  pcy: 16 },
  { name: 'PETALBURG CITY',  id: 'MAP_PETALBURG_CITY',  pcx: 20, pcy: 16 },
  { name: 'RUSTBORO CITY',   id: 'MAP_RUSTBORO_CITY',   pcx: 16, pcy: 38 },
  { name: 'DEWFORD TOWN',    id: 'MAP_DEWFORD_TOWN',    pcx: 2,  pcy: 10 },
  { name: 'SLATEPORT CITY',  id: 'MAP_SLATEPORT_CITY',  pcx: 19, pcy: 19 },
  { name: 'MAUVILLE CITY',   id: 'MAP_MAUVILLE_CITY',   pcx: 22, pcy: 5  },
  { name: 'VERDANTURF TOWN', id: 'MAP_VERDANTURF_TOWN', pcx: 16, pcy: 3  },
  { name: 'FALLARBOR TOWN',  id: 'MAP_FALLARBOR_TOWN',  pcx: 14, pcy: 7  },
  { name: 'LAVARIDGE TOWN',  id: 'MAP_LAVARIDGE_TOWN',  pcx: 9,  pcy: 6  },
  { name: 'FORTREE CITY',    id: 'MAP_FORTREE_CITY',    pcx: 5,  pcy: 6  },
  { name: 'LILYCOVE CITY',   id: 'MAP_LILYCOVE_CITY',   pcx: 24, pcy: 14 },
  { name: 'MOSSDEEP CITY',   id: 'MAP_MOSSDEEP_CITY',   pcx: 28, pcy: 16 },
  { name: 'SOOTOPOLIS CITY', id: 'MAP_SOOTOPOLIS_CITY', pcx: 43, pcy: 31 },
  { name: 'PACIFIDLOG TOWN', id: 'MAP_PACIFIDLOG_TOWN', pcx: 8,  pcy: 15 },
  { name: 'EVER GRANDE CITY',id: 'MAP_EVER_GRANDE_CITY',pcx: 27, pcy: 48 },
];

// All Easy Chat screen types (EASY_CHAT_TYPE_*, include/constants/easy_chat.h).
const EASY_CHAT_TYPES: ReadonlyArray<{ t: number; label: string }> = [
  { t: 0,  label: 'Profile' },        { t: 1,  label: 'Battle Start' },
  { t: 2,  label: 'Victory' },      { t: 3,  label: 'Defeat' },
  { t: 4,  label: 'Letter' },        { t: 5,  label: 'Interview' },
  { t: 6,  label: 'Bard Song' },   { t: 7,  label: 'Fan Club' },
  { t: 8,  label: 'TV (dummy)' },    { t: 9,  label: 'Trendy Phrase' },
  { t: 10, label: 'Gabby & Ty' },    { t: 11, label: 'Contest Interview' },
  { t: 12, label: 'Battle Tower' },   { t: 13, label: 'Good Saying' },
  { t: 14, label: 'Fan Question' },  { t: 15, label: 'Quiz Answer' },
  { t: 16, label: 'Quiz Question' }, { t: 17, label: 'Quiz Def. Question' },
  { t: 18, label: 'Quiz Def. Answer' }, { t: 19, label: 'Apprentice' },
  { t: 20, label: 'Questionnaire' },
];

// ─── Battle scenario autoboot (carried over from v1: refresh THEN boot) ────────────────
// ⚠️ Unified host (50ad420a): a plain reload replays the intro + title screen → without
// key presses, the overworld NEVER starts, and v1's “ready” proxies
// (playerX number, __decompBattleLoop present) are already true DURING the intro
// → the battle booted over the intro and was overwritten by its
// SetMainCallback2 (user bug report 2026-07-10). The scenario therefore reloads with
// `?nointro` (resume directly from the save; boot mode locks SRAM = the
// real save is protected from the test party) and the poll waits for the REAL
// overworld: gMain.callback2 = MainCB2_Overworld (OverworldScene.ts:617;
// prefix, since the bundler may suffix the name: “MainCB2_Overworld2”).

const AUTOBOOT_KEY = '__dvtAutoboot';

function queueAutoboot(type: 'wild' | 'rival'): void {
  const url = new URL(window.location.href);
  const keep = url.searchParams.has('nointro'); // already at ?nointro → user's URL unchanged
  try { sessionStorage.setItem(AUTOBOOT_KEY, JSON.stringify({ t: type, keep })); } catch { /* defensive */ }
  if (keep) { window.location.reload(); return; }
  url.searchParams.append('nointro', '1');
  window.location.href = url.toString();
}

function resumeAutobootIfPending(): void {
  let raw: string | null = null;
  try { raw = sessionStorage.getItem(AUTOBOOT_KEY); } catch { return; }
  if (!raw) return;
  try { sessionStorage.removeItem(AUTOBOOT_KEY); } catch { /* defensive */ }
  let type = ''; let keep = true;
  try {
    const j = JSON.parse(raw) as { t?: string; keep?: boolean };
    type = j.t ?? ''; keep = !!j.keep;
  } catch { type = raw; } // legacy: bare 'wild'/'rival' value from a pre-fix tab
  if (type !== 'wild' && type !== 'rival') return;
  let tries = 0;
  const poll = window.setInterval(() => {
    tries++;
    const r = rt();
    const dl = g().__decompBattleLoop;
    const player = g().__gObjectEvents?.[0];
    const cb2 = (r?.gMain as unknown as { callback2?: { name?: string } } | undefined)
      ?.callback2?.name ?? '';
    const ready = !!r && !!dl?.harnessSetupParties && !!dl.bootDecompBattleLoop
      && cb2.startsWith('MainCB2_Overworld')
      && !(r!.gMain as unknown as { inBattle?: boolean }).inBattle
      && typeof player?.currentCoordsX === 'number';
    if (ready) {
      window.clearInterval(poll);
      if (!keep) {
        // Restore the user's URL: the next manual F5 starts the official boot again.
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete('nointro');
          window.history.replaceState(null, '', url.toString());
        } catch { /* defensive */ }
      }
      bootScenario(type as 'wild' | 'rival');
    } else if (tries > 120) { // ~30 s (cold ?nointro boot)
      window.clearInterval(poll);
      console.warn('[devtools v2] autoboot abandoned: overworld not ready');
    }
  }, 250);
}

function syncPlayerPosBeforeBoot(): void {
  const gg = g();
  const sb1 = gg.gSaveBlock1Ptr;
  const player = gg.__gObjectEvents?.[0];
  if (sb1 && player && typeof player.currentCoordsX === 'number' && typeof player.currentCoordsY === 'number') {
    sb1.pos.x = player.currentCoordsX - 7; // MAP_OFFSET
    sb1.pos.y = player.currentCoordsY - 7;
  }
}

function bootScenario(type: 'wild' | 'rival'): void {
  const r = rt();
  if (r && (r.gMain as unknown as { inBattle?: boolean }).inBattle) {
    console.warn('[devtools v2] already in battle — boot ignored'); return;
  }
  const dl = g().__decompBattleLoop;
  if (!dl) { console.warn('[devtools v2] __decompBattleLoop unavailable'); return; }
  syncPlayerPosBeforeBoot();
  if (type === 'rival') {
    dl.harnessBootRivalBattle1?.().catch((e) => console.error('[devtools v2] rival', e));
    return;
  }
  dl.harnessSetupParties?.(
    'SPECIES_TREECKO', 5, 'SPECIES_POOCHYENA', 5,
    { moves: ['MOVE_POUND', 'MOVE_LEER'] }, { moves: ['MOVE_TACKLE'] },
  ).then(() => dl.bootDecompBattleLoop?.(true))
    .catch((e) => console.error('[devtools v2] wild', e));
}

// ─── GAME ──────────────────────────────────────────────────────────────────────

function registerGame(): void {
  registerView({
    id: 'game.position', category: 'game', label: '📍 Position',
    description: 'Map + player coords (logical and raw)',
    mount: () => { /* update-only */ },
    update: (el) => {
      const gg = g();
      const sb1 = gg.gSaveBlock1Ptr;
      const player = gg.__gObjectEvents?.[0];
      if (!sb1) { el.innerHTML = '<div class="dv2-dim">save not loaded</div>'; return; }
      // gMapHeader.id = map ACTUALLY loaded (sb1.location is not kept up to
      // date by the dev teleport); MAPSEC in dim text for the region name.
      const hdr = gg.gMapHeader as { id?: string; regionMapSectionId?: string } | undefined;
      const raw = player && typeof player.currentCoordsX === 'number'
        ? ` · obj(${player.currentCoordsX},${player.currentCoordsY}) <span class="dv2-dim">= logical+7</span>` : '';
      el.innerHTML = `<div class="dv2-kv"><b>${hdr?.id ?? '?'}</b>`
        + `${hdr?.regionMapSectionId ? ` <span class="dv2-dim">${hdr.regionMapSectionId}</span>` : ''}</div>`
        + `<div class="dv2-kv">pos <b>${sb1.pos.x},${sb1.pos.y}</b>${raw}</div>`;
    },
  });

  registerCommands([
    {
      id: 'game.tp', category: 'game', label: '🗺 Teleport (in front of the PC)', ui: 'grid',
      description: 'Teleport in front of the town Pokémon Center (spawn 1 tile south of the door)',
      args: [{
        name: 'city', kind: 'select',
        options: TELEPORT_TOWNS.map((t) => ({ value: t.id, label: t.name })),
      }],
      run: ({ city }) => {
        const t = TELEPORT_TOWNS.find((x) => x.id === city);
        if (!t) throw new Error(`unknown town '${String(city)}'`);
        requireFn(g().__devGotoMap, '__devGotoMap')(t.id, t.pcx, t.pcy + 1);
        return `TP → ${t.name} (${t.id})`;
      },
    },
    {
      id: 'game.debugmap1', category: 'game', label: '🕳️ Debug_1 cave (HM)', ui: 'grid',
      description: 'Teleport to HM test map: Flash/Surf/Fishing/Waterfall/Dive/Cut/Strength/Rock Smash/Sweet Scent/Itemfinder',
      run: () => String((g().dev as { debugMap?: (n: number) => string } | undefined)?.debugMap?.(1) ?? 'dev.debugMap absent'),
    },
    {
      id: 'game.debugmap2', category: 'game', label: '🏠 Debug_2 PC', ui: 'grid',
      description: 'Teleport to test map: Center/PC',
      run: () => String((g().dev as { debugMap?: (n: number) => string } | undefined)?.debugMap?.(2) ?? 'dev.debugMap absent'),
    },
    {
      id: 'game.debugmap3', category: 'game', label: '🌊 Debug_3 seabed', ui: 'grid',
      description: 'Teleport to test map: underwater floor (surface through the central hole)',
      run: () => String((g().dev as { debugMap?: (n: number) => string } | undefined)?.debugMap?.(3) ?? 'dev.debugMap absent'),
    },
    {
      id: 'game.goto', category: 'game', label: '🎯 Goto map',
      description: 'Arbitrary teleport — __devGotoMap(map, x, y); the tile must be WALKABLE',
      args: [
        { name: 'map', kind: 'string', placeholder: 'MAP_LITTLEROOT_TOWN' },
        { name: 'x', kind: 'number', placeholder: 'x' },
        { name: 'y', kind: 'number', placeholder: 'y' },
      ],
      run: ({ map, x, y }) => {
        requireFn(g().__devGotoMap, '__devGotoMap')(String(map), Number(x), Number(y));
        return `TP → ${String(map)} (${String(x)},${String(y)})`;
      },
    },
    {
      id: 'game.noclip', category: 'game', label: '👻 Noclip (toggle)',
      description: 'Walk through collisions (flag __devNoclip)',
      run: () => {
        const gg = g();
        gg.__devNoclip = !gg.__devNoclip;
        return `noclip ${gg.__devNoclip ? 'ON' : 'OFF'}`;
      },
    },
    {
      id: 'game.feebas', category: 'game', label: '🐟 Teleport to Feebas spot',
      description: 'Route 119 + teleport in front of a Feebas tile for the day (noclip recommended for the water)',
      run: async () => (await tpToRandomFeebasTile()).msg,
    },
    {
      id: 'game.altcave', category: 'game', label: '🦇 Teleport to Altering Cave',
      description: 'Teleport into Altering Cave',
      run: () => { tpToAlteringCave(); return 'TP → Altering Cave'; },
    },
    {
      id: 'game.altcycle', category: 'game', label: '🔄 Altering Cave: next table',
      description: 'Cycle spawn table 0..8 (1:1 VAR_ALTERING_CAVE_WILD_SET)',
      run: async () => {
        await loadAlteringCaveSpecies();
        const t = cycleAlteringCaveTable();
        return `Altering Cave → table ${alteringCaveLabel(t)} (current: ${alteringCaveLabel(getAlteringCaveTable())})`;
      },
    },
    {
      id: 'game.refresh', category: 'game', label: '⟳ Reload page',
      run: () => { window.location.reload(); },
    },
    {
      // Replaces CTRL+ALT+R: empties ALL Cache APIs (decomp-net + packs, all versions)
      // then reloads. Use when the asset cache serves stale bytes after regeneration.
      id: 'game.cacherefresh', category: 'game', label: '🗑 Clear cache + reload',
      run: async () => {
        const dn = (window as unknown as { __decompNet?: { clear?: () => Promise<unknown> } }).__decompNet;
        try { if (dn?.clear) await dn.clear(); } catch { /* noop */ }
        if ('caches' in window) {
          try { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); } catch { /* noop */ }
        }
        window.location.reload();
      },
    },
  ]);
}

// ─── PLAYER (cheats — window.cheat, dev-cheat.ts) ─────────────────────────────

function registerPlayer(): void {
  const cheat = (name: string) => (...a: unknown[]): unknown => {
    const c = requireFn(g().cheat, 'window.cheat');
    return requireFn(c[name], `cheat.${name}`)(...a);
  };
  registerCommands([
    {
      id: 'player.heal', category: 'player', label: '💊 Heal party',
      description: 'HP + PP + status conditions for the whole party',
      run: () => { cheat('heal')(); return 'Party healed'; },
    },
    {
      id: 'player.money', category: 'player', label: '💰 Give money',
      description: '+N ₽ (1:1 cap at 999,999)',
      args: [{ name: 'amount', kind: 'number', default: 10000 }],
      run: ({ amount }) => { cheat('money')(Number(amount)); return `+${Number(amount)}₽`; },
    },
    {
      id: 'player.natdex', category: 'player', label: '📕 National Pokédex',
      description: 'EnableNationalPokedex 1:1 (magic + var + flag) — reopen the Pokédex',
      run: () => { cheat('nationalDex')(); return 'National Pokédex enabled'; },
    },
    {
      id: 'player.skipintro', category: 'player', label: '⏩ Skip intro',
      description: 'Sets the flags/vars for the start of the adventure + save',
      run: () => { cheat('skipIntro')(); return 'Intro skipped + save'; },
    },
  ]);
}

// ─── BATTLE ───────────────────────────────────────────────────────────────────

function registerBattle(): void {
  registerView({
    id: 'battle.state', category: 'battle', label: '⚔ Battle state',
    mount: () => { /* update-only */ },
    update: (el) => {
      const r = rt();
      if (!r) { el.innerHTML = '<div class="dv2-dim">runtime unavailable</div>'; return; }
      const inB = !!(r.gMain as unknown as { inBattle?: boolean }).inBattle;
      const cb2 = (r.gMain as unknown as { callback2?: { name?: string } }).callback2?.name ?? '—';
      const lines = [`<div class="dv2-kv">inBattle=<b>${inB}</b> · CB2=<b>${esc(cb2)}</b></div>`];
      const ai = g().__battleAnimInterpreter;
      if (ai?.getAttacker || ai?.getTarget) {
        lines.push(`<div class="dv2-kv">anim atk=${ai.getAttacker?.() ?? '—'} tgt=${ai.getTarget?.() ?? '—'}</div>`);
      }
      const forced = g().__forcedBattleTransition;
      if (forced !== undefined) lines.push(`<div class="dv2-kv">forced transition=<b>${forced}</b></div>`);
      try {
        const ops = g().__decompBattleLoop?.getRecentOpcodes?.();
        if (ops != null) {
          const txt = Array.isArray(ops) ? ops.slice(-8).map(String).join(' ') : String(ops);
          lines.push(`<div class="dv2-kv dv2-dim">opcodes: ${esc(txt).slice(0, 200)}</div>`);
        }
      } catch { /* defensive */ }
      el.innerHTML = lines.join('');
    },
  });

  const transitions: DevArgOption[] = [
    { value: -1, label: '— normal transition —' },
    ...Object.entries(ENUM_B_1)
      .filter(([k]) => k.startsWith('B_TRANSITION_') && !k.endsWith('_COUNT'))
      .sort((a, b) => a[1] - b[1])
      .map(([k, v]) => ({ value: v, label: `${v} ${k.replace('B_TRANSITION_', '')}` })),
  ];

  registerCommands([
    {
      id: 'battle.wild', category: 'battle', label: '🌿 Wild battle (direct)',
      description: 'dev.battle.startWild(species, lvl) — from the overworld',
      args: [
        { name: 'species', kind: 'string', placeholder: '288 or SPECIES_…', default: '288' },
        { name: 'lvl', kind: 'number', default: 5 },
      ],
      run: ({ species, lvl }) => {
        const battle = (g().dev as { battle?: { startWild?: (sp: number | string, l: number) => unknown } } | undefined)?.battle;
        requireFn(battle?.startWild, 'dev.battle.startWild')(numOrString(species), Number(lvl));
        return `Wild battle ${String(species)} lv${Number(lvl)}`;
      },
    },
    {
      id: 'battle.tb', category: 'battle', label: '🥊 Trainer battle (id)',
      description: '__byteVm.load() then launchTB(id) — e.g. 333 (May), 114 (Roxanne)',
      args: [{ name: 'id', kind: 'number', placeholder: '333' }],
      run: async ({ id }) => {
        const bv = requireFn(g().__byteVm, '__byteVm');
        await (bv.load as (() => Promise<unknown>) | undefined)?.();
        requireFn(bv.launchTB, '__byteVm.launchTB')(Number(id) as never);
        return `trainer battle #${Number(id)}`;
      },
    },
    {
      id: 'battle.scnWild', category: 'battle', label: '🌿 Scenario: refresh + wild battle',
      description: 'Reloads the page THEN boots Treecko vs Poochyena (clean state)',
      run: () => { queueAutoboot('wild'); },
    },
    {
      id: 'battle.scnRival', category: 'battle', label: '🧑 Scenario: refresh + rival #1',
      description: 'Reloads the page THEN boots rival battle 1',
      run: () => { queueAutoboot('rival'); },
    },
    {
      id: 'battle.moveAnim', category: 'battle', label: '▶ Attack animation',
      description: '__testMoveAnim(id|MOVE_…) — requires being in battle',
      args: [{ name: 'move', kind: 'string', placeholder: 'MOVE_MIST or id' }],
      run: ({ move }) => {
        requireFn(g().__testMoveAnim, '__testMoveAnim')(numOrString(move));
        return `anim ${String(move)}`;
      },
    },
    {
      id: 'battle.transition', category: 'battle', label: '🌀 Force transition',
      description: 'Force B_TRANSITION_* for all future battles (−1 = normal)',
      args: [{ name: 'id', kind: 'select', options: transitions, default: -1 }],
      run: ({ id }) => {
        const v = Number(id);
        g().__forcedBattleTransition = v >= 0 ? v : undefined;
        return v >= 0 ? `Forced transition: ${v}` : 'Normal transition';
      },
    },
  ]);
}

// ─── SCENE (cutscenes / solo scene screens — excluding copyright/Birch intro) ─
// Each button starts a scene through its REAL PATH (same CB2 / entry point as the game),
// never a homegrown state machine. 1:1 modules are loaded with a DYNAMIC import()
// on click (installed at boot → instant cache): no static src/ import added to
// the panel (no cycle edge, see find-import-cycle.cjs), no
// touching 1:1 files. `__rayTest` remains Rayquaza's historical dev bridge.

function registerScene(): void {
  // Local cast: scene CB2s (() => void) to the nominal type expected by
  // SetMainCallback2 (CB2Callback) — same adaptation as evolution_scene.ts:988.
  const asCB2 = (cb: () => void): Parameters<DecompRuntime['SetMainCallback2']>[0] =>
    cb as unknown as Parameters<DecompRuntime['SetMainCallback2']>[0];

  registerCommands([
    {
      // Moved from game.rayquaza (single-button __rayTest(1)) → per-scene grid.
      // animId 1:1 rayquaza_scene.ts:1353: 0=pre-battle pair 1=pair 2=takeoff 3=descent 4=charge 5=chase.
      id: 'scene.rayquaza', category: 'scene', label: '🐉 Rayquaza', ui: 'grid',
      description: 'Rayquaza cutscene (Sootopolis) — __rayTest(n) from the overworld; automatic return to the field',
      args: [{
        name: 'anim', kind: 'select', options: [
          { value: 0, label: '0 · Pair (pre-battle)' },
          { value: 1, label: '1 · Pair (full)' },
          { value: 2, label: '2 · Takeoff' },
          { value: 3, label: '3 · Descent' },
          { value: 4, label: '4 · Charge' },
          { value: 5, label: '5 · Chase' },
        ],
      }],
      run: ({ anim }) => {
        const f = (g() as { __rayTest?: (n?: number, e?: boolean) => void }).__rayTest;
        requireFn(f, '__rayTest (boot ?debug)')(Number(anim));
        return `Rayquaza — scene ${Number(anim)} started (automatic return to field)`;
      },
    },
    {
      // Real path: GameClear (post_battle_event_funcs.c:88) sets CB2_DoHallOfFameScreen
      // after preloadHallOfFameAssets(). We replay this pair without GameClear's mutations
      // (Champion flag / continue warp). The CB2 SAVES (Task_Hof_TrySaveData → TrySavingData):
      // ⚠ lasting effect in a real game; no-op when the save is locked (?debug/?nointro).
      id: 'scene.hof', category: 'scene', label: '🏆 Hall of Fame ⚠ save',
      description: 'Hall of Fame with the current party (CB2_DoHallOfFameScreen). ⚠ SAVES (no-op if save is locked). ONE WAY → credits.',
      run: async () => {
        const r = requireFn(rt(), 'runtime');
        const hof = await import('../../src/hall_of_fame');
        hof.preloadHallOfFameAssets().catch((e) => console.error('[devtools v2] hof preload', e));
        r.SetMainCallback2(asCB2(hof.CB2_DoHallOfFameScreen));
        return 'Hall of Fame started (⚠ save · one way → credits)';
      },
    },
    {
      id: 'scene.credits', category: 'scene', label: '🎬 Credits',
      description: 'End credits (music + Pokémon slides). ONE WAY → reboot (copyright → intro → title, 1:1 SoftReset). Reload to replay.',
      run: async () => {
        const r = requireFn(rt(), 'runtime');
        const [credits, hof] = await Promise.all([
          import('../../src/credits'),
          import('../../src/hall_of_fame'),
        ]);
        // Credits have only ONE real entry point in the game: after the Hall of Fame, where
        // preloadHallOfFameAssets() has already loaded BOTH the credits assets (it
        // calls preloadCreditsAssets internally) AND the party front pics shown
        // by the slides. Without those pics, CreateCreditsMonSprite (credits.ts:1382) writes
        // to a missing sprite → throws in a loop. So we reproduce the SAME precondition.
        await hof.preloadHallOfFameAssets();
        r.SetMainCallback2(asCB2(credits.CB2_StartCreditsSequence));
        return 'Credits started (one way → reboot copyright/intro/title)';
      },
    },
    {
      // FIELD 1:1 entry point BeginEvolutionScene (party_menu). postEvoSpecies = CURRENT species
      // in slot 0 → morphs in place, WITHOUT changing the party (SetMonData same-value = no-op);
      // canStopEvo=TRUE → B cancels. Returns to the field via gCB2_AfterEvolution = CB2_ReturnToField_Manual.
      id: 'scene.evolution', category: 'scene', label: '🧬 Evolution (slot 0)',
      description: 'Evolution scene on the Pokémon in slot 0 (morphs in place, without changing the party). B = cancel. Automatic return to the field.',
      run: async () => {
        if (!rt()) return 'Evolution: runtime unavailable';
        const [evo, ow, party, pkm, con] = await Promise.all([
          import('../../src/evolution_scene'),
          import('../../src/overworld'),
          import('../../src/engine/battle/party-storage'),
          import('../../src/pokemon'),
          import('../../include/pokemon'),
        ]);
        const mon = party.gPlayerParty[0];
        if (!mon) return 'Evolution: no Pokémon in slot 0';
        const species = pkm.GetMonData(mon, con.MON_DATA_SPECIES) as number;
        if (!species) return 'Evolution: slot 0 has no valid species';
        evo.SetCB2AfterEvolution(ow.CB2_ReturnToField_Manual);
        evo.BeginEvolutionScene(mon, species, true, 0);
        return `Evolution started (slot 0, species ${species} — B = cancel)`;
      },
    },
    {
      // OpenWallClock(mode): CB2 swap + savedCallback = CB2_ReturnToFieldLocal_Manual (automatic return to field).
      id: 'scene.wallclock', category: 'scene', label: '🕰 Wall clock', ui: 'grid',
      description: 'Wall clock screen (arrows = set, A = confirm, B = exit); automatic return to the field.',
      args: [{
        name: 'mode', kind: 'select', options: [
          { value: 'SET', label: 'SET · set the time' },
          { value: 'VIEW', label: 'VIEW · view (RTC)' },
        ],
      }],
      run: async ({ mode }) => {
        const { OpenWallClock } = await import('../../src/wallclock');
        const m = String(mode) === 'VIEW' ? 'VIEW' : 'SET';
        OpenWallClock(m);
        return `Wall clock (${m}) — A = confirm · B = exit`;
      },
    },
  ]);
}

// ─── TESTS (presets: “take me to the content”) ─────────────────────────
// Pure harness (NO 1:1 constraint): each preset TELEPORTS the player in front of
// a subsystem to test + sets prerequisites (items / flags / vars / party).
// __devGotoMap ALWAYS targets a WALKABLE tile (known pitfall): we use
// WARP tiles (= arrival points, guaranteed walkable) or coords taken
// from the decomp's data/maps/*/map.json. 1:1 entry points (AddBagItem, GiveMonToPlayer,
// FlagSet…) are loaded with a DYNAMIC import() on click → no cycle edge
// added to the panel (same precaution as registerScene). Sections grouped by
// emoji prefix (the registry renders flat, in registration order):
//   ⚔️ BATTLE · 🌍 WORLD · 🎒 ITEMS · 🎲 MISC.

function registerTests(): void {
  const goto = (map: string, x: number, y: number): void =>
    requireFn(g().__devGotoMap, '__devGotoMap')(map, x, y);

  // Neutral IVs/EVs for test mons (createTestMon = harness party-storage helper).
  const IVS = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 } as const;
  const EVS = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } as const;

  /** Loads (lazily, on click) the 1:1 functions used by the presets. */
  const loadApi = async () => {
    const [bag, party, spu, sv] = await Promise.all([
      import('../../src/engine/bag/bag'),
      import('../../src/engine/battle/party-storage'),
      import('../../src/script_pokemon_util'),
      import('../../src/engine/script/script-vars'),
    ]);
    return {
      addItem: (key: string, n = 1): boolean => bag.AddBagItem(key, n),
      giveMon: (species: string, lvl: number, moves?: string[], heldItem?: string): number =>
        party.GiveMonToPlayer(party.createTestMon(species, lvl, { ivs: IVS, evs: EVS, moves, heldItem })),
      partyCount: (): number => party.gPlayerParty.filter((m) => m.species !== 0).length,
      heal: (): void => spu.HealPlayerParty(),
      flagSet: (f: string): void => sv.FlagSet(f),
      flagClear: (f: string): void => sv.FlagClear(f),
      varSet: (v: string, n: number): void => sv.VarSet(v, n),
      allBadges: (): void => { for (let i = 1; i <= 8; i++) sv.FlagSet(`FLAG_BADGE0${i}_GET`); },
    };
  };

  registerCommands([
    // ─── ⚔️ BATTLE ───────────────────────────────────────────────────────────
    {
      id: 'tests.battle.e4', category: 'tests', label: '⚔️ Hall of Fame (E4)',
      description: 'Sidney\'s room (Ever Grande) + healed party (team Lv58 if empty). Go up to Sidney.',
      run: async () => {
        const a = await loadApi();
        if (a.partyCount() === 0) {
          a.giveMon('SPECIES_SWAMPERT', 58); a.giveMon('SPECIES_SALAMENCE', 58);
          a.giveMon('SPECIES_MANECTRIC', 56); a.giveMon('SPECIES_ALTARIA', 56);
          a.giveMon('SPECIES_AGGRON', 57); a.giveMon('SPECIES_WAILORD', 57);
        }
        a.heal();
        a.flagClear('FLAG_DEFEATED_ELITE_4_SIDNEY');
        goto('MAP_EVER_GRANDE_CITY_SIDNEYS_ROOM', 6, 13);
        return 'E4: Sidney\'s room (party healed) — go up to Sidney';
      },
    },
    {
      id: 'tests.battle.rayquaza', category: 'tests', label: '⚔️ Rayquaza (Sky Pillar)',
      description: 'At the top of Sky Pillar in front of Rayquaza (14,7). Go up to battle it.',
      run: async () => { await loadApi(); goto('MAP_SKY_PILLAR_TOP', 16, 14); return 'Sky Pillar summit — Rayquaza'; },
    },
    {
      id: 'tests.battle.regice', category: 'tests', label: '⚔️ Regice (Island Cave)',
      description: 'Back room of Island Cave, in front of Regice (8,7).',
      run: async () => { await loadApi(); goto('MAP_ISLAND_CAVE', 8, 11); return 'Island Cave — Regice'; },
    },
    {
      id: 'tests.battle.legend', category: 'tests', label: '⚔️ Kyogre / Groudon', ui: 'grid',
      description: 'Climax room: Kyogre (Marine Cave) or Groudon (Terra Cave).',
      args: [{
        name: 'which', kind: 'select', options: [
          { value: 'KYOGRE', label: 'Kyogre (Marine Cave)' },
          { value: 'GROUDON', label: 'Groudon (Terra Cave)' },
        ],
      }],
      run: async ({ which }) => {
        await loadApi();
        if (String(which) === 'GROUDON') { goto('MAP_TERRA_CAVE_END', 5, 4); return 'Terra Cave — Groudon (17,22)'; }
        goto('MAP_MARINE_CAVE_END', 20, 4); return 'Marine Cave — Kyogre (9,22)';
      },
    },
    {
      id: 'tests.battle.duo', category: 'tests', label: '⚔️ Double trainers 2v2',
      description: 'Route 117, below Twins Anna & Meg (double approach → gApproachingTrainers). Party healed. Go up.',
      run: async () => {
        const a = await loadApi();
        a.heal();
        a.flagClear('FLAG_DEFEATED_ROUTE_117_TWIN_ANNA'); a.flagClear('FLAG_DEFEATED_ROUTE_117_TWIN_MEG');
        goto('MAP_ROUTE117', 42, 8);
        return 'R117 — go up toward the Twins (double battle)';
      },
    },
    {
      id: 'tests.battle.underwater', category: 'tests', label: '⚔️ Underwater (Dive Ball)',
      description: 'Seabed (R126) + Dive Balls + HM08 + Wailord (Dive) + badges. Surface, then dive again.',
      run: async () => {
        const a = await loadApi();
        a.addItem('ITEM_DIVE_BALL', 10); a.addItem('ITEM_HM08', 1); a.allBadges();
        a.giveMon('SPECIES_WAILORD', 40, ['MOVE_DIVE', 'MOVE_SURF', 'MOVE_WATERFALL', 'MOVE_BODY_SLAM']);
        goto('MAP_UNDERWATER_ROUTE126', 45, 65);
        return 'Underwater (R126) — Dive Balls + Wailord (Dive)';
      },
    },
    {
      id: 'tests.battle.ash', category: 'tests', label: '⚔️ R113 ash',
      description: 'Route 113 (ash grass) + Soot Sack (if carried). Walk through the ash.',
      run: async () => { const a = await loadApi(); a.addItem('ITEM_SOOT_SACK', 1); goto('MAP_ROUTE113', 33, 5); return 'R113 — ash grass'; },
    },
    {
      id: 'tests.battle.desert', category: 'tests', label: '⚔️ R111 Desert',
      description: 'Route 111 desert (sandstorm) + Go-Goggles (required to enter).',
      run: async () => { const a = await loadApi(); a.addItem('ITEM_GO_GOGGLES', 1); goto('MAP_ROUTE111', 29, 87); return 'R111 Desert (Go-Goggles provided)'; },
    },

    // ─── 🌍 WORLD ─────────────────────────────────────────────────────────────
    {
      id: 'tests.world.fortree', category: 'tests', label: '🌍 Fortree Gym (gates)',
      description: 'Fortree Gym (rotating gate puzzle). Go up to Winona.',
      run: async () => { await loadApi(); goto('MAP_FORTREE_CITY_GYM', 15, 24); return 'Fortree Gym (rotating gates)'; },
    },
    {
      id: 'tests.world.trickhouse', category: 'tests', label: '🌍 Trick House (rotating gates)',
      description: 'Trick House, room 6 = rotating gates (rotating_gate.c PUZZLE6).',
      run: async () => { await loadApi(); goto('MAP_ROUTE110_TRICK_HOUSE_PUZZLE6', 1, 21); return 'Trick House — rotating gate room'; },
    },
    {
      id: 'tests.world.cracked', category: 'tests', label: '🌍 Cracked floors (Sky Pillar)',
      description: 'Sky Pillar 2F: cracked floors (MB_CRACKED_FLOOR) that collapse when you run.',
      run: async () => { await loadApi(); goto('MAP_SKY_PILLAR_2F', 10, 1); return 'Sky Pillar 2F — cracked floors'; },
    },
    {
      id: 'tests.world.dept', category: 'tests', label: '🌍 Department Store (escalator)',
      description: 'Lilycove Department Store 1F: escalators in the upper corners. Go up and try them.',
      run: async () => { await loadApi(); goto('MAP_LILYCOVE_CITY_DEPARTMENT_STORE_1F', 8, 7); return 'Department Store 1F — escalator'; },
    },
    {
      id: 'tests.world.lavaridge', category: 'tests', label: '🌍 Lavaridge Gym (geyser)',
      description: 'Lavaridge Gym: steam geysers launch the player.',
      run: async () => { await loadApi(); goto('MAP_LAVARIDGE_TOWN_GYM_1F', 13, 18); return 'Lavaridge Gym — geysers'; },
    },
    {
      id: 'tests.world.aquapads', category: 'tests', label: '🌍 Teleport panel (Aqua Hideout)',
      description: 'Aqua Hideout B1F: arrow-marked teleport tiles. Walk on them.',
      run: async () => { await loadApi(); goto('MAP_AQUA_HIDEOUT_B1F', 29, 1); return 'Aqua Hideout B1F — teleport panels'; },
    },
    {
      id: 'tests.world.copyplayer', category: 'tests', label: '🌍 Player-copy twins',
      description: 'Faraway Island: Mew with MOVEMENT_TYPE_COPY_PLAYER (mimics your movements).',
      run: async () => { await loadApi(); goto('MAP_FARAWAY_ISLAND_INTERIOR', 12, 19); return 'Faraway Island — player-copy object (Mew)'; },
    },
    {
      id: 'tests.world.rain', category: 'tests', label: '🌍 R119 rain',
      description: 'Route 119 (constant rain + tall grass).',
      run: async () => { await loadApi(); goto('MAP_ROUTE119', 6, 32); return 'R119 — rain'; },
    },

    // ─── 🎒 ITEMS ─────────────────────────────────────────────────────────────
    {
      id: 'tests.items.berries', category: 'tests', label: '🎒 Berry kit',
      description: '5× each of 6 assorted berries + Wailmer Pail + teleport beneath the berry trees on R102. Plant/water.',
      run: async () => {
        const a = await loadApi();
        for (const b of ['ITEM_ORAN_BERRY', 'ITEM_PECHA_BERRY', 'ITEM_LEPPA_BERRY', 'ITEM_SITRUS_BERRY', 'ITEM_RAZZ_BERRY', 'ITEM_POMEG_BERRY']) a.addItem(b, 5);
        a.addItem('ITEM_WAILMER_PAIL', 1);
        goto('MAP_ROUTE102', 24, 3);
        return 'Berry kit + Wailmer Pail — R102 (patch of soil)';
      },
    },
    {
      id: 'tests.items.pp', category: 'tests', label: '🎒 PP kit',
      description: 'Ether / Max Ether / Elixir / Max Elixir / PP Up / PP Max (×5). Use on a Pokémon with some PP used.',
      run: async () => {
        const a = await loadApi();
        for (const it of ['ITEM_ETHER', 'ITEM_MAX_ETHER', 'ITEM_ELIXIR', 'ITEM_MAX_ELIXIR', 'ITEM_PP_UP', 'ITEM_PP_MAX']) a.addItem(it, 5);
        return 'PP kit provided (Ether/Elixir/PP Up/PP Max ×5)';
      },
    },
    {
      id: 'tests.items.escape', category: 'tests', label: '🎒 Escape Rope',
      description: 'Escape Rope ×5 + teleport to Granite Cave 1F (escapable). Use the rope to get out.',
      run: async () => { const a = await loadApi(); a.addItem('ITEM_ESCAPE_ROPE', 5); goto('MAP_GRANITE_CAVE_1F', 37, 12); return 'Escape Rope ×5 — Granite Cave'; },
    },
    {
      id: 'tests.items.mail', category: 'tests', label: '🎒 Mail kit',
      description: 'Orange Mail ×5 + teleport to the bedroom (Brendan\'s house PC). Attach a letter via the PC.',
      run: async () => { const a = await loadApi(); a.addItem('ITEM_ORANGE_MAIL', 5); goto('MAP_LITTLEROOT_TOWN_BRENDANS_HOUSE_2F', 7, 1); return 'Orange Mail ×5 — bedroom (house PC)'; },
    },
    {
      id: 'tests.items.heartscale', category: 'tests', label: '🎒 Heart Scale + Fallarbor',
      description: 'Heart Scale ×10 + teleport to the Move Relearner\'s house (Fallarbor).',
      run: async () => { const a = await loadApi(); a.addItem('ITEM_HEART_SCALE', 10); goto('MAP_FALLARBOR_TOWN_MOVE_RELEARNERS_HOUSE', 3, 7); return 'Heart Scale ×10 — Move Relearner'; },
    },
    {
      id: 'tests.items.hm', category: 'tests', label: '🎒 HM kit: Rock Smash/Waterfall/Dive',
      description: 'HM06/07/08 + Gyarados (Rock Smash/Waterfall/Dive/Surf) + badges + teleport to Meteor Falls.',
      run: async () => {
        const a = await loadApi();
        a.addItem('ITEM_HM06', 1); a.addItem('ITEM_HM07', 1); a.addItem('ITEM_HM08', 1);
        a.allBadges();
        a.giveMon('SPECIES_GYARADOS', 45, ['MOVE_ROCK_SMASH', 'MOVE_WATERFALL', 'MOVE_DIVE', 'MOVE_SURF']);
        goto('MAP_METEOR_FALLS_1F_1R', 27, 18);
        return 'HM kit (Rock Smash/Waterfall/Dive) + Gyarados — Meteor Falls';
      },
    },

    // ─── 🎲 MISC ──────────────────────────────────────────────────────────────
    {
      id: 'tests.misc.trade', category: 'tests', label: '🎲 NPC trade (Seedot)',
      description: 'Rustboro trade house + a Ralts to give. The camper wants a Ralts in exchange for a Seedot.',
      run: async () => { const a = await loadApi(); a.giveMon('SPECIES_RALTS', 5); goto('MAP_RUSTBORO_CITY_HOUSE1', 5, 7); return 'Seedot trade — give your Ralts to the camper'; },
    },
    {
      id: 'tests.misc.vendors', category: 'tests', label: '🎲 Special vendors', ui: 'grid',
      description: 'Glass Workshop (R113, soot exchange) or Pokémon Fan Club (Slateport).',
      args: [{
        name: 'which', kind: 'select', options: [
          { value: 'GLASS', label: 'Glass Workshop (R113)' },
          { value: 'FANCLUB', label: 'Fan Club (Slateport)' },
        ],
      }],
      run: async ({ which }) => {
        await loadApi();
        if (String(which) === 'FANCLUB') { goto('MAP_SLATEPORT_CITY_POKEMON_FAN_CLUB', 6, 10); return 'Fan Club (Slateport)'; }
        goto('MAP_ROUTE113_GLASS_WORKSHOP', 3, 8); return 'Glass Workshop (R113)';
      },
    },
    {
      id: 'tests.misc.fullparty', category: 'tests', label: '🎲 Full-party capture',
      description: 'Fills the party to 6 + Poké/Great/Ultra Balls + teleport to R102 grass. All caught Pokémon go to the PC.',
      run: async () => {
        const a = await loadApi();
        const need = 6 - a.partyCount();
        for (let i = 0; i < need; i++) a.giveMon('SPECIES_ZIGZAGOON', 3);
        a.addItem('ITEM_POKE_BALL', 20); a.addItem('ITEM_GREAT_BALL', 10); a.addItem('ITEM_ULTRA_BALL', 5);
        goto('MAP_ROUTE102', 18, 12);
        return `Full party (6) + Poké Balls — R102 grass (${need} Pokémon added)`;
      },
    },
    {
      id: 'tests.misc.ferry', category: 'tests', label: '🎲 Frontier: boat',
      description: 'Lilycove harbor + S.S. Ticket + post-game flags (Champion). Talk to the S.S. Tidal sailor.',
      run: async () => {
        const a = await loadApi();
        a.addItem('ITEM_SS_TICKET', 1);
        a.flagSet('FLAG_SYS_GAME_CLEAR'); a.flagSet('FLAG_IS_CHAMPION');
        a.flagClear('FLAG_HIDE_LILYCOVE_HARBOR_SSTIDAL');
        a.flagClear('FLAG_HIDE_LILYCOVE_HARBOR_FERRY_SAILOR');
        a.flagClear('FLAG_HIDE_LILYCOVE_HARBOR_FERRY_ATTENDANT');
        goto('MAP_LILYCOVE_CITY_HARBOR', 11, 14);
        return 'Frontier boat — Lilycove harbor (S.S. Ticket + post-game)';
      },
    },
    {
      id: 'tests.misc.frontier', category: 'tests', label: '🎲 Frontier: direct to island',
      description: 'Direct teleport to the Battle Frontier (west exterior), walkable tile.',
      run: async () => { await loadApi(); goto('MAP_BATTLE_FRONTIER_OUTSIDE_WEST', 42, 27); return 'Battle Frontier — west exterior'; },
    },
  ]);
}

// ─── SCRIPTS (byte-VM) ────────────────────────────────────────────────────────

function registerScripts(): void {
  const bv = (): NonNullable<GlobalProbe['__byteVm']> => requireFn(g().__byteVm, '__byteVm');

  /** Waits for a __devGotoMap warp to finish: fade off + CB2 overworld. */
  const waitOverworldSettled = (timeoutMs = 6000): Promise<boolean> =>
    new Promise((resolve) => {
      const t0 = Date.now();
      const iv = setInterval(() => {
        const r = rt();
        const cb2Name = (r?.gMain as { callback2?: { name?: string } | null } | undefined)?.callback2?.name ?? '';
        const settled = !!r && !(r.gPaletteFade as { active?: boolean }).active && cb2Name.includes('Overworld');
        if (settled || Date.now() - t0 > timeoutMs) { clearInterval(iv); resolve(settled); }
      }, 120);
    });

  /** Teleport in front of a real PC, facing NORTH (tap up = turn), then launch the PC script. */
  const tpFacePcAndLaunch = async (map: string, x: number, y: number, script: string, label: string): Promise<string> => {
    const b = bv();
    await (b.load as (() => Promise<unknown>) | undefined)?.();
    requireFn(g().__devGotoMap, '__devGotoMap')(map, x, y);
    if (!(await waitOverworldSettled())) return `${label}: warp timeout (fade/cb2)`;
    (g().scope as { press?: (k: string) => void } | undefined)?.press?.('up');
    await new Promise((res) => setTimeout(res, 450));
    requireFn(b.launchScript, '__byteVm.launchScript')(script as never);
    return `${label}: script ${script} started`;
  };

  registerCommands([
    {
      id: 'scripts.launch', category: 'scripts', label: '🚀 Launch a script',
      description: '__byteVm.launchScript(label) — ex. EventScript_PC',
      args: [{ name: 'label', kind: 'string', placeholder: 'EventScript_PC' }],
      run: async ({ label }) => {
        const b = bv();
        await (b.load as (() => Promise<unknown>) | undefined)?.();
        requireFn(b.launchScript, '__byteVm.launchScript')(String(label) as never);
        return `Script ${String(label)} launched`;
      },
    },
    {
      id: 'scripts.special', category: 'scripts', label: '✨ Call a special',
      description: '__byteVm.special(name) — decomp special by name',
      args: [{ name: 'name', kind: 'string', placeholder: 'HealPlayerParty' }],
      run: ({ name }) => {
        const r = requireFn(bv().special, '__byteVm.special')(String(name) as never);
        return r === undefined ? `Special ${String(name)} called` : r;
      },
    },
    // ─── PC (user 2026-07-17): teleport in front of a REAL PC + real interaction.
    //     NEVER launch a PC script away from a PC: DoPCTurnOnEffect writes
    //     the metatile of the tile in front of the player WITHOUT a guard (1:1 field_specials
    //     .c:1046) → remotely, that would place an impassable phantom PC tile. ────
    {
      id: 'scripts.pcHome', category: 'scripts', label: '🛏 Home PC (teleport + script)',
      description: 'Teleport to the Littleroot bedroom (based on gender) in front of the PC + PC script (4-option menu)',
      run: async () => {
        const female = ((globalThis as { gSaveBlock2Ptr?: { playerGender?: number } }).gSaveBlock2Ptr?.playerGender ?? 0) === 1;
        return female
          ? tpFacePcAndLaunch('MAP_LITTLEROOT_TOWN_MAYS_HOUSE_2F', 8, 2, 'LittlerootTown_MaysHouse_2F_EventScript_PC', 'Home PC (May)')
          : tpFacePcAndLaunch('MAP_LITTLEROOT_TOWN_BRENDANS_HOUSE_2F', 0, 2, 'LittlerootTown_BrendansHouse_2F_EventScript_PC', 'Home PC');
      },
    },
    {
      id: 'scripts.pcCenter', category: 'scripts', label: '🏥 Pokémon Center PC (teleport + script)',
      description: 'Teleport to the Oldale Pokémon Center PC (metatile MB_PC at 10,1) + EventScript_PC',
      run: () => tpFacePcAndLaunch('MAP_OLDALE_TOWN_POKEMON_CENTER_1F', 10, 2, 'EventScript_PC', 'Pokémon Center PC'),
    },
    {
      id: 'scripts.setVar', category: 'scripts', label: '🔧 setVar',
      description: '__byteVm.setVar(VAR_…, value)',
      args: [
        { name: 'var', kind: 'string', placeholder: 'VAR_0x8004' },
        { name: 'val', kind: 'number', placeholder: '0' },
      ],
      run: ({ var: v, val }) => {
        requireFn(bv().setVar, '__byteVm.setVar')(String(v) as never, Number(val) as never);
        return `${String(v)} = ${Number(val)}`;
      },
    },
    {
      id: 'scripts.easyChat', category: 'scripts', label: '💬 Easy Chat (demo)', ui: 'grid',
      description: 'Opens each Easy Chat screen type with dummy words',
      args: [{
        name: 'type', kind: 'select',
        options: EASY_CHAT_TYPES.map((e) => ({ value: e.t, label: e.label })),
      }],
      run: ({ type }) => {
        const b = bv();
        const open = (b.openEasyChatDemo ?? b.openEasyChat) as ((t: number) => unknown) | undefined;
        requireFn(open, '__byteVm.openEasyChatDemo')(Number(type));
        return `easy chat type ${Number(type)}`;
      },
    },
    // ⚠️ byte-VM launch* requires the script image to be loaded (cmdIdOf/
    // getScriptOffset) → `await load()` first, as in scripts.launch — otherwise:
    // “Error: cmdId not found for ScrCmd_yesnobox” (user bug report 2026-07-10).
    {
      id: 'scripts.multichoice', category: 'scripts', label: '☰ Multichoice (demo)',
      description: '__byteVm.launchMultichoice(id) — real multichoice menu (4 = MULTI_CONTEST_TYPE, 6 choices)',
      args: [{ name: 'id', kind: 'number', default: 4, placeholder: '4 = MULTI_CONTEST_TYPE' }],
      run: async ({ id }) => {
        const b = bv();
        await (b.load as (() => Promise<unknown>) | undefined)?.();
        return requireFn(b.launchMultichoice, '__byteVm.launchMultichoice')(Number(id) as never);
      },
    },
    {
      id: 'scripts.yesno', category: 'scripts', label: '❓ Yes/No (demo)',
      description: '__byteVm.launchYesNo() — test YES/NO box',
      run: async () => {
        const b = bv();
        await (b.load as (() => Promise<unknown>) | undefined)?.();
        return requireFn(b.launchYesNo, '__byteVm.launchYesNo')();
      },
    },
    {
      id: 'scripts.pokemart', category: 'scripts', label: '🛒 Poké Mart (demo)',
      description: '__byteVm.launchPokemart() — test shop (Oldale mart)',
      run: async () => {
        const b = bv();
        await (b.load as (() => Promise<unknown>) | undefined)?.();
        return requireFn(b.launchPokemart, '__byteVm.launchPokemart')();
      },
    },
    {
      id: 'scripts.diag', category: 'scripts', label: '🩺 byte-VM diagnostics',
      description: '__byteVm.diag() — script engine state',
      run: () => requireFn(bv().diag, '__byteVm.diag')(),
    },
  ]);

  // Log of displayed text (studio v1) — view with toggle.
  registerView({
    id: 'scripts.txtlog', category: 'scripts', label: '📜 Text log', collapsed: true,
    description: 'Logs all displayed text (session)',
    mount: (el) => {
      el.innerHTML = `<label class="dv2-check"><input type="checkbox" id="dv2-txtlog-en"> enable</label>
        <div id="dv2-txtlog" style="display:none;max-height:180px;overflow-y:auto;font-size:10px;
        background:#0a0e14;padding:4px;white-space:pre-wrap;border-radius:4px;margin-top:4px"></div>`;
      el.querySelector('#dv2-txtlog-en')?.addEventListener('change', (e) => {
        const on = (e.target as HTMLInputElement).checked;
        g().__uiTextLogEnabled = on;
        const box = el.querySelector('#dv2-txtlog') as HTMLElement;
        box.style.display = on ? 'block' : 'none';
      });
    },
    update: (el) => {
      const box = el.querySelector('#dv2-txtlog') as HTMLElement | null;
      if (!box || box.style.display === 'none') return;
      const log = g().__uiTextLog ?? [];
      const atBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 8;
      box.textContent = log.map((l) => `[${l.at.toFixed(1)}s] ${l.t.replace(/\n/g, ' · ')}`).join('\n');
      if (atBottom) box.scrollTop = box.scrollHeight;
    },
  });
}

// ─── GFX (live views + dev.gfx probes) ─────────────────────────────────────────

let _showObj = true;
let _showBg = true;
let _visibleOnly = true;
let _selectedSpriteId: number | null = null;

const OAM_SIZES: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[1, 1], [2, 2], [4, 4], [8, 8]], // square
  [[2, 1], [4, 1], [4, 2], [8, 4]], // wide
  [[1, 2], [1, 4], [2, 4], [4, 8]], // tall
];

function paletteGrid(
  label: string,
  get: (bank: number, idx: number) => readonly [number, number, number, number],
): string {
  let cells = '';
  for (let bank = 0; bank < 16; bank++) {
    for (let idx = 0; idx < 16; idx++) {
      const [r, gc, b] = get(bank, idx);
      const rgb15 = rgb15FromRgba(r, gc, b);
      const title = `${label} bank ${bank} idx ${idx} — #${hex(rgb15, 4)} rgb(${r},${gc},${b})`;
      cells += `<div class="dv2-palcell" style="background:rgb(${r},${gc},${b})" title="${title}"></div>`;
    }
  }
  return `<div class="dv2-kv">${label} <span class="dv2-dim">(16 banks × 16)</span></div>`
    + `<div class="dv2-palgrid">${cells}</div>`;
}

function spriteHighlightEl(): HTMLElement {
  let hl = document.getElementById('dv2-hl');
  if (!hl) {
    hl = document.createElement('div');
    hl.id = 'dv2-hl';
    document.body.appendChild(hl);
  }
  return hl;
}

function updateSpriteHighlight(): void {
  const hl = spriteHighlightEl();
  const r = rt();
  const s = _selectedSpriteId != null ? r?.gSprites[_selectedSpriteId] : undefined;
  const canvas = document.querySelector('#game canvas') as HTMLCanvasElement | null;
  if (!r || !s || !canvas) { hl.style.display = 'none'; return; }
  const oam = r.gba.oam[s.oamIndex];
  if (!oam) { hl.style.display = 'none'; return; }
  const [tw, th] = OAM_SIZES[oam.shape]?.[oam.size] ?? [1, 1];
  const rect = canvas.getBoundingClientRect();
  const sx = rect.width / 240, sy = rect.height / 160; // internal GBA resolution
  hl.style.display = 'block';
  hl.style.left = `${rect.left + oam.x * sx}px`;
  hl.style.top = `${rect.top + oam.y * sy}px`;
  hl.style.width = `${tw * 8 * sx}px`;
  hl.style.height = `${th * 8 * sy}px`;
}

function registerGfx(): void {
  registerView({
    id: 'gfx.palettes', category: 'gfx', label: '🎨 Palettes (actual rendering)', collapsed: true,
    mount: (el) => {
      el.innerHTML = `<div style="display:flex;gap:10px;margin-bottom:4px">
        <label class="dv2-check"><input type="checkbox" id="dv2-pal-obj" checked> OBJ</label>
        <label class="dv2-check"><input type="checkbox" id="dv2-pal-bg" checked> BG</label>
      </div><div id="dv2-pal-grids"></div>`;
      el.querySelector('#dv2-pal-obj')?.addEventListener('change', (e) => {
        _showObj = (e.target as HTMLInputElement).checked;
      });
      el.querySelector('#dv2-pal-bg')?.addEventListener('change', (e) => {
        _showBg = (e.target as HTMLInputElement).checked;
      });
    },
    update: (el) => {
      const host = el.querySelector('#dv2-pal-grids') as HTMLElement | null;
      if (!host) return;
      const r = rt();
      if (!r) { host.innerHTML = '<div class="dv2-dim">runtime unavailable</div>'; return; }
      const pal = r.gba.palette;
      let html = '';
      if (_showObj) html += paletteGrid('OBJ', (bank, idx) => pal.getObjRgba(bank, idx, 0));
      if (_showBg) html += paletteGrid('BG', (bank, idx) => pal.getBgRgba(bank, idx, 0));
      host.innerHTML = html || '<div class="dv2-dim">(nothing selected)</div>';
    },
  });

  registerView({
    id: 'gfx.sprites', category: 'gfx', label: '🧩 Sprites / OAM', collapsed: true,
    description: 'Active sprite table — click to highlight on the canvas',
    mount: (el) => {
      el.innerHTML = `<label class="dv2-check" style="margin-bottom:4px">
        <input type="checkbox" id="dv2-spr-vis" checked> visible only</label>
        <div id="dv2-spr-tbl"></div>`;
      el.querySelector('#dv2-spr-vis')?.addEventListener('change', (e) => {
        _visibleOnly = (e.target as HTMLInputElement).checked;
      });
      // Delegation: survives innerHTML re-renders.
      el.addEventListener('click', (e) => {
        const row = (e.target as HTMLElement).closest('[data-sid]') as HTMLElement | null;
        if (!row) return;
        const id = parseInt(row.dataset.sid ?? '', 10);
        _selectedSpriteId = (_selectedSpriteId === id) ? null : id;
      });
    },
    update: (el) => {
      const host = el.querySelector('#dv2-spr-tbl') as HTMLElement | null;
      if (!host) return;
      const r = rt();
      if (!r) { host.innerHTML = '<div class="dv2-dim">runtime unavailable</div>'; return; }
      const rows: string[] = [];
      const ids: number[] = [];
      for (let i = 0; i < MAX_SPRITES; i++) if (r.gSprites[i] !== undefined) ids.push(i);
      let shown = 0;
      for (const id of ids) {
        const s = r.gSprites[id];
        if (!s) continue;
        const oam = r.gba.oam[s.oamIndex];
        const renderedVisible = !!oam && oam.visible && !s.invisible && s.inUse;
        if (_visibleOnly && !renderedVisible) continue;
        shown++;
        const x = oam ? oam.x : Math.round(s.x + s.x2);
        const y = oam ? oam.y : Math.round(s.y + s.y2);
        const cb = (s.callback && s.callback.name) ? s.callback.name : '—';
        const sel = id === _selectedSpriteId ? ' dv2-sel' : '';
        const mute = renderedVisible ? '' : ' dv2-mute';
        rows.push(
          `<tr class="dv2-row${sel}${mute}" data-sid="${id}">`
          + `<td>${id}</td><td>${x},${y}</td><td>${oam ? oam.tileId : 0}</td><td>${oam ? oam.paletteBank : 0}</td>`
          + `<td>${oam ? oam.priority : 0}${oam?.objMode ? '/' + oam.objMode : ''}${oam?.affineMode ? 'A' + oam.affineMode : ''}</td>`
          + `<td>${s.animNum}</td><td style="max-width:84px;overflow:hidden;text-overflow:ellipsis" title="${esc(cb)}">${esc(cb)}</td></tr>`,
        );
      }
      host.innerHTML = `<div class="dv2-dim">${shown} shown / ${ids.length} total</div>`
        + '<table class="dv2-tbl"><thead><tr>'
        + '<th>id</th><th>x,y</th><th>tile</th><th>pal</th><th>pr/m</th><th>anim</th><th>cb</th>'
        + '</tr></thead><tbody>' + rows.join('') + '</tbody></table>';
      updateSpriteHighlight();
    },
  });

  registerView({
    id: 'gfx.bg', category: 'gfx', label: '🗺 BG / Blend / Window', collapsed: true,
    mount: () => { /* update-only */ },
    update: (el) => {
      const r = rt();
      if (!r) { el.innerHTML = '<div class="dv2-dim">runtime unavailable</div>'; return; }
      const rows: string[] = [];
      for (let i = 0; i < 4; i++) {
        try {
          const c = r.gba.bg(i as 0 | 1 | 2 | 3).config as unknown as Record<string, unknown>;
          const num = (k: string): string => (typeof c[k] === 'number' ? String(c[k]) : '—');
          rows.push(
            `<tr><td>BG${i} ${c.visible ? '●' : '○'}</td><td>pr ${num('priority')}</td>`
            + `<td>char ${num('charBaseIndex')}</td><td>map ${num('mapBaseIndex')}</td>`
            + `<td>sz ${num('screenSize')}</td><td>${c.paletteMode ? '8bpp' : '4bpp'}</td></tr>`,
          );
        } catch { /* defensive */ }
      }
      let blendHtml = '';
      try {
        const bl = (r.gba as unknown as { blend?: Record<string, number> }).blend;
        if (bl) {
          const modeName = ['off', 'alpha', 'lighten', 'darken'][bl.mode ?? 0] ?? '?';
          blendHtml = `<div class="dv2-kv"><b>Blend</b> mode=<b>${modeName}</b> `
            + `t1=${hex(bl.target1 ?? 0)} t2=${hex(bl.target2 ?? 0)} `
            + `α1=${bl.alpha1 ?? 0} α2=${bl.alpha2 ?? 0} bright=${bl.brightness ?? 0}</div>`;
        }
      } catch { /* defensive */ }
      let winHtml = '';
      try {
        const w = (r.gba as unknown as { windows?: { win0?: { enabled?: boolean }; win1?: { enabled?: boolean }; obj?: { enabled?: boolean } } }).windows;
        if (w) {
          winHtml = `<div class="dv2-kv"><b>Win</b> w0=${w.win0?.enabled ? 'on' : 'off'} `
            + `w1=${w.win1?.enabled ? 'on' : 'off'} obj=${w.obj?.enabled ? 'on' : 'off'}</div>`;
        }
      } catch { /* defensive */ }
      el.innerHTML = '<table class="dv2-tbl">' + rows.join('') + '</table>' + blendHtml + winHtml;
    },
  });

  registerCommands([
    {
      id: 'gfx.film', category: 'gfx', label: '🎬 Film (frame mosaic)',
      description: 'dev.gfx.film — captures 1 frame / every rAF, N frames in overlay',
      args: [
        { name: 'frames', kind: 'number', default: 12 },
        { name: 'every', kind: 'number', default: 2 },
      ],
      run: ({ frames, every }) =>
        (dvGfx().film as ((o: object) => unknown) | undefined)?.({ frames: Number(frames), every: Number(every) })
        ?? 'dev.gfx.film unavailable',
    },
    {
      id: 'gfx.filmClear', category: 'gfx', label: '🎬✕ Clear film',
      run: () => { (dvGfx().filmClear as (() => unknown) | undefined)?.(); },
    },
    {
      id: 'gfx.tile', category: 'gfx', label: '🔍 Tile VRAM (ASCII)',
      description: 'dev.gfx.tile(cb, id) — one tile in ASCII indices + stats',
      args: [
        { name: 'cb', kind: 'number', placeholder: 'charBase (0-3)', default: 0 },
        { name: 'id', kind: 'number', placeholder: 'tile id' },
      ],
      run: ({ cb, id }) => (dvGfx().tile as ((c: number, i: number) => unknown) | undefined)?.(Number(cb), Number(id))
        ?? 'dev.gfx.tile unavailable',
    },
    {
      id: 'gfx.palBank', category: 'gfx', label: '🎨 Dump palette bank',
      description: 'dev.gfx.palBank(kind, bank) — 16 RGB15 hex colors',
      args: [
        {
          name: 'kind', kind: 'select', default: 'obj',
          options: [{ value: 'obj', label: 'OBJ' }, { value: 'bg', label: 'BG' }],
        },
        { name: 'bank', kind: 'number', default: 0 },
      ],
      run: ({ kind, bank }) => (dvGfx().palBank as ((k: string, b: number) => unknown) | undefined)?.(String(kind), Number(bank))
        ?? 'dev.gfx.palBank unavailable',
    },
    {
      id: 'gfx.lum', category: 'gfx', label: '💡 Canvas brightness',
      description: 'dev.gfx.lum() — average brightness (0 = black, fade diagnostics)',
      run: () => (dvGfx().lum as (() => unknown) | undefined)?.() ?? 'dev.gfx.lum unavailable',
    },
    {
      id: 'gfx.findColor', category: 'gfx', label: '🎯 Find a color',
      description: 'dev.gfx.findColor(\'#RRGGBB\', tol) — where the color appears on the canvas',
      args: [
        { name: 'rgb', kind: 'string', placeholder: '#FF00FF' },
        { name: 'tol', kind: 'number', default: 8 },
      ],
      run: ({ rgb, tol }) => (dvGfx().findColor as ((c: string, t: number) => unknown) | undefined)?.(String(rgb), Number(tol))
        ?? 'dev.gfx.findColor unavailable',
    },
    {
      id: 'gfx.oam', category: 'gfx', label: '🧩 Dump OAM (console)',
      description: 'dev.gfx.oam() — compact sprite dump in the console',
      run: () => (dvGfx().oam as (() => unknown) | undefined)?.() ?? 'dev.gfx.oam unavailable',
    },
  ]);
}

// ─── AUDIO (absorbed from harness/util/audio-devtool.ts) ────────────────────────────

const _seLog: Array<{ id: number; n: number }> = [];

function wireSeMonitor(): void {
  // REVERSIBLE wrap and passthrough for __PlaySE: logs, then calls the original.
  const gg = g();
  const cur = gg.__PlaySE;
  if (cur && !cur.__dv2Wrapped) {
    const orig = cur;
    const wrapped = ((id: number) => {
      const last = _seLog[_seLog.length - 1];
      if (last && last.id === id) last.n++;
      else { _seLog.push({ id, n: 1 }); if (_seLog.length > 12) _seLog.shift(); }
      return orig(id);
    }) as NonNullable<GlobalProbe['__PlaySE']>;
    wrapped.__dv2Wrapped = true;
    gg.__PlaySE = wrapped;
  }
}

interface SongEntry { id: number; name: string }

function buildSongLists(): { bgm: SongEntry[]; se: SongEntry[] } {
  const bgm: SongEntry[] = [];
  const se: SongEntry[] = [];
  for (const idStr in SONG_ID_TO_NAME) {
    const id = Number(idStr);
    const name = SONG_ID_TO_NAME[id];
    if (!name) continue;
    if (name.startsWith('mus_')) bgm.push({ id, name });
    else if (name.startsWith('se_')) se.push({ id, name });
  }
  bgm.sort((a, b) => a.name.localeCompare(b.name));
  se.sort((a, b) => a.name.localeCompare(b.name));
  return { bgm, se };
}

function songPicker(
  el: HTMLElement, entries: SongEntry[], accent: string,
  buttons: Array<{ label: string; title?: string; onClick: (id: number, refresh: () => void) => void }>,
): void {
  const search = document.createElement('input');
  search.placeholder = `🔍 filter ${entries.length}…`;
  search.style.cssText = 'width:100%;box-sizing:border-box;margin-bottom:3px';
  const sel = document.createElement('select');
  sel.style.cssText = 'width:100%;box-sizing:border-box';
  sel.size = 1;
  const refill = (): void => {
    const q = search.value.trim().toLowerCase();
    sel.innerHTML = '';
    for (const e of entries) {
      if (q && !e.name.toLowerCase().includes(q) && !String(e.id).includes(q)) continue;
      const o = document.createElement('option');
      o.value = String(e.id);
      o.textContent = `${e.id}: ${e.name}`;
      sel.appendChild(o);
    }
    if (!sel.options.length) {
      const o = document.createElement('option');
      o.textContent = '(no matches)';
      o.disabled = true;
      sel.appendChild(o);
    }
  };
  refill();
  search.addEventListener('input', refill);
  const btnRow = document.createElement('div');
  btnRow.style.cssText = 'display:flex;gap:4px;margin-top:4px';
  const refreshAll = (): void => { /* re-render hook for labels (play/pause) */ };
  for (const b of buttons) {
    const btn = document.createElement('button');
    btn.textContent = b.label;
    if (b.title) btn.title = b.title;
    btn.style.cssText = `flex:1;color:${accent}`;
    btn.addEventListener('click', () => {
      const id = Number(sel.value);
      if (Number.isFinite(id)) b.onClick(id, refreshAll);
    });
    btnRow.appendChild(btn);
  }
  el.appendChild(search);
  el.appendChild(sel);
  el.appendChild(btnRow);
}

function registerAudio(): void {
  registerView({
    id: 'audio.now', category: 'audio', label: '🔊 Now playing (observe-only)',
    mount: () => { wireSeMonitor(); },
    update: (el) => {
      wireSeMonitor(); // __PlaySE may be installed (again) after boot
      let bgm = '—';
      // Native status: status + songHeader from the BGM player (gMPlayInfo_BGM from the
      // m4a engine) — the getCurrentSongId shim (legacy song id) was removed.
      try {
        const st = gMPlayInfo_BGM.status >>> 0;
        bgm = (st & 0xffff) === 0 ? '(none)' : `0x${st.toString(16)} sh=0x${(gMPlayInfo_BGM.songHeader >>> 0).toString(16)}`;
      } catch { /* defensive */ }
      let se = '', cry = '';
      try {
        const dg = g().__decompGlobals;
        if (dg?.IsSEPlaying) se = dg.IsSEPlaying() ? 'yes' : 'no';
        if (dg?.IsCryPlaying) cry = dg.IsCryPlaying() ? 'yes' : 'no';
      } catch { /* defensive */ }
      const log = _seLog.length
        ? _seLog.map((e) => `${e.id}${e.n > 1 ? '×' + e.n : ''}`).join(' ')
        : '(none captured)';
      el.innerHTML =
        `<div class="dv2-kv">BGM=<b>${bgm}</b>${se ? ' · SE=' + se : ''}${cry ? ' · cri=' + cry : ''}</div>`
        + `<div class="dv2-kv dv2-dim">Recent SE: ${esc(log)}</div>`;
    },
  });

  registerView({
    id: 'audio.volume', category: 'audio', label: '🔉 Master volume',
    mount: (el) => {
      const initial = Math.max(0, Math.min(1, parseFloat(localStorage.getItem('audioDevtoolVolume') ?? '1') || 1));
      el.innerHTML = `<div style="display:flex;align-items:center;gap:8px">
        <input type="range" id="dv2-vol" min="0" max="100" value="${Math.round(initial * 100)}" style="flex:1"/>
        <span id="dv2-vol-val" style="min-width:34px;text-align:right">${Math.round(initial * 100)}%</span></div>`;
      const slider = el.querySelector('#dv2-vol') as HTMLInputElement;
      const val = el.querySelector('#dv2-vol-val') as HTMLElement;
      slider.addEventListener('input', () => {
        const v = Number(slider.value) / 100;
        setMasterVolume(v);
        val.textContent = `${slider.value}%`;
        localStorage.setItem('audioDevtoolVolume', String(v));
        // Sync topbar (same mechanism as the old audio-devtool).
        window.dispatchEvent(new CustomEvent('audio-volume-changed', { detail: { volume: v } }));
      });
      window.addEventListener('audio-volume-changed', (e) => {
        const v = (e as CustomEvent<{ volume: number }>).detail.volume;
        if (Math.abs(Number(slider.value) / 100 - v) < 0.005) return;
        slider.value = String(Math.round(v * 100));
        val.textContent = `${slider.value}%`;
      });
    },
  });

  const lists = buildSongLists();

  registerView({
    id: 'audio.bgm', category: 'audio', label: `🎵 BGM (${lists.bgm.length})`,
    description: 'Play music — Play/Pause, forced loop, Stop',
    mount: (el) => {
      let playState: 'stopped' | 'playing' | 'paused' = 'stopped';
      let activeId: number | null = null;
      songPicker(el, lists.bgm, '#a7f3d0', [
        {
          label: '▶⏸', title: 'Play / Pause / Resume',
          onClick: (id) => {
            const same = activeId === id;
            if (playState === 'playing' && same) { m4aMPlayStop(gMPlayInfo_BGM); playState = 'paused'; }
            else if (playState === 'paused' && same) { m4aMPlayContinue(gMPlayInfo_BGM); playState = 'playing'; }
            else { m4aMPlayAllStop(); m4aSongNumStart(id); activeId = id; playState = 'playing'; }
          },
        },
        {
          label: '🔁', title: 'Play with forced loop (ignores MIDI markers)',
          onClick: (id) => { m4aMPlayAllStop(); m4aSongNumStart(id, true); activeId = id; playState = 'playing'; },
        },
        {
          label: '⏹', title: 'Stop all',
          onClick: () => { m4aMPlayAllStop(); playState = 'stopped'; activeId = null; },
        },
      ]);
    },
  });

  registerView({
    id: 'audio.se', category: 'audio', label: `🔔 SE (${lists.se.length})`,
    description: 'Play a sound effect (one-shot)',
    mount: (el) => {
      songPicker(el, lists.se, '#fbbf24', [
        { label: '▶ Play SE', onClick: (id) => PlaySE(id) },
      ]);
    },
  });

  registerCommands([
    {
      id: 'audio.play', category: 'audio', label: '▶ Play BGM (id)', hidden: true,
      description: 'm4aSongNumStart(id, loop?) — console',
      args: [
        { name: 'id', kind: 'number' },
        { name: 'loop', kind: 'boolean', default: false, optional: true },
      ],
      run: ({ id, loop }) => { m4aMPlayAllStop(); m4aSongNumStart(Number(id), loop === true); return `BGM ${Number(id)}`; },
    },
    {
      id: 'audio.se', category: 'audio', label: '🔔 Play SE (id)', hidden: true,
      args: [{ name: 'id', kind: 'number' }],
      run: ({ id }) => { PlaySE(Number(id)); return `SE ${Number(id)}`; },
    },
    {
      id: 'audio.stop', category: 'audio', label: '⏹ Stop all',
      description: 'm4aMPlayAllStop() — stops BGM + SE',
      run: () => { m4aMPlayAllStop(); return 'Audio stopped'; },
    },
  ]);
}

// ─── SAVE ─────────────────────────────────────────────────────────────────────

const FLASH_KEY = 'em_flash_v3'; // cf. src/save.ts

function registerSave(): void {
  registerView({
    id: 'save.state', category: 'save', label: '💾 Flash save state',
    mount: () => { /* update-only */ },
    update: (el) => {
      let raw: string | null = null;
      try { raw = localStorage.getItem(FLASH_KEY); } catch { /* defensive */ }
      if (!raw) { el.innerHTML = `<div class="dv2-kv">localStorage <b>${FLASH_KEY}</b>: <b>empty</b> (no save)</div>`; return; }
      el.innerHTML = `<div class="dv2-kv">localStorage <b>${FLASH_KEY}</b>: <b>${raw.length.toLocaleString('fr-FR')}</b> chars</div>`;
    },
  });

  registerCommands([
    {
      id: 'save.export', category: 'save', label: '⬇ Export save (.json)',
      description: `Downloads the contents of localStorage ${FLASH_KEY}`,
      run: () => {
        const raw = localStorage.getItem(FLASH_KEY);
        if (!raw) throw new Error('No save to export');
        const blob = new Blob([raw], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${FLASH_KEY}-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
        return `Exported (${raw.length.toLocaleString('fr-FR')} chars)`;
      },
    },
    {
      id: 'save.import', category: 'save', label: '⬆ Import save (.json)', danger: true,
      description: `Replaces localStorage ${FLASH_KEY} with an exported file, then reloads`,
      run: () => new Promise<string>((resolve, reject) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,.txt';
        input.onchange = () => {
          const f = input.files?.[0];
          if (!f) { reject(new Error('No file selected')); return; }
          f.text().then((txt) => {
            JSON.parse(txt); // validates that it is JSON (otherwise throws)
            localStorage.setItem(FLASH_KEY, txt);
            resolve(`Imported (${txt.length.toLocaleString('fr-FR')} chars) — reloading…`);
            setTimeout(() => window.location.reload(), 600);
          }).catch(reject);
        };
        input.click();
      }),
    },
    {
      id: 'save.clear', category: 'save', label: '🗑 Clear save', danger: true,
      description: `Deletes localStorage ${FLASH_KEY} (the current game is not affected until reload)`,
      run: () => { localStorage.removeItem(FLASH_KEY); return 'Save cleared — reload to start over'; },
    },
  ]);
}

// ─── SYS ──────────────────────────────────────────────────────────────────────

function registerSys(): void {
  registerView({
    id: 'sys.rng', category: 'sys', label: '🎲 RNG',
    mount: () => { /* update-only */ },
    update: (el) => {
      const rng = g().rng;
      if (!rng?.value) { el.innerHTML = '<div class="dv2-dim">window.rng unavailable</div>'; return; }
      el.innerHTML = `<div class="dv2-kv">gRngValue=<b>0x${hex(rng.value() >>> 0, 8)}</b>`
        + `${rng.value2 ? ` · gRng2Value=<b>0x${hex(rng.value2() >>> 0, 8)}</b>` : ''}`
        + `${rng.count ? ` · calls=<b>${rng.count()}</b>` : ''}</div>`;
    },
  });

  const dv = (): Record<string, unknown> => (g().dev ?? {});

  registerCommands([
    {
      id: 'sys.seed', category: 'sys', label: '🎲 SeedRng',
      description: 'window.rng.SeedRng(seed) — reseed the main RNG',
      args: [{ name: 'seed', kind: 'number', placeholder: '0' }],
      run: ({ seed }) => {
        requireFn(g().rng?.SeedRng, 'window.rng.SeedRng')(Number(seed));
        return `SeedRng(${Number(seed)})`;
      },
    },
    {
      id: 'sys.seek', category: 'sys', label: '⏩ Seek N frames',
      description: 'Pause + advance N frames in a burst (dev.step)',
      args: [{ name: 'n', kind: 'number', default: 60 }],
      run: ({ n }) => {
        const r = rt();
        if (!r) throw new Error('runtime unavailable');
        r.paused = true;
        r.stepBudget += Number(n);
        return `burst ${Number(n)} frames`;
      },
    },
    {
      id: 'sys.savestate', category: 'sys', label: '📸 Savestate',
      description: 'dev.savestate(name) — runtime snapshot in memory',
      args: [{ name: 'name', kind: 'string', default: 'dv2', optional: true }],
      run: ({ name }) => {
        const fn = dv().savestate as ((n?: string) => unknown) | undefined;
        return requireFn(fn, 'dev.savestate')(String(name ?? 'dv2'));
      },
    },
    {
      id: 'sys.loadstate', category: 'sys', label: '⏪ Loadstate',
      description: 'dev.loadstate(name) — restores a snapshot',
      args: [{ name: 'name', kind: 'string', default: 'dv2', optional: true }],
      run: ({ name }) => {
        const fn = dv().loadstate as ((n?: string) => unknown) | undefined;
        return requireFn(fn, 'dev.loadstate')(String(name ?? 'dv2'));
      },
    },
    {
      id: 'sys.tasks', category: 'sys', label: '🧵 Dump tasks (console)',
      description: 'dev.tasks() — list of active gTasks',
      run: () => {
        const fn = dv().tasks as (() => unknown) | undefined;
        return requireFn(fn, 'dev.tasks')();
      },
    },
    {
      id: 'sys.info', category: 'sys', label: 'ℹ Info runtime (console)',
      description: 'dev.info() — general runtime state',
      run: () => {
        const fn = dv().info as (() => unknown) | undefined;
        return requireFn(fn, 'dev.info')();
      },
    },
  ]);
}

// ─── Single entry point ────────────────────────────────────────────────────────────

let _registered = false;

export function registerAllDevtools(): void {
  if (_registered) return;
  _registered = true;
  registerGame();
  registerPlayer();
  registerBattle();
  registerScene();
  registerTests();
  registerScripts();
  registerGfx();
  registerAudio();
  registerNativeAudioDevtools();
  registerSave();
  registerSys();
  // Takes over the boot responsibilities of panel v1 / audio-devtool:
  resumeAutobootIfPending();
  const vol = Math.max(0, Math.min(1, parseFloat(localStorage.getItem('audioDevtoolVolume') ?? '1') || 1));
  setMasterVolume(vol);
}
