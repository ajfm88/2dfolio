const { decompRoot: getDecompRoot, projectRoot: localProjectRoot } = require('./../lib/decomp-root.cjs');
const { resolve: resolveS2Path } = require('node:path');
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * scripts/m4a-data/build-sound-region.cjs — generates the WHOLE ROM region of
 * data/sound_data.s from the decomp's sources and diffs it byte by byte against
 * the matching ROM:
 *   voice_groups.inc (196 includes, nested cry_tables.inc) →
 *   keysplit_tables.inc → programmable_wave_data.inc →
 *   music_player_table.inc → song_table.inc (+dummy_song_header) →
 *   direct_sound_data.inc (544 .incbin: .wav → wav2agb.cjs in memory).
 *
 *   node scripts/m4a-data/build-sound-region.cjs [--emit blob.bin index.json]
 *
 * Anchor: base = ROM address of gSongTable (0x086B49F0, validated by
 * validate-songs.cjs) - offset of gSongTable in the generated stream. All internal
 * pointers (samples, keysplits, subgroups, cries) resolve against this base → absolute
 * ROM addresses identical to the decomp link.
 *
 * ⚠️ Documented exemption: gMPlayTable (music_player_table.inc, 48 bytes)
 * contains the GBA RAM addresses of gMPlayInfo_x and gMPlayTrack_x — unresolvable
 * without the GBA link and NEVER read by the TS engine (native gMPlayTable in
 * src/music_player_table.ts). These 48 bytes are copied from the ROM (romcopy).
 *
 * The transcribed macros come from asm/macros/music_voice.inc and
 * asm/macros/m4a.inc (song, voice_*, keysplit/split, cry/cry_reverse).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { convert } = require('./wav2agb.cjs');

const DECOMP = resolveDecomp('');
const ROM_PATH = 'D:/Projet 1/rom/pokeemerald_us.gba';
const ROM_BASE = 0x08000000;
const G_SONG_TABLE_ADDR = 0x086B49F0; // validated by validate-songs.cjs

const rom = fs.readFileSync(ROM_PATH);

// ---------------- emitter ----------------
const chunks = []; // Buffers in order
let offset = 0;
const labels = new Map(); // name → stream offset
const relocs = []; // {offset, symbol} → u32 to patch (base + labels/extern)
const romcopies = []; // {offset, size} → copied from the ROM after anchoring
const fileMap = []; // {file, start} to locate the divergences

function emit(buf) {
  chunks.push(buf);
  offset += buf.length;
}
function emitBytes(...vals) {
  emit(Buffer.from(vals.map((v) => v & 0xFF)));
}
function align(pow2) {
  const a = 1 << pow2;
  const pad = (a - (offset % a)) % a;
  if (pad) emit(Buffer.alloc(pad));
}
function defLabel(name) {
  if (labels.has(name)) throw new Error(`duplicate label: ${name}`);
  labels.set(name, offset);
}
function emitPtr(symbol) {
  relocs.push({ offset, symbol });
  emit(Buffer.alloc(4));
}

// ---------------- macros music_voice.inc ----------------
// _voice_directsound: type, key, 0, pan — the pan is byte 3 (after a fixed
// .byte 0), UNLIKE the CGB voices where it is byte 2 (music_voice.inc).
function voiceDirectsound(type, [key, pan, ptr, a, d, s, r]) {
  emitBytes(type, num(key), 0, num(pan) !== 0 ? 0x80 | num(pan) : 0);
  emitPtr(ptr);
  emitBytes(num(a), num(d), num(s), num(r));
}
function voiceSquare1(type, [key, pan, sweep, duty, a, d, s, r]) {
  emitBytes(type, num(key), num(pan) !== 0 ? 0x80 | num(pan) : 0, num(sweep),
    num(duty) & 0x3, 0, 0, 0, num(a) & 0x7, num(d) & 0x7, num(s) & 0xF, num(r) & 0x7);
}
function voiceSquare2(type, [key, pan, duty, a, d, s, r]) {
  emitBytes(type, num(key), num(pan) !== 0 ? 0x80 | num(pan) : 0, 0,
    num(duty) & 0x3, 0, 0, 0, num(a) & 0x7, num(d) & 0x7, num(s) & 0xF, num(r) & 0x7);
}
function voiceProgrammableWave(type, [key, pan, ptr, a, d, s, r]) {
  emitBytes(type, num(key), num(pan) !== 0 ? 0x80 | num(pan) : 0, 0);
  emitPtr(ptr);
  emitBytes(num(a) & 0x7, num(d) & 0x7, num(s) & 0xF, num(r) & 0x7);
}
function voiceNoise(type, [key, pan, period, a, d, s, r]) {
  emitBytes(type, num(key), num(pan) !== 0 ? 0x80 | num(pan) : 0, 0,
    num(period) & 0x1, 0, 0, 0, num(a) & 0x7, num(d) & 0x7, num(s) & 0xF, num(r) & 0x7);
}

