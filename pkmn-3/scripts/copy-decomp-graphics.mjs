#!/usr/bin/env node
// Copy loose graphics from the selected decomp (DECISIONS #26).
// Usage: node scripts/copy-decomp-graphics.mjs [--slice <ID>] [--check]
import { execSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { decompRoot, projectRoot } from './lib/decomp-root.cjs';

const publicRoot = join(projectRoot, 'public/decomp/em');
const manifest = JSON.parse(readFileSync(join(projectRoot, 'scripts/copy-decomp-graphics.json'), 'utf8'));
const args = process.argv.slice(2);
let slice;
let check = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--check') check = true;
  else if (args[i] === '--slice' && args[i + 1]) slice = args[++i];
  else throw new Error(`Unknown or incomplete argument: ${args[i]}`);
}

const copies = manifest.copies.filter(entry => !slice || entry.slice === slice);
const converts = manifest.converts.filter(entry => !slice || entry.slice === slice);
const tempRoot = check ? mkdtempSync(join(tmpdir(), 'copy-decomp-graphics-')) : null;
let same = 0;
let differs = 0;
let missing = 0;

function bytesForCopy(source, relativePath) {
  const bytes = readFileSync(source);
  return relativePath.endsWith('.pal') ? Buffer.from(bytes.toString('utf8').replace(/\r/g, ''), 'utf8') : bytes;
}

function report(relativePath, expected, committed) {
  const status = !expected || !existsSync(committed)
    ? 'MISSING'
    : expected.equals(readFileSync(committed)) ? 'same' : 'DIFFERS';
  if (status === 'same') same++;
  else if (status === 'DIFFERS') differs++;
  else missing++;
  console.log(`${status} public/decomp/em/${relativePath}`);
}

function runConverter(input, output, bpp) {
  mkdirSync(dirname(output), { recursive: true });
  const script = join(projectRoot, 'scripts/extract-png-indexed-tiles.mjs');
  const quote = value => `"${String(value).replace(/"/g, '\\"')}"`;
  execSync(`node ${quote(script)} ${quote(input)} ${quote(output)} ${bpp}`, {
    cwd: projectRoot,
    stdio: 'pipe',
    encoding: 'utf8',
  });
}

try {
  for (const entry of copies) {
    const source = resolve(decompRoot(), entry.src);
    const destination = join(publicRoot, entry.out);
    if (check) {
      report(entry.out, existsSync(source) ? bytesForCopy(source, entry.out) : null, destination);
    } else {
      const bytes = bytesForCopy(source, entry.out);
      mkdirSync(dirname(destination), { recursive: true });
      writeFileSync(destination, bytes);
      console.log(`copied public/decomp/em/${entry.out}`);
    }
  }

  for (const entry of converts) {
    const binPath = entry.keep.find(output => output.endsWith('.4bpp.bin') || output.endsWith('.8bpp.bin'));
    if (!binPath) throw new Error(`No tile output in convert entry: ${entry.png}`);
    const input = check
      ? resolve(decompRoot(), 'graphics', entry.png)
      : join(publicRoot, entry.png);
    const outputRoot = check ? tempRoot : publicRoot;
    const output = join(outputRoot, binPath);
    const generated = [binPath, binPath.replace(/\.(?:4|8)bpp\.bin$/, '.gbapal')];

    if (!existsSync(input)) {
      if (check) {
        for (const kept of entry.keep) report(kept, null, join(publicRoot, kept));
        continue;
      }
      throw new Error(`Missing PNG input: ${input}`);
    }
    runConverter(input, output, entry.bpp);

    if (check) {
      for (const kept of entry.keep) {
        const produced = join(tempRoot, kept);
        report(kept, existsSync(produced) ? readFileSync(produced) : null, join(publicRoot, kept));
      }
    } else {
      for (const generatedPath of generated) {
        if (!entry.keep.includes(generatedPath)) {
          const unwanted = join(publicRoot, generatedPath);
          if (existsSync(unwanted)) rmSync(unwanted);
        }
      }
      console.log(`converted public/decomp/em/${entry.png}`);
    }
  }
} finally {
  if (tempRoot) rmSync(tempRoot, { recursive: true, force: true });
}

if (check) {
  const total = same + differs + missing;
  console.log(`total: ${total} outputs; ${same} same, ${differs} DIFFERS, ${missing} MISSING`);
  if (differs || missing) process.exitCode = 1;
}
