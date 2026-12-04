import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const css = read('src/features/settlement-components/service-totals.css');

test('support reconciliation headers, amounts and totals share the same shrinkable grid tracks', () => {
  assert.match(css, /--support-columns: minmax\(0, 1fr\) repeat\(2, minmax\(0, \.55fr\)\)/);
  assert.match(css, /\.daily-support-table \{[^}]*grid-template-columns: var\(--support-columns\)[^}]*width: 100%/);
  assert.match(css, /\.daily-support-table > div \{[^}]*grid-column: 1 \/ -1;[^}]*grid-template-columns: subgrid/);
  assert.match(css, /@supports not \(grid-template-columns: subgrid\) \{[^]*?\.daily-support-table > div \{ grid-template-columns: var\(--support-columns\)/);
  assert.match(css, /\.daily-support-table > div > \* \{ min-width: 0; overflow-wrap: anywhere/);
  assert.match(css, /\.daily-support-header > span \{ white-space: normal/);
  assert.match(css, /\.daily-support-header > :nth-child\(n\+2\) \{ text-align: right/);
  assert.match(css, /\.daily-support-table > \.daily-support-footer > :first-child \{ text-align: left/);
  assert.doesNotMatch(css, /\.daily-support-footer \{[^}]*padding-inline/);
  assert.match(css, /\.daily-support-table > div > strong:not\(:first-child\) \{ white-space: normal; overflow-wrap: anywhere/);
  assert.match(css, /@media \(max-width: 420px\) \{[^]*?\.daily-support-table \{ --support-column-gap: \.3rem/);
  assert.doesNotMatch(read('src/styles/mobile.css'), /\.daily-support-table > div\s*\{[^}]*grid-template-columns/);
});

test('signature tea quantities use one compact four-column row with the total last', () => {
  const view = read('src/features/settlement-components/ServiceTotals.tsx');
  const section = view.slice(view.indexOf('className="daily-quantity-breakdown"'), view.indexOf('className="daily-total-lines"'));
  assert.match(section, /signatureStandardQty[^]*signatureUpgradeQty[^]*caviarQty[^]*daily-quantity-total[^]*signatureQty/);
  assert.equal(section.match(/className="daily-quantity(?: daily-quantity-total)?"/g)?.length, 4);
  assert.match(css, /\.daily-quantity-breakdown \{[^}]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.daily-quantity-breakdown \.daily-quantity \{[^}]*justify-content: space-between[^}]*text-align: right/);
  assert.match(css, /\.daily-quantity-breakdown \.daily-quantity span \{[^}]*overflow-wrap: anywhere/);
});
