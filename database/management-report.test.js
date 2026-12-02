import test from "node:test";
import assert from "node:assert/strict";
import {buildManagementReport} from "./management-report.js";
test("missing is not zero",()=>assert.equal(buildManagementReport({}).sections.commercial.status,"missing"));
test("empty supplied dataset is ready",()=>assert.equal(buildManagementReport({transactions:[]}).sections.commercial.status,"ready"));
test("invalid section does not hide other reports",()=>{const r=buildManagementReport({transactions:[{}],accounts:[]});assert.equal(r.sections.commercial.status,"invalid");assert.equal(r.sections.trialBalance.status,"ready");});
test("cash balance stays unknown",()=>assert.equal(buildManagementReport({today:"2026-12-03",plans:[],documents:[]}).sections.finance.data.horizons[0].projectedCents,null));
