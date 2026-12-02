import test from "node:test";
import assert from "node:assert/strict";
import {analyzeTrialBalance} from "./trial-balance.js";
const row=(code,debitCents,creditCents)=>({code,debitCents,creditCents});
test("balanced ledger",()=>assert.equal(analyzeTrialBalance([row("100",100,0),row("320",0,100)]).alerts.length,0));
test("parent not double counted",()=>assert.equal(analyzeTrialBalance([row("120",100,0),row("120.01",100,0)]).debitCents,100));
test("related party review",()=>assert.ok(analyzeTrialBalance([row("131",100,0)]).alerts.some(a=>a.kind==="RELATED_PARTY_REVIEW")));
test("reverse balance",()=>assert.ok(analyzeTrialBalance([row("100",0,100)]).alerts.some(a=>a.kind==="REVERSE_BALANCE")));
test("duplicate rejected",()=>assert.throws(()=>analyzeTrialBalance([row("100",0,0),row("100",0,0)])));
