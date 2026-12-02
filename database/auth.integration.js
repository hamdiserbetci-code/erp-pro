import assert from "node:assert/strict";
import {scryptSync,randomBytes,createHash} from "node:crypto";
import {Pool} from "pg";
import {createAuthStore} from "./auth-store.js";
const admin=new Pool({connectionString:process.env.TEST_ADMIN_URL});
const runtime=new Pool({connectionString:process.env.AUTH_DATABASE_URL});
try{
 const salt=randomBytes(16).toString("hex");
 const hash=scryptSync("ci-test-password",salt,64).toString("hex");
 await admin.query("INSERT INTO erp_private.users(username,display_name,password_hash,password_salt) VALUES ($1,$2,$3,$4)",["auth-ci","CI",hash,salt]);
 const auth=createAuthStore(runtime);
 assert.equal(await auth.login("auth-ci","wrong"),null);
 assert.equal(await auth.login("missing","wrong"),null);
 const session=await auth.login("auth-ci","ci-test-password");
 assert.match(session.token,/^[a-f0-9]{64}$/);
 const digest=createHash("sha256").update(session.token).digest("hex");
 const {rows:[row]}=await admin.query("SELECT token_hash,revoked_at FROM erp_private.sessions WHERE token_hash=$1",[digest]);
 assert.equal(row.token_hash,digest);
 assert.equal(row.revoked_at,null);
 await auth.logout(session.token);
 assert.ok((await admin.query("SELECT revoked_at FROM erp_private.sessions WHERE token_hash=$1",[digest])).rows[0].revoked_at);
 await admin.query("UPDATE erp_private.users SET disabled=true WHERE username='auth-ci'");
 assert.equal(await auth.login("auth-ci","ci-test-password"),null);
 await assert.rejects(runtime.query("SELECT * FROM erp_private.snapshots"),{code:"42501"});
 console.log("Auth integration passed");
}finally{await Promise.all([admin.end(),runtime.end()]);}
