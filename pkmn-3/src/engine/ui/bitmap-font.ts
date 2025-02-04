import Phaser from 'phaser';

/**
 * Variable-width text rendering from latin_normal.png.
 *
 * latin_normal.png = 256×512, 16 cols × 32 rows of 16×16 cells (the top
 * half is used for bytes 0x00-0xFF). We determine the width
 * of each glyph by scanning the non-transparent pixels (after
 * alpha-processing), then render with a variable step = width + 1px.
 */

const CELL_W = 16;
const CELL_H = 16;
const COLS = 16;
// LINE_H = maxLetterHeight FONT_NORMAL decomp (text.c:134). Old code = 15 (1 px
// too tight between lines). 16 matches `gFonts[FONT_NORMAL].maxLetterHeight = 16`
// + `lineSpacing = 0` of the decomp.
const LINE_H = 16;
const CHAR_GAP = 0; // letterSpacing decomp = 0 for FONT_NORMAL (text.c:135)

const FONT_KEY = 'ui-font-latin-normal';
const FONT_URL = '/decomp/em/ui/fonts/latin_normal.png';
const FONT_A_KEY = 'ui-font-a';
const CHARMAP_KEY = 'ui-charmap';
const CHARMAP_URL = '/decomp/em/ui/charmap.json';
const WIDTHS_KEY = 'font-widths';

// Module-level widths cache. `scene.registry` is PER-SCENE in Phaser, so
// if BirchSpeech sets up its widths and then NamingScene re-sets up, each registry is
// isolated. Keeping it at module level guarantees a single source of truth.
let MODULE_WIDTHS: Uint8Array | null = null;
let MODULE_WIDTHS_SOURCE: 'decomp-table' | 'pixel-scan' | null = null;
// Decomp table `gFontNormalLatinGlyphWidths` extracted by scripts/extract-font-widths.mjs.
// ABSOLUTE source of truth for the cursor advance (currentX += width). The scan
// pixel only gives the VISIBLE width, but the decomp advances by the width of the
// CELL allocated to the glyph (visible + built-in padding). E.g. "!" visible = 2 px,
// table = 4 → 2 px of natural gap after. Without this table, the next-page arrow
// sticks to the text instead of having the native GBA gap.
const FONT_WIDTHS_TABLE_KEY = 'font-widths-table';
const FONT_WIDTHS_TABLE_URL = '/decomp/em/ui/font-widths.json';

export function preloadBitmapFont(scene: Phaser.Scene) {
  scene.load.image(FONT_KEY, FONT_URL);
  scene.load.json(CHARMAP_KEY, CHARMAP_URL);
  scene.load.json(FONT_WIDTHS_TABLE_KEY, FONT_WIDTHS_TABLE_URL);
}

/**
 * Processes the PNG with alpha + computes the width table for each byte.
 * Width = column of the last non-transparent pixel + 1 (or 3 for space).
 */
export function setupBitmapFont(scene: Phaser.Scene): void {
  // ─── Widths: 1:1 decomp via the extracted table ─────────────────────────────────
  // `gFontNormalLatinGlyphWidths[256]` (fonts.c:148) = the ONLY source of truth
  // for cursor advance. The pixel scan gave the visible width (≠ advance),
  // which made the next-page arrow stick to the text.
  if (!MODULE_WIDTHS || MODULE_WIDTHS_SOURCE !== 'decomp-table') {
    const tableJson = scene.cache.json.get(FONT_WIDTHS_TABLE_KEY) as
      | { normal?: number[] } | undefined;
    const decompTable = tableJson?.normal;
    if (decompTable && decompTable.length >= 256) {
      const widths = new Uint8Array(256);
      for (let byte = 0; byte < 256; byte++) widths[byte] = decompTable[byte] || 3;
      MODULE_WIDTHS = widths;
      MODULE_WIDTHS_SOURCE = 'decomp-table';
    }
  }

  // ─── Texture: process the PNG once (BG alpha-fix) ───────────────────────
  if (scene.textures.exists(FONT_A_KEY)) return;

  const img = scene.textures.get(FONT_KEY).getSourceImage() as HTMLImageElement;
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  const p = d.data;
  // BG color sampled at the CENTRE of cell 0 (= byte 0 = space = pure BG). Pixel(0,0)
  // does NOT work with a TRNS chunk: alpha=0 but RGB may be a bogus (0,0,0).
  const sampleOffset = (Math.floor(CELL_H / 2) * c.width + Math.floor(CELL_W / 2)) * 4;
  const tr = p[sampleOffset], tg = p[sampleOffset + 1], tb = p[sampleOffset + 2];
  for (let i = 0; i < p.length; i += 4) {
    if (p[i] === tr && p[i + 1] === tg && p[i + 2] === tb) p[i + 3] = 0;
  }
  ctx.putImageData(d, 0, 0);
  scene.textures.addCanvas(FONT_A_KEY, c);

  // Fallback widths via pixel scan IF the decomp table is absent (edge case at boot).
  if (!MODULE_WIDTHS) {
    const widths = new Uint8Array(256);
    const W = c.width;
    for (let byte = 0; byte < 256; byte++) {
      const col = byte % COLS;
      const row = Math.floor(byte / COLS);
      const x0 = col * CELL_W;
      const y0 = row * CELL_H;
      let maxX = -1;
      for (let y = 0; y < CELL_H; y++) {
        for (let x = 0; x < CELL_W; x++) {
          const alpha = p[((y0 + y) * W + (x0 + x)) * 4 + 3];
          if (alpha > 0 && x > maxX) maxX = x;
        }
      }
      widths[byte] = maxX >= 0 ? (maxX + 1) : 3;
    }
    MODULE_WIDTHS = widths;
    MODULE_WIDTHS_SOURCE = 'pixel-scan';
  }
}

