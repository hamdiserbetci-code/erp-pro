// Opt-in adapter; not yet wired into the live ERP request handlers.
export async function createPostgresStore({connectionString=process.env.DATABASE_URL}={}) {
  if(!connectionString) throw new Error("DATABASE_URL is required");
  const url=new URL(connectionString);
  if(!["postgres:","postgresql:"].includes(url.protocol)) throw new Error("Invalid PostgreSQL URL");
  const {Pool}=await import("pg");
  const pool=new Pool({connectionString,max:3,connectionTimeoutMillis:5000,idleTimeoutMillis:10000});
  pool.on("error",()=>console.error("PostgreSQL idle connection error"));
  const workspace=id=>{if(typeof id!=="string"||!id.trim()||id.length>128) throw new Error("Invalid workspace");return id;};
  return {
    async health(){
      await pool.query("SELECT 1 FROM erp_private.snapshots LIMIT 1");
      return {ok:true,backend:"postgres"};
    },
    async read(id){
      const result=await pool.query("SELECT payload, revision::text, updated_at FROM erp_private.snapshots WHERE workspace_id=$1",[workspace(id)]);
      return result.rows[0]??null;
    },
    async write(id,payload,expectedRevision){
      workspace(id);
      if(!payload||typeof payload!=="object"||Array.isArray(payload)) throw new Error("Invalid snapshot");
      if(typeof expectedRevision!=="string"||!/^(0|[1-9][0-9]*)$/.test(expectedRevision)) throw new Error("Expected revision required");
      const values=[id,JSON.stringify(payload)];
      const result=expectedRevision==="0"
        ?await pool.query("INSERT INTO erp_private.snapshots(workspace_id,payload) VALUES($1,$2::jsonb) ON CONFLICT DO NOTHING RETURNING revision::text",values)
        :await pool.query("UPDATE erp_private.snapshots SET payload=$2::jsonb,revision=revision+1,updated_at=now() WHERE workspace_id=$1 AND revision=$3::bigint RETURNING revision::text",[...values,expectedRevision]);
      if(!result.rowCount){const error=new Error("Snapshot revision conflict");error.code="REVISION_CONFLICT";throw error;}
      return result.rows[0];
    },
    async close(){await pool.end();}
  };
}
