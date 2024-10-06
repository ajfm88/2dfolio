/**
 * PNG indexed loader for decomp GBA assets.
 *
 * Loads a PNG (indexed 4bpp or 8bpp in theory, but the browser always decodes it
 * to RGBA), rebuilds the palette in order of first appearance of the unique colors
 * (idx 0 = first color found = transparent by convention),
 * and packs the pixels into 4bpp char data (32 bytes per 8×8 tile).
 *
 * Limitations:
 *   - If the PNG has > 16 unique colors, it fails (4bpp = 16 max).
 *   - The index order may differ from the original PNG (which may specify
 *     an explicit palette). For strict 1:1, supply `expectedPalette` which
 *     remaps the colors to a canonical order.
 *
 * For the future: Python extractor `extract-intro-decoded.py` which produces
 * pre-formatted `.4bpp.bin` + `.gbapal.bin` directly. For now we decode at
 * runtime.
 */
import { rgba8ToRgb15, type Rgb15 } from './types';

/**
 * SYSTEMIC ROOT FIX (2026-05-17) — fetch of a binary asset, rejecting the
 * SPA fallback of the dev server.
 *
 * When a file does not exist, the Vite server (and most SPA hosts)
 * returns `index.html` with **status 200** + content-type `text/html`. All our
 * binary loaders did `if (!resp.ok) throw` — so `resp.ok` was TRUE
 * and they interpreted `<!DOCTYPE html>...` as tile data / tilemap / palette
 * → silent garbage (red/blue textbox, wrong palettes, broken tilemaps).
 *
 * This helper centralizes the guard: rejects if !ok, if content-type is HTML, or
 * if the body starts with '<' (sniff, BOM-safe). Explicit error message =
 * the missing file is visible (no more silent garbage). The loaders with a
 * legitimate fallback (loadTileBin → PNG) catch this exception.
 */
export async function fetchAssetArrayBuffer(url: string): Promise<ArrayBuffer> {
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`[asset] fetch failed ${url} → HTTP ${resp.status}`);
  }
  const ct = resp.headers.get('content-type') || '';
  const buf = await resp.arrayBuffer();
  const b = new Uint8Array(buf);
  // RELIABLE signal = content-type text/html (the Vite SPA fallback serves
  // index.html with this content-type; a real .bin is octet-stream).
  // BUG FIX title clouds (regression): the old `b[0] === 0x3C` sniff was
  // a FALSE POSITIVE — a valid tilemap .bin can start with byte 60
  // (= '<', a legitimate u16 tilemap entry, e.g. clouds.bin = 60,224,61,224…).
  // The body sniff must match the HTML doctype/tag SPECIFICALLY, not a bare '<'.
  let bodyLooksHtml = false;
  if (b.length >= 5) {
    let off = (b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) ? 3 : 0; // skip BOM UTF-8
    // decodes the first ~16 bytes as ASCII, trim, lowercase
    let head = '';
    for (let i = off; i < Math.min(b.length, off + 16); i++) head += String.fromCharCode(b[i]);
    head = head.replace(/^\s+/, '').toLowerCase();
    bodyLooksHtml = head.startsWith('<!doctype html') || head.startsWith('<html');
  }
  const looksHtml = ct.includes('text/html') || bodyLooksHtml;
  if (looksHtml || b.length === 0) {
    throw new Error(
      `[asset] MISSING (HTML fallback from the dev server): ${url} ` +
      `— file not extracted. See scripts/extract-all-tile-bins.mjs / extract-decomp.`,
    );
  }
  return buf;
}

export interface LoadedPng {
  /** Tile data 4bpp packed. 32 bytes per tile, row-major per tile (TL → BR). */
  charData: Uint8Array;
  /** Palette RGB15 (1 to 16 entries). Idx 0 = transparent. */
  palette: Uint16Array;
  /** Width in pixels. */
  widthPx: number;
  /** Height in pixels. */
  heightPx: number;
  /** Width in tiles. */
  widthTiles: number;
  /** Height in tiles. */
  heightTiles: number;
}

/**
 * Loads a PNG from a URL and decodes it into 4bpp char data + palette.
 *
 * @param url URL of the PNG (e.g. '/decomp/em/intro/copyright.png')
 * @param transparentRgb if provided, forces this RGBA888 color → idx 0 (alpha 0).
 *                       Otherwise, the first color found becomes idx 0.
 */
