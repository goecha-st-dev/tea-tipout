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
