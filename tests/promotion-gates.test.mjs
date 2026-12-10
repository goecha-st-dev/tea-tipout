import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('all promotion targets run Verify and Browser QA on pull requests', () => {
  for (const path of ['.github/workflows/ci.yml', '.github/workflows/browser-qa.yml']) {
    const workflow = read(path);
    const match = workflow.match(/pull_request:\s*\n\s*branches:\s*\[([^\]]+)\]/);
    assert.ok(match, path);
    assert.deepEqual(match[1].split(',').map(branch => branch.trim()).sort(), ['develop','main','staging'],path);
  }
  const browser = read('.github/workflows/browser-qa.yml');
  assert.match(browser, /^  support-layout:/m);
  assert.match(browser, /^  service-e2e:/m);
  assert.match(browser, /QA_COMMIT_SHA: \$\{\{ github\.sha \}\}/);
  assert.match(browser, /ref: \$\{\{ github\.sha \}\}/);
  assert.doesNotMatch(browser, /github\.event\.pull_request\.head\.sha/);
  assert.match(browser,/run: bash qa\/run-e2e\.sh/);
  const verify = read('.github/workflows/ci.yml');
  assert.match(verify,/^  verify:/m);
  for(const command of ['npm ci','npm run typecheck','npm test','npm run build']) assert.ok(verify.includes(command));
});
