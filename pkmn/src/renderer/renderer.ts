// Canvas tile/sprite rendering engine
// Game Boy: 160x144 pixels, tiles are 8x8, blocks are 4x4 tiles (32x32 px)

import { GB_WIDTH, GB_HEIGHT, TILE_SIZE } from "../core";
import { getPaletteColors, paletteToHex } from "./palettes";
import { uiTiles } from './ui_tiles';
import { dmgShadeMapping, remapBgShadeRegions, type ShadePalette, type ShadeRegion } from './palette_shades';

type Rgb = [number, number, number];

// Current palette name (changed per map)
let currentPaletteName = "ROUTE";

let canvas: HTMLCanvasElement;
let ctx: CanvasRenderingContext2D;
let scale = 1;
let uiCanvas: HTMLCanvasElement | null = null;

/** Draw UI once to a transparent layer first, exposing its tile coverage to the
 *  sprites. Composite it after the map/sprites, preserving the normal draw order. */
export function captureUi(draw: () => void, shadeRegister = 0xe4, shadeRegions: readonly ShadeRegion[] = []): () => void {
  uiTiles.clear();
  if (!uiCanvas) {
    uiCanvas = document.createElement('canvas');
    uiCanvas.width = GB_WIDTH;
    uiCanvas.height = GB_HEIGHT;
  }
  const uiCtx = uiCanvas.getContext('2d', { willReadFrequently: true })!;
  uiCtx.clearRect(0, 0, GB_WIDTH, GB_HEIGHT);
  uiCtx.imageSmoothingEnabled = false;
  const sceneCtx = ctx;
  ctx = uiCtx;
  try { draw(); } finally { ctx = sceneCtx; }
  if (shadeRegister !== 0xe4) {
    const image = uiCtx.getImageData(0, 0, GB_WIDTH, GB_HEIGHT);
    remapBgShadeRegions(image.data, GB_WIDTH, GB_HEIGHT, shadeRegister,
      getPaletteColors(currentPaletteName) as ShadePalette, shadeRegions);
    uiCtx.putImageData(image, 0, 0);
  }
  return () => sceneCtx.drawImage(uiCanvas!, 0, 0);
}

export function getCtx(): CanvasRenderingContext2D {
  return ctx;
}
export function getScale(): number {
  return scale;
}

/** Offscreen native-resolution capture, with the renderer target restored even on error.
 * The caller chooses the layer: this does not draw or capture the current screen/UI. */
export function captureNative(draw: () => void): HTMLCanvasElement {
  const target = document.createElement('canvas');
  target.width = GB_WIDTH; target.height = GB_HEIGHT;
  const savedCtx = ctx, savedScale = scale;
  ctx = target.getContext('2d')!; scale = 1;
  ctx.imageSmoothingEnabled = false;
  try { draw(); } finally { ctx = savedCtx; scale = savedScale; }
  return target;
}

/** Set the active color palette (call before loading map assets). */
export function setActivePalette(name: string): void {
  currentPaletteName = name;
}

export function getActivePalette(): string {
  return currentPaletteName;
}

export function initRenderer(): void {
  canvas = document.getElementById("screen") as HTMLCanvasElement;
  // The dark map palette (note 287 §15) reads the screen back every frame: keep it CPU-side.
  ctx = canvas.getContext("2d", { willReadFrequently: true })!;

  // Render at native Game Boy resolution; CSS handles the upscaling
  canvas.width = GB_WIDTH;
  canvas.height = GB_HEIGHT;
  scale = 1;
  ctx.imageSmoothingEnabled = false;

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
}

/** Maximum integer scale factor so the game doesn't become enormous on large screens. */
const MAX_SCALE = 3; // 3× = 480×432

/** Resize the canvas CSS dimensions to fill the viewport while keeping aspect ratio. */
export function resizeCanvas(): void {
  if (!canvas) return;
  // Account for debug panel if open
  const panelWidth = document.getElementById("debug-panel")?.offsetWidth ?? 0;
  const availW = window.innerWidth - panelWidth;
  const availH = window.innerHeight;
  const cssScale = Math.min(availW / GB_WIDTH, availH / GB_HEIGHT, MAX_SCALE);
  canvas.style.width = `${Math.floor(GB_WIDTH * cssScale)}px`;
  canvas.style.height = `${Math.floor(GB_HEIGHT * cssScale)}px`;
}

