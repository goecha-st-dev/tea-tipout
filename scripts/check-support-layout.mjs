import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { newServiceState, newServer, newSupport, newMiscTipout } from '../src/lib/defaults.ts';

const browserModule = process.env.PLAYWRIGHT_MODULE;
assert.ok(browserModule, 'Set PLAYWRIGHT_MODULE to the installed Playwright module path.');
const { chromium } = await import(pathToFileURL(browserModule).href);
const url = process.env.QA_URL ?? 'http://127.0.0.1:4173/';
const artifacts = resolve('qa-artifacts');
await mkdir(artifacts, { recursive: true });

const fixture = newServiceState('2026-12-01');
fixture.servers = [{ ...newServer('QA Server'), netSales:'20000.00', reportedTips:'5000.00',
  cocktailFoodSales:'400.00', liquorSales:'1000.00', signatureQty:'40', signatureUpgradeQty:'5', caviarQty:'2' }];
fixture.absentRoles = [];
fixture.support = [
  ...['Alex','Blair','Casey','Drew'].map((name,index)=>({...newSupport('busser',name),eligibleHours:String(index+7)})),
  {...newSupport('host','QA Host'),eligibleHours:'8'},
  {...newSupport('bartender','QA Bar','Churchill'),eligibleHours:'8'},
  {...newSupport('runner','QA Runner'),eligibleHours:'8',runnerTeaEligible:true,runnerFoodEligible:true,runnerTeaHours:'8',runnerFoodHours:'8'},
];
fixture.supportSplitByHours = {busser:true,host:true,bartender:true,runner:true};
fixture.runnerTeaSplitByHours = true;
fixture.miscTipouts = [{...newMiscTipout(),name:'QA Extra Long Recipient Label',mode:'fixed',amount:'25.00'}];

