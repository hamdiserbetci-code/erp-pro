import assert from 'node:assert/strict';

// Browser contract test for the main application's opt-in workspace mode.
// Real PostgreSQL membership/RLS/authentication are covered by the separate integration job.
export async function testWorkspaceUi(browser,base){
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();
  const errors=[],calls=[];page.on('pageerror',e=>errors.push(String(e)));
  const snapshots={a:{state:{company:{name:'Synthetic Firm A'},activeTab:'hr',projects:[],personnel:[],attendance:[],payroll:[]},revision:1},b:{state:{company:{name:'Synthetic Firm B'},activeTab:'reports',projects:[]},revision:1}};
  await page.route('**/api/**',async route=>{
    const request=route.request(),path=new URL(request.url()).pathname;calls.push(path);
    let status=200,body;
    if(path==='/api/runtime')body={workspaceUi:true};
    else if(path==='/api/workspace-auth/login')body={token:'c'.repeat(64)};
    else if(path==='/api/workspaces')body={workspaces:[{id:'a',role:'accountant'},{id:'b',role:'viewer'}]};
    else if(path==='/api/workspace-auth/logout')body={ok:true};
    else if(/^\/api\/workspaces\/[ab]\/state$/.test(path)){
      const id=path.split('/')[3],snapshot=snapshots[id];
      if(request.method()==='PUT'){
        const payload=request.postDataJSON();
        if(id==='b'){status=403;body={error:'Read-only membership'};}
        else if(payload.revision!==String(snapshot.revision)){status=409;body={error:'Revision conflict'};}
        else {snapshot.state=payload.state;snapshot.revision++;body={ok:true,revision:String(snapshot.revision)};}
      }else body={state:snapshot.state,revision:String(snapshot.revision)};
    }else {status=500;body={error:'Unexpected legacy API in workspace mode'};}
    await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  });
  try{
    await page.goto(base,{waitUntil:'networkidle'});
    await page.locator('form[data-form="login"] input[name="username"]').fill('synthetic-workspace-user');
    await page.locator('form[data-form="login"] input[name="password"]').fill('synthetic-password');
    await page.locator('form[data-form="login"] button[type="submit"]').click();
    await page.locator('[data-firm-switch]').waitFor();
    const person=page.locator('form[data-hr-form="person"]');
    await person.locator('[name="id"]').fill('only-a');await person.locator('[name="name"]').fill('Only Firm A Employee');await person.locator('[name="startDate"]').fill('2026-01-01');
    const saved=page.waitForResponse(r=>r.url().endsWith('/api/workspaces/a/state')&&r.request().method()==='PUT');await person.locator('button').click();assert.equal((await saved).status(),200);
    await page.locator('[data-firm-switch]').selectOption('b');await page.locator('#nav button[data-tab="reports"].active').waitFor();
    assert.equal(await page.locator('#nav [data-tab="hr"]').count(),0);assert.doesNotMatch(await page.locator('#content').innerText(),/Only Firm A Employee/);
    await page.locator('[data-firm-switch]').selectOption('a');await page.locator('form[data-hr-form="person"]').waitFor();assert.match(await page.locator('#content').innerText(),/Only Firm A Employee/);
    await page.locator('form[data-hr-form="person"] [name="name"]').fill('Unsaved input');
    await page.locator('[data-firm-switch]').selectOption('b');await page.waitForFunction(()=>document.querySelector('[data-firm-switch]').value==='a');
    assert.equal(snapshots.a.state.personnel.length,1);assert.equal(snapshots.b.state.personnel,undefined);
    assert.equal(calls.includes('/api/state'),false);assert.equal(calls.includes('/api/me'),false);assert.deepEqual(errors,[]);
    await page.screenshot({path:'test-results/workspace-switch.png',fullPage:true});
    return {status:'passed',checks:['main workspace login','authorized firm selection','workspace-specific saving','viewer hides HR','cross-firm UI isolation','unsaved input blocks switching'],limits:['HTTP fixtures; real PostgreSQL checked by integration job']};
  }finally{await context.close();}
}
