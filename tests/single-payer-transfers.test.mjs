import test from 'node:test';
import assert from 'node:assert/strict';
import { directTransfers } from '../src/lib/transfers.ts';

const verify = (balances, transfers) => {
  const byId = new Map(balances.map(b=>[b.id,b.balance]));
  for (const p of transfers) {
    assert.ok(byId.get(p.fromId)>0);
    assert.ok(byId.get(p.toId)<0);
    assert.ok(Number.isSafeInteger(p.cents)&&p.cents>0);
  }
  for (const b of balances) {
    const sent=transfers.filter(p=>p.fromId===b.id).reduce((sum,p)=>sum+p.cents,0);
    const received=transfers.filter(p=>p.toId===b.id).reduce((sum,p)=>sum+p.cents,0);
    assert.equal(sent-received,b.balance);
  }
};
test('prefer one payer for a $182.64 receiver rather than consume an earlier donor remainder',()=>{
  const balances=[{id:'Scoops',balance:20000},{id:'Forrest',balance:25000},{id:'Other',balance:-24000},{id:'Desi',balance:-18264},{id:'Small',balance:-2736}];
  const r=directTransfers(balances);
  verify(balances,r);
  assert.deepEqual(r.filter(p=>p.toId==='Desi'),[{fromId:'Scoops',toId:'Desi',cents:18264}]);
  assert.equal(new Set(r.filter(p=>p.toId==='Other').map(p=>p.fromId)).size,1);
});
test('bounded search avoids greedy splits when a full assignment exists',()=>{
  const balances=[{id:'a',balance:800},{id:'b',balance:700},{id:'r1',balance:-600},{id:'r2',balance:-500},{id:'r3',balance:-200},{id:'r4',balance:-200}];
  const r=directTransfers(balances);
  verify(balances,r);
  for(const b of balances.filter(b=>b.balance<0)) assert.equal(r.filter(p=>p.toId===b.id).length,1);
});
test('split only when no single payer can fund the receiver',()=>{
  const balances=[{id:'Scoops',balance:16406},{id:'Forrest',balance:1858},{id:'Desi',balance:-18264}];
  const r=directTransfers(balances);
  verify(balances,r);
  assert.deepEqual(r,[{fromId:'Scoops',toId:'Desi',cents:16406},{fromId:'Forrest',toId:'Desi',cents:1858}]);
});
test('large-shift fallback is deterministic and reconciles',()=>{
  const balances=Array.from({length:12},(_,i)=>({id:'p'+i,balance:1000})).concat(Array.from({length:12},(_,i)=>({id:'r'+i,balance:-1000})));
  const r=directTransfers(balances);
  verify(balances,r);
  assert.equal(r.length,12);
  assert.deepEqual(directTransfers(balances),r);
});
