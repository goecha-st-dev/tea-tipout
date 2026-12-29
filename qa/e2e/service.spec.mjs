import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { seedEmptyService, date, directory } from './fixtures.mjs';

const workflow = (page, label) => page.locator('nav[aria-label="Workflow"] button').filter({ hasText: label });
const confirm = (page, label) => page.getByRole('alertdialog').getByRole('button', { name: label, exact: true });
const money = value => Math.round(Number(value.replace(/[^0-9.]/g,'')) * 100);

async function downloadBackup(page) {
  await page.getByRole('button', { name: /Share JSON backup/ }).click();
  const pending = page.waitForEvent('download');
  await confirm(page, 'Share backup').click();
  const download = await pending;
  const filename = download.suggestedFilename();
  expect(filename).toMatch(/^tea-tipout-2026-12-01-backup-v\d{8}T\d{9}Z-[a-f0-9]{16}\.json$/);
  const path = await download.path();
  return { filename, content: await readFile(path), path };
}

test('synthetic service from roster through settlement, save and backup restore', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await seedEmptyService(page);
  await test.step('Start service and select synthetic employees', async () => {
    await page.goto('/');
    await expect(page.locator('.build-identity')).toHaveAttribute('data-environment','local');
    await expect(page.locator('.build-identity')).toContainText(/Local · v\d+\.\d+\.\d+ · [a-f0-9]{8}/);
    await page.getByRole('button', { name: 'Start new service' }).click();
    await confirm(page, 'Replace draft').click();
    await expect(page.locator('.site-header .build-identity')).toContainText(/Local · v\d+\.\d+\.\d+ · [a-f0-9]{8}/);
    await page.getByLabel('Service date', { exact: true }).fill(date);
    const roster = page.locator('.daily-roster');
    const chooseRole = async label => {
      await roster.getByRole('button', { name: /Working roles/ }).click();
      await page.getByRole('menuitemcheckbox', { name: label, exact: true }).click();
    };
    await chooseRole('Servers');
    await roster.getByLabel('Server 1 name', { exact: true }).selectOption('name:QA Server A');
    await roster.getByRole('button', { name: 'Add Servers', exact: true }).click();
    await roster.getByLabel('Server 2 name', { exact: true }).selectOption('name:QA Server B');
    for (const [label, name] of [['Bussers','QA Busser'],['Hosts','QA Host'],['Bartenders','QA Bartender'],['Food runners','QA Runner']]) {
      await chooseRole(label);
      await roster.getByLabel('Choose saved name', { exact: true }).selectOption(name);
    }
    await roster.getByLabel('Outlet for QA Bartender', { exact: true }).selectOption('outlet:Churchill');
  });
  await test.step('Enter POS values in both reports', async () => {
    await page.locator('button[aria-controls="report-panel-reports"]').click();
    for (const [index, name] of ['QA Server A','QA Server B'].entries()) {
      const card = page.locator('.server-report-disclosure').nth(index);
      if (testInfo.project.use.isMobile) await page.locator('.report-server-tabs').getByRole('button', { name, exact: true }).click();
      const fields = card.locator('.report-fields');
      if (!await fields.isVisible()) await card.locator('.server-card-details-trigger').click();
      if (testInfo.project.use.isMobile) {
        const geometry = await fields.evaluate(form => {
          const sections = [...form.querySelectorAll('.report-field-section')];
          const cocktail = form.parentElement.querySelector('.cocktail-exclusions');
          const first = form.querySelector('input');
          const second = sections[1];
          return {
            sectionGap: second.getBoundingClientRect().top - sections[0].getBoundingClientRect().bottom,
            sectionPadding: parseFloat(getComputedStyle(second).paddingTop),
            cocktailGap: cocktail.getBoundingClientRect().top - form.getBoundingClientRect().bottom,
            cocktailPadding: parseFloat(getComputedStyle(cocktail).paddingTop),
            headingMargin: parseFloat(getComputedStyle(cocktail.querySelector('h3')).marginBottom),
            inputHeight: first.getBoundingClientRect().height,
            inputFont: parseFloat(getComputedStyle(first).fontSize),
          };
        });
        for (const key of ['sectionGap','sectionPadding','cocktailGap','cocktailPadding','headingMargin']) {
          expect(geometry[key], key).toBeLessThanOrEqual(7);
        }
        expect(geometry.inputHeight).toBeGreaterThanOrEqual(38);
        expect(geometry.inputHeight).toBeLessThanOrEqual(42);
        expect(geometry.inputFont).toBeGreaterThanOrEqual(16);
      }
      for (const [label,value] of [['Net sales','1000.00'],['Card tips','300.00'],['Guests (#GSTS)',String(index === 0 ? 12 : 18)],['Cocktail food','100.00'],['Liquor sales','100.00'],['Signature tea qty','10'],['Signature upgrade qty','2'],['Caviar service qty','1']]) {
        await fields.getByLabel(label, { exact: true }).fill(value);
      }
    }
  });
  await test.step('Validate hours, recover, and undo a support edit', async () => {
    await workflow(page,/Support/).click();
    if (testInfo.project.use.isMobile) await page.locator('button[aria-controls="support-panel-busser"]').click();
    const busser = page.locator('#support-panel-busser');
    const takeHomePreview = page.locator('.support-take-home-preview');
    await expect(takeHomePreview).toBeVisible();
    await expect(takeHomePreview).toContainText('$248.30');
    await expect(page.locator('.support-service-overview > .workspace-disclosure-toggle')).toHaveAttribute('aria-expanded','false');
    await busser.getByLabel('By hours',{exact:true}).check();
    const hours = busser.getByLabel('Eligible hours for QA Busser',{exact:true});
    await hours.fill('0');
    await expect(hours).toHaveAttribute('aria-invalid','true');
    await expect(takeHomePreview).toContainText('Check entries');
    await expect(busser.locator('.editable-grid-row-hints')).toBeVisible();
    await hours.fill('8');
    await expect(hours).not.toHaveAttribute('aria-invalid','true');
    await expect(takeHomePreview).toContainText('$248.30');
    await hours.fill('9');
    await hours.blur();
    await page.getByRole('button',{name:'Undo last change'}).click();
    await expect(hours).toHaveValue('8');
  });
  const assertSettlement = async () => {
    await workflow(page,/Settle/).click();
    await expect(page.getByText('Balanced settlement',{exact:true})).toBeVisible();
    const cards = page.locator('.settlement-server-card');
    await expect(cards).toHaveCount(2);
    await expect(page.locator('.settlement-checkouts > .workspace-disclosure-header')).toContainText('30 guests');
    for (const [index, count] of [12,18].entries()) {
      const figures = cards.nth(index).locator('.settlement-server-figures');
      await expect(figures.locator('.metric')).toHaveCount(4);
      expect(await figures.locator('.metric').evaluateAll(metrics => metrics.map(metric => getComputedStyle(metric).textAlign))).toEqual(['left','left','left','left']);
      await expect(figures.locator('.metric').filter({has:page.getByText('Gst',{exact:true})}).locator('strong')).toHaveText(String(count));
      await expect(figures.locator('.metric-value-suffix')).toHaveText('30%');
      const geometry = await figures.locator('.metric-value-suffix').evaluate(suffix => {
        const value = suffix.parentElement;
        const range = document.createRange();
        range.selectNode(value.firstChild);
        const amount = range.getBoundingClientRect(), percent = suffix.getBoundingClientRect();
        const next = value.parentElement.nextElementSibling.getBoundingClientRect();
        return { sameLine: percent.top < amount.bottom && percent.bottom > amount.top,
          beside: percent.left >= amount.right - 1,
          fits: percent.right <= next.left + 1 };
      });
      expect(geometry).toEqual({sameLine:true, beside:true, fits:true});
      if (testInfo.project.use.isMobile) {
        const checkSpacing = async () => {
          const spacing = await figures.evaluate(grid => {
            const title = grid.previousElementSibling.getBoundingClientRect();
            const bounds = grid.getBoundingClientRect();
            const cells = [...grid.querySelectorAll('.metric')];
            return {
              titleGap: bounds.top - title.bottom,
              labelOffset: Math.max(...cells.map(cell => cell.querySelector('span').getBoundingClientRect().top - bounds.top)),
              labelValueGap: Math.max(...cells.map(cell => cell.querySelector('strong').getBoundingClientRect().top - cell.querySelector('span').getBoundingClientRect().bottom)),
              height: bounds.height,
            };
          });
          expect(spacing.titleGap).toBeLessThanOrEqual(6);
          expect(spacing.labelOffset).toBeLessThanOrEqual(6);
          expect(spacing.labelValueGap).toBeLessThanOrEqual(5);
          expect(spacing.height).toBeLessThanOrEqual(48);
        };
        await checkSpacing();
        const toggle = cards.nth(index).locator('.settlement-receipt-trigger');
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded','false');
        await checkSpacing();
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded','true');
      }
    }
    const actual = await cards.evaluateAll(cards=>cards.map(card=>{
      const rows=Array.from(card.querySelectorAll('table tbody tr')).filter(row=>row.cells.length===4);
      const total=card.querySelector('table tfoot .workspace-table-amount').textContent;
      const takeHome=Array.from(card.querySelectorAll('.sum-emphasis')).find(el=>el.textContent.includes('Actual take-home'))?.querySelector('strong')?.textContent;
      return {rows:rows.map(row=>({name:row.cells[0].textContent,amount:row.cells[3].textContent})),total,takeHome};
    }));
    const totals = new Map();
    for (const card of actual) {
      expect(card.rows.reduce((sum,row)=>sum+money(row.amount),0)).toBe(money(card.total));
      expect(money(card.takeHome)).toBe(24830);
      for(const row of card.rows) {
        const recipient=totals.get(row.name)??{amount:0,payers:0};
        totals.set(row.name,{amount:recipient.amount+money(row.amount),payers:recipient.payers+1});
      }
    }
    expect(Object.fromEntries([...totals].map(([name,entry])=>[name,entry.amount]))).toEqual({
      'QA Busser':4000,'QA Host':2000,'QA Bartender':1000,'QA Runner':3340,
    });
    expect([...totals.values()].every(entry=>entry.payers<=2)).toBe(true);
    expect(actual.reduce((sum,card)=>sum+money(card.total)+money(card.takeHome),0)).toBe(60000);
  };
  await test.step('Reconcile and save settlement', async () => {
    await assertSettlement();
    await page.getByRole('button',{name:'Save settlement',exact:true}).click();
    await confirm(page,'Save settlement').click();
    await workflow(page,/History/).click();
    await expect(page.locator('.history-row')).toHaveCount(1);
    await expect(page.locator('.history-row')).toContainText(date);
  });
  await test.step('Export twice and restore one backup', async () => {
    await workflow(page,/Settle/).click();
    await page.getByRole('button',{name:'Share / Export',exact:true}).click();
    const first=await downloadBackup(page);
    const second=await downloadBackup(page);
    expect(first.filename).not.toBe(second.filename);
    expect(JSON.parse(first.content.toString())).toEqual(JSON.parse(second.content.toString()));
    const backup=JSON.parse(first.content.toString());
    expect(backup.state.servers.map(server=>server.name)).toEqual(['QA Server A','QA Server B']);
    expect(backup.history).toHaveLength(1);
    for (const state of [backup.state, ...backup.history.map(item => item.state)]) {
      expect(state.employeeDirectory.every(entry => directory.some(synthetic => synthetic.role === entry.role && synthetic.name === entry.name)), 'backup must contain only synthetic directory entries').toBe(true);
    }
    await page.getByLabel('Import JSON backup',{exact:true}).setInputFiles({name:first.filename,mimeType:'application/json',buffer:first.content});
    await confirm(page,'Import backup').click();
    await expect(page.locator('.report-workspace')).toBeVisible();
    await assertSettlement();
    const mixed = {
      ...backup.state,
      servers: backup.state.servers.map((server,i)=>({...server,reportedTips:i===0?'500.00':'100.00',reportedGuestCount:i===0?'0':''})),
    };
    await page.getByLabel('Import JSON backup',{exact:true}).setInputFiles({
      name:'mixed-payments.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...backup,state:mixed})),
    });
    await confirm(page,'Import backup').click();
    await expect(page.locator('.report-workspace')).toBeVisible();
    await workflow(page,/Settle/).click();
    await expect(page.getByText('Balanced settlement',{exact:true})).toBeVisible();
    const payer=page.locator('.settlement-server-card').filter({has:page.getByRole('button',{name:'Hide QA Server A settlement details',exact:true})});
    const receiver=page.locator('.settlement-server-card').filter({has:page.getByRole('button',{name:'Hide QA Server B settlement details',exact:true})});
    await expect(page.locator('.settlement-checkouts > .workspace-disclosure-header')).toContainText('Guests: —');
    await expect(payer.locator('.settlement-server-figures .metric').first().locator('strong')).toHaveText('0');
    await expect(receiver.locator('.settlement-server-figures .metric').first().locator('strong')).toHaveText('—');
    await expect(payer.locator('.settlement-server-figures .metric-value-suffix')).toHaveText('50%');
    await expect(receiver.locator('.settlement-server-figures .metric-value-suffix')).toHaveText('10%');
    const outgoing=payer.getByRole('table',{name:'Outgoing tipout payments'});
    await expect(outgoing.getByRole('row').filter({hasText:'QA Server B'})).toContainText('$148.30');
    await expect(outgoing.getByRole('row').filter({hasText:'QA Server B'})).toContainText('Server');
    await expect(outgoing.locator('tfoot')).toContainText('$251.70');
    await expect(receiver.getByText('Receive from QA Server A',{exact:true})).toBeVisible();
    await expect(receiver.getByText('Receive from QA Server A',{exact:true}).locator('..')).toContainText('$148.30');
    await expect(page.getByText('Server totals & transfers',{exact:true})).toHaveCount(0);
    // Reproduce the real older-backup workflow, including a three-cent reserve.
    const busser = backup.state.support.find(person=>person.role==='busser');
    const legacy = {
      ...backup.state, supportRoundingVersion:1, serverRoundingSeed:undefined,
      supportSplitPreferenceVersion:undefined,
      support: Array.from({length:4},(_,i)=>({...busser,id:'legacy-busser-'+i,name:'QA Legacy Busser '+i,override:''})),
      servers: backup.state.servers.map((server,i)=>({...server,netSales:i===0?'1003.00':'0',reportedTips:'300.00'})),
      absentRoles:['runner','host','bartender'], miscTipouts:[], supportRateOverrides:{busser:'1'},
      supportSplitByHours:{busser:false,runner:false,host:false,bartender:false},
      supportKeepEqual:{busser:true,runner:false,host:false,bartender:false},
      supportManualRemainderCents:undefined,
    };
    const legacyHistory = [{id:'legacy-archive',at:'2026-12-01T00:00:00Z',state:legacy}];
    const verifyMigrated = async () => {
      await workflow(page,/Settle/).click();
      await expect(page.getByText('Balanced settlement',{exact:true})).toBeVisible();
      await expect(page.getByText('Support pool (rounding remainder)',{exact:true})).toHaveCount(0);
      const paid = await page.locator('.settlement-server-card table tfoot .workspace-table-amount').allTextContents();
      expect(paid.reduce((sum,amount)=>sum+money(amount),0)).toBe(1000);
      await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('tea-tipout-mira-v1')).supportRoundingVersion)).toBe(2);
      expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('tea-tipout-mira-history-v1'))[0].state.supportRoundingVersion)).toBe(1);
    };
    await page.getByLabel('Import JSON backup',{exact:true}).setInputFiles({
      name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...backup,state:legacy,history:legacyHistory})),
    });
    await confirm(page,'Import backup').click();
    await expect(page.locator('.report-workspace')).toBeVisible();
    await verifyMigrated();
    await page.evaluate(state=>localStorage.setItem('tea-tipout-mira-v1',JSON.stringify(state)),legacy);
    await page.reload();
    await page.getByRole('button',{name:/Resume service/}).click();
    await verifyMigrated();
  });
  expect(errors).toEqual([]);
});
