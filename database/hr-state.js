import {validatePersonnel,summarizeAttendance} from './personnel-model.js';
import {summarizePayroll} from './payroll-import.js';

export const canAccessHr=role=>['admin','accountant'].includes(role);
export function visibleSnapshot(state,role){
  if(canAccessHr(role))return state;
  const {personnel,attendance,payroll,...visible}=state;
  return visible;
}
export function validateHrState(state){
  const keys=['personnel','attendance','payroll'];
  if(keys.every(key=>state[key]===undefined))return;
  for(const key of keys)if(state[key]!==undefined&&!Array.isArray(state[key]))throw Error('Invalid HR collection: '+key);
  const personnel=state.personnel||[],attendance=state.attendance||[],payroll=state.payroll||[];
  const ids=new Set(),projects=new Set((state.projects||[]).map(p=>p.id));
  function shape(record,allowed){if(!record||typeof record!=='object'||Object.keys(record).some(k=>!allowed.includes(k)))throw Error('Unsupported HR field');}
  for(const p of personnel){
    shape(p,['id','name','startDate','endDate','projectId']);validatePersonnel(p);
    if(ids.has(p.id)||p.id.length>128)throw Error('Duplicate or invalid personnel code');ids.add(p.id);
    if(p.projectId&&!projects.has(p.projectId))throw Error('Unknown personnel project');
  }
  for(const row of attendance)shape(row,['personId','date','status','minutes']);
  for(const period of new Set(attendance.map(row=>String(row.date).slice(0,7))))summarizeAttendance(attendance,personnel,period);
  for(const row of payroll){
    shape(row,['personId','period','grossCents','netCents','employerPremiumCents','otherEmployerCostCents','projectId']);
    if(row.projectId&&!projects.has(row.projectId))throw Error('Unknown payroll project');
  }
  for(const period of new Set(payroll.map(row=>row.period)))summarizePayroll(payroll.filter(row=>row.period===period),personnel,period);
}
