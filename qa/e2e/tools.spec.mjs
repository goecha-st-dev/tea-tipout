import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('Tools returns to a report field and applies hourly server pooling explicitly', async ({page}) => {
  const state = JSON.parse(await readFile(new URL('../synthetic-service.json',import.meta.url),'utf8'));
  const server = (id,name,tips) => ({id,name,netSales:'0',reportedTips:tips,foodSales:'',cocktailFoodSales:'',liquorSales:'',signatureQty:'',signatureUpgradeQty:'',caviarQty:'',signatureSales:'',hours:'',excludedSales:{},excludedQuantities:{}});
  state.servers=[server('qa-a','QA Server A','300.00'),server('qa-b','QA Server B','150.00')];
  await page.addInitScript(state=>{
    if (!sessionStorage.getItem('tools-seeded')) {
      localStorage.setItem('tea-tipout-mira-v1',JSON.stringify(state));
      sessionStorage.setItem('tools-seeded','1');
    }
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.qaCopied=value;}}});
  },state);
  await page.goto('/');
  await page.getByRole('button',{name:/Resume service/}).click();
  await page.locator('button[aria-controls="report-panel-reports"]').click();
  const field=page.locator('.server-report-disclosure').first().getByLabel('Card tips',{exact:true});
  await field.focus();
  await field.blur();
  const nav=page.getByRole('navigation',{name:'Workflow'});
  await nav.getByRole('button',{name:'Tools',exact:true}).click();
  const tools=page.getByRole('region',{name:'Tools',exact:true});
  await expect(tools.getByRole('heading')).toHaveCount(1);
  await expect(tools.locator('.tools-list button')).toHaveCount(2);
  await tools.getByRole('button',{name:'Calculator',exact:true}).click();
  await expect(tools.getByRole('heading')).toHaveCount(1);
  await tools.getByRole('button',{name:'7',exact:true}).click();
  await tools.getByRole('button',{name:'Copy & return',exact:true}).click();
  await expect(field).toBeFocused();
  expect(await page.evaluate(()=>window.qaCopied)).toBe('7');
  await expect(field).toHaveValue('300.00');
  await field.blur();
  await nav.getByRole('button',{name:'Tools',exact:true}).click();
  await tools.getByRole('button',{name:'Hourly server tipout',exact:true}).click();
  await tools.getByRole('button',{name:'By hours',exact:true}).click();
  await expect(tools.getByRole('button',{name:'Apply split'})).toBeDisabled();
  await tools.getByLabel('Hours for QA Server A',{exact:true}).fill('8');
  await tools.getByLabel('Hours for QA Server B',{exact:true}).fill('4');
  await expect(tools.getByRole('button',{name:'Apply split'})).toBeEnabled();
  await expect(tools.locator('.editable-grid-output').first()).toHaveText('$300.00');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('tea-tipout-mira-v1')).serverSplit)).toBe('equal');
  await tools.getByRole('button',{name:'Apply split'}).click();
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('tea-tipout-mira-v1')).serverSplit)).toBe('hours');
  await field.blur();
  await nav.getByRole('button',{name:/Settle/}).click();
  await expect(page.getByText('Balanced settlement',{exact:true})).toBeVisible();
  await expect(page.locator('.settlement-server-card')).toHaveCount(2);
});
