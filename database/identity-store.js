import {createHash} from "node:crypto";
export function createMembershipResolver(pool){
  if(!pool||typeof pool.query!=="function") throw new Error("Identity database required");
  return async function resolveMembership(token,workspaceId){
    if(typeof token!=="string"||token.length<32||token.length>512||typeof workspaceId!=="string"||!/^[a-zA-Z0-9_-]{1,128}$/.test(workspaceId)) return null;
    const digest=createHash("sha256").update(token).digest("hex");
    const result=await pool.query(
      "SELECT u.id::text AS user_id,m.workspace_id,m.role FROM erp_private.sessions s JOIN erp_private.users u ON u.id=s.user_id JOIN erp_private.memberships m ON m.user_id=u.id WHERE s.token_hash=$1 AND m.workspace_id=$2 AND s.revoked_at IS NULL AND s.expires_at>now() AND NOT u.disabled",
      [digest,workspaceId]
    );
    const row=result.rows[0];
    return row?{userId:row.user_id,workspaceId:row.workspace_id,role:row.role}:null;
  };
}

export function createWorkspaceLister(pool){
 return async function listWorkspaces(token){
  if(typeof token!=="string"||token.length<32||token.length>512)return null;
  const digest=createHash("sha256").update(token).digest("hex");
  const {rows}=await pool.query("SELECT m.workspace_id AS id,m.role FROM erp_private.sessions s JOIN erp_private.users u ON u.id=s.user_id LEFT JOIN erp_private.memberships m ON m.user_id=u.id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND NOT u.disabled ORDER BY m.workspace_id",[digest]);
  return rows.length?rows.filter(r=>r.id!==null):null;
 };
}
