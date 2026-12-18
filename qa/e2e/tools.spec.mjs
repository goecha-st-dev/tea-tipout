import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function seedService(page, serverSplit = 'equal') {
  const state = JSON.parse(await readFile(new URL('../synthetic-service.json',import.meta.url),'utf8'));
  state.serverSplit = serverSplit;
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
}

test('Tools returns to a report field and applies hourly server pooling explicitly', async ({page}) => {
  await seedService(page);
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
  await expect(tools.getByRole('button',{name:'Apply to Settlement'})).toBeDisabled();
  await tools.getByLabel('Hours for QA Server A',{exact:true}).fill('8');
  await tools.getByLabel('Hours for QA Server B',{exact:true}).fill('4');
  await expect(tools.getByRole('button',{name:'Apply to Settlement'})).toBeEnabled();
  await expect(tools.locator('.editable-grid-output').first()).toHaveText('$300.00');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('tea-tipout-mira-v1')).serverSplit)).toBe('equal');
  await tools.getByRole('button',{name:'Apply to Settlement'}).click();
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('tea-tipout-mira-v1')).serverSplit)).toBe('hours');
  await expect(page.getByText('Balanced settlement',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:/Server hourly calculator/})).toHaveCount(0);
  await expect(page.getByText('Allocated using 8 hours.',{exact:true})).toBeVisible();
  await expect(page.locator('.settlement-server-card')).toHaveCount(2);
});

test('extra server stays in Tools until applied, then appears only in the settlement and can be undone', async ({page}) => {
  await seedService(page);
  const nav = page.getByRole('navigation', { name: 'Workflow' });
  const tools = page.getByRole('region', { name: 'Tools', exact: true });
  const readDraft = () => page.evaluate(() => JSON.parse(localStorage.getItem('tea-tipout-mira-v1')));
  const before = await readDraft();
  const openHourly = async () => {
    await nav.getByRole('button', { name: 'Tools', exact: true }).click();
    await tools.getByRole('button', { name: 'Hourly server tipout', exact: true }).click();
  };
  const addExtra = async (name) => {
    await tools.getByRole('button', { name: 'Add server', exact: true }).click();
    await tools.getByLabel('Settlement-only server name 1', { exact: true }).fill(name);
  };

  await openHourly();
  await addExtra('QA Late Server');
  await expect(tools.getByRole('button', { name: 'Apply to Settlement' })).toBeDisabled();
  expect(await readDraft()).toEqual(before);
  await tools.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(tools).toHaveCount(0);
  expect(await readDraft()).toEqual(before);

  await openHourly();
  await addExtra('QA Late Server');
  await tools.getByLabel('Hours for QA Server A', { exact: true }).fill('8');
  await tools.getByLabel('Hours for QA Server B', { exact: true }).fill('8');
  const extraRow = tools.getByRole('group', { name: 'Server hourly calculator' }).locator('.editable-grid-row').last();
  await extraRow.locator('input[inputmode="decimal"]').fill('4');
  await expect(extraRow.locator('.editable-grid-output')).toHaveText('$90.00');
  expect(await readDraft()).toEqual(before);
  await tools.getByRole('button', { name: 'Apply to Settlement' }).click();

  await expect(page.getByText('Balanced settlement', { exact: true })).toBeVisible();
  const card = page.locator('.settlement-server-card').filter({ has: page.getByRole('button', { name: /QA Late Server settlement details/ }) });
  await expect(card.getByText('Settlement only · no POS report')).toBeVisible();
  await expect(card.getByText('Receive from QA Server A', { exact: true })).toBeVisible();
  await expect(card.getByText('Allocated using 4 hours.')).toBeVisible();
  const after = await readDraft();
  expect(after.settlementOnlyServers).toEqual([{ id: expect.any(String), name: 'QA Late Server', hours: '4' }]);
  expect(after.servers).toEqual(before.servers.map(server => ({ ...server, hours: '8' })));
  expect(after.employeeDirectory).toEqual(before.employeeDirectory);
  expect(after.support).toEqual(before.support);

  await nav.getByRole('button', { name: /Reports$/ }).click();
  await expect(page.getByText('QA Late Server', { exact: true })).toHaveCount(0);
  await nav.getByRole('button', { name: 'Undo last change' }).click();
  await expect.poll(readDraft).toEqual(before);
  await nav.getByRole('button', { name: /Settle/ }).click();
  await expect(page.locator('.settlement-server-card')).toHaveCount(2);
});

test('blocked settlement has no calculator; missing hours can be fixed from Tools', async ({page}) => {
  await seedService(page, 'hours');
  const nav = page.getByRole('navigation', { name: 'Workflow' });
  await nav.getByRole('button', { name: /Settle/ }).click();
  await expect(page.getByRole('heading', { name: 'Resolve report errors' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Server hourly calculator/ })).toHaveCount(0);
  await nav.getByRole('button', { name: 'Tools', exact: true }).click();
  const tools = page.getByRole('region', { name: 'Tools', exact: true });
  await tools.getByRole('button', { name: 'Hourly server tipout', exact: true }).click();
  const apply = tools.getByRole('button', { name: 'Apply to Settlement' });
  await expect(apply).toBeDisabled();
  await tools.getByLabel('Hours for QA Server A', { exact: true }).fill('8');
  await tools.getByLabel('Hours for QA Server B', { exact: true }).fill('4');
  await apply.click();
  await expect(page.getByText('Balanced settlement', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Server hourly calculator/ })).toHaveCount(0);
});
