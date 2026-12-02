import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {EventEmitter} from 'node:events';
import {mkdtemp, rm, readFile, writeFile, mkdir, rename} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import vm from 'node:vm';

test('isolated HTTP: durable full snapshots, revisions, roles and invalid requests', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'erp-safety-'));
  Object.assign(process.env,{VERCEL:'',DATA_DIR:dir,ERP_NO_LISTEN:'1',ADMIN_PASSWORD:'test-only-strong-password',NODE_ENV:'test'});
  // Exercise the real HTTP handler without a listening socket. The host sandbox blocks loopback TCP.
  const {default:handle}=await import('../server.js');
  const request = async(path,options={})=>{
    const req=Readable.from(options.body?[Buffer.from(options.body)]:[]);
    Object.assign(req,{url:path,method:options.method||'GET',socket:{remoteAddress:options.remoteAddress||'127.0.0.1'},headers:{host:'erp.test',...Object.fromEntries(Object.entries(options.headers||{}).map(([k,v])=>[k.toLowerCase(),v]))}});
    const res=new EventEmitter();const headers=new Headers();let status=200,body='';
    res.setHeader=(k,v)=>headers.set(k,v);
    res.writeHead=(s,h={})=>{status=s;for(const [k,v]of Object.entries(h))headers.set(k,v);res.headersSent=true;};
    res.end=data=>{body=data||'';res.statusCode=status;res.emit('finish');};
    await handle(req,res);
    return {status,headers,json:async()=>JSON.parse(String(body))};
  };
  assert.equal((await request('/api/state')).status,401);
  const login = await request('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'admin',password:'test-only-strong-password'})});
  assert.equal(login.status,200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const headers = {cookie,'content-type':'application/json'};
  const initial = await request('/api/state',{headers}); const revision=initial.headers.get('etag');
  assert.ok(revision);
  assert.equal(initial.headers.get('cache-control'),'no-store');
  assert.equal((await request('/api/state',{method:'PUT',headers,body:'{}'})).status,428);
  assert.equal((await request('/api/state',{method:'PUT',headers:{...headers,'if-match':revision},body:'{'})).status,400);
  assert.equal((await request('/api/state',{method:'PUT',headers:{...headers,'if-match':revision},body:'[]'})).status,400);
  assert.equal((await request('/api/state',{method:'PUT',headers:{...headers,origin:'https://untrusted.invalid','if-match':revision},body:'{}'})).status,403);
  const snapshot={company:{name:'Synthetic company',currency:'TRY',extra:'preserve'},cashBoxes:[{id:'safe-cash',name:'Test',openingBalance:17}],personnel:[{id:'p1',name:'Test',startDate:'2026-01-01'}],invoices:[],purchaseBills:[],customModule:{version:2}};
  const saved=await request('/api/state',{method:'PUT',headers:{...headers,'if-match':revision},body:JSON.stringify(snapshot)});
  assert.equal(saved.status,200);assert.ok(saved.headers.get('etag'));
  const loaded=await (await request('/api/state',{headers})).json();
  assert.deepEqual(loaded.cashBoxes,snapshot.cashBoxes);assert.deepEqual(loaded.personnel,snapshot.personnel);assert.deepEqual(loaded.customModule,snapshot.customModule);
  assert.equal((await request('/api/state',{method:'PUT',headers:{...headers,'if-match':revision},body:'{}'})).status,412);
  const latest=await request('/api/state',{headers});const current=latest.headers.get('etag');
  const attempts=await Promise.all([1,2].map(n=>request('/api/state',{method:'PUT',headers:{...headers,'if-match':current},body:JSON.stringify({...loaded,marker:n})})));
  assert.deepEqual(attempts.map(r=>r.status).sort(),[200,412]);
  const user=await request('/api/users',{method:'POST',headers,body:JSON.stringify({username:'readonly',displayName:'Read only',role:'staff',password:'test-staff-password'})});assert.equal(user.status,200);
  const staffLogin=await request('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'readonly',password:'test-staff-password'})});
  const staffCookie=staffLogin.headers.get('set-cookie').split(';')[0];
  const staffState=await (await request('/api/state',{headers:{cookie:staffCookie}})).json();
  assert.equal(Object.hasOwn(staffState,'personnel'),false);assert.equal(Object.hasOwn(staffState,'payroll'),false);assert.equal(Object.hasOwn(staffState,'attendance'),false);
  assert.equal((await request('/api/state',{method:'PUT',headers:{...headers,cookie:staffCookie,'if-match':current},body:'{}'})).status,403);
  for(let i=0;i<60;i++)assert.equal((await request('/api/login',{method:'POST',remoteAddress:'192.0.2.1',headers:{'content-type':'application/json'},body:'{}'})).status,401);
  const limited=await request('/api/login',{method:'POST',remoteAddress:'192.0.2.1',headers:{'content-type':'application/json'},body:'{}'});assert.equal(limited.status,429);assert.equal(limited.headers.get('retry-after'),'60');
});

test('client normalization preserves records that resemble demonstration data',async()=>{
  const source=await readFile('app.js','utf8');
  const fn=source.slice(source.indexOf('function normalizeState('),source.indexOf('function removeDemoRecords('));
  const context={baseState:{cashBoxes:[]},clone:x=>JSON.parse(JSON.stringify(x))};vm.createContext(context);vm.runInContext(fn,context);
  const state={partners:[{id:'cust-ankara'}],projects:[{id:'prj-001'}],invoices:[{id:'real',number:'SF-0001'}],bankAccounts:[{id:'bank-1'}],cashBoxes:[{id:'cash-main'}]};
  context.normalizeState(state);
  assert.equal(state.invoices.length,1);assert.equal(state.partners.length,1);assert.equal(state.bankAccounts.length,1);assert.equal(state.cashBoxes.length,1);
  const bootstrap=source.slice(source.indexOf('async function bootstrap()'),source.indexOf('function todayISO()'));
  assert.doesNotMatch(bootstrap,/persistState\(|seedIfEmpty\(|syncMissingInvoiceJournals\(/);
});

test('CSV export neutralizes formulas while keeping numeric amounts',async()=>{
  const source=await readFile('app.js','utf8'); const fn=source.slice(source.indexOf('function csvEscape('),source.indexOf('function downloadTextFile('));
  const context={};vm.createContext(context);vm.runInContext(fn,context);
  assert.equal(context.csvEscape('=1+1'),"'=1+1");assert.equal(context.csvEscape(' @SUM(A1)'),"' @SUM(A1)");assert.equal(context.csvEscape(-2),'-2');assert.equal(context.csvEscape('a;b'),'"a;b"');
});

test('JSON storage never replaces unreadable data and writes valid snapshots atomically',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'erp-json-safety-'));
  try {
    const source=await readFile('server.js','utf8');
    const functions=source.slice(source.indexOf('async function readJsonFile('),source.indexOf('function createJsonUserRecord('));
    const context={readFile,writeFile,mkdir,rename,randomBytes,dataDir:dir};vm.createContext(context);vm.runInContext(functions,context);
    const file=join(dir,'state.json');await writeFile(file,'{damaged');
    await assert.rejects(context.readJsonFile(file,{}));
    assert.equal(await readFile(file,'utf8'),'{damaged');
    await context.writeJsonFile(file,{company:{name:'Synthetic'},extra:[1,2]});
    assert.equal((await context.readJsonFile(file,{})).extra.length,2);
    const missing=join(dir,'new.json');assert.deepEqual(JSON.parse(JSON.stringify(await context.readJsonFile(missing,[]))),[]);
  } finally {await rm(dir,{recursive:true,force:true});}
});
