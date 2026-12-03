import test from 'node:test';
import assert from 'node:assert/strict';
import { navigationIndex } from '../src/lib/field-navigation.ts';
test('next and previous field traversal stops at boundaries instead of wrapping', () => {
  assert.equal(navigationIndex(0, 4, 1), 1);
  assert.equal(navigationIndex(3, 4, -1), 2);
  assert.equal(navigationIndex(0, 4, -1), -1);
  assert.equal(navigationIndex(3, 4, 1), -1);
  assert.equal(navigationIndex(-1, 4, 1), -1);
  assert.equal(navigationIndex(0, 0, 1), -1);
});
