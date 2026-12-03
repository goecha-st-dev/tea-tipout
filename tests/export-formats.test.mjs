import test from 'node:test';
import assert from 'node:assert/strict';
import { demoState } from './fixtures.mjs';
import { newServer } from '../src/lib/defaults.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { settlementSummaryLines, settlementDetailLines } from '../src/lib/settlement-report.ts';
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
    assert.equal(content.slice(position, position + 8), `${index} 0 obj`);
  }
  const position = Number(content.match(/startxref\n(\d+)/)[1]);
  assert.equal(content.slice(position, position + 5), 'xref\n');
});

test('long settlement PDF is paginated and carries every server checkout', async () => {
  const state = demoState();
  state.servers = Array.from({ length: 26 }, (_, i) => ({
    ...newServer(`Server ${i + 1}`), netSales: '400.00', reportedTips: '110.00',
    foodSales: '150.00', cocktailFoodSales: '65.00', liquorSales: '100.00',
    signatureQty: '10', signatureSales: '180.00',
  }));
  const result = calculateSettlement(state);
  assert.deepEqual(result.errors, []);
  const output = await settlementPdf(state, result).text();
  const pages = [...output.matchAll(/\/Type \/Page\/ /g)];
  assert.ok(pages.length > 1);
  assert.match(output, /Server 26/);
  assert.match(output, /Page 2 of/);
});
