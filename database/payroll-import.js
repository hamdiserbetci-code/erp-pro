export function summarizePayroll(rows,personnel,period){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))throw Error("Invalid period");
 const people=new Map(personnel.map(p=>[p.id,p])),seen=new Set(),projects=new Map();
 const fields=["grossCents","netCents","employerPremiumCents","otherEmployerCostCents"];
 for(const row of rows){
  if(row.period!==period)throw Error("Period mismatch");
  const person=people.get(row.personId);
  if(!person||seen.has(row.personId))throw Error("Unknown or duplicate employee");
  seen.add(row.personId);
  for(const field of fields)if(!Number.isSafeInteger(row[field])||row[field]<0)throw Error("Invalid payroll amount: "+field);
  const projectId=row.projectId||person.projectId||"unallocated";
  const total=projects.get(projectId)||{projectId,employees:0,grossCents:0,netCents:0,employerPremiumCents:0,otherEmployerCostCents:0,employerCostCents:0};
  total.employees++;
  for(const field of fields)total[field]+=row[field];
  total.employerCostCents=total.grossCents+total.employerPremiumCents+total.otherEmployerCostCents;
  if(fields.some(f=>!Number.isSafeInteger(total[f]))||!Number.isSafeInteger(total.employerCostCents))throw Error("Payroll total overflow");
  projects.set(projectId,total);
 }
 return [...projects.values()];
}
