import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { optimizeTipoutSheets, preferSinglePayerPlan, allocateServerFirst, exceedsServerPayerLimit } from '../src/lib/tipout-allocation.ts';
import { allocateSupportPaydown } from '../src/lib/support-paydown.ts';
import { rebalanceWaterfall } from '../src/lib/waterfall-rebalance.ts';
import { calculateSettlement } from '../src/lib/settlement.ts';
import { newServiceState } from '../src/lib/defaults.ts';
import { parseBackup } from '../src/lib/backup-security.ts';
import { outletBackup } from '../src/lib/outlets.ts';
import { demoState } from './fixtures.mjs';

const server = (id, tips) => ({ id, name: id, tips });
const employee = (id, amount) => ({
  id, name: id, role: 'runner', outlet: '', eligibleHours: '', override: '',
  suggestedCents: amount, actualCents: amount,
});
const sum = values => values.reduce((total, value) => total + value, 0);
const splitCount = ids => [...new Set(ids)].filter(id => ids.filter(x => x === id).length > 1).length;
const score = p => {
  const support = splitCount(p.assignments.map(a => a.employeeId));
  return [support + splitCount(p.transfers.map(t => t.toId)), support, p.assignments.length + p.transfers.length];
};
const notWorse = (a, b) => {
  const i = a.findIndex((n, i) => n !== b[i]);
  return i < 0 || a[i] < b[i];
};

function check(servers, targets, recipients) {
  const baseline = rebalanceWaterfall(servers, targets, allocateSupportPaydown(servers, targets, recipients));
  const result = optimizeTipoutSheets(servers, targets, recipients, baseline);
  assert.ok(notWorse(score(result), score(baseline)), 'never worsen allocation score');
  assert.deepEqual(optimizeTipoutSheets(servers, targets, recipients, baseline), result);
  for (const r of recipients) {
    const rows = result.assignments.filter(a => a.employeeId === r.id);
    assert.equal(sum(rows.map(a => a.cents)), r.actualCents);
    assert.ok(rows.length <= 2);
    assert.equal(new Set(rows.map(a => a.serverId)).size, rows.length);
  }
  for (const [i, s] of servers.entries()) {
    const paid = sum(result.assignments.filter(a => a.serverId === s.id).map(a => a.cents));
    const incoming = sum(result.transfers.filter(t => t.toId === s.id).map(t => t.cents));
    const outgoing = sum(result.transfers.filter(t => t.fromId === s.id).map(t => t.cents));
    assert.equal(paid, result.paid[i]);
    assert.equal(s.tips - paid + incoming - outgoing, targets[i]);
    assert.ok(!incoming || !outgoing, 'no relay transfers');
  }
  assert.ok([...result.assignments, ...result.transfers].every(a => Number.isSafeInteger(a.cents) && a.cents > 0));
  return result;
}

test('skip a large support payout and fit two whole payments on the first sheet', () => {
  const r = check([server('A',20000),server('B',25000),server('C',18000)],
    [10000,10000,10000], [12000,6000,4000,3000,8000].map((n,i)=>employee(String(i+1),n)));
  assert.deepEqual(r.paid, [10000,15000,8000]);
  assert.deepEqual(r.assignments.map(a=>[a.employeeId,a.serverId,a.cents]),
    [['1','B',12000],['2','A',6000],['3','A',4000],['4','B',3000],['5','C',8000]]);
  assert.deepEqual(r.transfers, []);
  assert.deepEqual(score(r), [0,0,5]);
});

test('consider server deficits alongside whole support payouts', () => {
  const r = check([server('A',19000),server('B',15000),server('C',1000)],
    [10000,10000,10000], [employee('one',2500),employee('two',2500)]);
  assert.deepEqual(r.assignments.map(a=>[a.serverId,a.cents]),[['B',2500],['B',2500]]);
  assert.deepEqual(r.transfers,[{fromId:'A',toId:'C',cents:9000}]);
});

test('keep a reconciled fallback when the two-payer cap requires a transfer', () => {
  const r = check([server('A',12000),server('B',12000),server('C',12000)],
    [10000,10000,10000], [employee('large',6000)]);
  assert.ok(r.assignments.length <= 2);
  assert.equal(sum(r.assignments.map(a=>a.cents)),6000);
});