function num(s) {
  const v = s.startsWith('0x') || s.startsWith('0X') ? parseInt(s, 16) : parseInt(s, 10);
  if (Number.isNaN(v)) throw new Error(`non-numeric argument: ${s}`);
  return v;
}

// state of the keysplit/split macros (m4a.inc)
let _last_note = 0;

// ---------------- line parser ----------------
function processFile(incPath) {
  const full = path.join(DECOMP, incPath);
  const text = fs.readFileSync(full, 'utf8');
  fileMap.push({ file: incPath, start: offset });

  let inBss = false;

  for (const raw of text.split('\n')) {
    const at = raw.indexOf('@');
    const line = (at >= 0 ? raw.slice(0, at) : raw).trim();
    if (!line) continue;

    // sections: music_player_table.inc goes through .bss (ignored) then .rodata
    if (line === '.bss') { inBss = true; continue; }
    if (line.startsWith('.section')) { inBss = false; continue; }
    if (inBss) continue; // .space/.size/labels of the BSS do not occupy the ROM
    if (line.startsWith('.equiv') || line.startsWith('.size')) continue;

    const inc = line.match(/^\.include\s+"(.+)"$/);
    if (inc) { processFile(inc[1]); continue; }

    const alignM = line.match(/^\.align\s+(\d+)$/);
    if (alignM) { align(parseInt(alignM[1], 10)); continue; }

    const labelM = line.match(/^([A-Za-z_][A-Za-z0-9_]*)::?$/);
    if (labelM) { defLabel(labelM[1]); continue; }

    const incbinM = line.match(/^\.incbin\s+"(.+)"$/);
    if (incbinM) { emit(loadIncbin(incbinM[1])); continue; }

    const byteM = line.match(/^\.byte\s+(.*)$/);
    if (byteM) {
      for (const a of byteM[1].split(',')) emitBytes(num(a.trim()));
      continue;
    }

    // generic macro: name arg1, arg2, ...
    const m = line.match(/^([a-z_0-9]+)\s*(.*)$/);
    if (!m) throw new Error(`unrecognised line (${incPath}): "${line}"`);
    const macro = m[1];
    const args = m[2] ? m[2].split(',').map((s) => s.trim()) : [];

    switch (macro) {
      case 'voice_group': {
        // .align 2 then label (back-offset of starting_note*0xC if given)
        align(2);
        const name = `voicegroup_${args[0]}`;
        if (args.length > 1) labels.set(name, offset - num(args[1]) * 0xC);
        else defLabel(name);
        break;
      }
      case 'voice_directsound': voiceDirectsound(0, args); break;
      case 'voice_directsound_no_resample': voiceDirectsound(8, args); break;
      case 'voice_directsound_alt': voiceDirectsound(16, args); break;
      case 'voice_square_1': voiceSquare1(1, args); break;
      case 'voice_square_1_alt': voiceSquare1(9, args); break;
      case 'voice_square_2': voiceSquare2(2, args); break;
      case 'voice_square_2_alt': voiceSquare2(10, args); break;
      case 'voice_programmable_wave': voiceProgrammableWave(3, args); break;
      case 'voice_programmable_wave_alt': voiceProgrammableWave(11, args); break;
      case 'voice_noise': voiceNoise(4, args); break;
      case 'voice_noise_alt': voiceNoise(12, args); break;
      case 'voice_keysplit':
        emitBytes(0x40, 0, 0, 0);
        emitPtr(args[0]);
        emitPtr(args[1]);
        break;
      case 'voice_keysplit_all':
        emitBytes(0x80, 0, 0, 0);
        emitPtr(args[0]);
        emit(Buffer.alloc(4)); // .4byte 0
        break;
      case 'cry':
        emitBytes(0x20, 60, 0, 0);
        emitPtr(args[0]);
        emitBytes(0xFF, 0, 0xFF, 0);
        break;
      case 'cry_reverse':
        emitBytes(0x30, 60, 0, 0);
        emitPtr(args[0]);
        emitBytes(0xFF, 0, 0xFF, 0);
        break;
      case 'keysplit': {
        const name = `keysplit_${args[0]}`;
        if (args.length > 1) {
          labels.set(name, offset - num(args[1]));
          _last_note = num(args[1]);
        } else {
          defLabel(name);
          _last_note = 0;
        }
        break;
      }
      case 'split': {
        const [index, ending] = [num(args[0]), num(args[1])];
        if (ending < _last_note) throw new Error(`invalid split (${incPath})`);
        for (let i = 0; i < ending - _last_note; i++) emitBytes(index);
        _last_note = ending;
        break;
      }
      case 'music_player':
        // gMPlayTable: 12 bytes/entry, GBA RAM pointers → romcopy (cf. banner)
        romcopies.push({ offset, size: 12 });
        emit(Buffer.alloc(12));
        break;
      case 'song':
        // .4byte label ; .2byte ms ; .2byte me — label = header of an external song .o
        // (address resolved via the ROM table, content validated by
        // validate-songs.cjs) or dummy_song_header (local).
        emitPtr(args[0]);
        emit(Buffer.from([num(args[1].replace('MUSIC_PLAYER_BGM', '0')
          .replace('MUSIC_PLAYER_SE1', '1').replace('MUSIC_PLAYER_SE2', '2')
          .replace('MUSIC_PLAYER_SE3', '3')) & 0xFF, 0, num(args[2]) & 0xFF, 0]));
        break;
      default:
        throw new Error(`unknown macro (${incPath}): "${macro}" line "${line}"`);
    }
  }
}

