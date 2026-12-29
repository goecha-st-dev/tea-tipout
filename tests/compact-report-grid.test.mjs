import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/features/report-components/report-components.css', import.meta.url), 'utf8');
const shared = readFileSync(new URL('../src/components/ui/workspace-grid.css', import.meta.url), 'utf8');

test('report columns follow the available card width with a narrow fallback', () => {
  assert.ok(css.includes('.report-fields .report-field-section { container-type: inline-size; }'));
  assert.ok(css.includes('.report-fields .report-fields-grid:not(.report-tea-grid) { grid-template-columns: repeat(2, minmax(0, 1fr)); }'));
  assert.ok(css.includes('.report-fields .report-fields-grid:not(.report-tea-grid) { grid-template-columns: repeat(3, minmax(0, 1fr)); }'));
  assert.ok(css.includes('.report-fields .report-fields-grid.report-tea-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }'));
  assert.ok(css.includes('.cocktail-quantity-list { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .35rem; }'));
  assert.ok(!shared.includes('.report-workspace .report-fields-grid { grid-template-columns:'));
  assert.ok(!shared.includes('.report-workspace .report-tea-grid { grid-template-columns:'));
});

test('drink quantities show a muted subtotal under the input and expand to five columns only as needed', () => {
  const source = readFileSync(new URL('../src/features/report-components/CocktailExclusions.tsx', import.meta.url), 'utf8');
  assert.ok(css.includes('.cocktail-quantity-name small[data-unit-price] { display: none; }'));
  assert.ok(css.includes('.cocktail-quantity-list:has(> .cocktail-quantity-item:nth-child(6))'));
  assert.ok(css.includes('grid-template-columns: repeat(5, minmax(0, 1fr))'));
  assert.ok(css.includes('font-size: .72rem; color: var(--tea-muted); font-weight: 500;'));
  assert.ok(source.indexOf('<Field') < source.indexOf('className="cocktail-line-total"'));
  assert.ok(source.includes('{subtotal(entered, drink)}'));
});

test('wrapped report labels and drink names share aligned input and subtotal rows', () => {
  assert.ok(css.includes('@supports (grid-template-rows: subgrid)'));
  assert.ok(css.includes('grid-row: span 3; grid-template-rows: subgrid;'));
  assert.ok(css.includes('.cocktail-quantity-item > .field { grid-row: 2; align-self: start; }'));
  assert.ok(css.includes('.cocktail-quantity-item > .cocktail-line-total { grid-row: 3; }'));
});
