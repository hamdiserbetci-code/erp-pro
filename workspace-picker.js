export async function mountWorkspacePicker(root,{token,onSelect,activeId=null,signal}={}){
 if(!root||typeof onSelect!=="function"||!token)throw new Error("Workspace picker configuration required");
 const el=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
 root.replaceChildren(el("p","Yetkili firmalar yükleniyor…"));
 try{
  const response=await fetch("/api/workspaces",{headers:{Authorization:"Bearer "+token},cache:"no-store",signal});
  if(!response.ok)throw new Error("Firma listesi alınamadı.");
  const {workspaces}=await response.json();
  if(!Array.isArray(workspaces))throw new Error("Firma listesi geçersiz.");
  const section=el("section");section.className="workspace-picker";
  section.append(el("h2","Çalışma alanınızı seçin"));
  const status=el("p");status.setAttribute("role","status");
  const roles={admin:"Yönetici",accountant:"Muhasebe",viewer:"Görüntüleme"};
  const buttons=[];
  for(const item of workspaces){
   if(!item||typeof item.id!=="string"||!Object.hasOwn(roles,item.role))continue;
   const button=el("button");button.type="button";button.className="workspace-choice";
   button.append(el("strong",item.name||item.id),el("span",roles[item.role]+(item.id===activeId?" · Aktif firma":"")));
   button.setAttribute("aria-pressed",String(item.id===activeId));
   button.addEventListener("click",async()=>{
    buttons.forEach(b=>b.disabled=true);status.textContent="Firma açılıyor…";
    try{await onSelect(item.id);status.textContent="Firma seçildi.";buttons.forEach(b=>b.setAttribute("aria-pressed",String(b===button)));}
    catch{status.textContent="Firma açılamadı. Mevcut çalışma alanı korunmalıdır.";}
    finally{buttons.forEach(b=>b.disabled=false);}
   });
   buttons.push(button);section.append(button);
  }
  if(!buttons.length)section.append(el("p","Yetkili çalışma alanı bulunamadı."));
  section.append(status);root.replaceChildren(section);
 }catch(error){if(!signal?.aborted)root.replaceChildren(el("p","Firma listesi yüklenemedi."));}
}
