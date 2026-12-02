import {randomUUID} from 'node:crypto';
// Opt-in adapter; workspace membership is resolved before this boundary.
export async function createPostgresStore({connectionString=process.env.DATABASE_URL}={}) {
  if(!connectionString) throw new Error("DATABASE_URL is required");
  const url=new URL(connectionString);
  if(!["postgres:","postgresql:"].includes(url.protocol)) throw new Error("Invalid PostgreSQL URL");
  const {Pool}=await import("pg");
  const pool=new Pool({connectionString,max:3,connectionTimeoutMillis:5000,idleTimeoutMillis:10000});
  pool.on("error",()=>console.error("PostgreSQL idle connection error"));
  const workspace=id=>{if(typeof id!=="string"||!id.trim()||id.length>128) throw new Error("Invalid workspace");return id;};
  async function scoped(id,fn){
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      await client.query("SELECT set_config('erp.workspace_id',$1,true)",[workspace(id)]);
      const result=await fn(client);
      await client.query("COMMIT");
      return result;
    }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
  }
  return {
    async health(){
      await pool.query("SELECT 1 FROM erp_private.snapshots LIMIT 1");
      return {ok:true,backend:"postgres"};
    },
    async read(id){
      const result=await scoped(id,client=>client.query("SELECT payload, revision::text, updated_at FROM erp_private.snapshots WHERE workspace_id=$1",[workspace(id)]));
      return result.rows[0]??null;
    },
    async write(id,payload,expectedRevision,actor={userId:'system',role:'system'}){
      workspace(id);
      if(!payload||typeof payload!=="object"||Array.isArray(payload)) throw new Error("Invalid snapshot");
      if(typeof expectedRevision!=="string"||!/^(0|[1-9][0-9]*)$/.test(expectedRevision)) throw new Error("Expected revision required");
      const values=[id,JSON.stringify(payload)];
      const result=await scoped(id,async client=>{
        const saved=expectedRevision==="0"
          ?await client.query("INSERT INTO erp_private.snapshots(workspace_id,payload) VALUES($1,$2::jsonb) ON CONFLICT DO NOTHING RETURNING revision::text",values)
          :await client.query("UPDATE erp_private.snapshots SET payload=$2::jsonb,revision=revision+1,updated_at=now() WHERE workspace_id=$1 AND revision=$3::bigint RETURNING revision::text",[...values,expectedRevision]);
        if(saved.rowCount)await client.query("INSERT INTO erp_private.audit_events(id,workspace_id,actor_id,actor_role,method,path,status) VALUES($1,$2,$3,$4,'PUT',$5,200)",[randomUUID(),id,String(actor.userId),String(actor.role),'/api/workspaces/'+id+'/state']);
        return saved;
      });
      if(!result.rowCount){const error=new Error("Snapshot revision conflict");error.code="REVISION_CONFLICT";throw error;}
      return result.rows[0];
    },
    async close(){await pool.end();}
  };
}