// ---------------- .incbin → generation in memory ----------------
const incbinCache = new Map();
function loadIncbin(rel) {
  if (incbinCache.has(rel)) return incbinCache.get(rel);
  let buf;
  if (rel.endsWith('.pcm')) {
    // programmable_wave_samples: committed raw
    buf = fs.readFileSync(path.join(DECOMP, rel));
  } else if (rel.endsWith('.bin')) {
    // generated at build from the neighbouring .wav (audio_rules.mk):
    // cries: wav2agb -b -c -l 1 --no-pad; the rest: wav2agb -b
    const wav = path.join(DECOMP, rel.replace(/\.bin$/, '.wav'));
    const isCry = rel.includes('/cries/');
    buf = convert(wav, isCry ? { compress: true, lookahead: 1, noPad: true } : {});
  } else {
    throw new Error(`unexpected .incbin: ${rel}`);
  }
  incbinCache.set(rel, buf);
  return buf;
}

// ---------------- main ----------------
// Order of data/sound_data.s (music_player_table BEFORE song_table).
processFile('sound/voice_groups.inc');
processFile('sound/keysplit_tables.inc');
processFile('sound/programmable_wave_data.inc');
processFile('sound/music_player_table.inc');
processFile('sound/song_table.inc');
processFile('sound/direct_sound_data.inc');

const blob = Buffer.concat(chunks);
if (!labels.has('gSongTable')) throw new Error('gSongTable not defined');
const base = G_SONG_TABLE_ADDR - labels.get('gSongTable');
console.log(`stream: ${blob.length} bytes · ROM base = 0x${base.toString(16).toUpperCase()} (mod 4 = ${base % 4})`);

// Externals: song headers, resolved from the ROM table (content of the
// songs validated independently by validate-songs.cjs).
const songTableOff = G_SONG_TABLE_ADDR - ROM_BASE;
const externs = new Map();
{
  const text = fs.readFileSync(path.join(DECOMP, 'sound/song_table.inc'), 'utf8');
  let i = 0;
  for (const raw of text.split('\n')) {
    const m = raw.match(/^\s*song\s+([A-Za-z0-9_]+)\s*,/);
    if (!m) continue;
    const addr = rom.readUInt32LE(songTableOff + 8 * i);
    if (!externs.has(m[1])) externs.set(m[1], addr);
    i++;
  }
}

// Patch the relocs.
for (const { offset: o, symbol } of relocs) {
  let addr;
  if (labels.has(symbol)) addr = base + labels.get(symbol);
  else if (externs.has(symbol)) addr = externs.get(symbol);
  else throw new Error(`unresolved symbol: ${symbol}`);
  blob.writeUInt32LE(addr >>> 0, o);
}

// romcopy (gMPlayTable).
const romStart = base - ROM_BASE;
for (const { offset: o, size } of romcopies) {
  rom.copy(blob, o, romStart + o, romStart + o + size);
}

// ---------------- diff ----------------
let diffCount = 0;
let firstDiff = -1;
for (let i = 0; i < blob.length; i++) {
  if (blob[i] !== rom[romStart + i]) {
    diffCount++;
    if (firstDiff < 0) firstDiff = i;
  }
}

function whereIs(off) {
  let where = fileMap[0];
  for (const f of fileMap) if (f.start <= off) where = f;
  let lbl = '';
  let best = -1;
  for (const [name, lo] of labels) {
    if (lo <= off && lo > best) { best = lo; lbl = name; }
  }
  return `${where.file} (${lbl}+0x${(off - best).toString(16)})`;
}