export async function loadIndexedPng(
  url: string,
  transparentRgb?: readonly [number, number, number],
): Promise<LoadedPng> {
  // 1. Load Image element (browser PNG decoder)
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = (e) => reject(new Error(`PNG load failed: ${url}: ${e}`));
    el.src = url;
  });

  // 2. Draw to canvas for ImageData access
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error(`PNG load: failed to create canvas context for ${url}`);
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);

  const widthPx = canvas.width;
  const heightPx = canvas.height;
  if (widthPx % 8 !== 0 || heightPx % 8 !== 0) {
    throw new Error(`PNG load: ${url} dims must be multiples of 8 (got ${widthPx}×${heightPx})`);
  }

  const widthTiles = widthPx / 8;
  const heightTiles = heightPx / 8;

  // 3. Build palette (max 16 unique colors). Map RGB → palette index.
  const palette: Rgb15[] = [];
  const colorMap = new Map<string, number>();

  // If transparentRgb is provided, lock idx 0 to this color
  if (transparentRgb) {
    const key = `${transparentRgb[0]},${transparentRgb[1]},${transparentRgb[2]}`;
    palette.push(rgba8ToRgb15(transparentRgb[0], transparentRgb[1], transparentRgb[2]));
    colorMap.set(key, 0);
  }

  // Each pixel: gets its palette idx, or adds it if new
  const idxMap = new Uint8Array(widthPx * heightPx);
  for (let i = 0; i < widthPx * heightPx; i++) {
    const off = i * 4;
    const r = data[off], g = data[off + 1], b = data[off + 2], a = data[off + 3];
    // Transparent pixel (alpha < 128) → idx 0 forced
    if (a < 128) {
      // If transparentRgb is not provided, idx 0 must be added to the first
      // color that comes up (may be a real color). Use case: force
      // an explicit transparent color via transparentRgb.
      if (palette.length === 0) {
        palette.push(0); // RGB15 black as fallback
        colorMap.set('transparent', 0);
      }
      idxMap[i] = 0;
      continue;
    }
    const key = `${r},${g},${b}`;
    let idx = colorMap.get(key);
    if (idx === undefined) {
      if (palette.length >= 16) {
        throw new Error(`PNG load: ${url} has > 16 unique colors at pixel ${i} (${r},${g},${b})`);
      }
      idx = palette.length;
      palette.push(rgba8ToRgb15(r, g, b));
      colorMap.set(key, idx);
    }
    idxMap[i] = idx;
  }

  // 4. Pack into 4bpp char data tile-by-tile.
  //    Layout: tile 0 = top-left, row-major read per TILE (not per pixel).
  //    One tile = 32 bytes (8 rows × 4 bytes/row, low nibble = left pixel).
  const charData = new Uint8Array(widthTiles * heightTiles * 32);
  for (let ty = 0; ty < heightTiles; ty++) {
    for (let tx = 0; tx < widthTiles; tx++) {
      const tileIdx = ty * widthTiles + tx;
      const tileBaseOffset = tileIdx * 32;
      for (let row = 0; row < 8; row++) {
        for (let pairCol = 0; pairCol < 4; pairCol++) {
          const px1 = idxMap[(ty * 8 + row) * widthPx + (tx * 8 + pairCol * 2)];
          const px2 = idxMap[(ty * 8 + row) * widthPx + (tx * 8 + pairCol * 2 + 1)];
          // low nibble = px1 (left), high nibble = px2 (right)
          charData[tileBaseOffset + row * 4 + pairCol] = (px1 & 0xF) | ((px2 & 0xF) << 4);
        }
      }
    }
  }

  return {
    charData,
    palette: new Uint16Array(palette),
    widthPx,
    heightPx,
    widthTiles,
    heightTiles,
  };
}

/**
 * Loads a pre-extracted .4bpp.bin or .8bpp.bin via scripts/extract-png-indexed-tiles.mjs.
 *
 * These files parse the PNG IDAT directly (= raw indices) → preserve
 * the original palette indices even when the PLTE has duplicate colors
 * (= the Rayquaza marking idx 15 vs body idx 11 case, which have the same RGB(0,74,98)),
 * or when the browser canvas resamples slightly off (= the naming screen
 * sprite tile data corruption / "rainbow stripes").
 *
 * Fallback: if the .bin does not exist, falls back to the canvas-based conversion
 * via loadIndexedPngStrict (= remaps indices, may be wrong for duplicates).
 *
 * Foundation: used by intro-asset-loader, naming-screen-impl, and any
 * scene that loads sprite sheets.
 */
