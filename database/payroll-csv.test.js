import test from "node:test";
import assert from "node:assert/strict";
import {parsePayrollCsv} from "./payroll-csv.js";
const h="personId;gross;net;employerPremium;otherEmployerCost;projectId\n";
test("Turkish amounts",()=>assert.equal(parsePayrollCsv(h+"p1;12.345,67;9000;2000;0;pr1","2026-12")[0].grossCents,1234567));
test("invalid header",()=>assert.throws(()=>parsePayrollCsv("bad","2026-12")));
test("invalid amount",()=>assert.throws(()=>parsePayrollCsv(h+"p1;1.23;0;0;0;","2026-12")));
test("empty project",()=>assert.equal(parsePayrollCsv(h+"p1;1;0;0;0;","2026-12")[0].projectId,null));