const browser = await chromium.launch({headless:true});
const roles = ['busser','host','bartender','runner','misc'];
try {
  for(const width of [320,375,390,430,1280]) {
    const mobile = width < 760;
    const context = await browser.newContext({ viewport:{width,height:mobile?844:900},
      isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:'reduce' });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror',error=>errors.push(error.message));
      await page.addInitScript(state=>localStorage.setItem('tea-tipout-mira-v1',JSON.stringify(state)),fixture);
      await page.goto(url);
      // Verify the normal landing page fits the actual viewport, not just the support grid.
      const home = page.locator('.app-shell--home');
      await home.waitFor({state:'visible'});
      const landing = await page.evaluate(() => ({
        height:document.documentElement.scrollHeight,
        visible:window.innerHeight,
        width:document.documentElement.scrollWidth,
        visibleWidth:document.documentElement.clientWidth,
      }));
      assert.ok(landing.height <= landing.visible + 1, width+': home scrolls vertically');
      assert.ok(landing.width <= landing.visibleWidth + 1, width+': home scrolls horizontally');
      await page.getByRole('button',{name:/Resume service/}).click();
      const roster=page.locator('.daily-roster');
      const rosterToggle=roster.locator('.daily-roster-title');
      await rosterToggle.waitFor({state:'visible'});
      assert.equal(await rosterToggle.getAttribute('aria-expanded'),'true');
      await rosterToggle.click();
      assert.equal(await rosterToggle.getAttribute('aria-expanded'),'false');
      await roster.locator('.daily-roster-body').waitFor({state:'hidden'});
      await rosterToggle.focus();
      await rosterToggle.press('Enter');
      assert.equal(await rosterToggle.getAttribute('aria-expanded'),'true');
      const roleToggle=roster.locator('.roster-section-heading .workspace-disclosure-toggle').first();
      await roleToggle.waitFor({state:'visible'});
      const roleInitiallyOpen=await roleToggle.getAttribute('aria-expanded');
      await roleToggle.click();
      assert.notEqual(await roleToggle.getAttribute('aria-expanded'),roleInitiallyOpen);
      await roleToggle.click();
      assert.equal(await roleToggle.getAttribute('aria-expanded'),roleInitiallyOpen);
      await page.locator('button[aria-controls="report-panel-reports"]').click();
      const report=page.locator('.server-report-disclosure').first();
      const reportBody=report.locator('.server-card-body');
      await reportBody.waitFor({state:'visible'});
      await report.locator('.server-card-collapse-top').click();
      await reportBody.waitFor({state:'hidden'});
      assert.equal(await reportBody.count(),1,width+': report panel unmounted');
      await report.locator('.server-card-details-trigger').click();
      await reportBody.waitFor({state:'visible'});
      await page.locator('nav[aria-label="Workflow"] button').filter({hasText:/Support/}).click();
      // Local disclosures use the same accessible trigger and mounted panel as controlled sections.
      const overview = page.locator('.support-service-overview');
      const overviewToggle = overview.locator('.workspace-disclosure-toggle');
      assert.equal(await overviewToggle.getAttribute('aria-expanded'),'false');
      await overviewToggle.click();
      assert.equal(await overviewToggle.getAttribute('aria-expanded'),'true');
      await overview.locator('.workspace-disclosure-body').waitFor({state:'visible'});
      await overviewToggle.click();
      assert.equal(await overviewToggle.getAttribute('aria-expanded'),'false');
      for(const role of roles) {
        if(mobile) await page.locator('button[aria-controls="support-panel-'+role+'"]').click();
        const panel = page.locator('#support-panel-'+role);
        if(role==='runner') {
          const calculation=panel.locator('.runner-calculation-details');
          const trigger=calculation.locator('.workspace-disclosure-toggle');
          assert.equal(await trigger.getAttribute('aria-expanded'),'false');
          await trigger.click();
          await calculation.locator('.workspace-disclosure-body').waitFor({state:'visible'});
          assert.equal(await trigger.getAttribute('aria-expanded'),'true');
          await trigger.click();
          assert.equal(await trigger.getAttribute('aria-expanded'),'false');
        }
        const grid = panel.locator('.editable-workspace-grid');
        await grid.waitFor({state:'visible'});
        if(role==='bartender') {
          assert.deepEqual(await grid.locator('.editable-grid-heading > span').allTextContents(),['Name','Outlet','Payout','Hours','']);
          const row=grid.locator('.editable-grid-row').first();
          const outlet=row.locator('.editable-grid-track select');
          assert.equal(await outlet.inputValue(),'outlet:Churchill');
          assert.ok(await outlet.isVisible(),width+': bartender outlet is not inline');
          assert.ok((await outlet.boundingBox()).height>=43,width+': undersized outlet control');
          const hours=panel.getByLabel('Eligible hours for QA Bar',{exact:true});
          assert.ok(await hours.isVisible());
          assert.equal(await row.locator('.editable-grid-track input').count(),3,width+': missing inline hours');
          const payout=row.locator('[data-column="payout"] input');
          const hoursBox=await hours.boundingBox(), payoutBox=await payout.boundingBox();
          assert.ok(Math.abs(hoursBox.y-payoutBox.y)<=2,width+': payout and hours not side by side');
          assert.ok(payoutBox.x+payoutBox.width<=hoursBox.x+1,width+': payout overlaps hours');
          assert.ok(hoursBox.width<=57 && hoursBox.width>=55,width+': hours column must stay compact');
          assert.ok(payoutBox.width<=93 && payoutBox.width>=91,width+': payout width must stay compact');
          assert.ok(hoursBox.x-(payoutBox.x+payoutBox.width)<=5,width+': payout and hours separated unnecessarily');
          assert.equal(await outlet.locator('option[value="outlet:Ship Tavern"]').textContent(),'Tavern');
          await outlet.selectOption('outlet:Ship Tavern');
          assert.equal(await outlet.inputValue(),'outlet:Ship Tavern');
          await outlet.selectOption('outlet:Churchill');
          const toggle=panel.getByRole('checkbox',{name:'By hours',exact:true});
          await toggle.uncheck();
          await hours.waitFor({state:'hidden'});
          assert.deepEqual(await grid.locator('.editable-grid-heading > span').allTextContents(),['Name','Outlet','Payout','']);
          assert.ok(await outlet.isVisible());
          await toggle.check();
          await hours.waitFor({state:'visible'});
          assert.deepEqual(await grid.locator('.editable-grid-heading > span').allTextContents(),['Name','Outlet','Payout','Hours','']);
          assert.ok(await panel.locator('.bartender-payout-total').isVisible());
        }
        await grid.scrollIntoViewIfNeeded();
        const geometry = await grid.evaluate(element=>{
          const bounds = element.getBoundingClientRect();
          const cells = node=>Array.from(node.children).map(child=>({x:child.getBoundingClientRect().x,width:child.getBoundingClientRect().width}));
          const headings = cells(element.querySelector('.editable-grid-heading'));
          const rows = Array.from(element.querySelectorAll('.editable-grid-row > .editable-grid-track')).map(cells);
          const controls = Array.from(element.querySelectorAll('.editable-grid-cell input,.editable-grid-remove')).map(control=>({
            height:control.getBoundingClientRect().height,
            font:parseFloat(getComputedStyle(control).fontSize),
            input:control.tagName==='INPUT',
          }));
          const compact=getComputedStyle(element.querySelector('.editable-grid-heading')).display==='none';
          return {left:bounds.left,right:bounds.right,viewport:document.documentElement.clientWidth,
            headings,rows,controls,compact,overflow:element.scrollWidth-element.clientWidth};
        });
        assert.ok(geometry.rows.length>0, width+' '+role+': no employee rows');
        assert.ok(geometry.left>=-1 && geometry.right<=geometry.viewport+1, width+' '+role+': grid outside viewport');
        assert.ok(geometry.overflow<=1,width+' '+role+': grid overflows horizontally');
        for(const row of geometry.rows) {
          assert.equal(row.length,geometry.headings.length);
          row.forEach((cell,index)=>{
            const reference=geometry.compact ? geometry.rows[0][index] : geometry.headings[index];
            assert.ok(Math.abs(cell.x-reference.x)<=1,width+' '+role+': misaligned column '+index);
            assert.ok(Math.abs(cell.width-reference.width)<=1,width+' '+role+': inconsistent track width');
          });
        }
        for(const control of geometry.controls) {
          assert.ok(control.height>=43,width+' '+role+': undersized control');
          if(control.input) assert.ok(control.font>=16,width+' '+role+': input font below 16px');
        }
        await grid.screenshot({path:resolve(artifacts,width+'-'+role+'.png')});
        console.log('PASS',width,role,geometry.rows.length+' rows');
        if(role!=='misc') {
          // The previous suite only exercised valid hours; reproduce the long validation
          // message caused by zero/invalid eligible hours, then restore the fixture.
          const fields=role==='runner'
            ? [panel.getByLabel('Tea hours',{exact:true}),panel.getByLabel('Food hours',{exact:true})]
            : [panel.getByLabel(/^Eligible hours for /).first()];
          for(const hoursField of fields) {
            const original=await hoursField.inputValue();
            await hoursField.fill(role==='busser'?'25':'0');
            const row=hoursField.locator('xpath=ancestor::form[contains(@class,"editable-grid-row")]');
            const hints=row.locator('.editable-grid-row-hints');
            await hints.waitFor({state:'visible'});
            assert.equal(await hoursField.getAttribute('aria-invalid'),'true',width+' '+role+': invalid hours not marked');
            const measured=await hoursField.evaluate(input=>{
              const row=input.closest('.editable-grid-row');
              const track=row.querySelector('.editable-grid-track');
              const hint=row.querySelector('.editable-grid-row-hints');
              const inputRect=input.getBoundingClientRect();
              const hintRect=hint.getBoundingClientRect();
              const trackRect=track.getBoundingClientRect();
              const id=input.getAttribute('aria-describedby')?.split(' ').find(id=>id.endsWith('-hint'));
              const description=id&&document.getElementById(id);
              const compact=getComputedStyle(row.closest('.editable-workspace-grid').querySelector('.editable-grid-heading')).display==='none';
              const controls=Array.from(track.querySelectorAll(compact?'[data-column="payout"] input,[data-column="hours"] input':'input,.editable-grid-remove')).map(el=>el.getBoundingClientRect());
              return {validDescription:!!description&&hint.contains(description),hintWidth:hintRect.width,trackWidth:trackRect.width,
                hintTop:hintRect.top,inputBottom:inputRect.bottom,controlTopSpread:Math.max(...controls.map(r=>r.top))-Math.min(...controls.map(r=>r.top)),
                overflow:row.scrollWidth-row.clientWidth,trackHeight:trackRect.height,compact};
            });
            assert.ok(measured.validDescription,width+' '+role+': description not associated with field');
            assert.ok(measured.hintWidth>=measured.trackWidth-1,width+' '+role+': message squeezed into cell');
            assert.ok(measured.hintTop>=measured.inputBottom-1,width+' '+role+': message overlaps controls');
            assert.ok(measured.trackHeight<=(measured.compact?132:56) && measured.controlTopSpread<=2,width+' '+role+': inputs no longer aligned');
            assert.ok(measured.overflow<=1,width+' '+role+': invalid row overflows horizontally');
            await row.screenshot({path:resolve(artifacts,width+'-'+role+'-hours-error-'+fields.indexOf(hoursField)+'.png')});
            await hoursField.fill(original);
            await hoursField.blur();
            await hints.waitFor({state:'hidden'});
          }
          console.log('PASS',width,role,'invalid hours row layout');
        }
      }
      if(mobile) await page.locator('button[aria-controls="support-panel-busser"]').click();
      const busser = page.locator('#support-panel-busser');
      const hours = busser.getByLabel('Eligible hours for Alex',{exact:true});
      const original = await hours.inputValue();
      await hours.fill('9');
      assert.equal(await hours.inputValue(),'9');
      await hours.blur();
      await page.getByRole('button',{name:'Undo last change'}).click();
      assert.equal(await hours.inputValue(),original,width+': hours undo did not restore original value');
      await page.locator('nav[aria-label="Workflow"] button').filter({hasText:/Settle/}).click();
      const table = page.getByRole('table',{name:'Outgoing tipout payments',includeHidden:true});
      await table.waitFor({state:'visible'});
      await table.scrollIntoViewIfNeeded();
      await page.evaluate(()=>document.fonts.ready);
      const receipt = await table.evaluate(element=>{
        const rect = element.getBoundingClientRect();
        const cells = row=>Array.from(row.cells).map(cell=>({x:cell.getBoundingClientRect().x,right:cell.getBoundingClientRect().right,width:cell.getBoundingClientRect().width}));
        const lines = node=>{const range=document.createRange();range.selectNodeContents(node);return new Set(Array.from(range.getClientRects()).map(r=>Math.round(r.top))).size;};
        const headerLines=Array.from(element.tHead.rows[0].cells).map(lines);
        const variants=[];
        for(const empty of [true,false]) {
          const clone=element.cloneNode(true);
          clone.tBodies[0].innerHTML=empty?'<tr><td colspan="4">No support payments assigned.</td></tr>':'<tr><th scope="row">Al</th><td class="workspace-table-role">host</td><td>—</td><td class="workspace-table-amount">$1.00</td></tr>';
          element.after(clone);
          variants.push({headers:Array.from(clone.tHead.rows[0].cells).map(lines),widths:cells(clone.tHead.rows[0]).map(c=>c.width),overflow:clone.scrollWidth-clone.clientWidth});
          clone.remove();
        }
        return {left:rect.left,right:rect.right,viewport:document.documentElement.clientWidth,
          overflow:element.scrollWidth-element.clientWidth,head:cells(element.tHead.rows[0]),
          rows:Array.from(element.tBodies[0].rows).map(cells),headerLines,variants,
          roleLines:Array.from(element.querySelectorAll('.workspace-table-role')).map(lines),
          churchillLines:Array.from(element.querySelectorAll('.workspace-table-outlet')).filter(node=>node.textContent==='Churchill').map(lines)};
      });
      assert.ok(receipt.left>=-1 && receipt.right<=receipt.viewport+1,width+': receipt outside viewport');
      assert.ok(receipt.overflow<=1,width+': receipt overflows horizontally');
      assert.ok(receipt.rows.length>=5,width+': missing support payments');
      assert.ok(receipt.headerLines.every(n=>n===1),width+': receipt header wraps');
      for(const variant of receipt.variants) {
        assert.ok(variant.headers.every(n=>n===1),width+': empty or short receipt header wraps');
        assert.ok(variant.widths.every((value,index)=>value >= [51,39,55,67][index]),width+': receipt column below baseline');
        assert.ok(variant.overflow<=1,width+': empty or short receipt overflows');
      }
      assert.ok(receipt.roleLines.every(n=>n===1),width+': role word wraps');
      assert.ok(receipt.churchillLines.length>0 && receipt.churchillLines.every(n=>n===1),width+': Churchill wraps');
      for(const row of receipt.rows) row.forEach((cell,index)=>{
        assert.ok(Math.abs(cell.x-receipt.head[index].x)<=1,width+': receipt column misaligned');
        assert.ok(Math.abs(cell.right-receipt.head[index].right)<=1,width+': receipt column width differs');
      });
      await table.screenshot({path:resolve(artifacts,width+'-settlement-receipt.png')});
      console.log('PASS',width,'settlement receipt');
      const receiptCard=page.locator('.server-settlement-disclosure').first();
      const receiptToggle=receiptCard.locator('.settlement-receipt-trigger');
      await receiptToggle.click();
      await table.waitFor({state:'hidden'});
      assert.equal(await table.count(),1,width+': collapsed receipt unmounted');
      await page.emulateMedia({media:'print'});
      await table.waitFor({state:'visible'});
      await page.emulateMedia({media:'screen'});
      await table.waitFor({state:'hidden'});
      await receiptToggle.click();
      await table.waitFor({state:'visible'});
      console.log('PASS',width,'shared roster, report and print-safe receipt disclosures');
      assert.deepEqual(errors,[],width+': uncaught browser errors');
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
