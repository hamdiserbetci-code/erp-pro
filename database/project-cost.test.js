import test from "node:test";
import assert from "node:assert/strict";
import {summarizeProjectCosts} from "./project-cost.js";
const p=[{id:"p",budgetCents:10000}],e={id:"e",projectId:"p",kind:"labor",amountCents:3000};
test("cost and remaining budget",()=>{const r=summarizeProjectCosts(p,[e])[0];assert.equal(r.costCents,3000);assert.equal(r.budgetRemainingCents,7000);});
test("profit and margin",()=>{const r=summarizeProjectCosts(p,[e,{...e,id:"r",kind:"revenue",amountCents:6000}])[0];assert.equal(r.profitCents,3000);assert.equal(r.marginPercent,50);});
test("duplicate rejected",()=>assert.throws(()=>summarizeProjectCosts(p,[e,e])));
test("unknown project rejected",()=>assert.throws(()=>summarizeProjectCosts(p,[{...e,projectId:"x"}])));
test("zero revenue margin unavailable",()=>assert.equal(summarizeProjectCosts(p,[e])[0].marginPercent,null));
