import {analyzeFinance} from "./finance-risk.js";
import {analyzeCommercial} from "./commercial-analysis.js";
import {analyzeTrialBalance} from "./trial-balance.js";
import {summarizeProjectCosts} from "./project-cost.js";
import {projectInsights} from "./financial-insights.js";
import {summarizePayroll} from "./payroll-import.js";
export function buildManagementReport(input){
 const sections={},warnings=[];
 function run(key,available,fn){
  if(!available){sections[key]={status:"missing"};return;}
  try{sections[key]={status:"ready",data:fn()};}
  catch{sections[key]={status:"invalid"};warnings.push(key);}
 }
 run("finance",Array.isArray(input.plans)&&Array.isArray(input.documents),()=>analyzeFinance({today:input.today,plans:input.plans,documents:input.documents,openingCents:input.openingCents??null}));
 run("commercial",Array.isArray(input.transactions),()=>analyzeCommercial(input.transactions));
 run("trialBalance",Array.isArray(input.accounts),()=>analyzeTrialBalance(input.accounts));
 run("projects",Array.isArray(input.projects)&&Array.isArray(input.costEntries),()=>{const reports=summarizeProjectCosts(input.projects,input.costEntries);return {reports,alerts:projectInsights(reports)};});
 run("payroll",Array.isArray(input.payroll)&&Array.isArray(input.personnel),()=>summarizePayroll(input.payroll,input.personnel,input.period));
 return {version:1,asOf:input.today,period:input.period,sections,warnings};
}
