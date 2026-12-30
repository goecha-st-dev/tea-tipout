import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseReportDictation } from '../src/lib/report-dictation.ts';

test('spoken dollars reuse the currency parser and preserve cents', () => {
  for (const [input, expected] of [
    ['5628', '5628.00'],
    ['five thousand six hundred twenty-eight', '5628.00'],
    ['one thousand three hundred fifty-one dollars and seventeen cents', '1351.17'],
    ['1,351 dollars and 17 cents', '1351.17'],
    ['five dollars and five cents', '5.05'],
    ['75 cents', '0.75'],
    ['five point zero five', '5.05'],
    ['$1,250.50', '1250.50'],
    ['zero', '0.00'],
  ]) assert.equal(parseReportDictation(input, 'money'), expected, input);
});

test('quantities and hours stay separate from currency', () => {
  assert.equal(parseReportDictation('sixty-four', 'quantity'), '64');
  assert.equal(parseReportDictation('0', 'quantity'), '0');
  assert.equal(parseReportDictation('six point five hours', 'hours'), '6.5');
  assert.equal(parseReportDictation('25 hours', 'hours'), null);
  assert.equal(parseReportDictation('1.5', 'quantity'), null);
});

test('ambiguous transcripts and malformed or out-of-range values do not apply', () => {
  for (const input of ['', 'one two', 'five or six', 'negative ten', '-5', '1,25',
    '1.234', 'one dollar and one hundred cents', '1000000.01', 'five thousand thousand',
    'net sales 20 and tips 50']) assert.equal(parseReportDictation(input, 'money'), null, input);
});

test('iPhone split currency transcripts preserve the whole amount and decimal cents', () => {
  for (const [input, expected] of [
    ['6720 $.20', '6720.20'], ['6,720 $.20', '6720.20'],
    ['6720 $ .20', '6720.20'], ['6720 $.2', '6720.20'],
    ['6720 $.02', '6720.02'], ['0 $.20', '0.20'],
  ]) assert.equal(parseReportDictation(input, 'money'), expected, input);
  for (const input of ['6,72 $.20', '6720 $.200', '6720 $20', '6720 $.20 5', '1000000 $.01', '-6720 $.20', '6720 $$.20']) {
    assert.equal(parseReportDictation(input, 'money'), null, input);
  }
  assert.equal(parseReportDictation('6720 $.20', 'quantity'), null);
  assert.equal(parseReportDictation('6720 $.20', 'hours'), null);
});

test('dictation trigger shares the existing action row instead of adding report height', () => {
  const card = readFileSync(new URL('../src/features/report-components/ServerReportCard.tsx', import.meta.url), 'utf8');
  const control = readFileSync(new URL('../src/features/report-components/ReportDictation.tsx', import.meta.url), 'utf8');
  assert.ok(card.indexOf('<ReportDictation ') > card.indexOf('className="server-card-actions"'));
  assert.ok(card.indexOf('<ReportDictation ') < card.indexOf('<WorkspaceDisclosurePanel'));
  assert.ok(control.includes('aria-label="Dictate"'));
  assert.ok(!control.includes('<div className="report-dictation-action'));
});

test('mixed word/digit dictation and cardinal decimals normalize to exact amounts', () => {
  for (const [input, expected] of [
    ['six thousand 720', '6720.00'], ['6 thousand seven hundred twenty', '6720.00'],
    ['six thousand 7 hundred 20 dollars and 20 cents', '6720.20'],
    ['six thousand seven hundred twenty point twenty', '6720.20'],
    ['sixty seven hundred twenty dollars and twenty cents', '6720.20'],
    ['67 hundred 20 dollars and 20 cents', '6720.20'],
    ['one hundred 5 point oh five', '105.05'], ['five point twenty-five', '5.25'],
    ['five point five', '5.50'], ['5 point 05', '5.05'],
    ['one thousand twenty 5', '1025.00'], ['1 million', '1000000.00'],
  ]) assert.equal(parseReportDictation(input, 'money'), expected, input);
  for (const input of ['6 720', 'six 720', 'one two', '6 thousand 1000', '67 hundred thousand',
    '6 thousand 0', 'six thousand hundred twenty', 'one hundred hundred', '5 point 123',
    '5 point zero twenty', 'five point five six seven', '6 thousand and', '1 million 1',
    '6 thousand 720 and 500 dollars']) assert.equal(parseReportDictation(input, 'money'), null, input);
  assert.equal(parseReportDictation('1 hundred 5', 'quantity'), '105');
  assert.equal(parseReportDictation('six point twenty-five hours', 'hours'), '6.25');
  assert.equal(parseReportDictation('twenty four point oh one hours', 'hours'), null);
});
