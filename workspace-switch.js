export function createWorkspaceSwitch({token,initial=null,isDirty=()=>false,fetcher=globalThis.fetch}){
 let active=initial,busy=false;
 return {
  current:()=>active,
  async save(id,state){
   if(busy)throw new Error("Workspace operation in progress");
   if(!active||active.id!==id)throw new Error("Workspace mismatch");
   if(!state||typeof state!=="object"||Array.isArray(state))throw new Error("Invalid state");
   const body=JSON.stringify({state,revision:active.revision});
   busy=true;
   try{
    const response=await fetcher("/api/workspaces/"+encodeURIComponent(id)+"/state",{method:"PUT",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body,cache:"no-store"});
    if(response.status===409)throw new Error("Revision conflict");
    if(!response.ok)throw new Error("Workspace save failed");
    const result=await response.json();
    if(result.ok!==true||typeof result.revision!=="string"||!/^[1-9][0-9]*$/.test(result.revision))throw new Error("Invalid save response");
    active={id,state:JSON.parse(body).state,revision:result.revision};
    return active;
   }finally{busy=false;}
  },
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
