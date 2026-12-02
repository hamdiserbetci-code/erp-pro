import {validatePersonnel,summarizeAttendance} from './database/personnel-model.js';
import {parsePayrollCsv} from './database/payroll-csv.js';
import {summarizePayroll} from './database/payroll-import.js';
import {validateHrState,canAccessHr} from './database/hr-state.js';

let period=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit'}).format(new Date());
let personEdit=null,attendanceEdit=null,payrollEdit=null,preview=null;
let generation=0;
export function resetHrModule(){generation++;personEdit=attendanceEdit=payrollEdit=preview=null;}
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=cents=>(cents/100).toLocaleString('tr-TR',{style:'currency',currency:'TRY'});
const table=(headers,rows)=>`<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${headers.length}">Bu dönem için kayıt bulunmuyor.</td></tr>`}</tbody></table></div>`;
const field=(label,html)=>`<div class="field"><label>${label}${html}</label></div>`;
const edit=(type,index)=>`<button type="button" class="workspace-action" data-hr-edit="${type}" data-index="${index}">Düzenle</button>`;

export function renderHrModule(state,role){
  if(!canAccessHr(role))return '<section class="panel">Personel verileri için muhasebe yetkisi gerekli.</section>';
  const people=state.personnel||[],attendance=state.attendance||[],payroll=state.payroll||[];
  const p=people.find(p=>p.id===personEdit)||{};
  const a=attendanceEdit===null?{}:attendance[attendanceEdit]||{};
  const wage=payrollEdit===null?{}:payroll[payrollEdit]||{};
  const projectOptions=(selected)=>'<option value="">Dağıtılmamış</option>'+(state.projects||[]).map(p=>`<option value="${esc(p.id)}" ${p.id===selected?'selected':''}>${esc(p.name||p.id)}</option>`).join('');
  const peopleOptions=selected=>people.map(p=>`<option value="${esc(p.id)}" ${p.id===selected?'selected':''}>${esc(p.name)} (${esc(p.id)})</option>`).join('');
  let totals=[],wages=[],warning='';
  try {totals=summarizeAttendance(attendance,people,period);wages=summarizePayroll(payroll.filter(r=>r.period===period),people,period);}
  catch {warning='<p role="alert">Kayıtlar doğrulanamadı. Personel, dönem ve proje eşleşmelerini kontrol edin.</p>';}
  const employee=id=>people.find(p=>p.id===id)?.name||id;
  return `<section class="panel" style="padding:20px"><div class="section-label">İnsan kaynakları</div><h2 class="section-title">Personel, Puantaj ve Bordro</h2>
    <p class="section-subtitle">${esc(state.company?.name)} · İşçilik maliyetleri proje bazında izlenir. Bordro tutarları dış programdan alınır; burada yasal bordro hesabı yapılmaz.</p>
    <div class="workspace-actions"><button class="workspace-action" type="button" data-system-action="excel">Excel indir</button><button class="workspace-action" type="button" data-system-action="pdf">PDF / Yazdır</button></div>
    ${field('Çalışma dönemi',`<input type="month" data-hr-period value="${esc(period)}" required>`)}${warning}
    <h3>Personel kartları</h3><form class="form-grid three" data-hr-form="person">
      ${field('Personel kodu',`<input name="id" value="${esc(p.id)}" maxlength="128" ${personEdit?'readonly':''} required>`)}
      ${field('Ad soyad',`<input name="name" value="${esc(p.name)}" required>`)}
      ${field('İşe giriş',`<input type="date" name="startDate" value="${esc(p.startDate)}" required>`)}
      ${field('İşten çıkış',`<input type="date" name="endDate" value="${esc(p.endDate)}">`)}
      ${field('Proje',`<select name="projectId">${projectOptions(p.projectId)}</select>`)}
      <button class="primary-btn">${personEdit?'Personeli güncelle':'Personel ekle'}</button></form>
    ${table(['Kod','Ad soyad','İşe giriş','İşten çıkış','Proje','İşlem'],people.map(p=>[p.id,p.name,p.startDate,p.endDate||'—',(state.projects||[]).find(x=>x.id===p.projectId)?.name||p.projectId||'Dağıtılmamış'].map(esc).concat(edit('person',people.indexOf(p)))))}
    <h3>Puantaj kaydı</h3><form class="form-grid three" data-hr-form="attendance">
      ${field('Personel',`<select name="personId" required>${peopleOptions(a.personId)}</select>`)}
      ${field('Tarih',`<input type="date" name="date" value="${esc(a.date)}" required>`)}
      ${field('Durum',`<select name="status">${Object.entries({work:'Çalışma',leave:'İzin',absence:'Devamsızlık',holiday:'Tatil',sick:'Rapor'}).map(([v,l])=>`<option value="${v}" ${a.status===v?'selected':''}>${l}</option>`).join('')}</select>`)}
      ${field('Çalışma süresi (dakika)',`<input type="number" name="minutes" min="0" max="1440" step="1" value="${a.minutes??480}" required>`)}
      <button class="primary-btn">${attendanceEdit===null?'Puantaj ekle':'Puantajı güncelle'}</button></form>
    ${table(['Personel','Çalışma','İzin','Devamsızlık','Tatil','Rapor','Dakika'],totals.map(r=>[employee(r.personId),r.work,r.leave,r.absence,r.holiday,r.sick,r.minutes].map(esc)))}
    <details><summary>Günlük puantaj kayıtları</summary>${table(['Personel','Tarih','Durum','Dakika','İşlem'],attendance.map((r,i)=>({r,i})).filter(({r})=>r.date.startsWith(period+'-')).map(({r,i})=>[employee(r.personId),r.date,r.status,r.minutes].map(esc).concat(edit('attendance',i))))}</details>
    <h3>Bordro aktarımı</h3><p>CSV sütunları: personId;gross;net;employerPremium;otherEmployerCost;projectId. Tutar biçimi: 1.234,56. Dosya önce doğrulanır; aynı personel ve dönem ikinci kez eklenmez.</p>
    <label class="workspace-action">CSV seç <input type="file" accept=".csv,text/csv" data-hr-csv></label>
    ${preview&&preview.period===period?`<div role="status">${preview.rows.length} personel için ön izleme hazır. İşveren maliyeti: ${money(preview.total)}. <button class="primary-btn" type="button" data-hr-import>Bordroyu kaydet</button></div>`:''}
    ${table(['Proje','Personel','Brüt','Net','İşveren maliyeti'],wages.map(r=>[(state.projects||[]).find(p=>p.id===r.projectId)?.name||r.projectId,r.employees,money(r.grossCents),money(r.netCents),money(r.employerCostCents)].map(esc)))}
    <p>Net ücret, işveren maliyetine tekrar eklenmez. Bu ekran muhasebe fişi oluşturmaz; proje defterindeki işçilik giderleriyle ayrıca mutabakat yapılmalıdır.</p>
    <details ${payrollEdit===null?'':'open'}><summary>Bordro satırları ve düzeltme</summary>
    ${table(['Personel','Dönem','Brüt','Net','İşlem'],payroll.map((r,i)=>({r,i})).filter(({r})=>r.period===period).map(({r,i})=>[employee(r.personId),r.period,money(r.grossCents),money(r.netCents)].map(esc).concat(edit('payroll',i))))}
    ${payrollEdit===null?'':`<form class="form-grid three" data-hr-form="payroll"><p>${esc(employee(wage.personId))} · ${esc(wage.period)}</p>${['grossCents','netCents','employerPremiumCents','otherEmployerCostCents'].map((key,i)=>field(['Brüt ücret (TL)','Net ücret (TL)','İşveren primi (TL)','Diğer işveren maliyeti (TL)'][i],`<input type="number" name="${key}" min="0" step="0.01" value="${wage[key]/100}" required>`)).join('')}${field('Proje',`<select name="projectId">${projectOptions(wage.projectId)}</select>`)}<button class="primary-btn">Bordro satırını güncelle</button></form>`}</details>
    <button class="workspace-action" type="button" data-hr-cancel>Düzenlemeyi kapat</button>
  </section>`;
}

export function wireHrModule({getState,getRole,save,refresh,notify}){
  const run=async fn=>{try {if(!canAccessHr(getRole()))throw Error('Muhasebe yetkisi gerekli.');await fn();}catch(e){notify(e.message,true);}};
  async function commit(candidate){validateHrState(candidate);Object.assign(getState(),candidate);if(await save()){personEdit=attendanceEdit=payrollEdit=preview=null;notify('Kayıt sunucuya kaydedildi.');}refresh();}
  document.addEventListener('submit',event=>{
    const form=event.target.closest('form[data-hr-form]');if(!form)return;event.preventDefault();
    void run(async()=>{
      const state=structuredClone(getState()),data=Object.fromEntries(new FormData(form));
      if(form.dataset.hrForm==='person'){
        const record=validatePersonnel(data);const rows=state.personnel||[];
        if(!personEdit&&rows.some(p=>p.id===record.id))throw Error('Bu personel kodu zaten kayıtlı.');
        state.personnel=personEdit?rows.map(p=>p.id===personEdit?record:p):[...rows,record];
      } else if(form.dataset.hrForm==='attendance'){
        const record={...data,minutes:Number(data.minutes)},rows=state.attendance||[];
        state.attendance=attendanceEdit===null?[...rows,record]:rows.map((r,i)=>i===attendanceEdit?record:r);
      } else {
        const rows=state.payroll||[];if(payrollEdit===null||!rows[payrollEdit])throw Error('Bordro satırı seçin.');
        const record={...rows[payrollEdit],projectId:data.projectId||null};
        for(const key of ['grossCents','netCents','employerPremiumCents','otherEmployerCostCents'])record[key]=Math.round(Number(data[key])*100);
        state.payroll=rows.map((r,i)=>i===payrollEdit?record:r);
      }
      await commit(state);
    });
  });
  document.addEventListener('change',event=>{
    if(event.target.matches('[data-hr-period]')){period=event.target.value;preview=null;refresh();}
    if(event.target.matches('[data-hr-csv]'))void run(async()=>{
      const file=event.target.files[0];if(!file)return;if(file.size>5_000_000)throw Error('Dosya 5 MB sınırını aşıyor.');
      const current=generation,selectedPeriod=period,text=await file.text();if(current!==generation||selectedPeriod!==period)return;
      const rows=parsePayrollCsv(text,period);if(!rows.length)throw Error('Dosyada bordro satırı yok.');
      const candidate={...getState(),payroll:[...(getState().payroll||[]),...rows]};validateHrState(candidate);
      const summary=summarizePayroll(rows,getState().personnel||[],period);
      preview={period,rows,total:summary.reduce((sum,r)=>sum+r.employerCostCents,0)};refresh();
    });
  });
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-hr-edit],[data-hr-import],[data-hr-cancel]');if(!button)return;
    void run(async()=>{
      if(button.hasAttribute('data-hr-import')){if(!preview||preview.period!==period)throw Error('Ön izlemeyi yenileyin.');await commit({...getState(),payroll:[...(getState().payroll||[]),...preview.rows]});return;}
      personEdit=attendanceEdit=payrollEdit=null;
      if(button.dataset.hrEdit==='person')personEdit=getState().personnel[Number(button.dataset.index)].id;
      if(button.dataset.hrEdit==='attendance')attendanceEdit=Number(button.dataset.index);
      if(button.dataset.hrEdit==='payroll')payrollEdit=Number(button.dataset.index);
      refresh();
    });
  });
}

export function hrExport(state){
  const people=new Map((state.personnel||[]).map(p=>[p.id,p.name]));
  return {filename:'personel-bordro-'+period+'.csv',headers:['Personel kodu','Ad soyad','Dönem','Brüt (TL)','Net (TL)','İşveren primi (TL)','Diğer işveren maliyeti (TL)','Proje'],rows:(state.payroll||[]).filter(r=>r.period===period).map(r=>[r.personId,people.get(r.personId)||r.personId,r.period,r.grossCents/100,r.netCents/100,r.employerPremiumCents/100,r.otherEmployerCostCents/100,r.projectId||'Dağıtılmamış'])};
}

export function hrWorkbookSheets(state){
  const wages=hrExport(state),people=state.personnel||[];
  return [
    {name:'Bordro',headers:wages.headers,rows:wages.rows},
    {name:'Personel',headers:['Kod','Ad soyad','İşe giriş','İşten çıkış','Proje'],rows:people.map(p=>[p.id,p.name,p.startDate,p.endDate||'',p.projectId||''])},
    {name:'Puantaj',headers:['Personel','Tarih','Durum','Dakika'],rows:(state.attendance||[]).filter(r=>r.date.startsWith(period+'-')).map(r=>[r.personId,r.date,r.status,r.minutes])},
    {name:'Proje iscilik',headers:['Proje','Personel sayısı','Brüt (TL)','Net (TL)','İşveren maliyeti (TL)'],rows:summarizePayroll((state.payroll||[]).filter(r=>r.period===period),people,period).map(r=>[r.projectId,r.employees,r.grossCents/100,r.netCents/100,r.employerCostCents/100])}
  ];
}