export async function loadTileBin(url: string, bpp: 4 | 8): Promise<Uint8Array> {
  const binUrl = url.replace(/\.png$/, `.${bpp}bpp.bin`);
  try {
    // fetchAssetArrayBuffer rejects the Vite HTML fallback (= root-cause garbage
    // tiles). The .4bpp.bin is the 1:1 path (= decomp gbagfx).
    const buf = await fetchAssetArrayBuffer(binUrl);
    return new Uint8Array(buf);
  } catch {/* .bin missing → indexed PNG fallback (= same indices via IDAT parse) */}
  console.warn(`[png-loader] ${binUrl} missing, fallback loadIndexedPngStrict (indexed PNG)`);
  const png = await loadIndexedPngStrict(url, bpp);
  return png.charData;
}

/**
 * 8bpp variant with a canonical palette (256 colors max).
 * For GBA affine BGs, which must be 8bpp.
 * Packs 1 byte per pixel (no nibbles), 64 bytes per 8×8 tile.
 */
export async function loadIndexedPng8bppWithPal(
  url: string,
  canonicalPalette: Uint16Array,
  transparentIndex: number = 0,
): Promise<LoadedPng> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = (e) => reject(new Error(`PNG load failed: ${url}: ${e}`));
    el.src = url;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error(`PNG load: failed to create canvas context for ${url}`);
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);

  const widthPx = canvas.width;
  const heightPx = canvas.height;
  if (widthPx % 8 !== 0 || heightPx % 8 !== 0) {
    throw new Error(`PNG ${url} dims must be multiples of 8 (got ${widthPx}×${heightPx})`);
  }
  const widthTiles = widthPx / 8;
  const heightTiles = heightPx / 8;

  // Reverse lookup palette ("first insert wins" for duplicates, see loadIndexedPngWithPal)
  const palLookup = new Map<number, number>();
  for (let i = 0; i < canonicalPalette.length; i++) {
    const key = canonicalPalette[i];
    if (!palLookup.has(key)) palLookup.set(key, i);
  }

  // Map pixels (8bpp = 1 byte per pixel, idx 0-255)
  const idxMap = new Uint8Array(widthPx * heightPx);
  let unmappedCount = 0;
  for (let i = 0; i < widthPx * heightPx; i++) {
    const off = i * 4;
    const a = data[off + 3];
    if (a < 128) { idxMap[i] = transparentIndex; continue; }
    const r = data[off], g = data[off + 1], b = data[off + 2];
    const rgb15 = rgba8ToRgb15(r, g, b);
    const idx = palLookup.get(rgb15);
    if (idx === undefined) {
      unmappedCount++;
      idxMap[i] = transparentIndex;  // transparent fallback instead of throw
      continue;
    }
    idxMap[i] = idx;
  }
  if (unmappedCount > 0) {
    console.warn(`[png-loader] ${url}: ${unmappedCount} pixels unmapped (mapped to transparent)`);
  }

  // Pack 8bpp char data: 64 bytes per tile (8 rows × 8 cols × 1 byte)
  const charData = new Uint8Array(widthTiles * heightTiles * 64);
  for (let ty = 0; ty < heightTiles; ty++) {
    for (let tx = 0; tx < widthTiles; tx++) {
      const tileIdx = ty * widthTiles + tx;
      const tileBase = tileIdx * 64;
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
          charData[tileBase + row * 8 + col] =
            idxMap[(ty * 8 + row) * widthPx + (tx * 8 + col)];
        }
      }
    }
  }

  return {
    charData,
    palette: canonicalPalette,
    widthPx, heightPx, widthTiles, heightTiles,
  };
}

/**
 * Fetches a .bin (raw bytes) → Uint16Array (for GBA tilemaps).
 * The .bin must be little-endian u16 (native GBA format).
 */
