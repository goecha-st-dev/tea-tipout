import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../src/lib/defaults.ts';
import { withSupportRate, withoutSupportRate } from '../src/lib/service-updates.ts';

test('changing a service support rate does not mutate original data', () => {
  const original = initialState('2026-12-02');
  const updated = withSupportRate(original, 'busser', '4.5');
  assert.equal(original.supportRateOverrides.busser, undefined);
  assert.equal(updated.supportRateOverrides.busser, '4.5');
  assert.equal(updated.servers, original.servers);
  assert.equal(updated.support, original.support);
});

test('resetting one support role keeps other overrides and the original unchanged', () => {
  const original = withSupportRate(withSupportRate(initialState('2026-12-02'), 'runner', '5'), 'busser', '4');
  const updated = withoutSupportRate(original, 'busser');
  assert.equal(updated.supportRateOverrides.busser, undefined);
  assert.equal(updated.supportRateOverrides.runner, '5');
  assert.equal(original.supportRateOverrides.busser, '4');
});
