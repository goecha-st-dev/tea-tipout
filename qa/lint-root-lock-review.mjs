import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

const [before, after, report] = process.argv.slice(2);
const read = async (folder, name) => JSON.parse(await readFile(folder + '/' + name, 'utf8'));
const original = await read(before, 'package.json');
const candidate = await read(after, 'package.json');
const oldLock = await read(before, 'package-lock.json');
const newLock = await read(after, 'package-lock.json');
const pins = {
  "eslint": "9.39.1",
  "@eslint/js": "9.39.1",
  "typescript-eslint": "8.48.1",
  "eslint-plugin-react-hooks": "7.0.1",
  "eslint-plugin-jsx-a11y": "6.10.2",
  "globals": "16.5.0",
  "eslint-config-prettier": "10.1.8"
};
assert.deepEqual(candidate.dependencies, original.dependencies, 'Runtime manifest changed');
assert.deepEqual(candidate.devDependencies, { ...original.devDependencies, ...pins }, 'Unexpected dev dependency changes');
assert.deepEqual(newLock.packages[''].dependencies, original.dependencies);
assert.deepEqual(newLock.packages[''].devDependencies, candidate.devDependencies);
const added = [], removed = [], changed = [], metadataChanges = [];
for (const [key, old] of Object.entries(oldLock.packages)) {
  if (!key) continue;
  const next = newLock.packages[key];
  if (!next) { removed.push(key); continue; }
  if (['version', 'resolved', 'integrity'].some(prop => old[prop] !== next[prop])) {
    changed.push({ path: key, before: old.version, after: next.version });
  } else if (!isDeepStrictEqual(old, next)) {
    metadataChanges.push({ path: key, fields: [...new Set([...Object.keys(old), ...Object.keys(next)])].filter(prop => !isDeepStrictEqual(old[prop],next[prop])) });
  }
}
for (const [key, value] of Object.entries(newLock.packages)) {
  if (!(key in oldLock.packages)) added.push({ path: key, version: value.version, dev: value.dev === true });
}
const result = { added, removed, changed, metadataChanges, nonDevAdditions: added.filter(item => !item.dev) };
await writeFile(report + '/lock-review.json', JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ added: added.length, removed, changed, metadataChanges, nonDevAdditions: result.nonDevAdditions }, null, 2));
assert.deepEqual(removed, [], 'Existing locked package removed');
assert.deepEqual(changed, [], 'Existing locked package resolution changed');
assert.deepEqual(result.nonDevAdditions, [], 'Unexpected runtime package added');

// Log a lossless delta so a reviewed lock can be committed without regenerating
// against a later registry state. The complete original npm output is an artifact.
const delta = { root: Object.fromEntries(Object.entries(newLock).filter(([key]) => key !== 'packages')),
  order: Object.keys(newLock.packages),
  replacements: Object.fromEntries(Object.entries(newLock.packages).filter(([key,value]) => !isDeepStrictEqual(oldLock.packages[key],value))),
  manifest: candidate,
  lockSha256: createHash('sha256').update(await readFile(after + '/package-lock.json')).digest('hex') };
await writeFile(report + '/lock-delta.json', JSON.stringify(delta, null, 2) + '\n');
console.log('LOCK_DELTA_JSON=' + JSON.stringify(delta));
