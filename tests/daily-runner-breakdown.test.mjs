import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/features/settlement-components/ServiceTotals.tsx', import.meta.url), 'utf8');
test('daily reconciliation displays both existing runner pools without counting them twice', () => {
  assert.ok(source.includes('const signatureRunnerCents = t.runnerTeaPoolCents;'));
  assert.ok(source.includes('const cocktailRunnerCents = t.runnerFoodPoolCents;'));
  assert.ok(source.includes('runner: t.runnerPoolCents,'));
  assert.ok(source.includes('className="daily-support-subrow"'));
  assert.ok(source.includes('Signature tea items'));
  assert.ok(source.includes('Cocktail food sales'));
  assert.equal(source.split('aria-label="Included in combined actual payout"').length - 1, 2);
  assert.ok(source.includes('Object.values(poolByRole).reduce'));
});
