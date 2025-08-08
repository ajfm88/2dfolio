#!/usr/bin/env node
/**
 * Writes the map dumps: one Markdown file per map (metadata, events, referenced
 * flags and variables, external labels, scripts, texts) plus five cross-map
 * files (_INDEX, _FLAGS, _VARS, _LINKS, _SCRIPTS).
 *
 *   node scripts/gen-map-dumps.mjs [--out <dir>]
 *
 * Input : DECOMP_ROOT (scripts/lib/decomp-root.cjs), data/maps/<Map>/map.json,
 *         data/maps/<Map>/scripts.inc and data/scripts/*.inc.
 * Output: <dir>, by default public/decomp/em/map-dumps. Files are overwritten,
 *         never deleted.
 *
 * Upstream's generator is not in the repo. This one was rebuilt from the dumps
 * it committed, and reproduced all of them byte for byte (with their headings,
 * from the decomp revision the committed data came from).
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { decompRoot, projectRoot } from './lib/decomp-root.cjs';

// Every heading and fixed phrase of the output.
const T = {
  field: (key, value) => `- **${key}**: ${value}`,
  metadata: '## Metadata',
  connections: '## Connections',
  objectEvents: (n) => `## Object events (${n} NPCs)`,
  objectHeader: '| local_id | gfx | x,y | mvmt | script | flag |',
  warps: (n) => `## Warps (${n})`,
  coordEvents: (n) => `## Coord events / triggers (${n})`,
  coordCondition: (v, value) => ` (if \`${v}\` == \`${value}\`)`,
  bgEvents: (n) => `## BG events / signs (${n})`,
  flags: (n) => `## Referenced flags (${n})`,
  vars: (n) => `## Referenced variables (${n})`,
  externals: '## External labels called (resolved via _common.json or orphans)',
  scripts: (n) => `## Scripts (${n})`,
  texts: (n) => `## Texts (${n})`,
  indexTitle: '# Map index',
  indexTotal: (maps, areas) => `Total: **${maps}** maps across **${areas}** areas.`,
  indexArea: (area, n) => `## ${area} (${n} maps)`,
  flagsTitle: '# Flags: where are they set/clear/check?',
  varsTitle: '# Variables: where are they set/check?',
  linksTitle: '# Links between maps',
  warpGraph: '## Warp graph',
  crossCalls: "## Cross-map calls (A's script references B's label)",
  definedIn: (map) => `(defined in \`${map}\`)`,
  orphansTitle: '# Orphan labels (referenced but not found)',
};

const outArg = process.argv.indexOf('--out');
if (outArg !== -1 && !process.argv[outArg + 1]) {
  console.error('[gen-map-dumps] --out needs a directory');
  process.exit(1);
}
const outDir = outArg !== -1
  ? resolve(process.argv[outArg + 1])
  : join(projectRoot, 'public', 'decomp', 'em', 'map-dumps');

const METADATA_KEYS = [
  'id', 'layout', 'music', 'region_map_section', 'weather', 'map_type',
  'battle_scene', 'show_map_name', 'allow_cycling', 'allow_running',
];

// Code-unit order, so the output does not depend on the locale.
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sorted = (values) => [...values].sort(byCode);
const bullet = (value) => `- \`${value}\``;
const boolText = (v) => (v === true ? 'True' : v === false ? 'False' : v);

/**
 * Same parsing as extract-scripts.mjs: a label with .string lines is a text, a
 * label with commands is a script; comment lines and other directives are dropped.
 */
function parseInc(path) {
  const scripts = new Map();
  const texts = new Map();
  if (!existsSync(path)) return { scripts, texts };
  let name = null;
  let buf = [];
  let isText = false;
  const flush = () => {
    if (!name) return;
    if (isText) texts.set(name, buf.join(''));
    else if (buf.length) scripts.set(name, buf);
  };
  for (const raw of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('@') || line.startsWith(';')) continue;
    const label = line.match(/^(\w+)::?\s*$/);
    if (label) {
      flush();
      name = label[1];
      buf = [];
      isText = false;
      continue;
    }
    if (!name) continue;
    const string = line.match(/^\.string\s+"(.*)"\s*$/);
    if (string) {
      isText = true;
      buf.push(string[1]);
      continue;
    }
    if (line.startsWith('.')) continue;
    buf.push(line);
  }
  flush();
  return { scripts, texts };
}

