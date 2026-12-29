import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregateReportedGuests, isReportedGuestCountInput, reportedGuestCount } from '../src/lib/guest-count.ts';
import { newServer, newServiceState } from '../src/lib/defaults.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { normalizeState, settlementCsv } from '../src/lib/storage.ts';
import { parseBackup } from '../src/lib/backup-security.ts';

const makeState = () => {
  const state = newServiceState('2026-12-28');
  state.servers = [
    { ...newServer('Server A', 'a'), netSales: '100.00', reportedTips: '20.00', reportedGuestCount: '64' },
    { ...newServer('Server B', 'b'), netSales: '200.00', reportedTips: '40.00', reportedGuestCount: '0' },
  ];
  return state;
};

test('reported guests distinguish missing data from explicit zero and reject invalid input', () => {
  assert.equal(reportedGuestCount(undefined), null);
  assert.equal(reportedGuestCount(''), null);
  assert.equal(reportedGuestCount('0'), 0);
  assert.equal(reportedGuestCount('64'), 64);
  for (const invalid of ['-1', '1.5', '1e2', '1,000', '1000001', 'abc', ' ']) {
    assert.equal(isReportedGuestCountInput(invalid), false);
    assert.equal(reportedGuestCount(invalid), null);
  }
  assert.equal(isReportedGuestCountInput(64), false);
  assert.equal(isReportedGuestCountInput(''), true);
});

test('complete aggregates include zero; partial reports are not a complete total', () => {
  assert.deepEqual(aggregateReportedGuests(makeState().servers), {
    total: 64, knownTotal: 64, reportedServers: 2, serverCount: 2,
  });
  assert.deepEqual(aggregateReportedGuests([{ reportedGuestCount: '64' }, {}]), {
    total: null, knownTotal: 64, reportedServers: 1, serverCount: 2,
  });
  assert.equal(aggregateReportedGuests([]).total, null);
});

test('JSON restore preserves guest counts in draft and history and accepts legacy reports', () => {
  const state = makeState();
  const backup = parseBackup(JSON.stringify({
    format: 'tea-tipout-mira', version: 6, state,
    history: [{ id: 'saved', at: '2026-12-28T12:00:00Z', state }],
  }));
  assert.deepEqual(backup.state.servers.map(s => s.reportedGuestCount), ['64', '0']);
  assert.deepEqual(backup.history[0].state.servers.map(s => s.reportedGuestCount), ['64', '0']);
  delete state.servers[0].reportedGuestCount;
  assert.equal(normalizeState(state).servers[0].reportedGuestCount, undefined);
  state.servers[0].reportedGuestCount = '1.5';
  assert.equal(normalizeState(state), null);
});

test('CSV exports covers as quantities and financial settlement is unchanged', () => {
  const state = makeState();
  const result = calculateSettlement(state);
  const csv = settlementCsv(state, result);
  assert.ok(csv.includes('"Reported POS guests","","","64"'));
  assert.ok(csv.includes('"Reported POS guests","","","0"'));
  assert.ok(csv.includes('"Total reported POS guests","","","64"'));
  state.servers[0].reportedGuestCount = '';
  assert.deepEqual(calculateSettlement(state), result);
  const partial = settlementCsv(state, result);
  assert.ok(partial.includes('"Total reported POS guests","","",""'));
  assert.ok(partial.includes('1/2 reports supplied'));
});
