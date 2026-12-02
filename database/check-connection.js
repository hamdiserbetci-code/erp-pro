import {Pool} from "pg";
async function check(env,role,table){
 const connectionString=process.env[env];
 if(!connectionString)throw new Error(env+" missing");
 const pool=new Pool({connectionString,max:1,connectionTimeoutMillis:5000});
 try{
  const {rows:[r]}=await pool.query("SELECT current_user AS name, rolsuper, rolbypassrls, pg_has_role(current_user,$1,'USAGE') AS member FROM pg_roles WHERE rolname=current_user",[role]);
  if(!r||r.rolsuper||r.rolbypassrls||!r.member)throw new Error(env+" unsafe runtime role");
  const {rows:[t]}=await pool.query("SELECT pg_has_role(current_user,c.relowner,'USAGE') AS owner, c.relrowsecurity AS rls FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='erp_private' AND c.relname=$1",[table]);
  if(!t||t.owner||!t.rls)throw new Error(env+" unsafe table ownership or RLS");
  console.log(env+": role and RLS checks passed");
 }finally{await pool.end();}
}
try{
 await check("DATABASE_URL","erp_snapshot_runtime","snapshots");
 await check("IDENTITY_DATABASE_URL","erp_identity_reader","sessions");
}catch(error){console.error("Readiness failed:",error.code||error.message);process.exitCode=1;}
