import {createWorkspaceSwitch} from './workspace-switch.js';

export function createFirmSession({fetcher=globalThis.fetch,storage=globalThis.sessionStorage}={}){
  let enabled=false,previewOnly=false,initialized=false,token=null,workspaces=[],activeId=null,client=null,dirty=false;
  const key='erp-pro-workspace-';
  async function json(url,options){const response=await fetcher(url,{cache:'no-store',...options});const body=await response.json();if(!response.ok)throw Error(body.error||'Firma hizmeti kullanılamıyor.');return body;}
  function reset(){token=null;workspaces=[];activeId=null;client=null;dirty=false;for(const k of ['token','id','name'])storage.removeItem(key+k);}
  return {
    get previewOnly(){return previewOnly;},get enabled(){return enabled;},get workspaces(){return workspaces;},get activeId(){return activeId;},
    markDirty(){if(enabled)dirty=true;},
    async initialize(){if(initialized)return;const config=await json('/api/runtime');enabled=config.workspaceUi===true;previewOnly=config.previewOnly===true;initialized=true;},
    async login(username,password){
      const body=await json('/api/workspace-auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
      if(typeof body.token!=='string'||body.token.length<32||body.token.length>512)throw Error('Geçersiz oturum.');
      reset();token=body.token;storage.setItem(key+'token',token);storage.setItem(key+'name',username);
    },
    async me(){
      token=storage.getItem(key+'token');if(!token)return {authenticated:false};
      const response=await fetcher('/api/workspaces',{headers:{Authorization:'Bearer '+token},cache:'no-store'});
      if(response.status===401){reset();return {authenticated:false};}
      if(!response.ok)throw Error('Firma listesi alınamadı.');
      const body=await response.json();
      if(!Array.isArray(body.workspaces)||body.workspaces.some(w=>!w||!/^[a-zA-Z0-9_-]{1,128}$/.test(w.id)||!['admin','accountant','viewer'].includes(w.role)))throw Error('Geçersiz firma listesi.');
      workspaces=body.workspaces;if(!workspaces.length)throw Error('Yetkili firma bulunamadı.');
      const selected=workspaces.find(w=>w.id===storage.getItem(key+'id'))||workspaces[0];activeId=selected.id;
      client??=createWorkspaceSwitch({token,fetcher,isDirty:()=>dirty});
      return {authenticated:true,user:{display_name:storage.getItem(key+'name')||'Kullanıcı',role:selected.role,username:storage.getItem(key+'name')||''}};
    },
    async read(){if(!client||!activeId)throw Error('Önce firma seçin.');return (await client.select(activeId)).state;},
    async save(state){if(!client||!activeId)throw Error('Firma oturumu yok.');dirty=true;await client.save(activeId,state);dirty=false;return true;},
    async select(id){
      const item=workspaces.find(w=>w.id===id);if(!item)throw Error('Firma yetkisi yok.');
      if(dirty)throw Error('Kaydedilmemiş değişiklikler var. Önce kaydedin veya yedeğini alıp sayfayı yenileyin.');
      const selected=await client.select(id);activeId=id;storage.setItem(key+'id',id);return {state:selected.state,role:item.role};
    },
    async logout(){try {if(token)await json('/api/workspace-auth/logout',{method:'POST',headers:{Authorization:'Bearer '+token}});}finally{reset();}}
  };
}
