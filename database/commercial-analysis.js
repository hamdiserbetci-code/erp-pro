export function analyzeCommercial(rows){
 const seen=new Set(),groups={sale:new Map(),purchase:new Map()},totals={sale:0,purchase:0},vat={sale:0,purchase:0};
 for(const r of rows){
  if(!r.id||seen.has(r.id)||!r.partnerId||!Object.hasOwn(groups,r.kind))throw Error("Invalid or duplicate transaction");
  seen.add(r.id);
  for(const k of ["netCents","vatCents"])if(!Number.isSafeInteger(r[k])||r[k]<0)throw Error("Invalid amount");
  const sign=r.isReturn===true?-1:1;
  totals[r.kind]+=sign*r.netCents;vat[r.kind]+=sign*r.vatCents;
  const g=groups[r.kind],n=(g.get(r.partnerId)||0)+sign*r.netCents;
  if(![n,totals[r.kind],vat[r.kind]].every(Number.isSafeInteger))throw Error("Amount overflow");
  g.set(r.partnerId,n);
 }
 const rank=kind=>[...groups[kind]].map(([partnerId,netCents])=>({partnerId,netCents,sharePercent:totals[kind]>0?100*netCents/totals[kind]:null})).sort((a,b)=>b.netCents-a.netCents);
 return {customers:rank("sale"),suppliers:rank("purchase"),totals,vat,vatDifferenceCents:vat.sale-vat.purchase};
}
