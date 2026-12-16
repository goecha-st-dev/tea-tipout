import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { storageEnvironment, displayEnvironment, environmentLabel, buildLabel } from '../src/lib/environment.ts';
import { storageKeys } from '../src/lib/storage.ts';

test('published environments retain exact historical storage keys and identity', () => {
  const fixtures = [
    ['/tea-tipout/', 'production', ''],
    ['/tea-tipout/dev/', 'dev', '-dev'],
    ['/tea-tipout/staging/', 'staging', '-staging'],
    ['/', 'local', ''],
  ];
  for (const [path, env, suffix] of fixtures) {
    assert.equal(displayEnvironment(path), env);
    assert.equal(storageEnvironment(path), env === 'local' ? 'production' : env);
    assert.deepEqual(storageKeys(path), {
      draft: 'tea-tipout-mira-v1' + suffix,
      history: 'tea-tipout-mira-history-v1' + suffix,
    });
  }
  assert.equal(displayEnvironment('/tea-tipout/dev'), 'dev');
  assert.equal(displayEnvironment('/tea-tipout/staging'), 'staging');
  assert.equal(buildLabel('1.1.0','1234567890abcdef1234567890abcdef12345678'),'v1.1.0 · 12345678');
  assert.equal(buildLabel('1.1.0',''),'v1.1.0 · local');
});

test('build identity uses package version and the checked-out commit, not the triggering branch', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  assert.match(read('vite.config.ts'), /readFileSync\(new URL\('\.\/package\.json', import\.meta\.url\)/);
  assert.match(read('vite.config.ts'), /execFileSync\('git', \['rev-parse', 'HEAD'\]/);
  assert.match(read('src/config/build.ts'), /displayEnvironment\(import\.meta\.env\.BASE_URL\)/);
  assert.match(read('src/features/HomeScreen.tsx'), /<BuildIdentity\s*\/>/);
  assert.match(read('src/components/WorkflowHeader.tsx'), /<BuildIdentity\s*\/>/);
  assert.match(read('src/features/Settings.tsx'), /BUILD_INFO\.revision/);
});

test('live build is labeled Release without changing internal environment identity', () => {
  assert.equal(environmentLabel[displayEnvironment('/tea-tipout/')], 'Release');
  assert.equal(environmentLabel.dev, 'Develop');
  assert.equal(environmentLabel.staging, 'Staging');
  assert.equal(environmentLabel.local, 'Local');
});
