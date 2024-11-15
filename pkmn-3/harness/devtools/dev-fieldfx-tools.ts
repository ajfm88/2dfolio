/**
 * dev-fieldfx-tools.ts — overworld / field effects devtools ("game commands").
 *
 * Side-effect import from `main.ts` → exposes everything on `window.dev.fx.*`.
 * Coexists with `dev.audit` / `dev.breakpoint` / `dev.bridge` without touching them.
 *
 * WHY a bundled module (and not a console import()): this module is in the
 * Vite bundle, so it touches the SAME live instances the game runs
 * (`gFieldEffectArguments`, `gObjectEvents`, the runtime…). A dynamic `import()`
 * from the F12 console would give a FRESH Vite instance (empty pools) → a trap we paid for.
 *
 * OBSOLESCENCE RESISTANCE: we import the exports by their TYPED NAME. If a
 * decomp function is renamed/moved, `npx tsc --noEmit` (run at every commit)
 * breaks and points at the line. `dev.fx.selftest()` also checks that everything resolves at
 * runtime. The FLDEFF table is derived AUTOMATICALLY from the constants (no hardcoding).
 *
 * OUTSIDE THE 1:1 MIRROR — pure dev tooling, like all of `src/engine/devtools/`. Never push.
 *
 * Console usage (F12):
 *     dev.fx.help()                       — lists the commands
 *     dev.fx.player()                     — the player's object event (localId/map/pos/behavior)
 *     dev.fx.tp('MAP_ROUTE111', 14, 70)   — fast-travel (alias __devGotoMap)
 *     dev.fx.fldeffs()                    — table { name: id } of all FLDEFF_*
 *     dev.fx.start('FLDEFF_RIPPLE', [x, y, 0, 1])  — set args + generic FieldEffectStart
 *     dev.fx.onPlayer('FLDEFF_SAND_PILE') — spawns an object-event-owned effect ON the player
 *     dev.fx.sandPile()                   — shortcut: inSandPile=true + spawn sand pile
 *     dev.fx.list()                       — active effect sprites (oam x/y/tile/shape/vis)
 *     dev.fx.behaviorAt(x, y)             — metatile behavior at (x,y) in map coords
 *     dev.fx.selftest()                   — health of the tool (live refs resolved?)
 */

import { FieldEffectStart, gFieldEffectArguments } from '../../src/field_effect';
import { gObjectEvents, type ObjectEvent, GetObjectEventIdByLocalIdAndMap } from '../../src/event_object_movement';
import { gPlayerAvatar } from '../../src/field_player_avatar';
import { MapGridGetMetatileIdAt } from '../../src/fieldmap';
import { SetSurfBlob_BobState } from '../../src/field_effect_helpers';
import { StartRevealDisguise } from '../../src/field_effect_helpers';
import * as FE from '../../include/constants/field_effects';
// ── Weather (game/field_weather + field_weather_effect) — real live instances (bundled).
//       Importing field_weather_effect triggers _registerWeatherFuncs(ASH) on the real table.
import {
  gWeatherPtr, StartWeather, FadeScreen, ApplyWeatherColorMapIfIdle, preloadWeatherFogPalette,
} from '../../src/field_weather';
import { ResumePausedWeather, SetWeather, preloadWeatherAshSprites, preloadWeatherFogHorizontalSprites, preloadWeatherCloudSprites } from '../../src/field_weather_effect';
import { gSaveBlock1Ptr } from '../../src/engine/save/save-block-state';
import { GetSpritePaletteTagByPaletteNum, FreeSpritePaletteByTag } from '../../src/sprite';
import { MAX_SPRITES } from '../runtime/decomp-runtime';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Live runtime (set by the overworld scene). */
function rt(): any {
  const w = window as any;
  return w.dev?._rt ?? (globalThis as any).__rt ?? null;
}

// ── FLDEFF table auto-derived from the constants (name → id and id → name) ─────────────
const FLDEFF_BY_NAME: Record<string, number> = {};
const FLDEFF_BY_ID: Record<number, string> = {};
for (const [k, v] of Object.entries(FE)) {
  if (typeof v === 'number' && k.startsWith('FLDEFF_') && !k.startsWith('FLDEFF_PAL')) {
    FLDEFF_BY_NAME[k] = v;
    if (FLDEFF_BY_ID[v] === undefined) FLDEFF_BY_ID[v] = k;
  }
}