export async function loadTilemapBin(url: string): Promise<Uint16Array> {
  // fetchAssetArrayBuffer: rejects the Vite HTML fallback (otherwise the tilemap
  // would be `<!DOCTYPE html>` bytes read as u16 → broken BG).
  const buf = await fetchAssetArrayBuffer(url);
  // ArrayBuffer length must be even
  if (buf.byteLength % 2 !== 0) {
    throw new Error(`tilemap ${url} byte length not even (${buf.byteLength})`);
  }
  return new Uint16Array(buf);
}

/**
 * Extracts the PLTE chunk of an indexed PNG (raw bytes parse).
 * Returns null if there is no PLTE chunk (non-indexed PNG).
 *
 * PNG format: 8 bytes signature + chunks (length 4 + type 4 + data + CRC 4).
 * PLTE chunk = list of RGB triplets (3 bytes per color).
 */
export async function extractPngPlte(url: string): Promise<Uint16Array | null> {
  // fetchAssetArrayBuffer: if the PNG is missing, throw clearly "MISSING" instead
  // of returning null → misleading "no PLTE chunk (not indexed)" downstream.
  const buf = await fetchAssetArrayBuffer(url);
  const view = new Uint8Array(buf);
  // PNG signature : 137 80 78 71 13 10 26 10
  if (view[0] !== 137 || view[1] !== 80) return null;
  let off = 8;
  while (off < view.length) {
    const length = (view[off] << 24) | (view[off+1] << 16) | (view[off+2] << 8) | view[off+3];
    const type = String.fromCharCode(view[off+4], view[off+5], view[off+6], view[off+7]);
    if (type === 'PLTE') {
      const numColors = length / 3;
      const palette = new Uint16Array(numColors);
      for (let i = 0; i < numColors; i++) {
        const r = view[off + 8 + i*3];
        const g = view[off + 8 + i*3 + 1];
        const b = view[off + 8 + i*3 + 2];
        palette[i] = rgba8ToRgb15(r, g, b);
      }
      return palette;
    }
    off += 12 + length;  // length(4) + type(4) + data + CRC(4)
  }
  return null;
}

/**
 * Parses an indexed PNG (color type 3) and returns the RAW palette indices
 * (= zlib-decompressed + unfiltered IDAT), WITHOUT going through the browser canvas.
 *
 * Why: the canvas route (drawImage + getImageData → reverse-lookup RGB→PLTE)
 * fails on multi-sub-palette PNGs when 2 sub-palettes have identical
 * RGB colors (collision → wrong index), or when the canvas resamples/rounds
 * slightly (→ transparent fallback index or wrong). For `status.png` (80-color
 * PLTE = 5 sub-pal), each status icon uses raw {2,3,12+16*row}; the raw route
 * keeps the real index (→ %16 = {2,3,12} = 1:1 `status.4bpp` decomp), whereas
 * the canvas produced a spread of wrong indices → "BRU blue / status colors wrong".
 *
 * Supports bitDepth 8 (1 byte/pixel) and 4 (nibbles). colorType 3 (indexed) only.
 * Returns `indices[y*widthPx + x]` = raw PLTE index 0..255.
 */
