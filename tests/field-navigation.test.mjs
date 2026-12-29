import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { navigationIndex } from '../src/lib/field-navigation.ts';
test('next and previous field traversal stops at boundaries instead of wrapping', () => {
  assert.equal(navigationIndex(0, 4, 1), 1);
  assert.equal(navigationIndex(3, 4, -1), 2);
  assert.equal(navigationIndex(0, 4, -1), -1);
  assert.equal(navigationIndex(3, 4, 1), -1);
  assert.equal(navigationIndex(-1, 4, 1), -1);
  assert.equal(navigationIndex(0, 0, 1), -1);
});

test('report next navigation stays in the current report and uses guarded minimal scrolling', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const nav = read('src/lib/field-navigation.ts');
  const reports = read('src/features/Reports.tsx');
  const layout = read('src/components/Layout.tsx');
  assert.ok(reports.includes('data-entry-scope="report"'));
  assert.ok(nav.includes("current.closest('[data-entry-scope]')"));
  assert.ok(nav.includes('root.contains(scope) ? scope : root'));
  assert.ok(nav.includes('[data-entry-field="true"]'));
  assert.ok(layout.includes('next.focus({ preventScroll: true })'));
  assert.ok(layout.includes('document.activeElement !== next'));
  assert.ok(layout.includes('focusedFieldScrollDelta(rect.top, rect.bottom'));
  assert.ok(layout.includes("event.target.enterKeyHint === 'done'"));
});
