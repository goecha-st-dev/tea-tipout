import test from 'node:test';
import assert from 'node:assert/strict';
import { newServiceState, newServer, newSupport } from '../src/lib/defaults.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { settlementDetailLines } from '../src/lib/settlement-report.ts';
import { settlementCsv } from '../src/lib/storage.ts';
import { settlementPdf } from '../src/lib/pdf-export.ts';

function fixture() {
  const state = newServiceState('2026-12-01');
  state.servers = [{
    ...newServer('QA Server'), netSales: '5000.00', reportedTips: '1000.00',
    signatureQty: '80', signatureUpgradeQty: '15', caviarQty: '5',
    cocktailFoodSales: '200.00', liquorSales: '0.00',
  }];
  state.support = [newSupport('runner', 'QA Runner')];
  state.absentRoles = ['busser','host','bartender'];
  return state;
}

test('100 eligible tea items use the same $30 x 3% basis in settlement, CSV and PDF', async () => {
  const state = fixture();
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  assert.equal(result.totals.runnerTeaQty,100);
  assert.equal(result.totals.runnerTeaPoolCents,9000);
  assert.equal(result.totals.runnerFoodPoolCents,1000);
  assert.equal(result.totals.runnerPoolCents,10000);
  const lines = settlementDetailLines(state,result);
  assert.ok(lines.includes('Runner tea pool: 100 items x $30.00 x 3% = $90.00'));
  assert.ok(lines.includes('Cocktail food pool: $200.00 x 5% = $10.00'));
  assert.doesNotMatch(lines.join('\n'), /\$0\.30/);
  const csv = settlementCsv(state,result);
  assert.match(csv, /Tea and caviar item sales basis[^\r\n]*3000\.00[^\r\n]*100[^\r\n]*30\.00 per item/);
  assert.match(csv, /Signature tea runner tipout[^\r\n]*90\.00[^\r\n]*100[^\r\n]*0\.90 per item/);
  assert.match(csv, /Cocktail food runner tipout[^\r\n]*10\.00[^\r\n]*5%/);
  const pdf = await settlementPdf(state,result).text();
  assert.ok(pdf.includes('Runner tea pool: 100 items x $30.00 x 3% = $90.00'));
  assert.ok(pdf.includes('Cocktail food pool: $200.00 x 5% = $10.00'));
});

test('runner absence and custom cocktail rates do not misstate tea formula', () => {
  const state = fixture();
  state.supportRateOverrides.runner = '7.5';
  const custom = calculateSettlement(state);
  assert.equal(custom.totals.runnerTeaPoolCents,9000);
  assert.equal(custom.totals.runnerFoodPoolCents,1500);
  assert.ok(settlementDetailLines(state,custom).includes('Cocktail food pool: $200.00 x 7.5% = $15.00'));
  state.support = [];
  state.absentRoles = ['busser','host','bartender','runner'];
  const absent = calculateSettlement(state);
  assert.equal(absent.totals.runnerTeaPoolCents,0);
  assert.equal(absent.totals.runnerFoodPoolCents,0);
  const lines = settlementDetailLines(state,absent);
  assert.ok(lines.includes('Runner tea pool: $0.00 (not working)'));
  assert.ok(lines.includes('Cocktail food pool: $0.00 (not working)'));
  assert.match(settlementCsv(state,absent), /Signature tea runner tipout[^\r\n]*Not working/);
});
