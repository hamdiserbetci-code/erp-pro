import {testWorkspaceUi} from "./workspace-smoke.mjs";
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp, mkdir, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';

const data=await mkdtemp(join(tmpdir(),'erp-browser-'));
await mkdir('test-results',{recursive:true});
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'0',DATA_DIR:data,ADMIN_PASSWORD:'CI-synthetic-only-2026!',NODE_ENV:'test',VERCEL:'',ERP_NO_LISTEN:''},stdio:['ignore','pipe','pipe']});
let browser;
const results=[];
try {
  const base=await new Promise((resolve,reject)=>{
    let output='';const timer=setTimeout(()=>reject(Error('Server startup timeout: '+output)),15000);
    server.stdout.on('data',chunk=>{output+=chunk;const m=/http:\/\/localhost:(\d+)/.exec(output);if(m){clearTimeout(timer);resolve('http://127.0.0.1:'+m[1]);}});
    server.stderr.on('data',chunk=>{output+=chunk;});
    server.once('exit',code=>{clearTimeout(timer);reject(Error('Server exited '+code+': '+output));});
  });
  browser=await chromium.launch();
  const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
  const page=await context.newPage();const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(base,{waitUntil:'networkidle'});
  await page.locator('form[data-form="login"] input[name="username"]').fill('admin');
  await page.locator('form[data-form="login"] input[name="password"]').fill('CI-synthetic-only-2026!');
  await page.locator('form[data-form="login"] button[type="submit"]').click();
  await page.locator('#nav [data-tab="reports"]').waitFor();
  const initial=await (await context.request.get(base+'/api/state')).json();
  const tabs=await page.locator('#nav button[data-tab]').evaluateAll(nodes=>nodes.map(n=>n.dataset.tab));
  assert.ok(tabs.length>=18,'Expected the existing ERP modules');
  for(const tab of tabs){
    const button=page.locator('#nav button[data-tab="'+tab+'"]');
    const group=button.locator('xpath=ancestor::section[contains(@class,"nav-group")]').locator('[data-nav-group]');
    if(await group.getAttribute('aria-expanded')==='false')await group.click();
    await button.click();
    await page.locator('#nav button[data-tab="'+tab+'"].active').waitFor();
    assert.ok((await page.locator('#content').innerText()).trim().length>0,'Empty module: '+tab);
    results.push({tab,status:'rendered'});
  }
  assert.deepEqual(await (await context.request.get(base+'/api/state')).json(),initial,'Navigation must not modify financial state');
  if(tabs.includes('hr')){
    await page.locator('#nav button[data-tab="hr"]').click();
    const person=page.locator('form[data-hr-form="person"]');
    await person.locator('[name="id"]').fill('ci-person');
    await person.locator('[name="name"]').fill('Synthetic Employee');
    await person.locator('[name="startDate"]').fill('2026-01-01');
    async function saveAction(action){const saved=page.waitForResponse(r=>r.url().endsWith('/api/state')&&r.request().method()==='PUT');await action();assert.equal((await saved).status(),200);}
    await saveAction(()=>person.locator('button').click());
    await page.locator('[data-hr-period]').fill('2026-12');await page.locator('[data-hr-period]').dispatchEvent('change');
    const attendance=page.locator('form[data-hr-form="attendance"]');
    await attendance.locator('[name="date"]').fill('2026-12-01');
    await saveAction(()=>attendance.locator('button').click());
    await page.locator('[data-hr-csv]').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from('personId;gross;net;employerPremium;otherEmployerCost;projectId\nci-person;10.000,00;8.000,00;2.000,00;0,00;\n')});
    await page.locator('[data-hr-import]').waitFor();await saveAction(()=>page.locator('[data-hr-import]').click());
    const saved=await (await context.request.get(base+'/api/state')).json();
    assert.equal(saved.personnel[0].id,'ci-person');assert.equal(saved.attendance[0].minutes,480);assert.equal(saved.payroll[0].grossCents,1000000);assert.equal(saved.payroll[0].employerPremiumCents,200000);
    const exported=page.waitForEvent('download');await page.locator('[data-system-action="excel"]').click();const workbook=await exported;assert.match(workbook.suggestedFilename(),/\.xlsx$/);await workbook.saveAs('test-results/payroll.xlsx');
    await page.reload({waitUntil:'networkidle'});await page.locator('#nav button[data-tab="hr"].active').waitFor();assert.match(await page.locator('#content').innerText(),/Synthetic Employee/);
    const printWindow=page.waitForEvent('popup');await page.locator('[data-system-action="pdf"]').click();const report=await printWindow;await report.waitForLoadState();assert.match(await report.locator('body').innerText(),/Synthetic Employee/);await report.pdf({path:'test-results/payroll.pdf',format:'A4',landscape:true});await report.close();
    results.push({tab:'hr',status:'personnel, attendance, payroll import and CSV export persisted across reload'});
  }
  if(tabs.includes('management')){
    const auditButton=page.locator('#nav button[data-tab="management"]');
    const group=auditButton.locator('xpath=ancestor::section[contains(@class,"nav-group")]').locator('[data-nav-group]');
    if(await group.getAttribute('aria-expanded')==='false')await group.click();await auditButton.click();
    const before=await (await context.request.get(base+'/api/state')).json();
    await page.locator('[data-management-mizan]').setInputFiles({name:'synthetic-trial-balance.csv',mimeType:'text/csv',buffer:Buffer.from('code;debit;credit\n100;100,00;0\n131;50,00;0\n320;0;150,00\n')});
    await page.getByText('RELATED_PARTY_REVIEW',{exact:true}).waitFor();
    assert.deepEqual(await (await context.request.get(base+'/api/state')).json(),before,'Audit imports must not change accounting records');
    const downloaded=page.waitForEvent('download');await page.locator('[data-system-action="excel"]').click();await (await downloaded).saveAs('test-results/audit.xlsx');
    const popup=page.waitForEvent('popup');await page.locator('[data-system-action="pdf"]').click();const report=await popup;await report.waitForLoadState();assert.match(await report.locator('body').innerText(),/RELATED_PARTY_REVIEW/);await report.pdf({path:'test-results/audit.pdf',format:'A4',landscape:true});await report.close();
    results.push({tab:'management',status:'trial balance import, related-party findings and native report exports verified without changing accounting records'});
  }
  await page.screenshot({path:'test-results/desktop.png',fullPage:true});
  const backup=await context.request.get(base+'/api/backup');assert.equal(backup.status(),200);assert.equal((await backup.json()).format,'atlas-erp-state-backup');
  const usersButton=page.locator('#nav button[data-tab="users"]');
  const usersGroup=usersButton.locator('xpath=ancestor::section[contains(@class,"nav-group")]').locator('[data-nav-group]');
  if(await usersGroup.getAttribute('aria-expanded')==='false')await usersGroup.click();
  await usersButton.click();
  await page.locator('#nav button[data-tab="users"].active').waitFor();
  const download=page.waitForEvent('download');
  await page.locator('[data-system-action="export"]').click();
  assert.match((await download).suggestedFilename(),/backup\.json$/);
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'test-results/mobile.png',fullPage:true});
  assert.deepEqual(errors,[],'Browser runtime errors');
  await writeFile('test-results/browser-results.json',JSON.stringify({status:'passed',modules:results,checks:['login','module rendering','navigation does not save','backup access','JSON download','desktop/mobile screenshots'],limits:['No live data','Not a full module acceptance test']},null,2));
  const workspaceResult=await testWorkspaceUi(browser,base);await writeFile('test-results/workspace-results.json',JSON.stringify(workspaceResult,null,2));
  console.log('Browser smoke passed for '+results.length+' existing modules');
} catch(error){
  await writeFile('test-results/browser-results.json',JSON.stringify({status:'failed',error:String(error),modules:results},null,2));
  throw error;
} finally {
  await browser?.close();server.kill();
}