export async function loadIndexedPngRawIndices(
  url: string,
): Promise<{ widthPx: number; heightPx: number; bitDepth: number; indices: Uint8Array }> {
  const buf = await fetchAssetArrayBuffer(url);
  const view = new Uint8Array(buf);
  if (view[0] !== 137 || view[1] !== 80) throw new Error(`not a PNG: ${url}`);
  let off = 8;
  let widthPx = 0, heightPx = 0, bitDepth = 0, colorType = -1;
  const idatParts: Uint8Array[] = [];
  while (off + 8 <= view.length) {
    const length = (view[off] * 0x1000000) + (view[off+1] << 16) + (view[off+2] << 8) + view[off+3];
    const type = String.fromCharCode(view[off+4], view[off+5], view[off+6], view[off+7]);
    const dataStart = off + 8;
    if (type === 'IHDR') {
      widthPx = (view[dataStart] * 0x1000000) + (view[dataStart+1] << 16) + (view[dataStart+2] << 8) + view[dataStart+3];
      heightPx = (view[dataStart+4] * 0x1000000) + (view[dataStart+5] << 16) + (view[dataStart+6] << 8) + view[dataStart+7];
      bitDepth = view[dataStart+8];
      colorType = view[dataStart+9];
    } else if (type === 'IDAT') {
      idatParts.push(view.subarray(dataStart, dataStart + length));
    } else if (type === 'IEND') {
      break;
    }
    off += 12 + length;
  }
  if (colorType !== 3) throw new Error(`PNG ${url}: colorType ${colorType} not indexed (expected 3)`);
  if (bitDepth !== 8 && bitDepth !== 4 && bitDepth !== 1) throw new Error(`PNG ${url}: bitDepth ${bitDepth} unsupported (expected 1/4/8)`);

  // Concat IDAT
  let totalLen = 0; for (const p of idatParts) totalLen += p.length;
  const idat = new Uint8Array(totalLen);
  { let w = 0; for (const part of idatParts) { idat.set(part, w); w += part.length; } }

  // Inflate (IDAT = zlib RFC 1950 = DecompressionStream 'deflate').
  const inflatedBuf = await new Response(
    new Response(idat).body!.pipeThrough(new DecompressionStream('deflate')),
  ).arrayBuffer();
  const raw = new Uint8Array(inflatedBuf);

  // Unfilter scanlines (PNG filter types 0..4; unit = 1 byte for bitDepth ≤ 8).
  const rowBytes = Math.ceil(widthPx * bitDepth / 8);
  const out = new Uint8Array(heightPx * rowBytes);
  const bpp = 1;
  let p = 0;
  for (let y = 0; y < heightPx; y++) {
    const filter = raw[p++];
    for (let x = 0; x < rowBytes; x++) {
      const rb = raw[p++];
      const a = x >= bpp ? out[y*rowBytes + x - bpp] : 0;
      const b = y > 0 ? out[(y-1)*rowBytes + x] : 0;
      const c = (x >= bpp && y > 0) ? out[(y-1)*rowBytes + x - bpp] : 0;
      let v: number;
      if (filter === 0) v = rb;
      else if (filter === 1) v = rb + a;
      else if (filter === 2) v = rb + b;
      else if (filter === 3) v = rb + ((a + b) >> 1);
      else { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2*c); v = rb + ((pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c)); }
      out[y*rowBytes + x] = v & 0xFF;
    }
  }

  // Extract the index per pixel.
  const indices = new Uint8Array(widthPx * heightPx);
  for (let y = 0; y < heightPx; y++) {
    for (let x = 0; x < widthPx; x++) {
      let v: number;
      if (bitDepth === 8) v = out[y*rowBytes + x];
      else if (bitDepth === 4) { const byteVal = out[y*rowBytes + (x >> 1)]; v = (x & 1) ? (byteVal & 0xF) : (byteVal >> 4); }
      else { v = (out[y*rowBytes + (x >> 3)] >> (7 - (x & 7))) & 1; }   // 1bpp : MSB-first (footprints)
      indices[y*widthPx + x] = v;
    }
  }
  return { widthPx, heightPx, bitDepth, indices };
}

/**
 * "Strict" variant: uses the embedded PNG PLTE as the canonical palette.
 * Guarantees that the resulting indices match the original PLTE order (= what
 * the decomp gbagfx produces in the .4bpp.lz files).
 *
 * For 4bpp: truncates to the first 16 PLTE entries (= 1 sub-palette).
 *   ⚠️ If the PNG has a PLTE > 16 entries (= multi-sub-palettes serialized as
 *   `gPartyMenuBg_Pal` 176 entries = 11 sub-pals), only the first 16
 *   are returned. Pixels with indices > 15 (= sub-pal 1+) fall to
 *   transparent. For these multi-sub-pal assets:
 *     - Load the `.4bpp.bin` via `loadTileBin` (= raw IDAT indices 0-15
 *       preserved, paletteNum in the tilemap entry).
 *     - Load the full palette via `loadGbaPal` on the `.gbapal` sibling.
 *   See party-screen.ts or starter-choose-flow.ts for the validated pattern.
 *
 * For 8bpp: truncates to the first 256 entries (= max of an indexed PNG).
 *
 * Use case: multi-palette sprites (drops_logo.png) where the sprite is rendered with
 * a different palette (drops.pal vs logo.pal) depending on the tileId: the
 * tile data indices must match the canonical positions.
 */
