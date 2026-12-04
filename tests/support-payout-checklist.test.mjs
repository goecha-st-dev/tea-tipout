import test from 'node:test';
import assert from 'node:assert/strict';
import { groupSupportPayments } from '../src/lib/analytics.ts';

const payment = (employeeId, employeeName, serverId, cents, role = 'busser') =>
  ({employeeId, employeeName, serverId, serverName:serverId, cents, role});

test('group split support payments without losing payer detail or cents', () => {
  const rows = [payment('a','Alem','Jocey',22572),payment('v','Victor','Hiwat',45583),
    payment('a','Alem','Hiwat',25428),payment('v','Victor','Chantal',2417),
    payment('n','Nelson','Chantal',48000),payment('l','Lynne','Chantal',16891,'host'),
    payment('l','Lynne','Forrest',1109,'host')];
  const before = structuredClone(rows);
  const groups = groupSupportPayments(rows);
  assert.deepEqual(groups.map(g=>[g.employeeName,g.totalCents,g.payments.length]),
    [['Alem',48000,2],['Victor',48000,2],['Nelson',48000,1],['Lynne',18000,2]]);
  assert.deepEqual(groups[0].payments,[rows[0],rows[2]]);
  assert.equal(groups.reduce((sum,g)=>sum+g.totalCents,0),rows.reduce((sum,r)=>sum+r.cents,0));
  assert.deepEqual(rows,before);
});

test('same names remain separate and empty checklist is supported', () => {
  const rows = [payment('1','Alex','A',125),payment('2','Alex','A',200)];
  assert.deepEqual(groupSupportPayments(rows).map(g=>[g.employeeId,g.totalCents]),[['1',125],['2',200]]);
  assert.deepEqual(groupSupportPayments([]),[]);
});