export function clear(): void {
  const hex = paletteToHex(currentPaletteName);
  ctx.fillStyle = hex[0];
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

/** Normalize a URL key so both '/gfx/foo.png' and 'gfx/foo.png' match. */
function normalizeUrl(url: string): string {
  return url.startsWith('/') ? url : '/' + url;
}

function loadImage(url: string): Promise<HTMLImageElement | HTMLCanvasElement> {
  // Check if ROM-extracted data exists in rawImageCache
  const key = normalizeUrl(url);
  const cached = rawImageCache.get(key) || rawImageCache.get(url);
  if (cached) {
    // Return a canvas (drawImage works with both Image and Canvas)
    const c = document.createElement("canvas");
    c.width = cached.width;
    c.height = cached.height;
    c.getContext("2d")!.putImageData(cached, 0, 0);
    return Promise.resolve(c);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

function grayToColorIndex(gray: number): number {
  if (gray >= 192) return 0;
  if (gray >= 128) return 1;
  if (gray >= 64) return 2;
  return 3;
}

// DMG palette register shade mappings (from home/palettes.asm GBPalNormal)
// Each maps a gray shade index (0-3) to a CGB base palette color index.
// rBGP  = %11100100 → [0, 1, 2, 3] (identity)
// rOBP0 = %11010000 → [0, 0, 1, 3] (sprites: shade 1→white, shade 2→accent)
export const OBP0_MAPPING = [0, 0, 1, 3] as const;
// FadePal4's live overworld OBJ registers. Blocking intro/healing scenes own their
// temporary registers and restore these before returning to the overworld.
export const overworldObjectPalettes = { obp0: 0xd0, obp1: 0xe0 };

/** DMG OBP register: colour 0 is made transparent separately, regardless of its mapping. */
export function obpMapping(reg: number): readonly number[] {
  return dmgShadeMapping(reg);
}

/** Remap grayscale image data to the given RGB palette.
 *  colorMap optionally remaps shade indices to palette indices (for OBP0/OBP1). */
function remapToPalette(
  data: Uint8ClampedArray,
  rgbPalette: Rgb[],
  transparent0: boolean,
  colorMap?: readonly number[]
): void {
  for (let i = 0; i < data.length; i += 4) {
    const shade = grayToColorIndex(data[i]);
    if (transparent0 && shade === 0) {
      data[i + 3] = 0;
    } else {
      const idx = colorMap ? colorMap[shade] : shade;
      const [r, g, b] = rgbPalette[idx];
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }
}

// Raw grayscale image cache (palette-independent)
const rawImageCache = new Map<string, ImageData>();

/** Pre-populate the raw image cache with ROM-decoded grayscale ImageData.
 *  Used by the ROM extraction system to bypass PNG loading. */
export function injectRawImage(url: string, data: ImageData): void {
  rawImageCache.set(normalizeUrl(url), data);
}

export async function getRawImageData(url: string): Promise<ImageData> {
  const key = normalizeUrl(url);
  if (rawImageCache.has(key)) return rawImageCache.get(key)!;

  const img = await loadImage(url);
  const tmp = document.createElement("canvas");
  tmp.width = img.width;
  tmp.height = img.height;
  const tctx = tmp.getContext("2d")!;
  tctx.drawImage(img, 0, 0);
  const imageData = tctx.getImageData(0, 0, tmp.width, tmp.height);
  rawImageCache.set(key, imageData);
  return imageData;
}

/** loadSprite already awaits this raw cache. A battle capture must never start a fetch. */
export function getLoadedRawImageData(url: string): ImageData {
  const image = rawImageCache.get(normalizeUrl(url));
  if (!image) throw new Error(`Sprite not preloaded for transition: ${url}`);
  return image;
}

/** Clone an ImageData so we can modify it without affecting the cache. */
function cloneImageData(src: ImageData): ImageData {
  return new ImageData(new Uint8ClampedArray(src.data), src.width, src.height);
}

// Colorized asset cache: key = url + palette name
const colorizedCache = new Map<string, HTMLCanvasElement>();
interface TilesetCanvasInfo { url: string; palette: string; transparent0: boolean; }
const tilesetCanvasInfo = new WeakMap<HTMLCanvasElement, TilesetCanvasInfo>();
const tilesetCanvases = new Set<HTMLCanvasElement>();
let animatedTiles: { flower: Uint8Array; water: Uint8Array } | null = null;
const spinnerTilePixels = new Map<string, Map<number, Uint8Array>>();

function isTilesetImage(url: string): boolean {
  const key = normalizeUrl(url);
  return key.startsWith('/gfx/tilesets/') && !key.startsWith('/gfx/tilesets/flower/');
}

function animatedTileImage(bytes: Uint8Array, palette: string, transparent0: boolean): ImageData {
  const colors = getPaletteColors(palette) as unknown as Rgb[];
  const data = new Uint8ClampedArray(TILE_SIZE * TILE_SIZE * 4);
  for (let y = 0; y < TILE_SIZE; y++) {
    const low = bytes[y * 2], high = bytes[y * 2 + 1];
    for (let x = 0; x < TILE_SIZE; x++) {
      const bit = 7 - x;
      const shade = ((high >> bit) & 1) * 2 + ((low >> bit) & 1);
      const offset = (y * TILE_SIZE + x) * 4;
      if (transparent0 && shade === 0) {
        data[offset + 3] = 0;
      } else {
        const [r, g, b] = colors[shade];
        data[offset] = r; data[offset + 1] = g; data[offset + 2] = b; data[offset + 3] = 255;
      }
    }
  }
  return new ImageData(data, TILE_SIZE, TILE_SIZE);
}

function applyAnimatedTiles(canvas: HTMLCanvasElement, info: TilesetCanvasInfo): void {
  if (!animatedTiles) return;
  const context = canvas.getContext('2d')!;
  for (const [tileId, bytes] of [[3, animatedTiles.flower], [0x14, animatedTiles.water]] as const) {
    const tilesPerRow = Math.floor(canvas.width / TILE_SIZE);
    const x = tileId % tilesPerRow * TILE_SIZE, y = Math.floor(tileId / tilesPerRow) * TILE_SIZE;
    context.putImageData(animatedTileImage(bytes, info.palette, info.transparent0), x, y);
  }
}

function applySpinnerTiles(canvas: HTMLCanvasElement, info: TilesetCanvasInfo): void {
  const patterns = spinnerTilePixels.get(info.url);
  if (!patterns?.size) return;
  const context = canvas.getContext('2d')!;
  for (const [tileId, bytes] of patterns) putTilePixels(context, canvas.width, tileId, bytes, info);
}

function tileBytesFromRawImage(image: ImageData, tileId: number): Uint8Array {
  const tilesPerRow = Math.floor(image.width / TILE_SIZE);
  const tileX = tileId % tilesPerRow, tileY = Math.floor(tileId / tilesPerRow);
  if (tilesPerRow === 0 || tileId < 0 || (tileY + 1) * TILE_SIZE > image.height)
    throw new Error(`tileset tile ${tileId} is outside ${image.width}x${image.height} image`);
  const bytes = new Uint8Array(16);
  for (let y = 0; y < TILE_SIZE; y++) {
    let low = 0, high = 0;
    for (let x = 0; x < TILE_SIZE; x++) {
      const shade = image.data[((tileY * TILE_SIZE + y) * image.width + tileX * TILE_SIZE + x) * 4];
      const color = shade >= 192 ? 0 : shade >= 128 ? 1 : shade >= 64 ? 2 : 3;
      low |= (color & 1) << (7 - x);
      high |= ((color >> 1) & 1) << (7 - x);
    }
    bytes[y * 2] = low;
    bytes[y * 2 + 1] = high;
  }
  return bytes;
}

function putTilePixels(
  context: CanvasRenderingContext2D, width: number, tileId: number, bytes: Uint8Array, info: TilesetCanvasInfo,
): void {
  const tilesPerRow = Math.floor(width / TILE_SIZE);
  const x = tileId % tilesPerRow * TILE_SIZE, y = Math.floor(tileId / tilesPerRow) * TILE_SIZE;
  context.putImageData(animatedTileImage(bytes, info.palette, info.transparent0), x, y);
}

/** Update only BG tiles $03/$14 in every loaded tileset/palette variant. */
export function setAnimatedTilePixels(flower: Uint8Array, water: Uint8Array): void {
  animatedTiles = { flower: flower.slice(), water: water.slice() };
  for (const canvas of tilesetCanvases) {
    const info = tilesetCanvasInfo.get(canvas);
    if (info) {
      applyAnimatedTiles(canvas, info);
      applySpinnerTiles(canvas, info);
    }
  }
}

/** Copy the spinner animation's four 2bpp tiles to the requested tileset tile IDs. */
export function setSpinnerTilePixels(
  url: string,
  tiles: readonly { tileId: number; bytes: Uint8Array }[],
): void {
  const key = normalizeUrl(url);
  const previous = spinnerTilePixels.get(key) ?? new Map<number, Uint8Array>();
  const next = new Map(tiles.map(tile => [tile.tileId, tile.bytes.slice()] as const));
  const changed = new Set([...previous.keys(), ...next.keys()]);
  if (next.size === 0) spinnerTilePixels.delete(key);
  else spinnerTilePixels.set(key, next);
  if (changed.size === 0) return;
  const raw = getLoadedRawImageData(key);
  for (const canvas of tilesetCanvases) {
    const info = tilesetCanvasInfo.get(canvas);
    if (info?.url !== key) continue;
    const context = canvas.getContext('2d')!;
    for (const tileId of changed) putTilePixels(context, canvas.width, tileId,
      next.get(tileId) ?? tileBytesFromRawImage(raw, tileId), info);
  }
}

function registerTilesetCanvas(canvas: HTMLCanvasElement, url: string, palette: string, transparent0: boolean): void {
  if (!isTilesetImage(url)) return;
  const info = { url: normalizeUrl(url), palette, transparent0 };
  tilesetCanvasInfo.set(canvas, info);
  tilesetCanvases.add(canvas);
  applyAnimatedTiles(canvas, info);
  applySpinnerTiles(canvas, info);
}

function cacheKey(url: string, palette: string): string {
  return `${url}::${palette}`;
}

/** Load a tileset PNG and remap its grayscale pixels to the current palette. */
export async function loadTileset(
  url: string,
  palette?: string
): Promise<HTMLCanvasElement> {
  const pal = palette ?? (normalizeUrl(url).startsWith('/gfx/pikachu/') ? 'PIKACHU_PORTRAIT' : currentPaletteName);
  const key = cacheKey(url, pal);
  if (colorizedCache.has(key)) return colorizedCache.get(key)!;

  const rawData = await getRawImageData(url);
  const colorized = cloneImageData(rawData);
  const rgbPalette = getPaletteColors(pal) as unknown as Rgb[];
  remapToPalette(colorized.data, rgbPalette, false);

  const tmp = document.createElement("canvas");
  tmp.width = rawData.width;
  tmp.height = rawData.height;
  const tctx = tmp.getContext("2d")!;
  tctx.putImageData(colorized, 0, 0);

  registerTilesetCanvas(tmp, url, pal, false);

  colorizedCache.set(key, tmp);
  return tmp;
}

/** Load a tileset PNG with color 0 (lightest) transparent.
 *  Used for BG-priority overlay (grass obscuring sprites). */
export async function loadTilesetTransparent(
  url: string,
  palette?: string
): Promise<HTMLCanvasElement> {
  const pal = palette ?? currentPaletteName;
  const key = cacheKey(url, pal) + "::bgtransparent";
  if (colorizedCache.has(key)) return colorizedCache.get(key)!;

  const rawData = await getRawImageData(url);
  const colorized = cloneImageData(rawData);
  const rgbPalette = getPaletteColors(pal) as unknown as Rgb[];
  remapToPalette(colorized.data, rgbPalette, true); // color 0 = transparent

  const tmp = document.createElement("canvas");
  tmp.width = rawData.width;
  tmp.height = rawData.height;
  const tctx = tmp.getContext("2d")!;
  tctx.putImageData(colorized, 0, 0);

  registerTilesetCanvas(tmp, url, pal, true);

  colorizedCache.set(key, tmp);
  return tmp;
}

/** Load a sprite PNG with transparency (lightest color = transparent).
 *  Uses OBP0 shade mapping so sprites appear white like the original game. */
export async function loadSprite(
  url: string,
  palette?: string
): Promise<HTMLCanvasElement> {
  return loadSpriteMapped(url, obpMapping(overworldObjectPalettes.obp0), palette);
}

/** OBJ art through a specific OBP mapping, cached independently from BG and other mappings. */
export async function loadSpriteMapped(
  url: string,
  mapping: readonly number[],
  palette?: string
): Promise<HTMLCanvasElement> {
  const pal = palette ?? currentPaletteName;
  const key = cacheKey(url, pal) + '::obj:' + mapping.join(',');
  if (colorizedCache.has(key)) return colorizedCache.get(key)!;

  const rawData = await getRawImageData(url);
  const colorized = cloneImageData(rawData);
  const rgbPalette = getPaletteColors(pal) as unknown as Rgb[];
  remapToPalette(colorized.data, rgbPalette, true, mapping);

  const tmp = document.createElement("canvas");
  tmp.width = rawData.width;
  tmp.height = rawData.height;
  const tctx = tmp.getContext("2d")!;
  tctx.putImageData(colorized, 0, 0);

  colorizedCache.set(key, tmp);
  return tmp;
}

/** Load a sprite PNG for battle display (shade 0 = transparent, shades 1-3 use identity mapping).
 *  Unlike loadSprite (which uses OBP0), this preserves all 3 visible shade levels. */
export async function loadBattleSprite(
  url: string,
  palette?: string
): Promise<HTMLCanvasElement> {
  const pal = palette ?? currentPaletteName;
  const key = cacheKey(url, pal) + "::battle";
  if (colorizedCache.has(key)) return colorizedCache.get(key)!;

  const rawData = await getRawImageData(url);
  const colorized = cloneImageData(rawData);
  const rgbPalette = getPaletteColors(pal) as unknown as Rgb[];
  // Identity mapping: shade 0→transparent, 1→color1, 2→color2, 3→color3
  remapToPalette(colorized.data, rgbPalette, true);

  const tmp = document.createElement("canvas");
  tmp.width = rawData.width;
  tmp.height = rawData.height;
  const tctx = tmp.getContext("2d")!;
  tctx.putImageData(colorized, 0, 0);

  colorizedCache.set(key, tmp);
  return tmp;
}

/** Draw a single 8x8 tile from the tileset canvas. */
export function drawTile(
  tileset: HTMLCanvasElement,
  tileId: number,
  destX: number,
  destY: number
): void {
  const tilesPerRow = Math.floor(tileset.width / TILE_SIZE);
  const srcX = (tileId % tilesPerRow) * TILE_SIZE;
  const srcY = Math.floor(tileId / tilesPerRow) * TILE_SIZE;

  ctx.drawImage(
    tileset,
    srcX,
    srcY,
    TILE_SIZE,
    TILE_SIZE,
    destX * scale,
    destY * scale,
    TILE_SIZE * scale,
    TILE_SIZE * scale
  );
}

/** A BG tile drawn after OBJ, remapped by rBGP. Transparent pixels stay transparent. */
export function drawTileRemapped(
  tileset: HTMLCanvasElement,
  tileId: number,
  destX: number,
  destY: number,
  register: number,
  palette: ShadePalette,
  sourcePalette: ShadePalette = palette,
): void {
  if (register === 0xe4 && sourcePalette === palette) {
    drawTile(tileset, tileId, destX, destY);
    return;
  }
  const off = document.createElement('canvas');
  off.width = TILE_SIZE;
  off.height = TILE_SIZE;
  const offCtx = off.getContext('2d')!;
  const tilesPerRow = Math.floor(tileset.width / TILE_SIZE);
  const srcX = (tileId % tilesPerRow) * TILE_SIZE;
  const srcY = Math.floor(tileId / tilesPerRow) * TILE_SIZE;
  offCtx.drawImage(tileset, srcX, srcY, TILE_SIZE, TILE_SIZE, 0, 0, TILE_SIZE, TILE_SIZE);
  const image = offCtx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
  const key = (r: number, g: number, b: number): number => (r << 16) | (g << 8) | b;
  const indices = new Map(sourcePalette.map(([r, g, b], index) => [key(r, g, b), index]));
  const mapping = dmgShadeMapping(register);
  const data = image.data;
  for (let offset = 0; offset < data.length; offset += 4) {
    if (data[offset + 3] === 0) continue;
    const index = indices.get(key(data[offset], data[offset + 1], data[offset + 2]));
    if (index === undefined) throw new Error('remapped tile colour is outside the BG palette');
    const colour = palette[mapping[index]];
    data[offset] = colour[0];
    data[offset + 1] = colour[1];
    data[offset + 2] = colour[2];
  }
  offCtx.putImageData(image, 0, 0);
  ctx.drawImage(off, destX * scale, destY * scale, TILE_SIZE * scale, TILE_SIZE * scale);
}

/** Fill a rectangle with a palette color (0=lightest, 3=darkest). */
export function fillRect(
  x: number,
  y: number,
  w: number,
  h: number,
  colorIndex: number
): void {
  const hex = paletteToHex(currentPaletteName);
  ctx.fillStyle = hex[colorIndex];
  ctx.fillRect(x * scale, y * scale, w * scale, h * scale);
}

// Preloaded emote sprite (loaded on first use)
let emoteSprite: HTMLCanvasElement | null = null;
let zzzSprite: HTMLCanvasElement | null = null;
let questionSprite: HTMLCanvasElement | null = null;
let heartSprite: HTMLCanvasElement | null = null;
let happySprite: HTMLCanvasElement | null = null;
let emoteLoading = false;

/** Preload the shock and ZZZ emotes used by trainer and Pikachu interactions. */
export async function loadEmoteSprite(): Promise<void> {
  if (emoteSprite || emoteLoading) return;
  emoteLoading = true;
  [emoteSprite, zzzSprite, questionSprite, heartSprite, happySprite] = await Promise.all([
    loadSprite("/gfx/emotes/shock.png"), loadSprite("/gfx/emotes/zzz.png"), loadSprite("/gfx/emotes/question.png"),
    loadSprite("/gfx/emotes/heart.png"), loadSprite("/gfx/emotes/happy.png"),
  ]);
}

/** Draw the "!" emote bubble above a sprite at (screenX, screenY). */
export function drawExclamationBubble(screenX: number, screenY: number): void {
  if (!emoteSprite) return;
  drawEmote(emoteSprite, screenX, screenY);
}

export function drawZzzBubble(screenX: number, screenY: number): void {
  if (zzzSprite) drawEmote(zzzSprite, screenX, screenY);
}

export function drawQuestionBubble(screenX: number, screenY: number): void {
  if (questionSprite) drawEmote(questionSprite, screenX, screenY);
}

export function drawHeartBubble(screenX: number, screenY: number): void {
  if (heartSprite) drawEmote(heartSprite, screenX, screenY);
}

export function drawHappyBubble(screenX: number, screenY: number): void {
  if (happySprite) drawEmote(happySprite, screenX, screenY);
}

function drawEmote(sprite: HTMLCanvasElement, screenX: number, screenY: number): void {
  const source = darkOverworldObjectSheet(sprite);
  ctx.drawImage(
    source,
    0,
    0,
    16,
    16,
    screenX * scale,
    (screenY - 16) * scale,
    16 * scale,
    16 * scale
  );
}

let overworldObjectPalette: { register: number; palette: ShadePalette } | null = null;
const darkObjectSheets = new WeakMap<HTMLCanvasElement, { key: string; canvas: HTMLCanvasElement }>();

/** Scope the OBP0 register to map objects; ordinary and menu sprites stay untouched. */
export function withOverworldObjectPalette<T>(register: number, palette: ShadePalette, draw: () => T): T {
  const previous = overworldObjectPalette;
  overworldObjectPalette = register === 0xfe ? { register, palette } : null;
  try { return draw(); } finally { overworldObjectPalette = previous; }
}

function darkOverworldObjectSheet(sheet: HTMLCanvasElement): HTMLCanvasElement {
  const active = overworldObjectPalette;
  if (!active || active.register !== 0xfe) return sheet;
  const key = active.palette.map(rgb => rgb.join(',')).join(';');
  const cached = darkObjectSheets.get(sheet);
  if (cached?.key === key) return cached.canvas;
  const source = sheet.getContext('2d')!.getImageData(0, 0, sheet.width, sheet.height);
  const colour = active.palette[3];
  for (let i = 0; i < source.data.length; i += 4) {
    if (source.data[i + 3] === 0) continue;
    source.data[i] = colour[0]; source.data[i + 1] = colour[1]; source.data[i + 2] = colour[2];
  }
  const canvas = document.createElement('canvas');
  canvas.width = sheet.width; canvas.height = sheet.height;
  canvas.getContext('2d')!.putImageData(source, 0, 0);
  darkObjectSheets.set(sheet, { key, canvas });
  return canvas;
}

/** Draw a full-screen overlay for fade transitions. alpha 0=transparent, 1=opaque. */
export function drawFadeOverlay(alpha: number, color = "white"): void {
  if (alpha <= 0) return;
  ctx.globalAlpha = Math.min(alpha, 1);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 1;
}

/** Load a 1-bit font PNG (white=transparent, black=darkest palette color). */
export async function loadFont(url: string): Promise<HTMLCanvasElement> {
  const img = await loadImage(url);
  const tmp = document.createElement("canvas");
  tmp.width = img.width;
  tmp.height = img.height;
  const tctx = tmp.getContext("2d")!;
  tctx.drawImage(img, 0, 0);
  const imageData = tctx.getImageData(0, 0, tmp.width, tmp.height);
  const data = imageData.data;

  // Font always uses near-black regardless of palette
  const r = 24,
    g = 24,
    b = 24; // #181818

  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > 128) {
      data[i + 3] = 0;
    } else {
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }

  tctx.putImageData(imageData, 0, 0);
  return tmp;
}

/** A sprite frame as drawSprite drew it (screen pixels). */
export interface SpriteDraw {
  sheet: HTMLCanvasElement;
  frameX: number;
  frameY: number;
  destX: number;
  destY: number;
  flipX: boolean;
}

let spriteLog: SpriteDraw[] | null = null;

/** Snapshot a layer's exact frames/positions without discarding an outer draw log. */
export function captureSpriteDraws(draw: () => void): readonly SpriteDraw[] {
  const previous = spriteLog;
  spriteLog = [];
  try { draw(); return spriteLog; } finally { spriteLog = previous; }
}

/** Start recording the sprites drawn, for a shadow that sits under all of them. */
export function beginSpriteLog(): void {
  spriteLog = [];
}

/** Stop recording and return what was drawn. */
export function endSpriteLog(): SpriteDraw[] {
  const log = spriteLog ?? [];
  spriteLog = null;
  return log;
}

let shadowCanvas: HTMLCanvasElement | null = null;

/**
 * A two-tile OAM shadow (the 8×8 tile, then its X mirror) at screen (destX, destY): above
 * every map tile, below every sprite's opaque pixels — including pixels that grass then
 * hides, since the hardware picks the higher-priority object pixel first. `sprites` are
 * the frames drawn this frame (beginSpriteLog / endSpriteLog).
 */
export function drawShadowUnderSprites(
  shadow: HTMLCanvasElement, destX: number, destY: number, sprites: readonly SpriteDraw[],
): void {
  if (!shadowCanvas) {
    shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 16;
    shadowCanvas.height = 8;
  }
  const sctx = shadowCanvas.getContext('2d')!;
  sctx.clearRect(0, 0, 16, 8);
  sctx.drawImage(shadow, 0, 0);
  sctx.save();
  sctx.translate(16, 0);
  sctx.scale(-1, 1);
  sctx.drawImage(shadow, 0, 0);
  sctx.restore();
  sctx.save();
  sctx.globalCompositeOperation = 'destination-out';
  for (const s of sprites) {
    const x = s.destX - destX;
    const y = s.destY - destY;
    if (x >= 16 || x <= -16 || y >= 8 || y <= -16) continue;
    sctx.save();
    if (s.flipX) {
      sctx.translate(x + 16, y);
      sctx.scale(-1, 1);
      sctx.drawImage(s.sheet, s.frameX, s.frameY, 16, 16, 0, 0, 16, 16);
    } else {
      sctx.drawImage(s.sheet, s.frameX, s.frameY, 16, 16, x, y, 16, 16);
    }
    sctx.restore();
  }
  sctx.restore();
  ctx.drawImage(shadowCanvas, destX * scale, destY * scale, 16 * scale, 8 * scale);
}

/** Draw a 16x16 sprite frame from a sprite sheet. `rows` below 16 draws only that many top rows of the frame (the
 *  player's half picture on a hole, H1 checkpoint-02b); the source rectangle is shorter, not clipped. */
export function drawSprite(
  spriteSheet: HTMLCanvasElement,
  frameX: number,
  frameY: number,
  destX: number,
  destY: number,
  flipX = false,
  rows = 16
): void {
  spriteLog?.push({ sheet: spriteSheet, frameX, frameY, destX, destY, flipX });
  const source = darkOverworldObjectSheet(spriteSheet);
  ctx.save();
  if (flipX) {
    ctx.translate((destX + 16) * scale, destY * scale);
    ctx.scale(-1, 1);
    ctx.drawImage(
      source,
      frameX,
      frameY,
      16,
      rows,
      0,
      0,
      16 * scale,
      rows * scale
    );
  } else {
    ctx.drawImage(
      source,
      frameX,
      frameY,
      16,
      rows,
      destX * scale,
      destY * scale,
      16 * scale,
      rows * scale
    );
  }
  ctx.restore();
}
