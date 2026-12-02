import {randomBytes,createHash,scrypt,timingSafeEqual} from "node:crypto";
import {promisify} from "node:util";
const derive=promisify(scrypt);
const digest=token=>createHash("sha256").update(token).digest("hex");
export function createAuthStore(pool){
 return {
  async login(username,password){
   if(typeof username!=="string"||username.length>128||typeof password!=="string"||password.length>1024||!password)return null;
   const {rows:[user]}=await pool.query("SELECT id,password_hash,password_salt,disabled FROM erp_private.users WHERE username=$1",[username]);
   const expected=user&&/^[a-f0-9]{128}$/i.test(user.password_hash)?Buffer.from(user.password_hash,"hex"):Buffer.alloc(64);
   const actual=await derive(password,user?.password_salt||"dummy-auth-salt",64);
   if(!timingSafeEqual(expected,actual)||!user||user.disabled||!/^[a-f0-9]{128}$/i.test(user.password_hash))return null;
   const token=randomBytes(32).toString("hex");
   await pool.query("INSERT INTO erp_private.sessions(token_hash,user_id,expires_at) VALUES ($1,$2,now()+interval '8 hours')",[digest(token),user.id]);
   return {token,expiresIn:28800};
  },
  async logout(token){
   if(typeof token!=="string"||!/^[a-f0-9]{64}$/.test(token))return;
   await pool.query("UPDATE erp_private.sessions SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL",[digest(token)]);
  }
 };
}
