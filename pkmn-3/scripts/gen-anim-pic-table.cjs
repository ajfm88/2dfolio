const { decompRoot: getDecompRoot, projectRoot: localProjectRoot } = require('./lib/decomp-root.cjs');
const { resolve: resolveS2Path } = require('node:path');
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
const resolveProject = (...parts) => resolveS2Path(localProjectRoot, ...parts);
// BATTLE ANIMS PIPELINE « DECOMP-DIRECT » (user directive 2026-06-13: « use the
// decomp's palettes — if that causes a problem, the problem is us »).
// 1. COPY AS-IS of the sources (png + .pal JASC) from graphics/battle_anims/sprites/
//    to public/decomp/em/battle_anims/sprites-src/ — ZERO conversion at build time.
// 2. GENERATES src/data/battle_anim.ts (1:1 mirror of src/data/battle_anim.h) from
//    gBattleAnimPicTable + gBattleAnimPaletteTable (src/data/battle_anim.h):
//    tag → { gfxFile (png to decode at runtime), size (ROM load), palFile
//    (png→PLTE or .pal JASC of the PAL SYMBOL — cross recolors resolved), concat }.
// Decoding happens AT RUNTIME through the game's already-proven decoders
// (png-loader.ts: loadTileBin/loadIndexedPngStrict — same paths as the
// mons/balls → color convention guaranteed consistent with the compositor).
// Usage: node scripts/gen-anim-pic-table.cjs
const fs = require('node:fs');
const path = require('node:path');

const DECOMP = resolveDecomp('');
const SRC_DIR = path.join(DECOMP, 'graphics', 'battle_anims', 'sprites');
const OUT_DIR = resolveProject('public/decomp/em/battle_anims/sprites-src');
// 1:1 decomp mirror path (src/data/battle_anim.h → src/data/battle_anim.ts).
const TABLE_OUT = resolveProject('src/data/battle_anim.ts');

// ── decomp tables ────────────────────────────────────────────────────────────
const dataH = fs.readFileSync(path.join(DECOMP, 'src', 'data', 'battle_anim.h'), 'utf8');
const picEntries = []; // order = tag value (ANIM_SPRITES_START + index)
for (const m of (/gBattleAnimPicTable\[\]\s*=\s*\{([\s\S]*?)\n\};/.exec(dataH))[1].matchAll(/\{(\w+),\s*(0x[0-9A-Fa-f]+|\d+),\s*(\w+)\}/g)) {
  picEntries.push({ gfxSym: m[1], size: parseInt(m[2], m[2].startsWith('0x') ? 16 : 10), tag: m[3] });
}
// ⚠ 1:1: BOTH C tables are indexed BY POSITION (GET_TRUE_SPRITE_INDEX),
// not by name — vanilla even has a copy-paste {gBattleAnimSpritePal_SapDrip2,
// ANIM_TAG_SAP_DRIP} at the position of SAP_DRIP_2 (battle_anim.h:1352). So we zip
// by INDEX (the tag-name of the palette table is NOT reliable).
const palByIndex = [];
for (const m of (/gBattleAnimPaletteTable\[\]\s*=\s*\{([\s\S]*?)\n\};/.exec(dataH))[1].matchAll(/\{(\w+),\s*(\w+)\}/g)) {
  palByIndex.push(m[1]);
}
// symbol → source file (graphics-data.ts, generated 1:1 from the decomp)
const gd = fs.readFileSync(resolveProject('src/engine/decomp-data/src/graphics-data.ts'), 'utf8');
const symToPath = new Map();
for (const m of gd.matchAll(/'(\w+)':\s*\{\s*path:\s*'([^']+)'/g)) {
  if (!symToPath.has(m[1])) symToPath.set(m[1], m[2]); // first one wins (any duplicates reported)
}
// concats .mk (spark.4bpp = spark_0 + spark_1, etc.)
const mk = fs.readFileSync(path.join(DECOMP, 'graphics_file_rules.mk'), 'utf8');
const concats = new Map();
for (const m of mk.matchAll(/\$\(BTLANMSPRGFXDIR\)\/(\w+)\.4bpp:\s*((?:\$\(BTLANMSPRGFXDIR\)\/\w+\.4bpp\s*\\?\s*)+)/g)) {
  concats.set(m[1], [...m[2].matchAll(/\$\(BTLANMSPRGFXDIR\)\/(\w+)\.4bpp/g)].map((x) => x[1]));
}

