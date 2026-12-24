import { expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts') ? [path] : [];
  });
}

it('keeps the English evolution stand-in strings out of production TypeScript', () => {
  const forbidden = /is evolving|evolved into|stopped evolving/i;
  const matches = sourceFiles(resolve('src')).flatMap(path => {
    const contents = readFileSync(path, 'utf8');
    return forbidden.test(contents) ? [path] : [];
  });
  expect(matches).toEqual([]);
});