test('reconcile six-server shift, odd cents, zero payouts and deterministic varied inputs', () => {
  check([106563,155002,151299,112940,67630,102300].map((n,i)=>server(String(i),n)),
    [85456,85456,85456,85456,85455,85455],
    [48000,48000,48000,2000,1000,18000,18000].map((n,i)=>employee(String(i),n)));
  for (let i=1;i<=30;i++) {
    const targets=[10000,11000,9000,12000];
    const balances=[5000+i*13,3000+i*7,-1000-i*3,2000-i*5];
    const total=sum(balances);
    const payouts=[Math.floor(total/3),Math.floor(total/4),0];
    payouts.push(total-sum(payouts));
    check(targets.map((n,j)=>server(String(j),n+balances[j])),targets,
      payouts.map((n,j)=>employee(String(j),n)));
  }
});

test('settlement uses optimized allocation only when explicitly versioned, preserving old backups', () => {
  const legacy = demoState();
  legacy.servers.forEach((s,i)=>{ s.reportedTips = ['200','250','180'][i]; });
  legacy.support.forEach((s,i)=>{ s.override = ['120','60','40','30','80','0'][i]; });
  const old = calculateSettlement(legacy);
  const state = {...legacy, tipoutAllocationVersion:2};
  const result = calculateSettlement(state);
  assert.deepEqual(old.errors, []);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.totals, old.totals);
  assert.deepEqual(result.servers.map(s=>s.takeHomeCents), old.servers.map(s=>s.takeHomeCents));
  assert.deepEqual(score(result), [0,0,5]);
  assert.equal(newServiceState().tipoutAllocationVersion,undefined);
  const backup = parseBackup(JSON.stringify(outletBackup(state,[{id:'old',at:'2026-12-01T00:00:00Z',state:legacy}])));
  assert.equal(backup.state.tipoutAllocationVersion,2);
  assert.equal(backup.history[0].state.tipoutAllocationVersion,undefined);
  assert.deepEqual(calculateSettlement(backup.history[0].state).assignments,old.assignments);
  assert.deepEqual(backup.result.assignments,result.assignments);
});

test('new services use automatic server-first allocation without enabling version 2', () => {
  const fresh = newServiceState();
  assert.equal(fresh.tipoutAllocationVersion, undefined);
  assert.equal(fresh.runnerPoolsV2, true);
  const workflow = readFileSync(new URL('../src/components/WorkflowContent.tsx', import.meta.url), 'utf8');
  assert.ok(!workflow.includes('Optimize tipout sheets'));
  assert.ok(!workflow.includes('tipoutAllocationVersion'));
});

test('targeted fallback moves support only to eliminate a split server receipt', () => {
  const servers=[server('A',19000),server('B',15000),server('C',1000)];
  const targets=[10000,10000,10000];
  const recipients=[employee('one',2500),employee('two',2500)];
  const baseline={paid:[5000,0,0],assignments:recipients.map(r=>({employeeId:r.id,employeeName:r.name,role:r.role,serverId:'A',serverName:'A',cents:r.actualCents})),transfers:[{fromId:'A',toId:'C',cents:4000},{fromId:'B',toId:'C',cents:5000}]};
  const snapshot=structuredClone(baseline);
  const result=preferSinglePayerPlan(servers,targets,recipients,baseline);
  assert.deepEqual(result.transfers,[{fromId:'A',toId:'C',cents:9000}]);
  assert.deepEqual(result.paid,[0,5000,0]);
  assert.deepEqual(baseline,snapshot);
  assert.equal(preferSinglePayerPlan(servers,targets,recipients,result),result);
  for(const [i,s] of servers.entries()) {
    assert.equal(s.tips-result.paid[i]+sum(result.transfers.filter(t=>t.toId===s.id).map(t=>t.cents))-sum(result.transfers.filter(t=>t.fromId===s.id).map(t=>t.cents)),targets[i]);
  }
  for(const recipient of recipients) assert.equal(sum(result.assignments.filter(a=>a.employeeId===recipient.id).map(a=>a.cents)),recipient.actualCents);
});
test('unavoidable direct split is retained rather than hiding or inventing payment instructions',()=>{
  const servers=[server('A',13000),server('B',12000),server('C',5000)];
  const targets=[10000,10000,10000];
  const baseline={paid:[0,0,0],assignments:[],transfers:[{fromId:'A',toId:'C',cents:3000},{fromId:'B',toId:'C',cents:2000}]};
  assert.equal(preferSinglePayerPlan(servers,targets,[],baseline),baseline);
});

