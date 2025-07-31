#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Parses scripts.inc of each map and outputs a JSON consumable by the runtime:
 *   public/decomp/em/scripts/<MapName>.json
 *     {
 *       "scripts": {
 *         "LabelName": ["lock", "faceplayer", "msgbox TextLabel, MSGBOX_DEFAULT", "release", "end"]
 *       },
 *       "texts": {
 *         "LabelName": "Compiled text with \n and \p kept"
 *       }
 *     }
 *
 * Format of the .inc scripts:
 *   <Label>::        <- script label (double colon)
 *       <command>
 *       <command>
 *       end
 *
 *   <Label>:         <- text label (single colon)
 *       .string "...\p"
 *       .string "...\n"
 *       ...
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompPath = resolveDecomp();
const outRoot = join(projectRoot, 'public', 'decomp', 'em', 'scripts');

function parseScriptsFile(content) {
  const scripts = {};
  const texts = {};
  const lines = content.split(/\r?\n/);

  // Pokemerald: label `::` (global) or `:` (local). BOTH can be
  // either a script or a text. We classify by content: if we see .string,
  // it is a text, otherwise it is a script.
  let currentName = null;
  let buf = [];        // commands (script) or string parts (text)
  let isText = false;

  const flush = () => {
    if (!currentName) return;
    if (isText) texts[currentName] = buf.join('');
    else if (buf.length > 0) scripts[currentName] = [...buf];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('@') || line.startsWith(';')) continue;

    // Label (single or double colon)
    const labelMatch = line.match(/^(\w+)::?\s*$/);
    if (labelMatch) {
      flush();
      currentName = labelMatch[1];
      buf = [];
      isText = false;
      continue;
    }
    if (!currentName) continue;

    const sm = line.match(/^\.string\s+"(.*)"\s*$/);
    if (sm) {
      isText = true;
      buf.push(sm[1]);
      continue;
    }
    // Other directives .byte/.2byte/.4byte/.align etc.: ignored
    if (line.startsWith('.')) continue;
    // Script command
    buf.push(line);
  }
  flush();

  return { scripts, texts };
}

// --- main ---
const mapsDir = join(decompPath, 'data', 'maps');
if (!existsSync(mapsDir)) { console.error('maps dir not found'); process.exit(1); }

mkdirSync(outRoot, { recursive: true });

// Global pool: the decomp uses a namespace shared between files
// (e.g. MaysHouse_1F goto PlayersHouse_1F_EventScript_X defined in BrendansHouse).
// We de-duplicate here all the labels of all the maps to serve as the runtime fallback.
const allScripts = {};
const allTexts = {};

let ok = 0, totalScripts = 0, totalTexts = 0;
for (const mapName of readdirSync(mapsDir)) {
  const scriptsPath = join(mapsDir, mapName, 'scripts.inc');
  if (!existsSync(scriptsPath)) continue;
  const content = readFileSync(scriptsPath, 'utf8');
  const parsed = parseScriptsFile(content);
  writeFileSync(join(outRoot, `${mapName}.json`), JSON.stringify(parsed));
  totalScripts += Object.keys(parsed.scripts).length;
  totalTexts += Object.keys(parsed.texts).length;
  Object.assign(allScripts, parsed.scripts);
  Object.assign(allTexts, parsed.texts);
  ok++;
}

// Common scripts/texts: recursively parse all the .inc + .s of:
//   - data/scripts/*.inc (shared scripts)
//   - data/text/**/*.inc (texts by category)
//   - data/event_scripts.s + data/specials.inc + other root .s
// (without this: msgbox gText_X missing because X is in event_scripts.s).
const commonScripts = {};
const commonTexts = {};
function walkAndParse(dir) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const st = statSync(p);
    if (st.isDirectory()) walkAndParse(p);
    else if (entry.endsWith('.inc') || entry.endsWith('.s')) {
      const content = readFileSync(p, 'utf8');
      const parsed = parseScriptsFile(content);
      Object.assign(commonScripts, parsed.scripts);
      Object.assign(commonTexts, parsed.texts);
    }
  }
}
const commonDir = join(decompPath, 'data', 'scripts');
if (existsSync(commonDir)) walkAndParse(commonDir);
const textDir = join(decompPath, 'data', 'text');
if (existsSync(textDir)) walkAndParse(textDir);
// data/ root: event_scripts.s, specials.inc, etc. (1 level, not recursive)
const dataRoot = join(decompPath, 'data');
if (existsSync(dataRoot)) {
  for (const entry of readdirSync(dataRoot)) {
    const p = join(dataRoot, entry);
    const st = statSync(p);
    if (!st.isFile()) continue;
    if (!entry.endsWith('.inc') && !entry.endsWith('.s')) continue;
    const content = readFileSync(p, 'utf8');
    const parsed = parseScriptsFile(content);
    Object.assign(commonScripts, parsed.scripts);
    Object.assign(commonTexts, parsed.texts);
  }
}
// Merge the map scripts/texts into the common pool to resolve the
// cross-references between maps (e.g. LittlerootTown_MaysHouse_1F goto
// PlayersHouse_1F_EventScript_EnterHouseMovingIn defined in BrendansHouse_1F).
// The decomp GBA linker resolves these refs at compile time via a global namespace;
// our runtime loads ONLY `_common.json` at boot (see script-runtime.ts
// loadCommonScripts), so without this merge, cross-map msgbox silently fail.
// Common (= canonical data/scripts) keeps priority — we do not overwrite it.
for (const [k, v] of Object.entries(allScripts)) {
  if (!(k in commonScripts)) commonScripts[k] = v;
}
for (const [k, v] of Object.entries(allTexts)) {
  if (!(k in commonTexts)) commonTexts[k] = v;
}
writeFileSync(join(outRoot, '_common.json'), JSON.stringify({ scripts: commonScripts, texts: commonTexts }));

// Global pool = common + all the scripts/texts of all the maps.
// Common has high priority for conflicts (data/scripts is canonical).
Object.assign(allScripts, commonScripts);
Object.assign(allTexts, commonTexts);
writeFileSync(join(outRoot, '_all.json'), JSON.stringify({ scripts: allScripts, texts: allTexts }));

console.log(`[extract-scripts] ${ok} maps, ${totalScripts} scripts, ${totalTexts} texts, ${Object.keys(commonScripts).length} common scripts, ${Object.keys(allScripts).length} pooled.`);