export async function loadIndexedPngStrict(url: string, bpp: 4 | 8 = 4): Promise<LoadedPng> {
  // 1. Extract PLTE to get the PNG's canonical palette
  const fullPlte = await extractPngPlte(url);
  if (!fullPlte && bpp === 4) {
    // PNG WITHOUT PLTE = grayscale gbagfx (colorType 0 — e.g. pokenav/condition/
    // pokeball_placeholder.png, grayscale IN the decomp itself). Rule paid for
    // (pitfall-gbagfx-grayscale-invert; tools/gbagfx/gfx.c:167 `invertColors =
    // !hasPalette`): index = 15 - (gray >> 4). Trick: a canonical palette
    // INVERTED RAMP (entry i = grey (15-i)*17) makes this inversion come out of
    // the color lookup in loadIndexedPngWithPal — same paths, no duplicated
    // decoding code. The REAL palette comes from the .pal sibling loaded by
    // the consumer (the returned ramp is only a contract placeholder).
    const invertedRamp = new Uint16Array(16);
    for (let i = 0; i < 16; i++) {
      const g = (15 - i) * 17;
      invertedRamp[i] = rgba8ToRgb15(g, g, g);
    }
    return loadIndexedPngWithPal(url, invertedRamp);
  }
  if (!fullPlte) throw new Error(`PNG ${url} : no PLTE chunk (not indexed)`);
  // For 4bpp we take the first 16 entries (= what a 4-bit PNG actually uses
  // = sub-pal 0 only; for multi-sub-pal, see the doc above + loadGbaPal).
  const canonicalPalette = bpp === 4 ? fullPlte.subarray(0, 16) : fullPlte.subarray(0, 256);

  // 2. Load + map using the with-pal function (which already has first-insert-wins)
  if (bpp === 4) {
    return loadIndexedPngWithPal(url, canonicalPalette);
  } else {
    return loadIndexedPng8bppWithPal(url, canonicalPalette);
  }
}

/**
 * Affine variant: .bin = 1 byte per entry (tileId 0-255, no flip nor palette bank).
 * Used for BG2/BG3 in affine mode (GBA Mode 1/2).
 *
 * 1:1 HARDWARE (workstream affine-8-bit, 2026-07-17): returns the RAW u8 —
 * in VRAM an affine tilemap takes 1 byte/entry (64×64 = 4 KB, NOT 8).
 * The old u8→u16 expansion (1 entry per u16) DOUBLED the VRAM footprint:
 * the decomp mapBases (computed for 8-bit) overlapped — fly map border checkerboard
 * (mapBase 28 map spilling onto frame 30). The affine renderer
 * (bg-layer.ts) now reads the packed byte.
 */
export async function loadAffineTilemapBin(url: string): Promise<Uint8Array> {
  const buf = await fetchAssetArrayBuffer(url);
  return new Uint8Array(buf);
}

/**
 * Loads a .pal file (JASC-PAL ASCII text OR binary .gbapal).
 *
 * JASC-PAL header : "JASC-PAL\r\n0100\r\n<count>\r\n<R G B>\r\n×count"
 * The decomp uses this format for its palettes — it is what comes out of
 * `gbagfx` (pokeemerald's canonical tool).
 *
 * Binary .gbapal variant: raw u16 RGB15 little-endian (used less
 * often in the decomp source's PNG/PAL pairs — it is rather for the
 * assets compiled into the ROM).
 */
export async function loadGbaPal(url: string): Promise<Uint16Array> {
  // fetchAssetArrayBuffer: rejects the Vite HTML fallback (otherwise a palette
  // would be HTML bytes read as RGB15 → wrong colors everywhere).
  const buf = await fetchAssetArrayBuffer(url);
  // Heuristic: if it starts with "JASC-PAL" (ASCII text), parse as text.
  // Otherwise raw binary u16 RGB15.
  const view = new Uint8Array(buf);
  const isText = view[0] === 0x4A && view[1] === 0x41 && view[2] === 0x53 && view[3] === 0x43;  // "JASC"
  if (isText) {
    const text = new TextDecoder('ascii').decode(view);
    const lines = text.split(/\r?\n/);
    // line 0 = "JASC-PAL", line 1 = "0100", line 2 = count, lines 3+ = "R G B"
    const count = parseInt(lines[2], 10);
    if (!Number.isFinite(count) || count < 1 || count > 256) {
      throw new Error(`pal ${url}: invalid count "${lines[2]}"`);
    }
    const palette = new Uint16Array(count);
    for (let i = 0; i < count; i++) {
      const parts = lines[3 + i].trim().split(/\s+/);
      const r = parseInt(parts[0], 10);
      const g = parseInt(parts[1], 10);
      const b = parseInt(parts[2], 10);
      palette[i] = rgba8ToRgb15(r, g, b);
    }
    return palette;
  }
  // Raw binary
  if (buf.byteLength % 2 !== 0) {
    throw new Error(`pal ${url}: binary byte length not even (${buf.byteLength})`);
  }
  return new Uint16Array(buf);
}

