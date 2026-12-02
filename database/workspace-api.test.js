import test from "node:test";
import assert from "node:assert/strict";
import {createWorkspaceApi} from "./workspace-api.js";
function fixture(role="accountant"){
  let writes=0,reads=0;
  const api=createWorkspaceApi({resolveMembership:async(token,id)=>token==="valid"&&id==="etm"?{workspaceId:id,role}:null,store:{
    read:async()=>{reads++;return {payload:{company:{name:"ETM"}},revision:"2"};},
    write:async(id,payload,revision)=>{writes++;if(revision!=="2")throw Object.assign(new Error("conflict"),{code:"REVISION_CONFLICT"});return {revision:"3"};}
  }});
  return {call:(overrides={})=>api({sessionToken:"valid",workspaceId:"etm",method:"GET",...overrides}),counts:()=>({reads,writes})};
}
test("anonymous access denied",async()=>{const f=fixture();assert.equal((await f.call({sessionToken:""})).status,401);assert.deepEqual(f.counts(),{reads:0,writes:0});});
test("cross-workspace access denied",async()=>{const f=fixture();assert.equal((await f.call({workspaceId:"binyapi"})).status,403);assert.deepEqual(f.counts(),{reads:0,writes:0});});
test("authorized read",async()=>{const f=fixture();assert.equal((await f.call()).body.revision,"2");});
test("viewer cannot write",async()=>{const f=fixture("viewer");assert.equal((await f.call({method:"PUT",payload:{},revision:"2"})).status,403);assert.equal(f.counts().writes,0);});
test("missing revision denied",async()=>{const f=fixture();assert.equal((await f.call({method:"PUT",payload:{}})).status,400);assert.equal(f.counts().writes,0);});
test("stale revision conflicts",async()=>{const f=fixture();assert.equal((await f.call({method:"PUT",payload:{},revision:"1"})).status,409);});
test("authorized update",async()=>{const f=fixture();assert.equal((await f.call({method:"PUT",payload:{},revision:"2"})).body.revision,"3");});
test("unsupported method denied",async()=>{const f=fixture();assert.equal((await f.call({method:"DELETE"})).status,405);assert.equal(f.counts().writes,0);});
