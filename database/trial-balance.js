export function analyzeTrialBalance(rows){
 const alerts=[],seen=new Set(),groups=new Map();let debit=0,credit=0;
 for(const r of rows){
  if(typeof r.code!=="string"||!/^\d{3}(?:[.][0-9A-Za-z]+)*$/.test(r.code)||seen.has(r.code))throw Error("Invalid or duplicate account code");
  seen.add(r.code);
  for(const k of ["debitCents","creditCents"])if(!Number.isSafeInteger(r[k])||r[k]<0)throw Error("Invalid account amount");
 }
 for(const r of rows){
  if([...seen].some(c=>c.startsWith(r.code+".")))continue;
  const balance=r.debitCents-r.creditCents,code=r.code.slice(0,3);
  debit+=r.debitCents;credit+=r.creditCents;
  if(!Number.isSafeInteger(debit)||!Number.isSafeInteger(credit))throw Error("Total overflow");
  const g=groups.get(code)||{code,debitCents:0,creditCents:0};g.debitCents+=r.debitCents;g.creditCents+=r.creditCents;groups.set(code,g);
  if(["100","120","131"].includes(code)&&balance<0||["320","331"].includes(code)&&balance>0)alerts.push({code:r.code,kind:"REVERSE_BALANCE",balanceCents:balance});
  if(["131","231","331","431"].includes(code)&&balance!==0)alerts.push({code:r.code,kind:"RELATED_PARTY_REVIEW",balanceCents:balance});
 }
 if(debit!==credit)alerts.push({kind:"UNBALANCED_TRIAL_BALANCE",differenceCents:debit-credit});
 return {debitCents:debit,creditCents:credit,groups:[...groups.values()],alerts};
}
