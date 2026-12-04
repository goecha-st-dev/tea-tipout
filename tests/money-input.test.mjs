import test from 'node:test';
import assert from 'node:assert/strict';
import { cents, inputDollars, formatDollarInput, moneyFromDigits, backspaceMoney, moneyInputDisplayValue } from '../src/lib/money.ts';

test('cent-shifting keypad makes one digit one cent', () => {
  assert.equal(moneyFromDigits('1'), '0.01');
  assert.equal(moneyFromDigits('12'), '0.12');
  assert.equal(moneyFromDigits('124'), '1.24');
  assert.equal(moneyFromDigits('1234'), '12.34');
  assert.equal(moneyFromDigits('123400'), '1234.00');
  assert.equal(moneyFromDigits('0.012'), '0.12');
  assert.equal(moneyFromDigits(''), '');
  assert.equal(moneyFromDigits('9999999999999999'), null);
});

test('backspace shifts cents one place and can clear zero', () => {
  assert.equal(backspaceMoney('12.34'), '1.23');
  assert.equal(backspaceMoney('1.23'), '0.12');
  assert.equal(backspaceMoney('0.01'), '0.00');
  assert.equal(backspaceMoney('0.00'), '');
});

test('imported dollar values keep their existing monetary meaning', () => {
  assert.equal(formatDollarInput('1234'), '1234.00');
  assert.equal(formatDollarInput('1234.5'), '1234.50');
  assert.equal(formatDollarInput('1234.56'), '1234.56');
  assert.equal(formatDollarInput(''), '');
  assert.equal(formatDollarInput('invalid'), 'invalid');
  assert.equal(cents(formatDollarInput('1234')), 123400);
  assert.equal(inputDollars(cents('12.34')), '12.34');
});

test('calculated payout stays empty during replacement and returns on blur when no override exists', () => {
  assert.equal(moneyInputDisplayValue('', '16.50', false), '16.50');
  assert.equal(moneyInputDisplayValue('', '16.50', true), '');
  assert.equal(moneyInputDisplayValue('0.01', '16.50', false), '0.01');
  assert.equal(moneyInputDisplayValue('0.00', '16.50', false), '0.00');
  assert.equal(moneyInputDisplayValue('', '16.50', false), '16.50');
  assert.equal(moneyInputDisplayValue('', undefined, false), '');
});
