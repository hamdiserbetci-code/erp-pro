export function createWorkspaceSwitch({token,initial=null,isDirty=()=>false,fetcher=globalThis.fetch}){
 let active=initial,busy=false;
 return {
  current:()=>active,
  async select(id){
   if(busy)throw new Error("Workspace operation in progress");
   if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id))throw new Error("Invalid workspace");
   if(active?.id===id)return active;
   if(isDirty())throw new Error("Unsaved changes");
   busy=true;
   try{
    const response=await fetcher("/api/workspaces/"+encodeURIComponent(id)+"/state",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
    if(!response.ok)throw new Error("Workspace unavailable");
    const {state,revision}=await response.json();
    if(!state||typeof state!=="object"||Array.isArray(state)||typeof revision!=="string"||!/^[1-9][0-9]*$/.test(revision))throw new Error("Invalid workspace snapshot");
    if(isDirty())throw new Error("Unsaved changes");
    active={id,state,revision};
    return active;
   }finally{busy=false;}
  }
 };
}
