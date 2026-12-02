import test from "node:test";
import assert from "node:assert/strict";
import {summarizePayroll} from "./payroll-import.js";
const p=[{id:"p1",projectId:"project1"}],row={personId:"p1",period:"2026-12",grossCents:100000,netCents:80000,employerPremiumCents:20000,otherEmployerCostCents:1000};
test("employer cost excludes duplicate net wage",()=>assert.equal(summarizePayroll([row],p,"2026-12")[0].employerCostCents,121000));
test("duplicate payroll rejected",()=>assert.throws(()=>summarizePayroll([row,row],p,"2026-12")));
test("wrong period rejected",()=>assert.throws(()=>summarizePayroll([row],p,"2026-11")));
test("negative amount rejected",()=>assert.throws(()=>summarizePayroll([{...row,netCents:-1}],p,"2026-12")));
test("unallocated personnel reported separately",()=>assert.equal(summarizePayroll([row],[{id:"p1"}],"2026-12")[0].projectId,"unallocated"));