// ── 1. copy AS-IS ────────────────────────────────────────────────────────────
fs.mkdirSync(OUT_DIR, { recursive: true });
let copied = 0;
for (const f of fs.readdirSync(SRC_DIR)) {
  if (!/\.(png|pal)$/.test(f)) continue;
  const src = path.join(SRC_DIR, f);
  const dst = path.join(OUT_DIR, f);
  const sb = fs.readFileSync(src);
  if (!fs.existsSync(dst) || !fs.readFileSync(dst).equals(sb)) { fs.writeFileSync(dst, sb); copied++; }
}

// ── 2. TS table ──────────────────────────────────────────────────────────────
const ANIM_SPRITES_START = 10000;
const lines = [];
const warns = [];
picEntries.forEach((e, idx) => {
  const tagValue = ANIM_SPRITES_START + idx;
  const gfxRel = symToPath.get(e.gfxSym);
  if (!gfxRel) { warns.push(`${e.tag}: gfxSym ${e.gfxSym} without file (graphics-data)`); return; }
  const gfxBase = path.basename(gfxRel).replace(/\.(png|4bpp)$/, '');
  // gfx: a single png OR a list of png (.mk concat, ROM order)
  const gfxFiles = concats.has(gfxBase) ? concats.get(gfxBase).map((p) => p + '.png') : [path.basename(gfxRel)];
  for (const gf of gfxFiles) {
    if (!fs.existsSync(path.join(SRC_DIR, gf))) warns.push(`${e.tag}: source gfx ${gf} MISSING`);
  }
  const palSym = palByIndex[idx] ?? null;
  let palFile = null;
  if (palSym) {
    const palRel = symToPath.get(palSym);
    if (!palRel) warns.push(`${e.tag}: palSym ${palSym} without file`);
    else {
      palFile = path.basename(palRel);
      if (!fs.existsSync(path.join(SRC_DIR, palFile))) warns.push(`${e.tag}: source pal ${palFile} MISSING`);
    }
  }
  lines.push(`  ${tagValue}: { tag: '${e.tag}', gfx: [${gfxFiles.map((f) => `'${f}'`).join(', ')}], size: 0x${e.size.toString(16)}, pal: ${palFile ? `'${palFile}'` : 'null'} },`);
});

const header = `// AUTO-GENERATED by scripts/gen-anim-pic-table.cjs — DO NOT EDIT.
// 1:1 decomp src/data/battle_anim.h: gBattleAnimPicTable + gBattleAnimPaletteTable
// (+ graphics_file_rules.mk for the concatenated gfx, e.g. spark = spark_0+spark_1).
// gfx = decomp SOURCE png (copied AS-IS into public/decomp/em/battle_anims/sprites-src/),
// decoded AT RUNTIME by png-loader (the same color chain as the mons/balls).
// size = bytes loaded by the ROM (LZ77 decompressed) — truncate/pad the 4bpp.
// pal = file of the PAL SYMBOL at the SAME POSITION in gBattleAnimPaletteTable
// (the C indexing is by position — the palette table's tag name is not
// reliable, cf. the vanilla copy-paste {SapDrip2, ANIM_TAG_SAP_DRIP} :1352).

export interface AnimPicEntry {
  tag: string;
  gfx: readonly string[];
  size: number;
  pal: string | null;
}

export const G_BATTLE_ANIM_PIC_TABLE: Readonly<Record<number, AnimPicEntry>> = {
`;
fs.writeFileSync(TABLE_OUT, header + lines.join('\n') + '\n};\n');
console.log(`copied/updated: ${copied} files → sprites-src/ · table: ${lines.length} entries → src/data/battle_anim.ts`);
if (warns.length) { console.log('⚠ warnings:'); warns.forEach((w) => console.log('  ' + w)); }
