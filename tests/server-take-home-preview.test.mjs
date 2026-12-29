import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serverTakeHomePreview } from '../src/lib/server-take-home.ts';
const result = (amounts, errors = []) => ({ errors, servers: amounts.map(takeHomeCents => ({ takeHomeCents })) });
test('preview uses exact canonical server payouts rather than pool division', () => {
  assert.equal(serverTakeHomePreview(result([24830, 24830])), '$248.30');
  assert.equal(serverTakeHomePreview(result([24830, 24831])), '$248.30 – $248.31');
  assert.equal(serverTakeHomePreview(result([12500, 25000, 0])), '$0.00 – $250.00');
  assert.equal(serverTakeHomePreview(result([0])), '$0.00');
  assert.equal(serverTakeHomePreview(result([])), '—');
  assert.equal(serverTakeHomePreview(result([24830], ['invalid'])), 'Check entries');
});
