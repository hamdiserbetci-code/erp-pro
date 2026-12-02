export function projectInsights(reports){
 const alerts=[];
 for(const p of reports){
  if(p.budgetRemainingCents<0)alerts.push({projectId:p.projectId,severity:"high",code:"BUDGET_EXCEEDED",amountCents:-p.budgetRemainingCents});
  if(p.profitCents<0&&p.revenueCents>0)alerts.push({projectId:p.projectId,severity:"high",code:"NEGATIVE_MARGIN",amountCents:-p.profitCents});
  if(p.costCents>0&&p.revenueCents===0)alerts.push({projectId:p.projectId,severity:"review",code:"COST_WITHOUT_REVENUE",amountCents:p.costCents});
 }
 return alerts;
}