/** Access to the module-level widths (single source of truth, not per-scene). */
function getWidths(): Uint8Array | null { return MODULE_WIDTHS; }

function charWidth(ch: string, charmap: Record<string, number>, widths: Uint8Array): number {
  const byte = charmap[ch] ?? charmap[' '] ?? 0;
  return (widths[byte] || 3) + CHAR_GAP;
}

function stringWidth(s: string, charmap: Record<string, number>, widths: Uint8Array): number {
  let w = 0;
  for (const ch of s) w += charWidth(ch, charmap, widths);
  return w;
}

/** Public helper: measures the pixel width of the last wrapping line of
 *  `text` at render with maxWidth. Used by DialogueBox to position
 *  the "next" arrow just after the last displayed character (1:1 decomp). */
export function measureLastLine(scene: Phaser.Scene, text: string, maxWidth: number): { width: number; lineIndex: number } {
  const charmap = scene.cache.json.get(CHARMAP_KEY) as Record<string, number>;
  const widths = getWidths();
  if (!charmap || !widths) return { width: 0, lineIndex: 0 };
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  const spaceW = charWidth(' ', charmap, widths);
  for (const para of paragraphs) {
    if (!para) { lines.push(''); continue; }
    const words = para.split(' ');
    let cur = '';
    let curW = 0;
    for (const w of words) {
      const ww = stringWidth(w, charmap, widths);
      const needed = cur ? curW + spaceW + ww : ww;
      if (needed > maxWidth && cur) { lines.push(cur); cur = w; curW = ww; }
      else { cur = cur ? cur + ' ' + w : w; curW = needed; }
    }
    if (cur) lines.push(cur);
  }
  if (lines.length === 0) return { width: 0, lineIndex: 0 };
  return { width: stringWidth(lines[lines.length - 1], charmap, widths), lineIndex: lines.length - 1 };
}

/**
 * Rendering options for a text (minimal palette remap on the web side).
 */
export interface RenderTextOpts {
  /**
   * If true, makes the WHITE pixels transparent (font palette idx 3).
   *
   * Why: in the decomp, font_idx 3 = "BG fill of the glyph", which is
   * remapped at render time via TextPrinter to the window's bg color
   * (often TEXT_COLOR_TRANSPARENT for cursor/menu).
   *
   * Our PNG loads with idx 3 = (255,255,255) opaque. Without the flag, we keep
   * the white → fine on a white dialog, but the cursor ▶ becomes a white square
   * that turns black with setTint. With the flag: white square → transparent
   * → the cursor is a true triangle.
   */
  transparentizeWhite?: boolean;
  /**
   * If true (DEFAULT), remaps the colours of the font PNG to the
   * "dialog text" colours of the decomp via TextPrinter:
   *   - font idx 1 (PNG dark gray 56,56,56)  → output WHITE (255,255,255) = invisible on a white bg
   *   - font idx 2 (PNG light gray 216,216,216) → output DARK GRAY (96,96,96) = visible OUTLINE
   *
   * This remap reproduces `sTextColors[] = { TEXT_DYNAMIC_COLOR_6, TEXT_COLOR_WHITE,
   * TEXT_COLOR_DARK_GRAY }` of the decomp (menu.c:110) where the BODY is invisible white
   * and the SHADOW is visible dark gray. Otherwise the text has a light gray halo.
   */
  authenticColors?: boolean;
}

/**
 * Renders a multi-line variable-width text onto a canvas, ready to be used
 * as a Phaser texture.
 */
