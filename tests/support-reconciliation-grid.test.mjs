import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css=readFileSync(new URL('../src/features/settlement-components/service-totals.css',import.meta.url),'utf8');
test('support reconciliation headers, amounts and totals share the same grid tracks',()=>{
  assert.match(css,/\.daily-support-table \{[^}]*grid-template-columns: var\(--support-columns\)/);
  assert.match(css,/\.daily-support-table > div \{[^}]*grid-column: 1 \/ -1;[^}]*grid-template-columns: subgrid/);
  assert.match(css,/\.daily-support-header > :nth-child\(n\+2\) \{ text-align: right; white-space: nowrap/);
  assert.match(css,/\.daily-support-table > \.daily-support-footer > :first-child \{ text-align: left/);
  assert.doesNotMatch(css,/\.daily-support-footer \{[^}]*padding-inline/);
  assert.match(css,/\.daily-support-table > div > strong:not\(:first-child\) \{ white-space: nowrap/);
  assert.match(css,/@media \(max-width: 420px\) \{[^]*?\.daily-support-table \{ --support-column-gap: \.45rem/);
});