// --- inputs ---
const root = decompRoot();
const mapsDir = join(root, 'data', 'maps');
if (!existsSync(mapsDir)) {
  console.error(`[gen-map-dumps] maps dir not found: ${mapsDir}`);
  process.exit(1);
}

const maps = sorted(readdirSync(mapsDir).filter((n) => existsSync(join(mapsDir, n, 'map.json'))))
  .map((name) => ({
    name,
    json: JSON.parse(readFileSync(join(mapsDir, name, 'map.json'), 'utf8')),
    ...parseInc(join(mapsDir, name, 'scripts.inc')),
  }));

// Labels of the shared scripts (data/scripts/*.inc), with their file.
const common = new Map();
const commonDir = join(root, 'data', 'scripts');
for (const file of sorted(readdirSync(commonDir))) {
  if (!file.endsWith('.inc')) continue;
  const { scripts, texts } = parseInc(join(commonDir, file));
  for (const [label, lines] of scripts) common.set(label, { file, lines });
  for (const label of texts.keys()) common.set(label, { file, lines: null });
}

// The first map that defines each label.
const definedIn = new Map();
for (const m of maps) {
  for (const label of [...m.scripts.keys(), ...m.texts.keys()]) {
    if (!definedIn.has(label)) definedIn.set(label, m.name);
  }
}

// --- flag and variable use, for _FLAGS.md and _VARS.md ---
const flagUse = new Map();
const varUse = new Map();
function addUse(table, key, kind, who) {
  if (!table.has(key)) table.set(key, {});
  (table.get(key)[kind] ??= new Set()).add(who);
}
function scanUse(lines, who) {
  for (const line of lines) {
    const cmd = line.split(/\s+/)[0];
    const flagKind = cmd === 'setflag' ? 'set' : cmd === 'clearflag' ? 'clear' : 'check';
    for (const flag of line.match(/FLAG_\w+/g) ?? []) addUse(flagUse, flag, flagKind, who);
    // No word boundary: STR_VAR_1 counts as VAR_1, as upstream's dumps do.
    const varKind = /^(setvar|addvar|subvar|copyvar)$/.test(cmd) ? 'set' : 'check';
    for (const v of line.match(/VAR_\w+/g) ?? []) addUse(varUse, v, varKind, who);
  }
}

mkdirSync(outDir, { recursive: true });
let written = 0;
function write(file, lines) {
  writeFileSync(join(outDir, file), lines.join('\n') + '\n');
  written++;
}

