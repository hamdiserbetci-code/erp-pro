import test from "node:test";
import assert from "node:assert/strict";
import {Readable} from "node:stream";
import {createWorkspaceHttpHandler} from "./workspace-http.js";
async function request({url="/api/workspaces/etm/state",method="GET",headers={authorization:"Bearer test-token"},body="",fail=false}={}){
 let called=0,status,response;
 const req=Object.assign(Readable.from(body?[Buffer.from(body)]:[]),{url,method,headers});
 const res={writeHead(s){status=s;},end(v){response=JSON.parse(v);}};
 const handler=createWorkspaceHttpHandler(async input=>{called++;if(fail)throw new Error("secret");return {status:200,body:input};});
 const handled=await handler(req,res);
 return {handled,status,response,called};
}
test("unrelated route untouched",async()=>assert.equal((await request({url:"/api/state"})).handled,false));
test("missing bearer denied",async()=>assert.equal((await request({headers:{}})).status,401));
test("delete denied",async()=>assert.equal((await request({method:"DELETE"})).status,405));
test("wrong media type denied",async()=>assert.equal((await request({method:"PUT"})).status,415));
test("malformed JSON denied",async()=>assert.equal((await request({method:"PUT",headers:{authorization:"Bearer x","content-type":"application/json"},body:"{"})).status,400));
test("oversize body denied",async()=>assert.equal((await request({method:"PUT",headers:{authorization:"Bearer x","content-type":"application/json"},body:"x".repeat(10*1024*1024+1)})).status,413));
test("workspace and revision forwarded",async()=>{const r=await request({method:"PUT",headers:{authorization:"Bearer x","content-type":"application/json"},body:JSON.stringify({state:{},revision:"2"})});assert.equal(r.response.workspaceId,"etm");assert.equal(r.response.revision,"2");});
test("internal errors hidden",async()=>{const r=await request({fail:true});assert.equal(r.status,503);assert.equal(r.response.error,"Workspace service unavailable");});
