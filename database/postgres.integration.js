import assert from "node:assert/strict";
import {createPostgresStore} from "./postgres-store.js";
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
 console.log("PostgreSQL adapter integration passed");
}finally{await store.close();}
