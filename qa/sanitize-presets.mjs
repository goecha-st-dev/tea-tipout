import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { syntheticNames } from './synthetic-directory.mjs';

// Only run in an isolated QA checkout before building. Preserve directory
// merge and migration logic while replacing built-in identifying labels.
const file = fileURLToPath(new URL('../src/lib/employee-presets.ts', import.meta.url));
const source = await readFile(file, 'utf8');
const declaration = /const PRESET_NAMES: Record<DirectoryRole, readonly string\[\]> = \{[\s\S]*?\n\};/;
assert.match(source, declaration, 'Review changed preset structure before recording QA artifacts.');
const replacement = 'const PRESET_NAMES: Record<DirectoryRole, readonly string[]> = ' + JSON.stringify(syntheticNames, null, 2) + ';';
const migrationMatch = /name\.trim\(\)\.toLowerCase\(\) === '([^']+)'/;
const legacy = source.match(migrationMatch)?.[1];
assert.ok(legacy, 'Review changed preset migration before recording QA artifacts.');
const migrationName = legacy.charAt(0).toUpperCase() + legacy.slice(1);
assert.ok(source.includes("name: '" + migrationName + "'"), 'Review changed migration name.');
const result = source.replace(declaration, replacement)
  .replace(migrationMatch, "name.trim().toLowerCase() === 'qa runner legacy'")
  .replace("name: '" + migrationName + "'", "name: 'QA Runner Legacy'");
await writeFile(file, result);
console.log('QA-only employee presets replaced with synthetic labels.');