function resolveFldeff(idOrName: number | string): number {
  if (typeof idOrName === 'number') return idOrName;
  const key = idOrName.startsWith('FLDEFF_') ? idOrName : 'FLDEFF_' + idOrName.toUpperCase();
  const id = FLDEFF_BY_NAME[key];
  if (id === undefined) throw new Error(`[dev.fx] unknown FLDEFF: "${idOrName}" (try dev.fx.fldeffs())`);
  return id;
}

function playerObjEvent(): ObjectEvent | undefined {
  for (const o of gObjectEvents) if (o && o.active && o.isPlayer) return o;
  return undefined;
}

/** spriteIds belonging to an object-event (NPC/player) → to exclude from the effect list. */
function objectEventSpriteIds(): Set<number> {
  const ids = new Set<number>();
  for (const o of gObjectEvents) if (o && o.active && o.spriteId >= 0) ids.add(o.spriteId);
  if (gPlayerAvatar.spriteId >= 0) ids.add(gPlayerAvatar.spriteId);
  return ids;
}

const fx = {
  help() {
    const lines = [
      'dev.fx — overworld / field effects',
      "  player()                 → the player's object event (localId/map/pos/behavior)",
      "  tp(map, x, y)            → fast-travel (alias __devGotoMap)",
      "  fldeffs()                → table { name: id } of the FLDEFF_*",
      "  start(idOrName, args[])  → set gFieldEffectArguments + FieldEffectStart",
      "  onPlayer(idOrName, flags[])  → spawns an object-event-owned effect on the player",
      "                               (flags set true first: ['inHotSprings'], …)",
      "  setFlag(name, val=true)  → sets a flag on the player object event",
      "  sandPile() / stopSandPile()  → sand pile shortcut",
      "  list()                   → active effect sprites (non object-event)",
      "  behaviorAt(x, y)         → metatile behavior (map coords)",
      "  selftest()               → health of the tool",
    ];
    console.log(lines.join('\n'));
    return lines.length;
  },

  fldeffs() { return { ...FLDEFF_BY_NAME }; },

  player() {
    const p = playerObjEvent();
    if (!p) return null;
    const r = rt();
    const spr = r && gPlayerAvatar.spriteId >= 0 ? r.gSprites[gPlayerAvatar.spriteId] : null;
    return {
      objectEventId: GetObjectEventIdByLocalIdAndMap(p.localId, p.mapNum, p.mapGroup),
      localId: p.localId, mapNum: p.mapNum, mapGroup: p.mapGroup,
      mapX: (p as any).currentCoordsX, mapY: (p as any).currentCoordsY,
      graphicsId: p.graphicsId, spriteId: gPlayerAvatar.spriteId,
      currentMetatileBehavior: '0x' + (p.currentMetatileBehavior >>> 0).toString(16),
      inSandPile: (p as any).inSandPile, inShortGrass: (p as any).inShortGrass,
      screenX: spr?.x, screenY: spr?.y,
    };
  },

  /** 1:1 real path: sets gFieldEffectArguments[0..] then FieldEffectStart(id). */
  start(idOrName: number | string, args: number[] = []): number {
    const id = resolveFldeff(idOrName);
    for (let i = 0; i < 8; i++) gFieldEffectArguments[i] = args[i] ?? 0;
    return FieldEffectStart(id);
  },

  /** Sets a flag (e.g. 'inSandPile') on the player's LIVE object event. */
  setFlag(name: string, val = true) {
    const p = playerObjEvent();
    if (!p) throw new Error('[dev.fx] player object event not found');
    (p as any)[name] = val;
    return { [name]: (p as any)[name] };
  },

  /** Spawns an object-event-owned effect (args = localId/mapNum/mapGroup) on the player.
   *   `flags` = flags to set true BEFORE the spawn (otherwise the Update despawns at once) — e.g.
   *  ['inSandPile'], ['inHotSprings'], ['inShortGrass']. */
  onPlayer(idOrName: number | string, flags: string[] = []): { started: number; sprites: any[] } {
    const p = playerObjEvent();
    if (!p) throw new Error('[dev.fx] player object event not found (overworld not loaded?)');
    for (const f of flags) (p as any)[f] = true;
    const started = fx.start(idOrName, [p.localId, p.mapNum, p.mapGroup]);
    return { started, sprites: fx.list() };
  },

  /** Sand pile shortcut (inSandPile). */
  sandPile() { return fx.onPlayer('FLDEFF_SAND_PILE', ['inSandPile']); },
  stopSandPile() { fx.setFlag('inSandPile', false); return fx.list(); },

  /** Disguise shortcut: spawns a disguise (kind='tree'|'mountain'|'sand') on the player. */
  disguise(kind = 'tree') {
    const p = playerObjEvent();
    if (!p) throw new Error('[dev.fx] player object event not found');
    const map: Record<string, string> = { tree: 'FLDEFF_TREE_DISGUISE', mountain: 'FLDEFF_MOUNTAIN_DISGUISE', sand: 'FLDEFF_SAND_DISGUISE' };
    const sid = fx.start(map[kind] ?? map.tree, [p.localId, p.mapNum, p.mapGroup]);
    (p as any).fieldEffectSpriteId = sid;  // 1:1 : the MovementAction caller stores the spriteId.
    return { disguiseSpriteId: sid, sprites: fx.list() };
  },
  /** Triggers the reveal (1:1 StartRevealDisguise: directionSeqIdx=1 → reveal anim → despawn). */
  revealDisguise() {
    const p = playerObjEvent();
    if (!p) throw new Error('[dev.fx] player object event not found');
    (p as any).directionSeqIdx = 1;
    StartRevealDisguise(rt(), p as any);
    return { directionSeqIdx: (p as any).directionSeqIdx, fieldEffectSpriteId: (p as any).fieldEffectSpriteId };
  },

  /** Surf blob shortcut: spawns the mount on the player + BOB_PLAYER_AND_MON (bobbing+sync). */
  surfBlob() {
    const p = playerObjEvent();
    if (!p) throw new Error('[dev.fx] player object event not found');
    const objId = GetObjectEventIdByLocalIdAndMap(p.localId, p.mapNum, p.mapGroup);
    const blobId = fx.start('FLDEFF_SURF_BLOB', [(p as any).currentCoordsX, (p as any).currentCoordsY, objId]);
    SetSurfBlob_BobState(rt(), blobId, 1);  // BOB_PLAYER_AND_MON
    return { blobSpriteId: blobId, sprites: fx.list() };
  },

  /** Active effect sprites (= all sprites EXCEPT those of an object event). */
  list() {
    const r = rt(); if (!r) return [];
    const owned = objectEventSpriteIds();
    const out: any[] = [];
    for (let i = 0; i < MAX_SPRITES; i++) {
      const s = r.gSprites[i];
      if (s === undefined) continue;
      if (owned.has(s.spriteId)) continue;
      const oam = r.gba.oam[s.oamIndex];
      out.push({
        id: s.spriteId, x: s.x, y: s.y, y2: s.y2,
        oamX: oam?.x, oamY: oam?.y, tile: oam?.tileId,
        shape: oam?.shape, size: oam?.size, vis: oam?.visible,
        prio: oam?.priority, sub: s.subpriority, coordOff: s.coordOffsetEnabled,
      });
    }
    return out;
  },

  metatileIdAt(x: number, y: number): number { return MapGridGetMetatileIdAt(x, y); },

  // ── Weather (A/B field_weather workstream) ──────────────────────────────────────
  weather: {
    /** Number of free OBJ palette slots (StartWeather allocates 2). */
    freeObjPalSlots(): number[] {
      const free: number[] = [];
      for (let i = 0; i < 16; i++) if (GetSpritePaletteTagByPaletteNum(i) === 0xFFFF) free.push(i);
      return free;
    },
    /** Forces a weather (default = 7 VOLCANIC_ASH) on the real instances. Does NOT re-call
     *   StartWeather (the map-init wiring did it early → palette already allocated and valid;
     *   a re-StartWeather would re-allocate with the slots full). Sets saved weather +
     *   ResumePausedWeather (curr=next=weather) + readyForInit (Task_WeatherInit -> *_InitAll). */
    async force(weatherId = 7) {
      await preloadWeatherFogPalette();
      await preloadWeatherAshSprites();
      await preloadWeatherFogHorizontalSprites();
      await preloadWeatherCloudSprites();
      gSaveBlock1Ptr.weather = weatherId;
      ResumePausedWeather();          // curr=next=weather (reuses the weather palette allocated early)
      gWeatherPtr.readyForInit = true; // Task_WeatherInit -> sWeatherFuncs[curr].initAll
      return fx.weather.state();
    },
    /** FAITHFUL A/B: triggers the REAL weather transition (SetWeather -> SetNextWeather),
     *   which creates the curr≠next gap -> Task_WeatherMain runs finish() of the old one
     *   (sprite cleanup) then initVars() of the new one (sets target/blend). Essential
     *   to verify a weather's init chain (force() sets curr directly without initVars). */
    async transition(weatherId = 7) {
      await preloadWeatherFogPalette();
      await preloadWeatherAshSprites();
      await preloadWeatherFogHorizontalSprites();
      await preloadWeatherCloudSprites();
      SetWeather(weatherId);
      gWeatherPtr.readyForInit = true;
      return fx.weather.state();
    },
    /** Current state of gWeatherPtr (+ counter of live ash sprites). */
    state() {
      const w = gWeatherPtr;
      let ashCount = 0;
      for (let i = 0; i < 20; i++) if (w.sprites.s2.ashSprites[i]) ashCount++;
      return {
        curr: w.currWeather, next: w.nextWeather, palState: w.palProcessingState,
        gfxLoaded: w.weatherGfxLoaded, ashCreated: w.ashSpritesCreated, ashCount,
        palIdx: w.contrastColorMapSpritePalIndex, blendEVA: w.currBlendEVA, blendEVB: w.currBlendEVB,
        ashBaseSpritesX: w.ashBaseSpritesX, freeObjPals: fx.weather.freeObjPalSlots().length,
        colorMapIndex: w.colorMapIndex, target: w.targetColorMapIndex, stepDelay: w.colorMapStepDelay,
      };
    },
    /** Color-map-only A/B: applies a color map index (1..19) if IDLE. */
    applyColorMap(idx: number) { ApplyWeatherColorMapIfIdle(idx); return fx.weather.state(); },
    /** Dump of the 16 OBJ palette tags (0xFFFF = free). Palette budget diagnostic. */
    palTags(): Record<number, string> {
      const out: Record<number, string> = {};
      for (let i = 0; i < 16; i++) out[i] = '0x' + (GetSpritePaletteTagByPaletteNum(i) >>> 0).toString(16);
      return out;
    },
    /** Frees an OBJ slot by tag (A/B: make room for the weather palette). */
    freeByTag(tag: number) { FreeSpritePaletteByTag(tag); return fx.weather.freeObjPalSlots(); },
  },

  behaviorAt(x: number, y: number): string {
    const w = window as any;
    const fn = w.MapGridGetMetatileBehaviorAt ?? rt()?.MapGridGetMetatileBehaviorAt;
    if (typeof fn !== 'function') return 'n/a (MapGridGetMetatileBehaviorAt missing)';
    return '0x' + (fn(x, y) >>> 0).toString(16);
  },

  tp(map: string, x: number, y: number) {
    const fn = (globalThis as any).__devGotoMap;
    if (typeof fn !== 'function') throw new Error('[dev.fx] __devGotoMap missing');
    return fn(map, x, y);
  },

  selftest() {
    return {
      FieldEffectStart: typeof FieldEffectStart === 'function',
      gFieldEffectArguments: Array.isArray(gFieldEffectArguments) && gFieldEffectArguments.length === 8,
      gObjectEvents: Array.isArray(gObjectEvents),
      gPlayerAvatar: !!gPlayerAvatar,
      GetObjectEventIdByLocalIdAndMap: typeof GetObjectEventIdByLocalIdAndMap === 'function',
      runtime: !!rt(),
      gotoMap: typeof (globalThis as any).__devGotoMap === 'function',
      fldeffCount: Object.keys(FLDEFF_BY_NAME).length,
      playerFound: !!playerObjEvent(),
    };
  },
};

if (typeof window !== 'undefined') {
  const w = window as unknown as { dev?: Record<string, unknown> };
  w.dev = w.dev ?? {};
  (w.dev as Record<string, unknown>).fx = fx;
  console.log('[dev-fieldfx-tools] window.dev.fx installed — try dev.fx.help()');
}

export {};
