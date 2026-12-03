import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { confirmAction, getConfirmation, settleConfirmation, subscribeConfirmation } from '../src/lib/confirmation.ts';

test('confirmation waits for explicit action and cancellation never executes a callback', async () => {
  let calls = 0;
  const result = confirmAction('Delete?', { onConfirm: () => calls++ });
  assert.equal(getConfirmation()?.message, 'Delete?');
  assert.equal(calls, 0);
  settleConfirmation(false);
  assert.equal(await result, false);
  assert.equal(calls, 0);
  assert.equal(getConfirmation(), null);
});
test('confirm callback runs immediately on the user action and cannot run twice', async () => {
  let calls = 0, updates = 0;
  const unsubscribe = subscribeConfirmation(() => updates++);
  const result = confirmAction('Share?', { onConfirm: () => calls++ });
  assert.equal(await confirmAction('Second action?'), false);
  settleConfirmation(true);
  assert.equal(calls, 1);
  settleConfirmation(true);
  assert.equal(calls, 1);
  assert.equal(await result, true);
  assert.equal(updates, 2);
  unsubscribe();
});
test('app has one host and no browser alert or confirm calls in source', () => {
  const root = new URL('../src', import.meta.url);
  const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : /\\.tsx?$/.test(entry.name) ? [join(dir, entry.name)] : []);
  const paths = walk(decodeURIComponent(root.pathname));
  const sources = paths.map(path => [path, readFileSync(path, 'utf8')]);
  for (const [path, code] of sources) assert.doesNotMatch(code, /\\bwindow\\.(?:alert|confirm)\\s*\\(/, path);
  assert.equal(sources.reduce((sum, [, code]) => sum + (code.match(/<NotificationHost\\s*\\/>/g) ?? []).length, 0), 1);
  assert.equal(sources.reduce((sum, [, code]) => sum + (code.match(/<Toaster\\s/g) ?? []).length, 0), 1);
});
test('share backup starts from confirmation callback and cancellation is silent', () => {
  const source = readFileSync(new URL('../src/features/ExportPanel.tsx', import.meta.url), 'utf8');
  assert.match(source, /onConfirm: \\(\\) => \\{ void perform\\(action\\); \\}/);
  assert.match(source, /outcome === 'cancelled'\\) toast.dismiss/);
});
