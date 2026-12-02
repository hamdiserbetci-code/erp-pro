const isoDate=value=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
export function validatePersonnel(record){
 if(!record||typeof record.id!=="string"||!record.id||typeof record.name!=="string"||!record.name.trim()||!isoDate(record.startDate))throw new Error("Invalid personnel record");
 if(record.endDate&&(!isoDate(record.endDate)||record.endDate<record.startDate))throw new Error("Invalid termination date");
 return {id:record.id,name:record.name.trim(),startDate:record.startDate,endDate:record.endDate||null,projectId:record.projectId||null};
}
export function summarizeAttendance(rows,personnel,period){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))throw new Error("Invalid period");
 const people=new Map(personnel.map(p=>[p.id,validatePersonnel(p)])),seen=new Set(),totals=new Map();
 for(const row of rows){
  if(!isoDate(row.date))throw new Error("Invalid attendance date");
  if(!row.date.startsWith(period+"-"))continue;
  const person=people.get(row.personId),key=row.personId+"|"+row.date;
  if(!person||seen.has(key)||row.date<person.startDate||(person.endDate&&row.date>person.endDate))throw new Error("Invalid or duplicate attendance");
  if(!["work","leave","absence","holiday","sick"].includes(row.status)||!Number.isInteger(row.minutes)||row.minutes<0||row.minutes>1440)throw new Error("Invalid attendance values");
  seen.add(key);
  const t=totals.get(row.personId)||{personId:row.personId,work:0,leave:0,absence:0,holiday:0,sick:0,minutes:0};
  t[row.status]++;if(row.status==="work")t.minutes+=row.minutes;totals.set(row.personId,t);
 }
 return [...totals.values()];
}
