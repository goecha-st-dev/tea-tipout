import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const folder = process.argv[2];
const results = JSON.parse(await readFile(folder + '/eslint.json', 'utf8'));
assert.ok(Array.isArray(results) && results.length > 0, 'ESLint must produce a nonempty file report');
const rules = new Map();
let errors = 0, warnings = 0, fatal = 0;
for (const file of results) {
  for (const message of file.messages) {
    if (message.fatal || !message.ruleId) fatal++;
    if (message.severity === 2) errors++;
    else warnings++;
    const name = message.ruleId ?? '(configuration/parser)';
    const existing = rules.get(name) ?? { rule: name, errors: 0, warnings: 0 };
    if (message.severity === 2) existing.errors++;
    else existing.warnings++;
    rules.set(name, existing);
  }
}
const prettier = await readFile(folder + '/prettier.txt', 'utf8');
const record = {
  scannedFiles: results.length, errors, warnings, fatal,
  rules: [...rules.values()].sort((a,b) => b.errors + b.warnings - a.errors - a.warnings),
  prettierWarnings: prettier.split('\n').filter(line => /^\[warn\]/.test(line)),
};
await writeFile(folder + '/summary.json', JSON.stringify(record, null, 2) + '\n');
console.log(JSON.stringify(record, null, 2));
assert.equal(fatal, 0, 'A parser/configuration failure is not an acceptable lint baseline');