// --- one file per map ---
const orphans = [];
const crossCalls = [];
for (const m of maps) {
  const j = m.json;
  const out = [`# ${m.name}`, '', T.metadata];
  for (const key of METADATA_KEYS) out.push(T.field(key, `\`${boolText(j[key])}\``));
  if (j.connections?.length) {
    out.push('', T.connections);
    for (const c of j.connections) out.push(`- ${c.direction} (offset ${c.offset}) → \`${c.map}\``);
  }
  if (j.object_events?.length) {
    out.push('', T.objectEvents(j.object_events.length), T.objectHeader, '|---|---|---|---|---|---|');
    for (const e of j.object_events) {
      out.push(`| \`${e.local_id ?? ''}\` | \`${e.graphics_id}\` | ${e.x},${e.y} | \`${e.movement_type}\` | \`${e.script}\` | \`${e.flag}\` |`);
    }
  }
  if (j.warp_events?.length) {
    out.push('', T.warps(j.warp_events.length));
    j.warp_events.forEach((w, i) => out.push(`- #${i} (${w.x},${w.y}) → \`${w.dest_map}\` warp #${w.dest_warp_id}`));
  }
  if (j.coord_events?.length) {
    out.push('', T.coordEvents(j.coord_events.length));
    for (const e of j.coord_events) {
      out.push(`- (${e.x},${e.y}) → \`${e.script ?? ''}\`` + (e.var ? T.coordCondition(e.var, e.var_value) : ''));
    }
  }
  if (j.bg_events?.length) {
    out.push('', T.bgEvents(j.bg_events.length));
    for (const e of j.bg_events) out.push(`- (${e.x},${e.y}) [${e.type}] → \`${e.script ?? ''}\``);
  }

  const lines = [...m.scripts.values()].flat();
  const flags = new Set(lines.flatMap((l) => l.match(/FLAG_\w+/g) ?? []));
  const vars = new Set(lines.flatMap((l) => l.match(/VAR_\w+/g) ?? []));
  if (flags.size) out.push('', T.flags(flags.size), ...sorted(flags).map(bullet));
  if (vars.size) out.push('', T.vars(vars.size), ...sorted(vars).map(bullet));

  // External labels: targets of msgbox, call and goto that the map does not define.
  // Shared texts are left out; shared scripts are grouped by their file.
  const refs = new Set();
  for (const line of lines) {
    const target = line.match(/^(?:msgbox|call|goto)\s+(\w+)/)?.[1];
    if (target) refs.add(target);
  }
  const groups = new Map();
  const orphaned = [];
  const cross = [];
  for (const label of sorted(refs)) {
    if (m.scripts.has(label) || m.texts.has(label)) continue;
    const shared = common.get(label);
    if (shared && !shared.lines) continue;
    const group = shared ? `data/scripts/${shared.file}` : 'UNRESOLVED';
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(label);
    if (shared) continue;
    if (definedIn.has(label)) cross.push([label, definedIn.get(label)]);
    else orphaned.push(label);
  }
  if (groups.size) {
    out.push('', T.externals);
    for (const group of sorted(groups.keys())) out.push(`### ${group}`, ...groups.get(group).map(bullet));
  }

  if (m.scripts.size) {
    out.push('', T.scripts(m.scripts.size));
    for (const [label, body] of m.scripts) out.push(`### ${label}`, '```', ...body, '```');
  }
  if (m.texts.size) {
    out.push('', T.texts(m.texts.size));
    for (const [label, text] of m.texts) out.push(`### ${label}`, '```', text, '```');
  }
  write(`${m.name}.md`, out);

  if (orphaned.length) orphans.push([m.name, orphaned]);
  if (cross.length) crossCalls.push([m.name, cross]);
  scanUse(lines, m.name);
}
for (const { file, lines } of common.values()) if (lines) scanUse(lines, `common:${file}`);

// --- _INDEX.md ---
const areas = new Map();
for (const m of maps) {
  const area = m.json.region_map_section;
  if (!areas.has(area)) areas.set(area, []);
  areas.get(area).push(m.name);
}
const index = [T.indexTitle, '', T.indexTotal(maps.length, areas.size)];
for (const area of sorted(areas.keys())) {
  index.push('', T.indexArea(area, areas.get(area).length), ...areas.get(area).map((n) => `- [${n}](${n}.md)`));
}
write('_INDEX.md', index);

// --- _FLAGS.md, _VARS.md ---
function writeUse(file, title, table, kinds) {
  const out = [title];
  for (const key of sorted(table.keys())) {
    out.push('', `## \`${key}\``);
    for (const kind of kinds) {
      const who = table.get(key)[kind];
      if (who) out.push(T.field(kind, sorted(who).join(', ')));
    }
  }
  write(file, out);
}
writeUse('_FLAGS.md', T.flagsTitle, flagUse, ['set', 'clear', 'check']);
writeUse('_VARS.md', T.varsTitle, varUse, ['set', 'check']);

// --- _LINKS.md ---
const links = [T.linksTitle, '', T.warpGraph];
for (const m of maps) {
  if (!m.json.warp_events?.length) continue;
  links.push('', `### ${m.name}`);
  m.json.warp_events.forEach((w, i) => links.push(`- warp#${i} → warp#${w.dest_warp_id} → \`${w.dest_map}\``));
}
links.push('', T.crossCalls);
for (const [name, list] of crossCalls) {
  links.push('', `### ${name}`, ...list.map(([label, map]) => `- \`${label}\` ${T.definedIn(map)}`));
}
write('_LINKS.md', links);

// --- _SCRIPTS.md ---
const orphanDoc = [T.orphansTitle];
for (const [name, list] of orphans) orphanDoc.push('', `## ${name}`, ...list.map(bullet));
write('_SCRIPTS.md', orphanDoc);

console.log(`[gen-map-dumps] ${maps.length} maps, ${written} files -> ${outDir}`);
