import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('compact service payout selector toggles cents and preserves saved inputs', async ({page})=>{
  const state=JSON.parse(await readFile(new URL('../synthetic-service.json',import.meta.url),'utf8'));
  state.servers=[{id:'qa-a',name:'QA Server',netSales:'0',reportedTips:'100.02',foodSales:'',cocktailFoodSales:'',liquorSales:'',signatureQty:'',signatureUpgradeQty:'',caviarQty:'',signatureSales:'',hours:'',excludedSales:{},excludedQuantities:{}}];
  state.serverSplit='equal';
  state.support=[];
  state.absentRoles=['busser','host','runner','bartender'];
  state.miscTipouts=[{id:'qa-misc',name:'QA Setup',mode:'fixed',amount:'42.23',percentage:'',quantity:'',unitAmount:''}];
  await page.addInitScript(draft=>{
    if (!sessionStorage.getItem('cash-seeded')) {
      localStorage.setItem('tea-tipout-mira-v1',JSON.stringify(draft));
      sessionStorage.setItem('cash-seeded','1');
    }
  },state);
  await page.goto('/');
  await page.getByRole('button',{name:/Resume service/}).click();
  const nav=page.getByRole('navigation',{name:'Workflow'});
  await nav.getByRole('button',{name:/Support/}).click();
  const control=page.getByRole('group',{name:'Support payout rounding'});
  await expect(control).toHaveCount(1);
  await expect(control.getByRole('button',{name:'Exact total'})).toHaveAttribute('aria-pressed','true');
  await control.getByRole('button',{name:'Whole dollars'}).click();
  await expect(control.getByRole('button',{name:'Whole dollars'})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByText('Rounded up · +$0.77',{exact:true})).toBeVisible();
  const draft=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('tea-tipout-mira-v1')));
  await expect.poll(async()=>(await draft()).supportCashMode).toBe('whole');
  expect((await draft()).servers[0].reportedTips).toBe('100.02');
  expect((await draft()).miscTipouts[0].amount).toBe('42.23');
  await nav.getByRole('button',{name:/Settle/}).click();
  await expect(page.getByText('Balanced settlement',{exact:true})).toBeVisible();
  await expect(page.locator('.settlement-server-card').getByText('$57.02',{exact:true}).first()).toBeVisible();
  await nav.getByRole('button',{name:/Support/}).click();
  await control.getByRole('button',{name:'Exact total'}).click();
  await expect(control.getByRole('button',{name:'Exact total'})).toHaveAttribute('aria-pressed','true');
  await expect.poll(async()=>(await draft()).supportCashMode??null).toBe(null);
  await nav.getByRole('button',{name:'Undo last change'}).click();
  await expect(control.getByRole('button',{name:'Whole dollars'})).toHaveAttribute('aria-pressed','true');
  const geometry=await control.evaluate(el=>({width:el.scrollWidth,client:el.clientWidth}));
  expect(geometry.width).toBeLessThanOrEqual(geometry.client+1);
});