if (diffCount === 0) {
  console.log(`\n🏆 WHOLE REGION BYTE-EXACT: ${blob.length} bytes (0x${base.toString(16)}–0x${(base + blob.length).toString(16)})`);
} else {
  console.log(`\n❌ ${diffCount} bytes differ · 1st @+0x${firstDiff.toString(16)} = ${whereIs(firstDiff)}`);
  const lo = Math.max(0, firstDiff - 8);
  console.log(`   gen: ${blob.subarray(lo, firstDiff + 12).toString('hex')}`);
  console.log(`   rom: ${rom.subarray(romStart + lo, romStart + firstDiff + 12).toString('hex')}`);
  // divergences per component
  const perFile = new Map();
  for (let i = 0; i < blob.length; i++) {
    if (blob[i] !== rom[romStart + i]) {
      let where = fileMap[0];
      for (const f of fileMap) if (f.start <= i) where = f;
      perFile.set(where.file, (perFile.get(where.file) || 0) + 1);
    }
  }
  for (const [f, n] of perFile) console.log(`   ${f}: ${n}`);
}

// ---------------- emission of the TOTAL blob (region + songs) ----------------
// The sequences of the 531 songs immediately follow the region (mus_dummy
// header = end of region, verified). The total blob covers [base, maxSongEnd);
// each song is regenerated from its .mid (already validated one by one by
// validate-songs.cjs) and placed at its ROM address. The final diff of the WHOLE
// interval is proof of coverage: an uncovered hole would stay
// at zero and diverge from the ROM.
const argv = process.argv.slice(2);
if (argv[0] === '--emit' && diffCount === 0) {
  const { mid2agb } = require('./mid2agb.cjs');
  const { assemble } = require('./mplay-assembler.cjs');
  const mplayDefText = fs.readFileSync(path.join(DECOMP, 'sound/MPlayDef.s'), 'utf8');

  // midi.cfg (.mid extension optional — slip at line 103)
  const cfg = new Map();
  for (const raw of fs.readFileSync(path.join(DECOMP, 'sound/songs/midi/midi.cfg'), 'utf8').split('\n')) {
    const m = raw.trim().match(/^([A-Za-z0-9_]+?)(?:\.mid)?:\s*(.*)$/);
    if (m) cfg.set(m[1], m[2].trim().split(/\s+/).filter(Boolean));
  }

  // end of the blob = end of the last song (header + 8 + 4*NumTrks)
  let end = base + blob.length;
  for (const [, headerAddr] of externs) {
    const n = rom[headerAddr - ROM_BASE];
    end = Math.max(end, headerAddr + 8 + 4 * n);
  }

  const total = Buffer.alloc(end - base);
  blob.copy(total, 0);

  for (const [label, headerAddr] of externs) {
    if (label === 'dummy_song_header') continue; // already in the region
    const options = cfg.get(label);
    const sText = mid2agb(path.join(DECOMP, 'sound/songs/midi', `${label}.mid`), options, `${label}.s`);
    let voiceGroup = '_dummy';
    for (let i = 0; i < options.length; i++) {
      if (options[i].startsWith('-G'))
        voiceGroup = options[i].length > 2 ? options[i].slice(2) : options[++i];
    }
    const groupAddr = rom.readUInt32LE(headerAddr - ROM_BASE + 4);
    const r = assemble(sText, { mplayDefText, headerAddr, externs: { [`voicegroup${voiceGroup}`]: groupAddr } });
    r.bytes.copy(total, r.base - base);
  }

  let totalDiff = 0;
  let totalFirst = -1;
  for (let i = 0; i < total.length; i++) {
    if (total[i] !== rom[romStart + i]) {
      totalDiff++;
      if (totalFirst < 0) totalFirst = i;
    }
  }
  if (totalDiff !== 0) {
    console.log(`❌ total blob: ${totalDiff} bytes differ, 1st @+0x${totalFirst.toString(16)} — NOT emitted`);
    process.exit(1);
  }
  console.log(`🏆 TOTAL BLOB BYTE-EXACT: ${total.length} bytes (0x${base.toString(16)}–0x${end.toString(16)})`);

  const outDir = argv[1] || 'public/decomp/em/m4a';
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'sound-data.bin'), total);
  const index = {
    base, size: total.length,
    gSongTable: G_SONG_TABLE_ADDR,
    numSongs: 610,
    voicegroup000: base + labels.get('voicegroup_dummy'),
    labels: Object.fromEntries([...labels].map(([k, v]) => [k, base + v])),
    songs: Object.fromEntries(externs),
  };
  fs.writeFileSync(path.join(outDir, 'sound-data.json'), JSON.stringify(index));
  console.log(`emitted: ${outDir}/sound-data.bin (${total.length} B) + sound-data.json`);
}
