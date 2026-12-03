import test from 'node:test';
import assert from 'node:assert/strict';
import { adjacentCategories } from '../src/lib/category-navigation.ts';
import { ROLE_ORDER } from '../src/lib/defaults.ts';
test('previous and next follow visible categories without wrapping', () => {
  assert.deepEqual(adjacentCategories(ROLE_ORDER,'bartender'),{previous:'host',next:'runner'});
  assert.deepEqual(adjacentCategories(ROLE_ORDER,'busser'),{previous:undefined,next:'host'});
  assert.deepEqual(adjacentCategories(ROLE_ORDER,'runner'),{previous:'bartender',next:undefined});
  assert.deepEqual(adjacentCategories([...ROLE_ORDER,'misc'],'runner'),{previous:'bartender',next:'misc'});
  assert.deepEqual(adjacentCategories([...ROLE_ORDER,'misc'],'misc'),{previous:'runner',next:undefined});
  assert.deepEqual(adjacentCategories(ROLE_ORDER,'misc'),{});
  assert.deepEqual(adjacentCategories([],'busser'),{});
});
