export function parsePayrollCsv(text,period){
 if(typeof text!=="string"||text.length>5_000_000)throw Error("Invalid file size");
 const lines=text.replace(/^\uFEFF/,"").trim().split(/\r?\n/);
 const header="personId;gross;net;employerPremium;otherEmployerCost;projectId";
 if(lines.shift()!==header)throw Error("Invalid CSV header");
 const cents=value=>{
  if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value))throw Error("Invalid amount");
  const [whole,fraction=""]=value.replace(/\./g,"").split(",");
  const n=Number(whole)*100+Number(fraction.padEnd(2,"0"));
  if(!Number.isSafeInteger(n))throw Error("Amount overflow");return n;
 };
 return lines.filter(l=>l.trim()).map((line,i)=>{
  const fields=line.split(";");if(fields.length!==6||!fields[0].trim())throw Error("Invalid row "+(i+2));
  const [personId,gross,net,premium,other,projectId]=fields.map(v=>v.trim());
  return {personId,period,grossCents:cents(gross),netCents:cents(net),employerPremiumCents:cents(premium),otherEmployerCostCents:cents(other),projectId:projectId||null};
 });
}
