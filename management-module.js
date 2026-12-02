import {buildManagementReport} from './database/management-report.js';
import {analyzeTrialBalance} from './database/trial-balance.js';

let period=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit'}).format(new Date());
let importedAccounts=null;
let generation=0;
export function resetManagementModule(){generation++;importedAccounts=null;}
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=value=>value===null||value===undefined?'Veri yok':(value/100).toLocaleString('tr-TR',{style:'currency',currency:'TRY'});
const cents=value=>{const n=typeof value==='number'?value:NaN,c=Math.round(n*100);return Number.isSafeInteger(c)&&Math.abs(n*100-c)<0.00001?c:null;};
const table=(headers,rows)=>`<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${headers.length}">Kayıt yok.</td></tr>`}</tbody></table></div>`;

export function managementInput(state,{today,period:selected=period,chart=[]}={}){
  const input={today,period:selected};
  if(Array.isArray(state.paymentPlans)&&Array.isArray(state.documents)){
    input.documents=state.documents;
    input.plans=state.paymentPlans.map(p=>{const amount=cents(p.amount),paid=cents(p.paidAmount);return {id:p.id,dueDate:p.dueDate,direction:p.direction,openCents:amount===null||paid===null?null:Math.max(0,amount-paid)};});
    input.openingCents=Number.isSafeInteger(state.cashOpeningCents)?state.cashOpeningCents:null;
  }
  if(Array.isArray(state.invoices)&&Array.isArray(state.purchaseBills)){
    input.transactions=[...state.invoices.map(r=>({...r,kind:'sale',partnerId:r.customerId})),...state.purchaseBills.map(r=>({...r,kind:'purchase',partnerId:r.supplierId}))]
      .filter(r=>typeof r.date!=='string'||r.date.startsWith(selected+'-'))
      .map(r=>({id:r.kind+':'+r.id,kind:r.kind,partnerId:r.partnerId,netCents:cents(r.net),vatCents:cents(r.vat),isReturn:r.isReturn===true}));
  }
  if(Array.isArray(importedAccounts||state.trialBalance))input.accounts=importedAccounts||state.trialBalance;
  if(Array.isArray(state.projects)&&Array.isArray(state.journalEntries)){
    input.projects=state.projects.map(p=>({id:p.id,budgetCents:p.budgetCents??cents(p.budgetCost)}));
    const accounts=new Map(chart.map(a=>[a.id,a])),totals=new Map();let invalid=false;
    for(const entry of state.journalEntries){
      if(!entry.projectId)continue;
      for(const line of entry.lines||[]){
        const account=accounts.get(line.accountId);if(!account||!['income','expense'].includes(account.type))continue;
        const debit=cents(line.debit??0),credit=cents(line.credit??0);if(debit===null||credit===null){invalid=true;continue;}
        const kind=account.type==='income'?'revenue':account.id==='6300'?'labor':'other',key=entry.projectId+'|'+kind;
        const existing=totals.get(key)||{id:key,projectId:entry.projectId,kind,amountCents:0};existing.amountCents+=account.type==='income'?credit-debit:debit-credit;totals.set(key,existing);
      }
    }
    input.costEntries=invalid?[{}]:[...totals.values()];
  }
  if(Array.isArray(state.personnel)&&Array.isArray(state.payroll)){input.personnel=state.personnel;input.payroll=state.payroll.filter(r=>r.period===selected);}
  return input;
}
export function managementSheets(state,options){
  const report=buildManagementReport(managementInput(state,options)),sheets=[];
  const add=(name,headers,rows)=>sheets.push({name,headers,rows});
  const partner=id=>(state.partners||[]).find(p=>p.id===id)?.name||id;
  for(const [key,section]of Object.entries(report.sections)){
    if(section.status!=='ready'){add(key,['Durum'],[[section.status==='missing'?'Kaynak veri bulunmuyor':'Kaynak veri doğrulanamadı']]);continue;}
    const data=section.data;
    if(key==='finance'){
      add('Nakit projeksiyon',['Gün','Tahsilat (TL)','Ödeme (TL)','Net (TL)','Tahmini bakiye (TL)'],data.horizons.map(r=>[r.days,r.incomingCents/100,r.outgoingCents/100,r.netCents/100,r.projectedCents===null?'Açılış bakiyesi bilinmiyor':r.projectedCents/100]));
      add('Vade uyarilari',['Bulgu','Kayıt','Tutar (TL)','Gün farkı'],data.alerts.map(r=>[r.code,r.id,r.amountCents===undefined?'':r.amountCents/100,r.days??'']));
    }
    if(key==='commercial'){
      add('Musteriler',['Müşteri','Net satış (TL)','Pay (%)'],data.customers.map(r=>[partner(r.partnerId),r.netCents/100,r.sharePercent]));
      add('Tedarikciler',['Tedarikçi','Net alış (TL)','Pay (%)'],data.suppliers.map(r=>[partner(r.partnerId),r.netCents/100,r.sharePercent]));
      add('Ticari ozet',['Gösterge','Tutar (TL)'],[['Net satış',data.totals.sale/100],['Net alış',data.totals.purchase/100],['Hesaplanan KDV',data.vat.sale/100],['İndirilecek KDV',data.vat.purchase/100],['KDV farkı (beyan hesabı değildir)',data.vatDifferenceCents/100]]);
    }
    if(key==='trialBalance'){
      add('Mizan',['Hesap','Borç (TL)','Alacak (TL)'],data.groups.map(r=>[r.code,r.debitCents/100,r.creditCents/100]));
      add('Denetim bulgulari',['Hesap','Bulgu','Bakiye veya fark (TL)'],data.alerts.map(r=>[r.code||'',r.kind,(r.balanceCents??r.differenceCents??0)/100]));
    }
    if(key==='projects'){
      add('Proje maliyetleri',['Proje','Maliyet bütçesi (TL)','Defter maliyeti (TL)','Defter geliri (TL)','Kalan bütçe (TL)','Kar (TL)'],data.reports.map(r=>[(state.projects||[]).find(p=>p.id===r.projectId)?.name||r.projectId,r.budgetCents/100,r.costCents/100,r.revenueCents/100,r.budgetRemainingCents/100,r.profitCents/100]));
      add('Proje uyarilari',['Proje','Bulgu','Tutar (TL)'],data.alerts.map(r=>[r.projectId,r.code,r.amountCents/100]));
    }
    if(key==='payroll')add('Bordro mutabakat',['Proje','Personel sayısı','Brüt (TL)','Net (TL)','İşveren maliyeti (TL)'],data.map(r=>[r.projectId,r.employees,r.grossCents/100,r.netCents/100,r.employerCostCents/100]));
  }
  return {report,sheets};
}
export function renderManagement(state,options){
  const {report,sheets}=managementSheets(state,options),labels={finance:'Finans ve vade',commercial:'Satış ve tedarikçi',trialBalance:'Mizan ve ortaklar',projects:'Proje maliyetleri',payroll:'Bordro mutabakatı'};
  return `<section class="panel" style="padding:20px"><div class="section-label">Mali denetim</div><h2 class="section-title">Birleşik Mali Kontrol</h2><p>${esc(state.company?.name)} · ${esc(options.today)}</p>
    <div class="workspace-actions"><label>Dönem <input type="month" data-management-period value="${esc(period)}"></label><button class="workspace-action" type="button" data-system-action="excel">Excel raporu</button><button class="workspace-action" type="button" data-system-action="pdf">PDF raporu</button></div>
    <p>Satış, alış ve bordro seçili döneme aittir. Nakit projeksiyonu kayıtlı vadelere, proje maliyetleri tüm defter hareketlerine dayanır. Bordro maliyeti defter giderlerine otomatik eklenmez. KDV farkı beyanname hesaplaması değildir.</p>
    <div class="form-grid three">${Object.entries(report.sections).map(([key,s])=>`<div class="module-card"><strong>${labels[key]}</strong><p>${s.status==='ready'?'Veri hazır':s.status==='missing'?'Kaynak veri eksik':'Veri kontrolü gerekli'}</p></div>`).join('')}</div>
    <label>Mizan CSV (code;debit;credit) <input type="file" accept=".csv,text/csv" data-management-mizan></label><p>Mizan dosyası yalnızca bu oturumda analiz edilir; muhasebe kayıtları değiştirilmez. Tutar biçimi: 1.234,56. Ana ve alt hesaplar birlikteyse alt hesaplar esas alınır.</p>
    ${sheets.map(s=>`<section class="module-card"><h3>${esc(s.name)}</h3>${table(s.headers,s.rows.slice(0,100))}${s.rows.length>100?'<p>Ekranda ilk 100 satır gösterilir; Excel/PDF raporu tüm satırları içerir.</p>':''}</section>`).join('')}
    <p>Bulgu ve uyarılar inceleme önceliği gösterir; kesin vergi/SGK borcu veya hukuki sonuç oluşturmaz.</p></section>`;
}
export function parseTrialBalanceCsv(text){
  const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);if(lines.shift()!=='code;debit;credit')throw Error('Mizan sütunları code;debit;credit olmalı.');
  const amount=s=>{if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(s))throw Error('Geçersiz mizan tutarı.');const [whole,fraction='']=s.replace(/\./g,'').split(',');const n=Number(whole)*100+Number(fraction.padEnd(2,'0'));if(!Number.isSafeInteger(n))throw Error('Tutar sınırı aşıldı.');return n;};
  const rows=lines.filter(Boolean).map(line=>{const values=line.split(';').map(v=>v.trim());if(values.length!==3)throw Error('Geçersiz mizan satırı.');return {code:values[0],debitCents:amount(values[1]),creditCents:amount(values[2])};});
  analyzeTrialBalance(rows);return rows;
}
export function wireManagement({refresh,notify}){
  document.addEventListener('change',async event=>{
    if(event.target.matches('[data-management-period]')){period=event.target.value;refresh();}
    if(event.target.matches('[data-management-mizan]'))try{const file=event.target.files[0];if(!file)return;if(file.size>5_000_000)throw Error('Dosya 5 MB sınırını aşıyor.');const current=generation,text=await file.text();if(current!==generation)return;importedAccounts=parseTrialBalanceCsv(text);refresh();notify('Mizan analizi hazır.');}catch(e){notify(e.message,true);}
  });
}
