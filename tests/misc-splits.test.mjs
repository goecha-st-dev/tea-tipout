import test from 'node:test';
import assert from 'node:assert/strict';
import { newMiscTipout } from '../src/lib/defaults.ts';
import { matchingMisc, miscSuggestions, joinMiscSplit, editMiscTipout, leaveMiscSplit, removeMiscTipout, miscShares, validMiscGroups } from '../src/lib/misc-tipouts.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { parseBackup } from '../src/lib/backup-security.ts';
import { outletBackup } from '../src/lib/outlets.ts';
import { settlementCsv } from '../src/lib/storage.ts';
import { settlementDetailLines } from '../src/lib/settlement-report.ts';
import { demoState } from './fixtures.mjs';

const make = (id,name,changes={}) => ({...newMiscTipout(),id,name,amount:'100.01',...changes});
test('matching labels are suggestions, not automatic pooling', () => {
  const a=make('a','A',{roleLabel:'Setup',description:'Extra shift'});
  const b=make('b','B',{roleLabel:' setup ',description:'Different'});
  const c=make('c','C',{description:' extra   shift '});
  const d=make('d','D');
  assert.equal(matchingMisc(a,b),true);
  assert.equal(matchingMisc(a,c),true);
  assert.equal(matchingMisc(c,d),false);
  assert.deepEqual(miscSuggestions([a,b,c,d],d,'roleLabel'),['Setup']);
  assert.equal(miscShares([a,b],100000).get('b').cents,10001);
});
test('explicit equal split uses one pool and exact cents; edits synchronize', () => {
  const a=make('a','A',{roleLabel:'Setup'});
  const b=make('b','B',{roleLabel:'Setup'});
  const c=make('c','C',{roleLabel:'Setup'});
  let items=joinMiscSplit([a,b,c],'b','a','group-1');
  items=joinMiscSplit(items,'c','b','group-2');
  assert.equal(validMiscGroups(items),true);
  let shares=miscShares(items,180000);
  assert.deepEqual([...shares.values()].map(s=>s.cents),[3334,3334,3333]);
  items=editMiscTipout(items,'b',{mode:'percentage',percentage:'5'});
  shares=miscShares(items,180000);
  assert.equal([...shares.values()].reduce((n,s)=>n+s.cents,0),9000);
  assert.equal(items[0].percentage,'5');
  items=editMiscTipout(items,'b',{description:'Separate notes'});
  assert.equal(items[0].description,'');
  items=removeMiscTipout(items,'a');
  assert.deepEqual([...miscShares(items,180000).values()].map(s=>s.cents),[4500,4500]);
  items=leaveMiscSplit(items,'b');
  assert.equal(items[0].splitGroupId,undefined);
  assert.ok(miscShares(items,180000).get('b').error);
  assert.equal(miscShares(items,180000).get('c').cents,9000);
});
test('shared payouts reconcile in settlement and secure JSON, CSV and PDF detail', () => {
  const state=demoState();
  const baseline=calculateSettlement(state);
  state.miscTipouts=joinMiscSplit([make('a','A',{description:'Setup'}),make('b','B',{description:'Setup'})],'b','a','group-1');
  const result=calculateSettlement(state);
  assert.deepEqual(result.errors,[]);
  assert.equal(result.totals.supportCents,baseline.totals.supportCents+10001);
  assert.deepEqual(result.employees.filter(e=>e.role==='misc').map(e=>e.actualCents),[5001,5000]);
  assert.deepEqual(parseBackup(JSON.stringify(outletBackup(state,[]))).result.totals,result.totals);
  assert.match(settlementCsv(state,result),/group-1/);
  assert.ok(settlementDetailLines(state,result).some(line=>line.includes('Shared pool: $100.01 among 2 recipients')));
  state.miscTipouts[1].amount='10.00';
  assert.equal(validMiscGroups(state.miscTipouts),false);
  assert.throws(()=>parseBackup(JSON.stringify(outletBackup(state,[]))));
  assert.ok(calculateSettlement(state).errors.some(e=>e.includes('inconsistent')));
});

test('waterfall follows visible role order independent of insertion order, including misc', () => {
  const state=demoState();
  // Existing six-server regression tip totals, with synthetic support amounts.
  const tips=['1065.63','1550.02','1512.99','1129.40','676.30','1023.00'];
  const labels=['Jocey','Hiwat','Chantal','Forrest','Desi','Scoops'];
  state.servers=tips.map((reportedTips,i)=>({...state.servers[i%3],id:'server-'+i,name:labels[i],reportedTips,hours:String(6+i)}));
  state.support=state.support.map((item,i)=>({...item,id:'support-'+i,override:String(40+i*15)}));
  const scrambled=[...state.support];
  state.miscTipouts=joinMiscSplit([
    make('a','A',{description:'Setup',amount:'100.01'}),
    make('b','B',{description:'Setup',amount:'100.01'}),
    make('c','C',{mode:'percentage',percentage:'0.5'}),
    make('d','D',{mode:'quantity',quantity:'3',unitAmount:'2.50'}),
  ],'b','a','group-1');
  const sum=values=>values.reduce((n,x)=>n+x,0);
  const order=['busser','host','bartender','runner','misc'];
  for(const mode of ['equal','hours']) {
    state.serverSplit=mode;
    state.support=scrambled;
    const r=calculateSettlement(state);
    assert.deepEqual(r.errors,[]);
    assert.equal(r.totals.tipsCents,695734);
    assert.equal(sum(r.assignments.map(a=>a.cents)),r.totals.supportCents);
    assert.equal(sum(r.servers.map(s=>s.takeHomeCents)),r.totals.serverPoolCents);
    assert.ok(r.servers.every(s=>s.takeHomeCents===s.targetCents));
    assert.deepEqual(r.assignments.map(a=>order.indexOf(a.role)),r.assignments.map(a=>order.indexOf(a.role)).sort((a,b)=>a-b));
    for(const e of r.employees) {
      const payments=r.assignments.filter(a=>a.employeeId===e.id);
      assert.ok(new Set(payments.map(a=>a.serverId)).size<=2);
      assert.equal(sum(payments.map(a=>a.cents)),e.actualCents);
    }
    for(const s of r.servers) assert.ok(!(r.transfers.some(t=>t.fromId===s.id)&&r.transfers.some(t=>t.toId===s.id)));
    // Reorder categories, preserving relative order within each category.
    state.support=[...scrambled].sort((a,b)=>order.indexOf(a.role)-order.indexOf(b.role));
    const reordered=calculateSettlement(state);
    assert.deepEqual(reordered.assignments,r.assignments);
    assert.deepEqual(reordered.transfers,r.transfers);
  }
});
