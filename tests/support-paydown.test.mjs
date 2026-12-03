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
  assert.equal(result.assignments.length, 2);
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
