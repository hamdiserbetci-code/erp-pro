import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {Pool} from "pg";
import {createMembershipResolver} from "./identity-store.js";
const admin=new Pool({connectionString:process.env.TEST_ADMIN_URL});
const reader=new Pool({connectionString:process.env.IDENTITY_DATABASE_URL});
const token="ci-test-token-".repeat(4);
const digest=createHash("sha256").update(token).digest("hex");
try{
 await admin.query("INSERT INTO erp_private.workspaces(id,name) VALUES ('identity-etm','ETM'),('identity-binyapi','BINYAPI')");
 const {rows:[u]}=await admin.query("INSERT INTO erp_private.users(username,display_name,password_hash,password_salt) VALUES ('ci-user','CI User','test-only','test-only') RETURNING id");
 await admin.query("INSERT INTO erp_private.memberships(user_id,workspace_id,role) VALUES ($1,'identity-etm','accountant')",[u.id]);
 await admin.query("INSERT INTO erp_private.sessions(token_hash,user_id,expires_at) VALUES ($1,$2,now()+interval '1 hour')",[digest,u.id]);
 const resolve=createMembershipResolver(reader);
 assert.equal((await resolve(token,"identity-etm")).role,"accountant");
 assert.equal(await resolve(token,"identity-binyapi"),null);
 assert.equal(await resolve("invalid-token".repeat(4),"identity-etm"),null);
 await admin.query("UPDATE erp_private.users SET disabled=true WHERE id=$1",[u.id]);
 assert.equal(await resolve(token,"identity-etm"),null);
 await admin.query("UPDATE erp_private.users SET disabled=false WHERE id=$1",[u.id]);
 await admin.query("UPDATE erp_private.sessions SET revoked_at=now() WHERE token_hash=$1",[digest]);
 assert.equal(await resolve(token,"identity-etm"),null);
 await admin.query("UPDATE erp_private.sessions SET revoked_at=NULL,created_at=now()-interval '2 hours',expires_at=now()-interval '1 hour' WHERE token_hash=$1",[digest]);
 assert.equal(await resolve(token,"identity-etm"),null);
 await assert.rejects(reader.query("SELECT password_hash FROM erp_private.users"),{code:"42501"});
 console.log("Identity integration passed");
}finally{await Promise.all([admin.end(),reader.end()]);}