export function renderTextToCanvas(
  scene: Phaser.Scene,
  text: string,
  maxWidth: number,
  opts: RenderTextOpts = {},
): HTMLCanvasElement {
  const charmap = scene.cache.json.get(CHARMAP_KEY) as Record<string, number>;
  const widths = getWidths();
  if (!widths) throw new Error('[bitmap-font] widths not initialized — call setupBitmapFont(scene) before render');
  const fontCanvas = scene.textures.get(FONT_A_KEY).getSourceImage() as HTMLCanvasElement;

  const paragraphs = text.split('\n');
  const lines: string[] = [];
  const spaceW = charWidth(' ', charmap, widths);
  for (const para of paragraphs) {
    if (!para) { lines.push(''); continue; }
    const words = para.split(' ');
    let cur = '';
    let curW = 0;
    for (const w of words) {
      const ww = stringWidth(w, charmap, widths);
      const needed = cur ? curW + spaceW + ww : ww;
      if (needed > maxWidth && cur) { lines.push(cur); cur = w; curW = ww; }
      else { cur = cur ? cur + ' ' + w : w; curW = needed; }
    }
    if (cur) lines.push(cur);
  }

  const canvasW = Math.max(1, Math.min(
    maxWidth,
    Math.max(...lines.map(l => stringWidth(l, charmap, widths)))
  ));
  const canvasH = Math.max(1, lines.length * LINE_H);
  const out = document.createElement('canvas');
  out.width = canvasW;
  out.height = canvasH;
  const octx = out.getContext('2d')!;

  for (let ly = 0; ly < lines.length; ly++) {
    let x = 0;
    for (const ch of lines[ly]) {
      const byte = charmap[ch] ?? charmap[' '] ?? 0;
      const col = byte % COLS;
      const row = Math.floor(byte / COLS);
      octx.drawImage(
        fontCanvas,
        col * CELL_W, row * CELL_H, CELL_W, CELL_H,
        x, ly * LINE_H, CELL_W, CELL_H
      );
      x += charWidth(ch, charmap, widths);
    }
  }

  // Post-process: reproduces the decomp's TextPrinter pipeline.
  //
  // Encoding font tile (cf. src/text.c GenerateFontHalfRowLookupTable l.363):
  //   - tile value 0 → bg slot   (palette[bgColor])
  //   - tile value 1 → fg slot   (palette[fgColor])
  //   - tile value 2 → shadow slot (palette[shadowColor])
  // PNG indexed idx 0/1/2/3 maps to: transparent / fg slot / shadow slot / bg slot.
  //
  // sFontInfos[FONT_NORMAL] (src/text.c:131): { fgColor=2, bgColor=1, shadowColor=3 }
  // gMessageBox_Pal: palette[1]=(248,248,248) white, palette[2]=(96,96,96) dark gray,
  //                   palette[3]=(208,208,200) cream
  //
  // So:
  //   - PNG idx 1 (56,56,56) → palette[fg=2] (96,96,96) DARK GRAY = visible body
  //   - PNG idx 2 (216,216,216) → palette[shadow=3] (208,208,200) CREAM = subtle shadow
  //   - PNG idx 3 (255,255,255) → palette[bg=1] (248,248,248) WHITE = matches dialog interior
  //
  // transparentizeWhite (cursor): idx 3 → alpha=0 instead of white (to avoid
  // the visible white square that turns black with setTint).
  const needsPostProcess = opts.transparentizeWhite || opts.authenticColors;
  if (needsPostProcess) {
    const data = octx.getImageData(0, 0, out.width, out.height);
    const p = data.data;
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] === 0) continue;
      const r = p[i], g = p[i + 1], b = p[i + 2];
      // Cursor: idx 3 (white) → alpha=0 BEFORE the remap.
      if (opts.transparentizeWhite && r === 255 && g === 255 && b === 255) {
        p[i + 3] = 0;
        continue;
      }
      if (opts.authenticColors) {
        if (r === 56 && g === 56 && b === 56) {
          // body dark → palette[fg=2]
          p[i] = 96; p[i + 1] = 96; p[i + 2] = 96;
        } else if (r === 216 && g === 216 && b === 216) {
          // shadow light gray → palette[shadow=3] cream (subtle, almost invisible)
          p[i] = 208; p[i + 1] = 208; p[i + 2] = 200;
        } else if (r === 255 && g === 255 && b === 255) {
          // bg fill white → TRANSPARENT (instead of remapping to cream).
          // The decomp GBA paints the bg layer in idx 1 = white (248,248,248), which
          // matches the interior of the textbox. On the web, the browser may show
          // a slight difference in tint → we make it transparent to reveal
          // the textbox interior directly below.
          p[i + 3] = 0;
        }
      }
    }
    octx.putImageData(data, 0, 0);
  }

  return out;
}