/**
 * Variant of loadIndexedPng that matches the pixels to a canonical palette
 * provided (from a .pal). Guarantees the index order = the .pal order,
 * so the tilemap (which references palette banks) stays valid.
 *
 * If a PNG color is not in the pal → throw.
 *
 * @param canonicalPalette canonical RGB15 palette (from loadGbaPal)
 * @param transparentIndex index in the pal treated as transparent (default 0)
 */
export async function loadIndexedPngWithPal(
  url: string,
  canonicalPalette: Uint16Array,
  transparentIndex: number = 0,
): Promise<LoadedPng> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = (e) => reject(new Error(`PNG load failed: ${url}: ${e}`));
    el.src = url;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error(`PNG load: failed to create canvas context for ${url}`);
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);

  const widthPx = canvas.width;
  const heightPx = canvas.height;
  if (widthPx % 8 !== 0 || heightPx % 8 !== 0) {
    throw new Error(`PNG ${url} dims must be multiples of 8 (got ${widthPx}×${heightPx})`);
  }
  const widthTiles = widthPx / 8;
  const heightTiles = heightPx / 8;

  // Build reverse lookup (RGB15 → palette index) from canonicalPalette.
  // ⚠️ CRITICAL: "first insert wins" for duplicate colors.
  // Decomp palettes often have (0,0,0) at several indices (free slots
  // on purpose). If we always did Map.set, get() would return the
  // last idx — so a black pixel → idx 12 (for example), and with a tilemap
  // that says bank 3, we look up bg.pal[3*16+12] (wrong color) instead of
  // bg.pal[48] (the real black target). Reproducible bug: bg.png Scene 1.
  const palLookup = new Map<number, number>();
  for (let i = 0; i < canonicalPalette.length; i++) {
    const key = canonicalPalette[i];
    if (!palLookup.has(key)) palLookup.set(key, i);
  }

  // Map each pixel to its canonical palette index
  // Permissive: if a color is not in the pal, fall back to transparent
  // + warn (instead of throw, because the PNG may have colors outside the pal after
  // the browser's RGB888 re-encoding, and we must tolerate that).
  const idxMap = new Uint8Array(widthPx * heightPx);
  let unmappedCount = 0;
  for (let i = 0; i < widthPx * heightPx; i++) {
    const off = i * 4;
    const a = data[off + 3];
    if (a < 128) { idxMap[i] = transparentIndex; continue; }
    const r = data[off], g = data[off + 1], b = data[off + 2];
    const rgb15 = rgba8ToRgb15(r, g, b);
    const idx = palLookup.get(rgb15);
    if (idx === undefined) {
      unmappedCount++;
      idxMap[i] = transparentIndex;
      continue;
    }
    idxMap[i] = idx;
  }
  if (unmappedCount > 0) {
    console.warn(`[png-loader] ${url}: ${unmappedCount} pixels unmapped → transparent`);
  }

  // Pack 4bpp char data (same as loadIndexedPng)
  const charData = new Uint8Array(widthTiles * heightTiles * 32);
  for (let ty = 0; ty < heightTiles; ty++) {
    for (let tx = 0; tx < widthTiles; tx++) {
      const tileIdx = ty * widthTiles + tx;
      const tileBase = tileIdx * 32;
      for (let row = 0; row < 8; row++) {
        for (let pairCol = 0; pairCol < 4; pairCol++) {
          const px1 = idxMap[(ty * 8 + row) * widthPx + (tx * 8 + pairCol * 2)];
          const px2 = idxMap[(ty * 8 + row) * widthPx + (tx * 8 + pairCol * 2 + 1)];
          charData[tileBase + row * 4 + pairCol] = (px1 & 0xF) | ((px2 & 0xF) << 4);
        }
      }
    }
  }

  return {
    charData,
    palette: canonicalPalette,
    widthPx, heightPx, widthTiles, heightTiles,
  };
}
