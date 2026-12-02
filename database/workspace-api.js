import {visibleSnapshot,validateHrState} from "./hr-state.js";
// Service boundary. resolveMembership must authenticate the session server-side
// and query membership for the requested workspace; never trust client roles.
export function createWorkspaceApi({store,resolveMembership}){
  if(!store||typeof resolveMembership!=="function") throw new Error("Missing authorization dependencies");
  return async function execute({sessionToken,workspaceId,method,payload,revision}){
    if(typeof sessionToken!=="string"||!sessionToken) return {status:401,body:{error:"Authentication required"}};
    if(typeof workspaceId!=="string"||!/^[a-zA-Z0-9_-]{1,128}$/.test(workspaceId)) return {status:400,body:{error:"Invalid workspace"}};
    const member=await resolveMembership(sessionToken,workspaceId);
    if(!member||member.workspaceId!==workspaceId||!["admin","accountant","viewer"].includes(member.role)) return {status:403,body:{error:"Workspace access denied"}};
    if(method==="GET"){
      const snapshot=await store.read(workspaceId);
      return snapshot?{status:200,body:{state:visibleSnapshot(snapshot.payload,member.role),revision:snapshot.revision}}:{status:404,body:{error:"Workspace snapshot missing"}};
    }
    if(method!=="PUT") return {status:405,body:{error:"Method not allowed"}};
    if(member.role==="viewer") return {status:403,body:{error:"Read-only membership"}};
    if(typeof revision!=="string"||!/^[1-9][0-9]*$/.test(revision)||!payload||typeof payload!=="object"||Array.isArray(payload)) return {status:400,body:{error:"Snapshot and existing revision required"}};
    try { validateHrState(payload); } catch { return {status:400,body:{error:"Invalid HR data"}}; }
    try{
      const saved=await store.write(workspaceId,payload,revision,{userId:member.userId,role:member.role});
      return {status:200,body:{ok:true,revision:saved.revision}};
    }catch(error){
      if(error.code==="REVISION_CONFLICT") return {status:409,body:{error:"Revision conflict; reload before saving"}};
      throw error;
    }
  };
}
