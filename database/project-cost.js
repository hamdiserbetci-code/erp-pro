export function summarizeProjectCosts(projects,entries){
 const map=new Map(),seen=new Set();
 const amount=n=>{if(!Number.isSafeInteger(n)||n<0)throw Error("Invalid monetary amount");return n;};
 for(const p of projects){
  if(typeof p.id!=="string"||!p.id||map.has(p.id))throw Error("Invalid project");
  map.set(p.id,{projectId:p.id,budgetCents:amount(p.budgetCents),revenueCents:0,materialCents:0,laborCents:0,subcontractCents:0,otherCents:0});
 }
 const fields={revenue:"revenueCents",material:"materialCents",labor:"laborCents",subcontract:"subcontractCents",other:"otherCents"};
 for(const e of entries){
  if(typeof e.id!=="string"||!e.id||seen.has(e.id)||!map.has(e.projectId)||!Object.hasOwn(fields,e.kind))throw Error("Invalid or duplicate cost entry");
  seen.add(e.id);const p=map.get(e.projectId),f=fields[e.kind];p[f]=amount(p[f]+amount(e.amountCents));
 }
 return [...map.values()].map(p=>{
  const costCents=amount(p.materialCents+p.laborCents+p.subcontractCents+p.otherCents);
  return {...p,costCents,budgetRemainingCents:p.budgetCents-costCents,profitCents:p.revenueCents-costCents,marginPercent:p.revenueCents?100*(p.revenueCents-costCents)/p.revenueCents:null};
 });
}