function checkServerFirst(servers,targets,recipients) {
  const baseline=rebalanceWaterfall(servers,targets,allocateSupportPaydown(servers,targets,recipients));
  const result=allocateServerFirst(servers,targets,recipients,baseline);
  assert.ok(!exceedsServerPayerLimit(result));
  assert.deepEqual(allocateServerFirst(servers,targets,recipients,baseline),result);
  for(const [i,s] of servers.entries()) {
    const incoming=result.transfers.filter(t=>t.toId===s.id);
    const outgoing=result.transfers.filter(t=>t.fromId===s.id);
    assert.ok(!(incoming.length&&outgoing.length));
    assert.ok(!incoming.length || result.paid[i]===0, 'no receiving server pays support');
    assert.equal(s.tips-result.paid[i]+sum(incoming.map(t=>t.cents))-sum(outgoing.map(t=>t.cents)),targets[i]);
    assert.equal(sum(result.assignments.filter(a=>a.serverId===s.id).map(a=>a.cents)),result.paid[i]);
  }
  for(const person of recipients) {
    const payments=result.assignments.filter(a=>a.employeeId===person.id);
    assert.ok(new Set(payments.map(a=>a.serverId)).size<=2);
    assert.equal(sum(payments.map(a=>a.cents)),person.actualCents);
  }
  return result;
}
test('reserve the $628.19 server shortfall before spending the largest donor on support',()=>{
  // Illustrative capacities; the exact live service support amounts were not supplied.
  const servers=[server('Largest',155002),server('Other',120000),server('Test',18500)];
  const targets=[81319,81319,81319];
  const r=checkServerFirst(servers,targets,[employee('support',49545)]);
  assert.deepEqual(r.transfers,[{fromId:'Largest',toId:'Test',cents:62819}]);
  assert.equal(r.paid[0],10864);
  assert.equal(r.paid[1],38681);
});
test('largest qualifying whole support payment uses residual before any partial payout',()=>{
  const r=checkServerFirst([server('A',20000),server('B',17000),server('C',4000)],[10000,10000,10000],
    [employee('small',1000),employee('large',4000),employee('other',6000)]);
  assert.deepEqual(r.transfers,[{fromId:'A',toId:'C',cents:6000}]);
  assert.equal(r.assignments.find(a=>a.employeeId==='large').serverId,'A');
  assert.equal(r.assignments.filter(a=>a.employeeId==='large').length,1);
});
test('two payers are allowed when the largest donor cannot cover the entire server shortfall',()=>{
  const r=checkServerFirst([server('A',14000),server('B',13000),server('C',3000)],[10000,10000,10000],[]);
  assert.deepEqual(r.transfers,[{fromId:'A',toId:'C',cents:4000},{fromId:'B',toId:'C',cents:3000}]);
});
test('three direct payers cannot be silently accepted as a finalizable plan',()=>{
  const servers=[server('A',12000),server('B',12000),server('C',12000),server('D',4000)];
  const targets=[10000,10000,10000,10000];
  const baseline=rebalanceWaterfall(servers,targets,allocateSupportPaydown(servers,targets,[]));
  const r=allocateServerFirst(servers,targets,[],baseline);
  assert.deepEqual(r.transfers, []);
  assert.deepEqual(r.assignments, []);
});

test('seven server shift reserves Test first while funding large support payouts with at most two payers',()=>{
  const servers=[106563,155002,151299,112940,67630,102300,18500].map((n,i)=>server(String(i),n));
  const targets=[81320,81319,81319,81319,81319,81319,81319];
  // Illustrative support distribution with the reported $1,450 total.
  const recipients=[48000,48000,48000,1000].map((n,i)=>employee(String(i),n));
  const r=checkServerFirst(servers,targets,recipients);
  assert.deepEqual(r.transfers.filter(t=>t.toId==='6'),[{fromId:'1',toId:'6',cents:62819}]);
});
test('settlement blocks a genuinely impossible direct three-payer receipt',()=>{
  const state=newServiceState('2026-12-01');
  const template=demoState().servers[0];
  state.servers=[120,120,120,40].map((n,i)=>({...template,id:String(i),name:'Server '+i,reportedTips:String(n)}));
  assert.ok(calculateSettlement(state).errors.some(e=>e.includes('at most two incoming payers')));
});

