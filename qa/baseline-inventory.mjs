import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { writePersisted } from '../src/lib/storage.ts';
import { baselineFixture, distribution } from './baseline-fixture.mjs';

const output = 'qa-artifacts/baseline';
await mkdir(output, { recursive: true });
const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
const css = [], controls = [], sources = [];
for (const path of tracked.filter(path => path.startsWith('src/'))) {
  if (!/\.(?:css|ts|tsx)$/.test(path)) continue;
  const source = await readFile(path, 'utf8');
  const lines = source.split('\n').length;
  sources.push({ path, lines });
  if (path.endsWith('.css')) {
    css.push({ path, lines, backdropFilters: (source.match(/(?:-webkit-)?backdrop-filter\s*:/g) || []).length });
  }
  if (path.endsWith('.tsx')) {
    const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const visit = node => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const tag = node.tagName.getText(ast);
        if (['button', 'input', 'select', 'textarea', 'dialog', 'details', 'summary'].includes(tag)) {
          controls.push({ path, tag, line: ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1 });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(ast);
  }
}
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
const bundles = [];
for (const name of await readdir('dist/assets')) {
  const bytes = await readFile('dist/assets/' + name);
  bundles.push({ name, bytes: bytes.length, gzipBytes: gzipSync(bytes).length });
}
const state = baselineFixture();
const initial = calculateSettlement(state);
assert.deepEqual(initial.errors, [], 'Baseline fixture must reconcile');
assert.equal(initial.totals.tipsCents, 60000);
assert.equal(initial.totals.supportCents, 10340);
assert.equal(initial.servers.length, 2);
assert.ok(initial.servers.every(server => server.takeHomeCents === 24830));
const calculation = [], persistence = [];
const memory = new Map();
for (let i = 0; i < 120; i++) {
  let start = performance.now();
  const result = calculateSettlement(state);
  const elapsed = performance.now() - start;
  assert.equal(result.totals.supportCents, initial.totals.supportCents);
  start = performance.now();
  assert.ok(writePersisted('qa-only', state, { setItem: (key, value) => memory.set(key, value) }));
  const storageElapsed = performance.now() - start;
  if (i >= 20) { calculation.push(elapsed); persistence.push(storageElapsed); }
}
const report = {
  commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  node: process.version, platform: process.platform, units: 'milliseconds unless bytes/lines',
  sourceFiles: sources, css, rawNativeControls: controls,
  dependencyVersions: { runtime: pkg.dependencies, development: pkg.devDependencies },
  testFiles: tracked.filter(path => /^(tests\/.*\.test\.mjs|qa\/e2e\/.*\.spec\.mjs)$/.test(path)),
  bundles, calculation: distribution(calculation), serializationAndMemoryWrite: distribution(persistence),
  financialFixture: { tipsCents: initial.totals.tipsCents, supportCents: initial.totals.supportCents,
    takeHomeCents: initial.servers.map(server => server.takeHomeCents) },
  limitations: ['Node calculation timing, not browser render timing', 'Memory-backed write measures serialization plus stub write, not physical device storage', 'Native JSX tags are inventory, not lint violations'],
};
await writeFile(output + '/inventory.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ commit: report.commit, calculation: report.calculation,
  serializationAndMemoryWrite: report.serializationAndMemoryWrite, cssFiles: css.length,
  rawNativeControls: controls.length, financialFixture: report.financialFixture }, null, 2));
