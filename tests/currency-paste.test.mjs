import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moneyFromPaste, moneyFromDigits, cents } from '../src/lib/money.ts';

test('pasted calculator values are dollars, not cent digits', () => {
  for (const [input, expected] of [
    ['1250', '1250.00'], ['1250.5', '1250.50'], ['1,250.50', '1250.50'],
    ['$1,250.50', '1250.50'], ['.75', '0.75'], ['0', '0.00'],
    ['  5628  ', '5628.00'], ['0.01', '0.01'], ['1000000', '1000000.00'],
  ]) {
    assert.equal(moneyFromPaste(input), expected, input);
    assert.equal(cents(moneyFromPaste(input)), cents(expected));
  }
});

test('invalid, ambiguous, or out-of-range pasted amounts are rejected', () => {
  for (const input of ['', ' ', '$', '1,25', '1.234', '-12', '12x',
    '1e3', '1.250,50', '12 34', '1000000.01', 'Infinity', '1,00.00']) {
    assert.equal(moneyFromPaste(input), null, input);
  }
});

test('typed digits keep the existing cents-shift keypad behavior', () => {
  assert.equal(moneyFromDigits('1250'), '12.50');
  assert.equal(moneyFromDigits(''), '');
});