test('never transfer to a support-paying server; block the impossible three-source payout',()=>{
  const servers=[server('Chantal',12000),server('B',12000),server('C',12000)];
  const targets=[10000,10000,10000];
  const recipients=[employee('support',6000)];
  const fallback=rebalanceWaterfall(servers,targets,allocateSupportPaydown(servers,targets,recipients));
  const r=allocateServerFirst(servers,targets,recipients,fallback);
  assert.deepEqual(r,{paid:[0,0,0],assignments:[],transfers:[]});
});
test('fit whole support payments in smaller balances before splitting',()=>{
  const r=checkServerFirst([server('Chantal',20000),server('B',17000),server('C',15000)],
    [10000,10000,10000],[employee('large',10000),employee('small',5000),employee('medium',7000)]);
  assert.equal(r.assignments.length,3);
  assert.deepEqual(r.assignments.map(a=>[a.employeeId,a.serverId,a.cents]),
    [['large','Chantal',10000],['small','C',5000],['medium','B',7000]]);
  assert.deepEqual(r.transfers,[]);
});


test('invalid allocation is reported once rather than as cascading reconciliation errors', () => {
  const state=newServiceState('2026-12-01');
  const template=demoState().servers[0];
  state.servers=[120,120,120,40].map((n,i)=>({...template,id:String(i),name:'Server '+i,reportedTips:String(n)}));
  const result=calculateSettlement(state);
  assert.equal(result.errors.length,1);
  assert.match(result.errors[0], /No valid settlement found/);
});


test('deterministic two-source settlements match an exhaustive minimum-split oracle', () => {
  // Independent oracle enumerates every cent allocation for small integer cases.
  // Score is lexicographic: server receipt splits first, support splits second.
  const oracle = (a, b, obligations) => {
    let best;
    const walk = (i, leftA, leftB, ss, ps) => {
      if (i === obligations.length) {
        if (leftA || leftB) return;
        if (!best || ss < best[0] || (ss === best[0] && ps < best[1])) best = [ss, ps];
        return;
      }
      const { amount, isServer } = obligations[i];
      for (let x = Math.max(0, amount-leftB); x <= Math.min(amount,leftA); x++) {
        const split = x > 0 && x < amount ? 1 : 0;
        walk(i+1,leftA-x,leftB-(amount-x),ss+(isServer?split:0),ps+(isServer?0:split));
      }
    };
    walk(0,a,b,0,0);
    return best;
  };
  let seed = 1729;
  const next = n => { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed%n; };
  for (let i=0; i<250; i++) {
    const a=1+next(12), b=1+next(12), deficit=next(a+b+1);
    const amounts=[next(a+b-deficit+1)];
    amounts.push(next(a+b-deficit-amounts[0]+1));
    amounts.push(a+b-deficit-amounts[0]-amounts[1]);
    const servers=[server('A',100+a),server('B',100+b),server('C',100-deficit)];
    const targets=[100,100,100], recipients=amounts.map((amount,j)=>employee('P'+j,amount));
    const plan=checkServerFirst(servers,targets,recipients);
    assert.deepEqual([splitCount(plan.transfers.map(t=>t.toId)),splitCount(plan.assignments.map(p=>p.employeeId))],
      oracle(a,b,[{amount:deficit,isServer:true},...amounts.map(amount=>({amount,isServer:false}))]), 'case '+i);
  }
});

test('known-feasible whole support allocations across three to seven donors never introduce splits', () => {
  let seed=937;
  const next=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  for(let i=0;i<150;i++){
    const count=3+next(5), capacities=Array(count).fill(0), recipients=[];
    for(let j=0;j<count;j++){
      for(let k=0;k<2;k++){
        const amount=1+next(300);
        capacities[j]+=amount;
        recipients.push(employee('P'+j+'-'+k,amount));
      }
    }
    const targets=capacities.map(()=>10000);
    const servers=capacities.map((n,j)=>server('D'+j,10000+n));
    // Fixture contains a known all-whole solution; no need to accept a split.
    const result=checkServerFirst(servers,targets,recipients);
    assert.equal(result.assignments.length,recipients.length,'case '+i);
    assert.deepEqual(result.transfers,[]);
  }
});

test('an exact two-source support payout may not create an indirect server transfer', () => {
  const r=checkServerFirst([server('A',10500),server('B',10300),server('C',10000)],
    [10000,10000,10000],[employee('support',800)]);
  assert.deepEqual(r.transfers,[]);
  assert.equal(r.assignments.length,2);
  assert.equal(sum(r.assignments.map(p=>p.cents)),800);
});
