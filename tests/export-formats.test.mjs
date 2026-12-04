import test from 'node:test';
import assert from 'node:assert/strict';
import { demoState } from './fixtures.mjs';
import { newServer } from '../src/lib/defaults.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { settlementSummaryLines, settlementDetailLines } from '../src/lib/settlement-report.ts';
import { checkoutTotals } from '../src/lib/analytics.ts';
import { settlementCsv } from '../src/lib/storage.ts';
import { newServiceState } from '../src/lib/defaults.ts';
import { settlementPdf } from '../src/lib/pdf-export.ts';

test('shared export summary uses final reconciled settlement amounts', () => {
  const state = demoState();
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  const summary = settlementSummaryLines(state, result).join('\n');
  const detailed = settlementDetailLines(state, result).join('\n');
  assert.match(summary, /Total server sales: \$1,800\.00/);
  assert.match(summary, /Server take-home pool: \$/);
  assert.match(summary, /Server A: \$/);
  assert.match(detailed, /## Server checkout instructions/);
  assert.match(detailed, /Pay Busser 1/);
  assert.match(detailed, /Caviar services: 0/);
});

test('PDF is a valid self-contained file with correct cross-reference offsets', async () => {
  const state = demoState();
  state.servers[0].name = 'Server (A) \\ First';
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  const pdf = settlementPdf(state, result);
  assert.equal(pdf.type, 'application/pdf');
  const content = await pdf.text();
  assert.ok(content.startsWith('%PDF-1.4\n'));
  assert.ok(content.endsWith('%%EOF\n'));
  assert.match(content, /\/Type \/Catalog/);
  assert.match(content, /\/BaseFont \/Helvetica/);
  assert.match(content, /\/Type \/Page\s/);
  assert.match(content, /Server \\\(A\\\)/);
  const xref = content.match(/xref\n0 (\d+)\n([\s\S]*?)trailer/);
  assert.ok(xref);
  const size = Number(xref[1]);
  const offsets = xref[2].trim().split('\n');
  assert.equal(offsets.length, size);
  for (let index = 1; index < size; index++) {
    const position = Number(offsets[index].slice(0, 10));
    assert.ok(content.slice(position).startsWith(`${index} 0 obj\n`));
  }
  const position = Number(content.match(/startxref\n(\d+)/)[1]);
  assert.equal(content.slice(position, position + 5), 'xref\n');
});

test('long settlement PDF is paginated and carries every server checkout', async () => {
  // Pagination is independent of the two-payer constraint on support funding.
  const state = newServiceState('2026-12-01');
  state.servers = Array.from({ length: 26 }, (_, i) => ({
    ...newServer(`Server ${i + 1}`), netSales: '400.00', reportedTips: '110.00',
    foodSales: '150.00', cocktailFoodSales: '65.00', liquorSales: '100.00',
    signatureQty: '10', signatureSales: '180.00',
  }));
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  const output = await settlementPdf(state, result).text();
  const pages = [...output.matchAll(/\/Type \/Page\s/g)];
  assert.ok(pages.length > 1);
  assert.match(output, /Server 26/);
  assert.match(output, /Page 2 of/);
});

test('recipient paperwork excludes incoming transfers; actual settlement is separate', () => {
  const state = newServiceState('2026-12-01');
  const template = demoState().servers[0];
  state.servers = [
    { ...template, id:'desi', name:'Desi', reportedTips:'676.30' },
    { ...template, id:'scoops', name:'Scoops', reportedTips:'758.82' },
  ];
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  const desi = result.servers.find(s=>s.id==='desi');
  assert.equal(checkoutTotals(desi).reportTakeHomeCents,67630);
  assert.equal(desi.takeHomeCents,71756);
  assert.deepEqual(result.transfers,[{fromId:'scoops',toId:'desi',cents:4126}]);
  const lines=settlementDetailLines(state,result).join('\n');
  const checkout=lines.split('## Server checkout instructions')[1].split('## Server totals and incoming transfers')[0];
  assert.ok(checkout.includes('Report take-home: $676.30'));
  assert.ok(!checkout.includes('Receive'));
  assert.ok(checkout.includes('Transfer $41.26 to Desi'));
  const summary=lines.split('## Server totals and incoming transfers')[1];
  assert.ok(summary.includes('Receive $41.26 from Scoops'));
  assert.ok(summary.includes('Actual settlement: $717.56'));
  const csv=settlementCsv(state,result);
  assert.ok(csv.includes('"Desi","Report take-home (excludes incoming)","","676.30"'));
  assert.ok(csv.includes('"Desi","Server totals: incoming transfer","Scoops","41.26"'));
  assert.ok(csv.includes('"Desi","Server totals: actual settlement","","717.56"'));
});
