#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * Parses src/data/items.h to produce public/decomp/em/items.json.
 *
 * The decomp uses a struct gItems[] with `[ITEM_X] = { .name, .price,
 * .description, .pocket, .type, ... }`. The FR names are in `_("...")`
 * directly. The descriptions are pointer labels (sXxxDesc) that we
 * do not resolve for now (FR text to be extracted separately).
 *
 * Output format:
 *   {
 *     "ITEM_MASTER_BALL": {
 *       name: "MASTER BALL",
 *       price: 0,
 *       pocket: "POCKET_POKE_BALLS",
 *       type: "ITEM_USE_BAG_MENU" | others,
 *       descriptionLabel: "sMasterBallDesc",
 *       battleUsage?: "ITEM_B_USE_OTHER",
 *       holdEffect?: "HOLD_EFFECT_X"
 *     }
 *   }
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const decompPath = resolveDecomp();
const outPath = join(projectRoot, 'public', 'decomp', 'em', 'items.json');
mkdirSync(dirname(outPath), { recursive: true });

const text = readFileSync(join(decompPath, 'src', 'data', 'items.h'), 'utf8');

const items = {};
const re = /\[(ITEM_\w+)\]\s*=\s*\{([\s\S]*?)\n\s*\},/g;
let m;
while ((m = re.exec(text)) !== null) {
  const [, name, body] = m;
  const get = (re) => (body.match(re) || [])[1];
  const nameStr = (body.match(/\.name\s*=\s*_\("([^"]*)"\)/) || [])[1] || name;
  const price = Number(get(/\.price\s*=\s*(\d+)/) || 0);
  const pocket = get(/\.pocket\s*=\s*(\w+)/);
  const type = get(/\.type\s*=\s*([\w\d_-]+)/);
  const descriptionLabel = get(/\.description\s*=\s*(\w+)/);
  const battleUsage = get(/\.battleUsage\s*=\s*(\w+)/);
  const holdEffect = get(/\.holdEffect\s*=\s*(\w+)/);
  const holdEffectParam = get(/\.holdEffectParam\s*=\s*(\d+)/);
  // 1:1 decomp `.importance = 1` (item.c:910 GetItemImportance). Set on
  // all the KEY ITEMS + the 8 HMs (= "unique items with infinite use, no
  // quantity shown + never discardable"). Absent = 0.
  const importance = Number(get(/\.importance\s*=\s*(\d+)/) || 0);
  // 1:1 decomp `.registrability = TRUE` (item.c — flag for the SELECT button
  // on the map = item assignable to the shortcut). Set on some KEY ITEMS
  // (Bike, Surf, Bag Pyramid…). Absent = false.
  const registrability = /\.registrability\s*=\s*TRUE/.test(body);
  // 1:1 decomp `.fieldUseFunc = ItemUseOutOfBattle_X` (item.c struct Item).
  // Pointer to the handler called when the user presses A on the item in the field.
  // Our TS: we store the NAME of the handler (e.g. "ItemUseOutOfBattle_Medicine")
  // for dispatch in `ItemMenu_UseOutOfBattle`.
  const fieldUseFunc = get(/\.fieldUseFunc\s*=\s*(\w+)/);
  // 1:1 decomp `.battleUseFunc = ItemUseInBattle_X` (battle handler).
  const battleUseFunc = get(/\.battleUseFunc\s*=\s*(\w+)/);
  // 1:1 decomp `.secondaryId` (= sub-id for Mach Bike/Acro Bike, repels,
  // evolution stones, etc. — distinguishes the variants within a handler).
  const secondaryId = get(/\.secondaryId\s*=\s*(\w+)/);
  const item = { name: nameStr, price, pocket, type, descriptionLabel };
  if (battleUsage) item.battleUsage = battleUsage;
  if (holdEffect) item.holdEffect = holdEffect;
  if (holdEffectParam) item.holdEffectParam = Number(holdEffectParam);
  if (importance) item.importance = importance;
  if (registrability) item.registrability = true;
  if (fieldUseFunc) item.fieldUseFunc = fieldUseFunc;
  if (battleUseFunc) item.battleUseFunc = battleUseFunc;
  if (secondaryId) item.secondaryId = secondaryId;
  items[name] = item;
}

writeFileSync(outPath, JSON.stringify(items));
console.log('[items]', { count: Object.keys(items).length, output: outPath });
