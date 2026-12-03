import test from 'node:test';
import assert from 'node:assert/strict';
import { sumMoneyExpression } from '../src/lib/money-expression.ts';

test('POS calculator sums amounts and quantity times unit price in cents', () => {
  assert.equal(sumMoneyExpression('12.50 + 2 x 8.00 + 5'), 3350);
  assert.equal(sumMoneyExpression('3 × $0.10 + 0.20'), 50);
  assert.equal(sumMoneyExpression('0'), 0);
  for (const invalid of ['', '1+', '1/2', '2.5 x 4', '-3', '1.999', '1000000000', 'alert(1)']) {
    assert.throws(() => sumMoneyExpression(invalid));
  }
});
