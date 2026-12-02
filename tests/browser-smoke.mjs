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
  await page.screenshot({path:'test-results/desktop.png',fullPage:true});
  const backup=await context.request.get(base+'/api/backup');assert.equal(backup.status(),200);assert.equal((await backup.json()).format,'atlas-erp-state-backup');
  await page.locator('#nav button[data-tab="users"]').click();
  await page.locator('#nav button[data-tab="users"].active').waitFor();
  const download=page.waitForEvent('download');
  await page.locator('[data-system-action="export"]').click();
  assert.match((await download).suggestedFilename(),/backup\.json$/);
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'test-results/mobile.png',fullPage:true});
  assert.deepEqual(errors,[],'Browser runtime errors');
  await writeFile('test-results/browser-results.json',JSON.stringify({status:'passed',modules:results,checks:['login','module rendering','navigation does not save','backup access','JSON download','desktop/mobile screenshots'],limits:['No live data','Not a full module acceptance test']},null,2));
  console.log('Browser smoke passed for '+results.length+' existing modules');
} catch(error){
  await writeFile('test-results/browser-results.json',JSON.stringify({status:'failed',error:String(error),modules:results},null,2));
  throw error;
} finally {
  await browser?.close();server.kill();
}
