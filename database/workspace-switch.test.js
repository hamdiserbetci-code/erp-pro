import test from "node:test";
import assert from "node:assert/strict";
import {createWorkspaceSwitch} from "../workspace-switch.js";
const initial={id:"etm",state:{company:"ETM"},revision:"1"};
const good=async()=>({ok:true,json:async()=>({state:{company:"BINYAPI"},revision:"2"})});
test("successful switch",async()=>{const c=createWorkspaceSwitch({token:"test",initial,fetcher:good});assert.equal((await c.select("binyapi")).id,"binyapi");});
test("dirty state blocks switch",async()=>{const c=createWorkspaceSwitch({token:"test",initial,isDirty:()=>true,fetcher:()=>assert.fail()});await assert.rejects(c.select("binyapi"),/Unsaved/);assert.equal(c.current(),initial);});
test("failed request preserves workspace",async()=>{const c=createWorkspaceSwitch({token:"test",initial,fetcher:async()=>({ok:false})});await assert.rejects(c.select("binyapi"));assert.equal(c.current(),initial);});
test("invalid snapshot preserves workspace",async()=>{const c=createWorkspaceSwitch({token:"test",initial,fetcher:async()=>({ok:true,json:async()=>({state:[],revision:"1"})})});await assert.rejects(c.select("binyapi"));assert.equal(c.current(),initial);});
test("concurrent switch rejected",async()=>{let release;const c=createWorkspaceSwitch({token:"test",initial,fetcher:()=>new Promise(r=>release=r)});const p=c.select("binyapi");await assert.rejects(c.select("other"),/progress/);release(await good());await p;});
test("edits during fetch prevent switch",async()=>{let dirty=false;const c=createWorkspaceSwitch({token:"test",initial,isDirty:()=>dirty,fetcher:async()=>{dirty=true;return good();}});await assert.rejects(c.select("binyapi"),/Unsaved/);assert.equal(c.current(),initial);});

test("save uses active workspace and revision",async()=>{const c=createWorkspaceSwitch({token:"test",initial,fetcher:async(url,options)=>{assert.equal(url,"/api/workspaces/etm/state");assert.equal(options.method,"PUT");assert.equal(JSON.parse(options.body).revision,"1");return {ok:true,json:async()=>({ok:true,revision:"2"})};}});assert.equal((await c.save("etm",{company:"ETM"})).revision,"2");});
test("wrong workspace save rejected",async()=>{const c=createWorkspaceSwitch({token:"test",initial,fetcher:()=>assert.fail()});await assert.rejects(c.save("binyapi",{}),/mismatch/);});
test("save conflict preserves active snapshot",async()=>{const c=createWorkspaceSwitch({token:"test",initial,fetcher:async()=>({ok:false,status:409})});await assert.rejects(c.save("etm",{}),/conflict/);assert.equal(c.current(),initial);});
