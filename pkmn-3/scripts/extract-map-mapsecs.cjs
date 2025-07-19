const { decompRoot: getDecompRoot, projectRoot: localProjectRoot } = require('./lib/decomp-root.cjs');
const { resolve: resolveS2Path } = require('node:path');
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
const resolveProject = (...parts) => resolveS2Path(localProjectRoot, ...parts);
// Extracts the MAP_X → MAPSEC_Y index from the decomp's map.json files
// (= Overworld_GetMapHeaderByGroupAndId(...)->regionMapSectionId for the
// AREA screen of the Pokédex). Output: public/decomp/em/map-mapsecs.json.
const fs = require('fs');
const path = require('path');
const DECOMP = resolveDecomp('');
const OUT = resolveProject('public/decomp/em/map-mapsecs.json');

const mapsDir = path.join(DECOMP, 'data/maps');
const out = {};
for (const dir of fs.readdirSync(mapsDir)) {
  const p = path.join(mapsDir, dir, 'map.json');
  if (!fs.existsSync(p)) continue;
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (j.id && j.region_map_section) out[j.id] = j.region_map_section;
}
fs.writeFileSync(OUT, JSON.stringify(out));
console.log(Object.keys(out).length, 'maps →', OUT);
