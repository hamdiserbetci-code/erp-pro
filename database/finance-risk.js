const validDate=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function analyzeFinance({today,plans=[],documents=[],openingCents=null}){
 if(!validDate(today)||!(openingCents===null||Number.isSafeInteger(openingCents)))throw Error("Invalid analysis parameters");
 const alerts=[],events=[],seen=new Set(),day=86400000;
 for(const p of plans){
  if(!p.id||seen.has(p.id)||!validDate(p.dueDate)||!["receivable","payable"].includes(p.direction)||!Number.isSafeInteger(p.openCents)||p.openCents<0){alerts.push({code:"INVALID_PLAN",id:p.id});continue;}
  seen.add(p.id);if(!p.openCents)continue;
  const days=(Date.parse(p.dueDate)-Date.parse(today))/day;
  if(days<0)alerts.push({code:p.direction==="receivable"?"OVERDUE_RECEIVABLE":"OVERDUE_PAYABLE",id:p.id,amountCents:p.openCents,days});
  else if(days<=7&&p.direction==="payable")alerts.push({code:"UPCOMING_PAYMENT",id:p.id,amountCents:p.openCents,days});
  if(days>=0)events.push({...p,days});
 }
 for(const d of documents){
  if(d.status==="tamam"||!["vergi","sgk"].includes(d.type))continue;
  if(!validDate(d.dueDate)){alerts.push({code:"UNDATED_OBLIGATION",id:d.id});continue;}
  const days=(Date.parse(d.dueDate)-Date.parse(today))/day;
  if(days<=7)alerts.push({code:days<0?"OVERDUE_OBLIGATION":"UPCOMING_OBLIGATION",id:d.id,days});
 }
 const horizons=[7,15,30].map(days=>{
  let incomingCents=0,outgoingCents=0;
  for(const e of events.filter(e=>e.days<days)){if(e.direction==="receivable")incomingCents+=e.openCents;else outgoingCents+=e.openCents;}
  const netCents=incomingCents-outgoingCents,projectedCents=openingCents===null?null:openingCents+netCents;
  if(![incomingCents,outgoingCents,netCents,...(projectedCents===null?[]:[projectedCents])].every(Number.isSafeInteger))throw Error("Amount overflow");
  return {days,incomingCents,outgoingCents,netCents,projectedCents};
 });
 return {alerts,horizons,overdueExcludedFromProjection:true};
}
