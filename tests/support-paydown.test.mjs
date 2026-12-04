import test from 'node:test';
import assert from 'node:assert/strict';
import { allocateSupportPaydown } from '../src/lib/support-paydown.ts';
import { chainTransfers } from '../src/lib/transfers.ts';

const server = (id, tips) => ({ id, name: id, tips });
const employee = (id, amount) => ({
  id, name: id, role: 'runner', outlet: '', eligibleHours: '', override: '',
  suggestedCents: amount, actualCents: amount,
});
const sum = values => values.reduce((total, value) => total + value, 0);

function check(servers, targets, recipients) {
  const { paid, assignments } = allocateSupportPaydown(servers, targets, recipients);
  assert.equal(sum(paid), sum(recipients.map(x => x.actualCents)));
  for (const recipient of recipients) {
    const rows = assignments.filter(row => row.employeeId === recipient.id);
    assert.ok(rows.length <= 2, 'no recipient has more than two payers');
    assert.equal(sum(rows.map(x => x.cents)), recipient.actualCents);
  }
  const transfers = chainTransfers(servers.map((s, index) => ({
    id: s.id,
    balance: s.tips - paid[index] - targets[index],
  })));
  for (const [index, s] of servers.entries()) {
    const incoming = sum(transfers.filter(t => t.toId === s.id).map(t => t.cents));
    const outgoing = sum(transfers.filter(t => t.fromId === s.id).map(t => t.cents));
    assert.equal(s.tips - paid[index] + incoming - outgoing, targets[index]);
  }
  return { paid, assignments, transfers };
}

test('pay large support payout from surplus then use a transfer for exact take-home', () => {
  // Three servers report $100, $200, $300; support is $150, final share $150 each.
  const result = check(
    [server('A', 10000), server('B', 20000), server('C', 30000)],
    [15000, 15000, 15000],
    [employee('runner', 10000), employee('host', 5000)],
  );
  assert.deepEqual(result.paid, [0, 5000, 10000]);
  assert.deepEqual(result.assignments.map(a => [a.employeeId, a.serverId, a.cents]), [
    ['runner', 'B', 5000], ['runner', 'C', 5000], ['host', 'C', 5000],
  ]);
  assert.equal(result.transfers.some(x => x.fromId === 'C' && x.cents === 5000), true);
});

test('use two payers only when a support payout exceeds any individual surplus', () => {
  // Two surpluses of $30, one deficit of $10. Support total is $50.
  const result = check(
    [server('A', 13000), server('B', 13000), server('C', 9000)],
    [10000, 10000, 10000],
    [employee('busser', 5000)],
  );
  assert.deepEqual(result.assignments.map(x => [x.serverId, x.cents]), [['A', 3000], ['B', 2000]]);
  assert.equal(result.paid[2], 0);
});

test('keep one payer when there is no second surplus; reconcile via transfer', () => {
  const result = check(
    [server('A', 14000), server('B', 12000), server('C', 4000)],
    [8000, 8000, 8000],
    [employee('runner', 6000)],
  );
  assert.deepEqual(result.assignments.map(x => [x.serverId, x.cents]), [['A', 6000]]);
  assert.equal(result.paid[2], 0);
});

test('paydown handles cents and hourly targets without losing a penny', () => {
  const result = check(
    [server('A', 86601), server('B', 160000)],
    [91500, 134101],
    [employee('bar', 21000)],
  );
  assert.equal(sum(result.paid), 21000);
  assert.ok(result.assignments.length <= 2);
});

test('reject malformed amounts rather than creating invalid payment instructions', () => {
  assert.throws(() => allocateSupportPaydown([server('A', 100)], [], []));
  assert.throws(() => allocateSupportPaydown([server('A', -1)], [0], []));
});

test('real six-server scenario: support absorbs residual surplus for one direct server transfer', () => {
  const servers = [
    server('Jocey', 106563), server('Hiwat', 155002),
    server('Chantal', 151299), server('Forrest', 112940),
    server('Desi', 67630), server('Scoops', 102300),
  ];
  const targets = [85456, 85456, 85456, 85456, 85455, 85455];
  const recipients = [
    employee('Alem', 48000), employee('Nelson', 48000),
    employee('Victor', 48000), employee('Margaret', 2000),
    employee('Tavern AM', 1000), employee('Lynne', 18000),
    employee('Annie', 18000),
  ];
  const result = check(servers, targets, recipients);
  assert.deepEqual(result.paid, [21107, 69546, 65843, 9659, 0, 16845]);
  assert.deepEqual(result.assignments.slice(0, 3).map(a => [a.employeeId, a.serverId, a.cents]), [
    ['Alem', 'Jocey', 21107],
    ['Alem', 'Hiwat', 26893],
    ['Nelson', 'Hiwat', 42653],
  ]);
  assert.deepEqual(result.transfers, [
    { fromId: 'Forrest', toId: 'Desi', cents: 17825 },
  ]);
  assert.equal(sum(result.transfers.map(t => t.cents)), 17825);
  assert.deepEqual(result.assignments.filter(a => a.employeeId === 'Annie').map(a => [a.serverId,a.cents]), [['Forrest',1155],['Scoops',16845]]);
});

test('direct transfer optimizer matches exact balances without unnecessary intermediary', () => {
  const transfers = chainTransfers([
    { id: 'A', balance: 5000 }, { id: 'B', balance: 2000 },
    { id: 'C', balance: -2000 }, { id: 'D', balance: -5000 },
  ]);
  assert.equal(transfers.length, 2);
  assert.ok(transfers.every(t => t.fromId === 'A' || t.fromId === 'B'));
  assert.ok(transfers.every(t => t.toId === 'C' || t.toId === 'D'));
});

test('bounded adjustment preserves whole support payments when no single move helps', () => {
  // A has $90 surplus, B $50, C $90 deficit; two $25 support payouts.
  const r=check([server('A',19000),server('B',15000),server('C',1000)],[10000,10000,10000],[employee('one',2500),employee('two',2500)]);
  // Moving both would need two steps; one $25 move leaves a split, so the
  // bounded strictly-improving pass preserves the baseline here.
  assert.ok(r.assignments.every(a=>a.cents===2500));
});
test('whole support reassignment avoids a split without adding support payers',()=>{
  const r=check([server('A',19000),server('B',13000),server('C',4000)],[10000,10000,10000],[employee('one',3000),employee('two',3000)]);
  assert.deepEqual(r.assignments.map(a=>[a.employeeId,a.serverId,a.cents]),[['one','A',3000],['two','B',3000]]);
  assert.deepEqual(r.transfers,[{fromId:'A',toId:'C',cents:6000}]);
});
test('retain necessary split when no support payment can be moved',()=>{
  const r=check([server('A',13000),server('B',12000),server('C',5000)],[10000,10000,10000],[]);
  assert.equal(r.transfers.length,2);
});
