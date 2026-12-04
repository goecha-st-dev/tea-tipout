import test from 'node:test';
import assert from 'node:assert/strict';
import { allocateOrderedSupportPaydown } from '../src/lib/support-paydown.ts';
import { rebalanceWaterfall } from '../src/lib/waterfall-rebalance.ts';
import { directTransfers } from '../src/lib/transfers.ts';
const server=(id,tips)=>({id,name:id,tips});
const employee=(id,actualCents)=>({id,name:id,role:'runner',outlet:'',eligibleHours:'',override:'',suggestedCents:actualCents,actualCents});
const sum=values=>values.reduce((a,b)=>a+b,0);
function verify(servers,targets,recipients,r) {
  assert.equal(sum(r.paid),sum(recipients.map(x=>x.actualCents)));
  for(const e of recipients) {
    const rows=r.assignments.filter(a=>a.employeeId===e.id);
    assert.ok(new Set(rows.map(a=>a.serverId)).size<=2);
    assert.equal(sum(rows.map(a=>a.cents)),e.actualCents);
  }
  for(const [i,s] of servers.entries()) {
    const incoming=r.transfers.filter(t=>t.toId===s.id);
    const outgoing=r.transfers.filter(t=>t.fromId===s.id);
    assert.ok(!(incoming.length&&outgoing.length));
    assert.equal(sum(r.assignments.filter(a=>a.serverId===s.id).map(a=>a.cents)),r.paid[i]);
    assert.equal(s.tips-r.paid[i]+sum(incoming.map(t=>t.cents))-sum(outgoing.map(t=>t.cents)),targets[i]);
  }
}
test('six-server waterfall can redirect existing support to free a single payer for Desi',()=>{
  const servers=[server('Jocey',106563),server('Hiwat',155002),server('Chantal',151299),server('Forrest',112940),server('Desi',67630),server('Scoops',102300)];
  const targets=[85456,85456,85456,85456,85455,85455];
  const recipients=[employee('Alem',48000),employee('Nelson',48000),employee('Victor',48000),employee('Margaret',2000),employee('Tavern AM',1000),employee('Lynne',18000),employee('Annie',18000)];
  const initial=allocateOrderedSupportPaydown(servers,targets,recipients);
  const r=rebalanceWaterfall(servers,targets,initial);
  verify(servers,targets,recipients,r);
  assert.deepEqual(r.transfers,[{fromId:'Forrest',toId:'Desi',cents:17825}]);
  assert.deepEqual(initial.paid,[21107,69546,65843,26504,0,0]);
  assert.equal(r.paid[5],16845);
});
test('small residual funds support instead of splitting incoming server payment',()=>{
  const servers=[server('A',14000),server('B',20000),server('C',6000)];
  const targets=[10000,10000,10000];
  const recipients=[employee('support',10000)];
  const initial=allocateOrderedSupportPaydown(servers,targets,recipients);
  const r=rebalanceWaterfall(servers,targets,initial);
  verify(servers,targets,recipients,r);
  assert.deepEqual(r.assignments,initial.assignments); // original already one payer
  assert.deepEqual(r.transfers,[{fromId:'B',toId:'C',cents:4000}]);
});
test('unavoidable split without support obligations stays balanced',()=>{
  const servers=[server('Scoops',26406),server('Forrest',11858),server('Desi',0)];
  const targets=[10000,10000,18264];
  const initial=allocateOrderedSupportPaydown(servers,targets,[]);
  const r=rebalanceWaterfall(servers,targets,initial);
  verify(servers,targets,[],r);
  assert.equal(r.transfers.length,2);
  assert.deepEqual(r.transfers,directTransfers(servers.map((s,i)=>({id:s.id,balance:s.tips-targets[i]}))));
});
