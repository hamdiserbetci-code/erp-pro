import assert from "node:assert/strict";
import {createPostgresStore} from "./postgres-store.js";
import {Pool} from "pg";
const store=await createPostgresStore();
try{
 await store.health();
 assert.equal(await store.read("integration-etm"),null);
 assert.equal((await store.write("integration-etm",{company:"ETM"},"0")).revision,"1");
 assert.equal((await store.write("integration-binyapi",{company:"BINYAPI"},"0")).revision,"1");
 assert.equal((await store.read("integration-etm")).payload.company,"ETM");
 assert.equal((await store.read("integration-binyapi")).payload.company,"BINYAPI");
 await assert.rejects(store.write("integration-etm",{},"0"),{code:"REVISION_CONFLICT"});
 const results=await Promise.allSettled([store.write("integration-etm",{value:1},"1"),store.write("integration-etm",{value:2},"1")]);
 assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
 assert.equal(results.filter(r=>r.status==="rejected"&&r.reason.code==="REVISION_CONFLICT").length,1);
 assert.equal((await store.read("integration-etm")).revision,"2");
 const audit=new Pool({connectionString:process.env.DATABASE_URL});
 const client=await audit.connect();
 try{
  await client.query('BEGIN');await client.query("SELECT set_config('erp.workspace_id','integration-etm',true)");
  const result=await client.query("SELECT workspace_id,actor_id FROM erp_private.audit_events ORDER BY occurred_at");
  assert.equal(result.rows.length,2);assert.ok(result.rows.every(row=>row.workspace_id==='integration-etm'&&row.actor_id==='system'));
  await client.query('ROLLBACK');
 }finally{client.release();await audit.end();}
 console.log("PostgreSQL adapter integration passed");
}finally{await store.close();}
