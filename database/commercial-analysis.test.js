import test from "node:test";
import assert from "node:assert/strict";
import {analyzeCommercial} from "./commercial-analysis.js";
const a={id:"1",partnerId:"a",kind:"sale",netCents:10000,vatCents:2000};
test("rank customers",()=>assert.equal(analyzeCommercial([a,{...a,id:"2",partnerId:"b",netCents:5000}]).customers[0].partnerId,"a"));
test("returns reduce turnover",()=>assert.equal(analyzeCommercial([a,{...a,id:"2",isReturn:true}]).totals.sale,0));
test("duplicate rejected",()=>assert.throws(()=>analyzeCommercial([a,a])));
test("VAT difference",()=>assert.equal(analyzeCommercial([a,{...a,id:"2",kind:"purchase",vatCents:500}]).vatDifferenceCents,1500));
