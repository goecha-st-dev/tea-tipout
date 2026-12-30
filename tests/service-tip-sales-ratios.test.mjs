import test from 'node:test';
import assert from 'node:assert/strict';
import { serviceTipSalesRatios, tipToSalesRatio, supportToServerTipsRatio } from '../src/lib/analytics.ts';

const reports = [{netSales:'30000.00',reportedTips:'5500.00'},{netSales:'8053.50',reportedTips:'1333.91'}];
const result = {totals:{salesCents:3805350,tipsCents:683391,supportCents:230500,serverPoolCents:452891},errors:[],issues:[]};
test('service tip rates use aggregate sales and the net settlement pool',()=>{
  assert.deepEqual(serviceTipSalesRatios(result,reports),{gross:'18.0%',net:'11.9%'});
  assert.equal(supportToServerTipsRatio(result.totals.supportCents,result.totals.tipsCents),'33.7%');
  assert.equal(tipToSalesRatio('6833.91','38053.50'),'18.0%');
  assert.deepEqual(serviceTipSalesRatios({...result,totals:{...result.totals,serverPoolCents:442891}},reports),{gross:'18.0%',net:'11.6%'});
});
test('zero sales, zero tips and incomplete report inputs do not mislead',()=>{
  assert.deepEqual(serviceTipSalesRatios({...result,totals:{...result.totals,salesCents:0}},reports),{gross:'—',net:'—'});
  assert.deepEqual(serviceTipSalesRatios({...result,totals:{...result.totals,tipsCents:0,serverPoolCents:0}},reports),{gross:'0.0%',net:'0.0%'});
  assert.deepEqual(serviceTipSalesRatios(result,[{netSales:'',reportedTips:'0'}]),{gross:'—',net:'—'});
  assert.deepEqual(serviceTipSalesRatios(result,[]),{gross:'—',net:'—'});
  assert.deepEqual(serviceTipSalesRatios({...result,issues:[{message:'Invalid sales',location:{tab:'reports',fieldId:'report-a-netSales'}}]},reports),{gross:'—',net:'—'});
});
test('gross remains available when support blocks settlement, net does not',()=>{
  assert.deepEqual(serviceTipSalesRatios({...result,errors:['Support exceeds tips']},reports),{gross:'18.0%',net:'—'});
});
