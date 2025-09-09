const path = require('node:path');

const projectRoot = path.resolve(__dirname, '../..');
function decompRoot() {
  return path.resolve(process.env.DECOMP_ROOT || path.join(projectRoot, '../refs/pokeemerald'));
}
module.exports = { decompRoot, projectRoot };
