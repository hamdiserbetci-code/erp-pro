import {visibleSnapshot,validateHrState} from "./database/hr-state.js";
import { createServer } from "node:http";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { readFile, writeFile, mkdir, appendFile, rename } from "node:fs/promises";
import { extname, join, resolve } from "node:path";

const rootDir = process.cwd();
const defaultDataDir = process.env.VERCEL ? "/tmp/atlas-insaat-erp-data" : join(rootDir, "data");
const dataDir = process.env.DATA_DIR ? resolve(process.env.DATA_DIR) : defaultDataDir;
const stateFile = join(dataDir, "state.json");
const usersFile = join(dataDir, "users.json");
const sessionsFile = join(dataDir, "sessions.json");
const dbFile = join(dataDir, "erp.db");
const port = Number(process.env.PORT || 3000);
let db = null;
if (!process.env.VERCEL) {
  const { DatabaseSync } = await import("node:sqlite");
  await mkdir(dataDir, { recursive: true });
  db = new DatabaseSync(dbFile);
}
const sessionCookieName = "atlas_session";
const SCHEMA_VERSION = 3;

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

const mime = (file) => contentTypes[extname(file).toLowerCase()] || "text/plain; charset=utf-8";

if (process.env.VERCEL) {
  await ensureJsonStore();
} else {
  await ensureDataStore();
}

const auditFile = join(dataDir, "audit.jsonl");
const auditPaths = new Set(["/api/state","/api/bootstrap","/api/reset","/api/users","/api/users/password","/api/me/password","/api/backup"]);
async function attachAudit(req,res,url,jsonBackend) {
  const path=url.pathname;
  if(!auditPaths.has(path) || (req.method==="GET" && path!=="/api/backup")) return;
  const session=jsonBackend?await getJsonSession(req):getSession(req);
  if(!session) return;
  const actor={id:session.user.id,role:session.user.role};
  res.once("finish",()=>{
    const event={id:randomBytes(12).toString("hex"),at:new Date().toISOString(),actor,method:req.method,path,status:res.statusCode};
    appendFile(auditFile,JSON.stringify(event)+"\n",{encoding:"utf8",mode:0o600}).catch(()=>console.error("Audit log write failed"));
  });
}
async function readAuditEvents() {
  try {
    const raw=await readFile(auditFile,"utf8");
    return raw.trim().split("\n").filter(Boolean).slice(-200).reverse().map(line=>{try{return JSON.parse(line)}catch{return null}}).filter(Boolean);
  } catch(error) {if(error.code==="ENOENT") return [];throw error;}
}

// Experimental workspace API: disabled unless explicitly enabled.
let workspaceHandlerPromise;
async function getWorkspaceHandler(){
  if(!workspaceHandlerPromise){
    workspaceHandlerPromise=(async()=>{
      if(!process.env.DATABASE_URL || !process.env.IDENTITY_DATABASE_URL) throw new Error("Workspace database configuration missing");
      const [{createPostgresStore},{createMembershipResolver,createWorkspaceLister},{createWorkspaceApi},{createWorkspaceHttpHandler},{Pool}]=await Promise.all([
        import("./database/postgres-store.js"),import("./database/identity-store.js"),
        import("./database/workspace-api.js"),import("./database/workspace-http.js"),import("pg")
      ]);
      const store=await createPostgresStore();
      const identityPool=new Pool({connectionString:process.env.IDENTITY_DATABASE_URL,max:2,connectionTimeoutMillis:5000,idleTimeoutMillis:10000});
      identityPool.on("error",()=>console.error("Identity database connection error"));
      const stateHandler=createWorkspaceHttpHandler(createWorkspaceApi({store,resolveMembership:createMembershipResolver(identityPool)}));
      const list=createWorkspaceLister(identityPool);
      return async(req,res)=>{
        if(new URL(req.url,"http://localhost").pathname!=="/api/workspaces") return stateHandler(req,res);
        res.setHeader("Cache-Control","no-store");
        if(req.method!=="GET"){sendJson(res,405,{error:"Method not allowed"});return true;}
        const token=/^Bearer ([^\s]+)$/.exec(req.headers.authorization||"")?.[1];
        const workspaces=token?await list(token):null;
        sendJson(res,workspaces===null?401:200,workspaces===null?{error:"Authentication required"}:{workspaces});
        return true;
      };
    })().catch(error=>{workspaceHandlerPromise=undefined;throw error;});
  }
  return workspaceHandlerPromise;
}
let authHandlerPromise;
async function getAuthHandler(){
 if(!authHandlerPromise)authHandlerPromise=(async()=>{
  if(!process.env.AUTH_DATABASE_URL)throw new Error("Auth database missing");
  const [{Pool},{createAuthStore},{createAuthHttpHandler}]=await Promise.all([import("pg"),import("./database/auth-store.js"),import("./database/auth-http.js")]);
  const pool=new Pool({connectionString:process.env.AUTH_DATABASE_URL,max:2,connectionTimeoutMillis:5000});
  pool.on("error",()=>console.error("Auth database connection error"));
  return createAuthHttpHandler(createAuthStore(pool),{allowLogin:async()=>{
   const {rows:[row]}=await pool.query("INSERT INTO erp_private.login_limits(bucket,window_start,attempts) VALUES ('global',now(),1) ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN login_limits.window_start<now()-interval '1 minute' THEN 1 ELSE least(login_limits.attempts+1,61) END,window_start=CASE WHEN login_limits.window_start<now()-interval '1 minute' THEN now() ELSE login_limits.window_start END RETURNING attempts");
   return row.attempts<=60;
  }});
 })().catch(error=>{authHandlerPromise=undefined;throw error;});
 return authHandlerPromise;
}
let mutationQueue = Promise.resolve();
const loginAttempts = new Map();
async function handleRequest(req, res) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return dispatchRequest(req, res);
  const pending = mutationQueue.then(() => dispatchRequest(req, res));
  mutationQueue = pending.catch(() => {});
  return pending;
}
function snapshotTag(state) {
  return '"' + createHash("sha256").update(JSON.stringify(state)).digest("hex") + '"';
}
async function dispatchRequest(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("X-Frame-Options", "DENY");
  if ((req.url || "").startsWith("/api/")) res.setHeader("Cache-Control", "no-store");
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.headers.origin) {
    let origin;
    try { origin = new URL(req.headers.origin); } catch { return sendJson(res, 403, {error:"Invalid origin"}); }
    if (origin.host !== req.headers.host) return sendJson(res, 403, {error:"Cross-origin request denied"});
  }
  const statePath = new URL(req.url || "/", "http://localhost").pathname;
  if(statePath==="/api/login" && req.method==="POST"){
    const address=req.socket?.remoteAddress||"unknown",now=Date.now();
    let bucket=loginAttempts.get(address);
    if(!bucket||now-bucket.started>=60_000){bucket={started:now,count:0};loginAttempts.set(address,bucket);}
    if(loginAttempts.size>1000)loginAttempts.delete(loginAttempts.keys().next().value);
    if(++bucket.count>60){res.setHeader("Retry-After","60");return sendJson(res,429,{error:"Too many login attempts"});}
  }
  if(statePath==="/api/runtime" && req.method==="GET")return sendJson(res,200,{workspaceUi:process.env.ERP_WORKSPACE_UI==="1" && process.env.ERP_WORKSPACE_API==="1",previewOnly:process.env.ERP_PREVIEW_ONLY==="1"});
  res.erpStateResponse = statePath === "/api/state";
  if (["/api/state", "/api/bootstrap", "/api/reset"].includes(statePath)) {
    try {
      const session = process.env.VERCEL ? await getJsonSession(req) : getSession(req);
      if (!session) return sendJson(res, 401, {error:"Authentication required"});
      if (req.method !== "GET") {
        if (!["admin", "accountant"].includes(session.user.role)) return sendJson(res, 403, {error:"Read-only access"});
        const current = process.env.VERCEL ? await readJsonFile(stateFile, {}) : await readState();
        if (!req.headers["if-match"]) return sendJson(res, 428, {error:"Existing snapshot revision required"});
        if (req.headers["if-match"] !== snapshotTag(current)) return sendJson(res, 412, {error:"Snapshot changed; reload before saving"});
      }
    } catch { return sendJson(res, 503, {error:"State unavailable"}); }
  }
  if((req.url||"").startsWith("/api/workspace-auth/")){
    if(process.env.ERP_WORKSPACE_API!=="1")return sendJson(res,404,{error:"Workspace API disabled"});
    try{if(await (await getAuthHandler())(req,res))return;return sendJson(res,404,{error:"Unknown auth endpoint"});}
    catch{if(!res.headersSent)return sendJson(res,503,{error:"Authentication unavailable"});res.end();return;}
  }
  if(/^\/api\/workspaces(?:\/|\?|$)/.test(req.url||"")){
    if(process.env.ERP_WORKSPACE_API!=="1") return sendJson(res,404,{error:"Workspace API disabled"});
    try{
      const handler=await getWorkspaceHandler();
      if(await handler(req,res)) return;
      return sendJson(res,404,{error:"Unknown workspace endpoint"});
    }catch{
      if(!res.headersSent) return sendJson(res,503,{error:"Workspace service unavailable"});
      res.end();return;
    }
  }
  if (process.env.VERCEL) {
    return handleJsonRequest(req, res);
  }

  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    await attachAudit(req,res,url,false);
    if(url.pathname==="/api/audit" && req.method==="GET"){
      if(!(requireRole(req, ["admin"])).ok) return sendJson(res,403,{ok:false,error:"Yönetici yetkisi gerekli."});
      res.setHeader("Cache-Control","no-store");
      return sendJson(res,200,{ok:true,events:await readAuditEvents(),durable:!process.env.VERCEL});
    }


    if (url.pathname === "/api/health") {
      return sendJson(res, 200, { ok: true, service: "atlas-insaat-erp" });
    }

    if (url.pathname === "/api/login" && req.method === "POST") {
      const body = await readJson(req);
      if(!body||typeof body!=="object")return sendJson(res,401,{error:"Invalid credentials"});
      const auth = authenticate(body.username, body.password);
      if (!auth.ok) {
        return sendJson(res, 401, { ok: false, error: "Geçersiz kullanıcı adı veya parola." });
      }

      const sessionId = randomBytes(24).toString("hex");
      db.prepare(
        "INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
      ).run(sessionId, auth.user.id, nowISO(), addDaysISO(nowISO(), 30));

      setCookie(res, sessionCookieName, sessionId);
      return sendJson(res, 200, { ok: true, user: publicUser(auth.user) });
    }

    if (url.pathname === "/api/logout" && req.method === "POST") {
      const session = getSession(req);
      if (session) {
        db.prepare("DELETE FROM sessions WHERE id = ?").run(session.id);
      }
      clearCookie(res, sessionCookieName);
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname === "/api/me" && req.method === "GET") {
      const session = getSession(req);
      if (!session) return sendJson(res, 200, { authenticated: false });
      return sendJson(res, 200, { authenticated: true, user: publicUser(session.user) });
    }

    if (url.pathname === "/api/me/password" && req.method === "PUT") {
      const session = getSession(req);
      if (!session) return sendJson(res, 401, { ok: false, error: "Oturum açmanız gerekiyor." });
      const body = await readJson(req);
      const currentPassword = String(body.currentPassword || "");
      const nextPassword = String(body.nextPassword || "");
      if (!currentPassword || !nextPassword) {
        return sendJson(res, 400, { ok: false, error: "Mevcut ve yeni parola gerekli." });
      }

      const user = db.prepare("SELECT * FROM users WHERE id = ?").get(session.user.id);
      if (!user || !verifyPassword(currentPassword, user)) {
        return sendJson(res, 401, { ok: false, error: "Mevcut parola hatalı." });
      }

      updatePassword(user.id, nextPassword);
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname === "/api/users" && req.method === "GET") {
      const session = requireRole(req, ["admin"]);
      if (!session.ok) return sendJson(res, 403, { ok: false, error: session.error });
      const users = db.prepare(
        "SELECT id, username, display_name, role, created_at FROM users ORDER BY id DESC",
      ).all();
      return sendJson(res, 200, { ok: true, users });
    }

    if (url.pathname === "/api/users" && req.method === "POST") {
      const session = requireRole(req, ["admin"]);
      if (!session.ok) return sendJson(res, 403, { ok: false, error: session.error });
      const body = await readJson(req);
      const username = String(body.username || "").trim();
      const displayName = String(body.displayName || "").trim();
      const role = normalizeRole(body.role);
      const password = String(body.password || "");
      if (!username || !displayName || !password) {
        return sendJson(res, 400, { ok: false, error: "Kullanıcı adı, ad ve parola gerekli." });
      }

      if (db.prepare("SELECT 1 FROM users WHERE username = ?").get(username)) {
        return sendJson(res, 409, { ok: false, error: "Bu kullanıcı adı zaten kullanılıyor." });
      }

      const userId = createUser({ username, displayName, role, password });
      return sendJson(res, 200, {
        ok: true,
        user: db.prepare("SELECT id, username, display_name, role, created_at FROM users WHERE id = ?").get(userId),
      });
    }

    if (url.pathname === "/api/users" && req.method === "PATCH") {
      const session = requireRole(req, ["admin"]);
      if (!session.ok) return sendJson(res, 403, { ok: false, error: session.error });
      const body = await readJson(req);
      const userId = Number(body.id);
      if (!Number.isFinite(userId)) {
        return sendJson(res, 400, { ok: false, error: "Geçerli kullanıcı id gerekli." });
      }

      const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
      if (!user) return sendJson(res, 404, { ok: false, error: "Kullanıcı bulunamadı." });

      const username = body.username ? String(body.username).trim() : user.username;
      const displayName = body.displayName ? String(body.displayName).trim() : user.display_name;
      const role = body.role ? normalizeRole(body.role) : user.role;
      if (!username || !displayName) {
        return sendJson(res, 400, { ok: false, error: "Kullanıcı adı ve ad gerekli." });
      }

      if (
        username !== user.username &&
        db.prepare("SELECT 1 FROM users WHERE username = ?").get(username)
      ) {
        return sendJson(res, 409, { ok: false, error: "Bu kullanıcı adı zaten kullanılıyor." });
      }

      db.prepare(
        "UPDATE users SET username = ?, display_name = ?, role = ? WHERE id = ?",
      ).run(username, displayName, role, userId);

      return sendJson(res, 200, {
        ok: true,
        user: db.prepare("SELECT id, username, display_name, role, created_at FROM users WHERE id = ?").get(userId),
      });
    }

    if (url.pathname === "/api/users/password" && req.method === "PUT") {
      const session = requireRole(req, ["admin"]);
      if (!session.ok) return sendJson(res, 403, { ok: false, error: session.error });
      const body = await readJson(req);
      const userId = Number(body.id);
      const nextPassword = String(body.password || "");
      if (!Number.isFinite(userId) || !nextPassword) {
        return sendJson(res, 400, { ok: false, error: "Kullanıcı ve yeni parola gerekli." });
      }
      const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
      if (!user) return sendJson(res, 404, { ok: false, error: "Kullanıcı bulunamadı." });
      updatePassword(userId, nextPassword);
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname === "/api/users" && req.method === "DELETE") {
      const session = requireRole(req, ["admin"]);
      if (!session.ok) return sendJson(res, 403, { ok: false, error: session.error });
      const body = await readJson(req);
      const userId = Number(body.id);
      if (!Number.isFinite(userId)) {
        return sendJson(res, 400, { ok: false, error: "Geçerli kullanıcı id gerekli." });
      }
      const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
      if (!user) return sendJson(res, 404, { ok: false, error: "Kullanıcı bulunamadı." });
      if (user.username === "admin") {
        return sendJson(res, 400, { ok: false, error: "Varsayılan admin kullanıcı silinemez." });
      }
      db.prepare("DELETE FROM users WHERE id = ?").run(userId);
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname === "/api/bootstrap" && req.method === "POST") {
      const session = getSession(req);
      if (!session) return sendJson(res, 401, { ok: false, error: "Oturum açmanız gerekiyor." });
      const body = await readJson(req);
      const payload = typeof body === "object" && body ? body.state ?? body : {};
      await writeState(payload);
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname === "/api/state" && req.method === "GET") {
      if (!requireSession(req)) return sendJson(res, 401, { ok: false, error: "Unauthorized" });
      return sendJson(res, 200, visibleSnapshot(await readState(), getSession(req).user.role));
    }

    if (url.pathname === "/api/state" && req.method === "PUT") {
      if (!requireSession(req)) return sendJson(res, 401, { ok: false, error: "Unauthorized" });
      const payload = await readJson(req);
      await writeState(payload);
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname === "/api/state" && req.method === "POST") {
      if (!requireSession(req)) return sendJson(res, 401, { ok: false, error: "Unauthorized" });
      const payload = await readJson(req);
      const state = await readState();
      const next = { ...state, ...payload };
      await writeState(next);
      return sendJson(res, 200, next);
    }

    if (url.pathname === "/api/backup" && req.method === "GET") {
      if (!(requireRole(req, ["admin"])).ok) return sendJson(res, 403, { ok: false, error: "Yönetici yetkisi gerekli." });
      const snapshot = await readState();
      const stamp = new Date().toISOString();
      res.writeHead(200, {"content-type":"application/json; charset=utf-8","cache-control":"no-store","content-disposition":'attachment; filename="erp-backup-'+stamp.slice(0,10)+'.json"'});
      return res.end(JSON.stringify({format:"atlas-erp-state-backup",version:1,createdAt:stamp,state:snapshot},null,2));
    }

    if (url.pathname === "/api/reset" && req.method === "POST") {
      if (!requireRole(req, ["admin"]).ok) return sendJson(res, 403, { ok: false, error: "Bu işlem için yönetici yetkisi gerekli." });
      await writeState({});
      return sendJson(res, 200, { ok: true });
    }

    const filePath = resolveStatic(url.pathname);
    if (filePath) {
      const data = await readFile(filePath);
      res.writeHead(200, { "content-type": mime(filePath) });
      res.end(data);
      return;
    }

    const indexPath = join(rootDir, "index.html");
    const indexData = await readFile(indexPath);
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(indexData);
  } catch (error) {
    sendJson(res, error.statusCode || 500, { ok: false, error: error.statusCode ? error.message : "Internal Server Error" });
  }
}

if (!process.env.VERCEL && process.env.ERP_NO_LISTEN !== "1") {
  const server = createServer(handleRequest);
  server.requestTimeout = 30_000;
  server.headersTimeout = 15_000;
  server.listen(port, () => {
    console.log(`Atlas Insaat ERP running on http://localhost:${server.address().port}`);
  });
}

export default handleRequest;

async function handleJsonRequest(req, res) {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    await attachAudit(req,res,url,true);
    if(url.pathname==="/api/audit" && req.method==="GET"){
      if(!(await requireJsonRole(req, ["admin"])).ok) return sendJson(res,403,{ok:false,error:"Yönetici yetkisi gerekli."});
      res.setHeader("Cache-Control","no-store");
      return sendJson(res,200,{ok:true,events:await readAuditEvents(),durable:!process.env.VERCEL});
    }


    if (url.pathname === "/api/health") {
      return sendJson(res, 200, { ok: true, service: "atlas-insaat-erp" });
    }

    if (url.pathname === "/api/login" && req.method === "POST") {
      const body = await readJson(req);
      if(!body||typeof body.username!=="string"||typeof body.password!=="string"||body.username.length>128||body.password.length>1024)return sendJson(res,401,{error:"Invalid credentials"});
      const users = await readJsonFile(usersFile, []);
      const user = users.find((item) => item.username === body.username.trim());
      if (!user || !verifyPassword(String(body.password || ""), user)) {
        return sendJson(res, 401, { ok: false, error: "Geçersiz kullanıcı adı veya parola." });
      }
      const sessions = await readJsonFile(sessionsFile, []);
      const sessionId = randomBytes(24).toString("hex");
      sessions.push({ id: sessionId, user_id: user.id, created_at: nowISO(), expires_at: addDaysISO(nowISO(), 30) });
      await writeJsonFile(sessionsFile, sessions);
      setCookie(res, sessionCookieName, sessionId);
      return sendJson(res, 200, { ok: true, user: publicUser(user) });
    }

    if (url.pathname === "/api/logout" && req.method === "POST") {
      const session = await getJsonSession(req);
      if (session) {
        const sessions = await readJsonFile(sessionsFile, []);
        await writeJsonFile(sessionsFile, sessions.filter((item) => item.id !== session.id));
      }
      clearCookie(res, sessionCookieName);
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname === "/api/me" && req.method === "GET") {
      const session = await getJsonSession(req);
      if (!session) return sendJson(res, 200, { authenticated: false });
      return sendJson(res, 200, { authenticated: true, user: publicUser(session.user) });
    }

    if (url.pathname === "/api/me/password" && req.method === "PUT") {
      const session = await getJsonSession(req);
      if (!session) return sendJson(res, 401, { ok: false, error: "Oturum açmanız gerekiyor." });
      const body = await readJson(req);
      const currentPassword = String(body.currentPassword || "");
      const nextPassword = String(body.nextPassword || "");
      if (!currentPassword || !nextPassword) {
        return sendJson(res, 400, { ok: false, error: "Mevcut ve yeni parola gerekli." });
      }
      if (!verifyPassword(currentPassword, session.user)) {
        return sendJson(res, 401, { ok: false, error: "Mevcut parola hatalı." });
      }
      await updateJsonPassword(session.user.id, nextPassword);
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname === "/api/users" && req.method === "GET") {
      const session = await requireJsonRole(req, ["admin"]);
      if (!session.ok) return sendJson(res, 403, { ok: false, error: session.error });
      const users = await readJsonFile(usersFile, []);
      return sendJson(res, 200, { ok: true, users: users.map(publicUser).sort((a, b) => b.id - a.id) });
    }

    if (url.pathname === "/api/users" && req.method === "POST") {
      const session = await requireJsonRole(req, ["admin"]);
      if (!session.ok) return sendJson(res, 403, { ok: false, error: session.error });
      const body = await readJson(req);
      const username = String(body.username || "").trim();
      const displayName = String(body.displayName || "").trim();
      const role = normalizeRole(body.role);
      const password = String(body.password || "");
      if (!username || !displayName || !password) {
        return sendJson(res, 400, { ok: false, error: "Kullanıcı adı, ad ve parola gerekli." });
      }
      const users = await readJsonFile(usersFile, []);
      if (users.some((user) => user.username === username)) {
        return sendJson(res, 409, { ok: false, error: "Bu kullanıcı adı zaten kullanılıyor." });
      }
      const user = createJsonUserRecord({ username, displayName, role, password }, users);
      users.push(user);
      await writeJsonFile(usersFile, users);
      return sendJson(res, 200, { ok: true, user: publicUser(user) });
    }

    if (url.pathname === "/api/users" && req.method === "PATCH") {
      const session = await requireJsonRole(req, ["admin"]);
      if (!session.ok) return sendJson(res, 403, { ok: false, error: session.error });
      const body = await readJson(req);
      const userId = Number(body.id);
      const users = await readJsonFile(usersFile, []);
      const user = users.find((item) => item.id === userId);
      if (!user) return sendJson(res, 404, { ok: false, error: "Kullanıcı bulunamadı." });
      const username = body.username ? String(body.username).trim() : user.username;
      const displayName = body.displayName ? String(body.displayName).trim() : user.display_name;
      const role = body.role ? normalizeRole(body.role) : user.role;
      if (!username || !displayName) return sendJson(res, 400, { ok: false, error: "Kullanıcı adı ve ad gerekli." });
      if (username !== user.username && users.some((item) => item.username === username)) {
        return sendJson(res, 409, { ok: false, error: "Bu kullanıcı adı zaten kullanılıyor." });
      }
      Object.assign(user, { username, display_name: displayName, role });
      await writeJsonFile(usersFile, users);
      return sendJson(res, 200, { ok: true, user: publicUser(user) });
    }

    if (url.pathname === "/api/users/password" && req.method === "PUT") {
      const session = await requireJsonRole(req, ["admin"]);
      if (!session.ok) return sendJson(res, 403, { ok: false, error: session.error });
      const body = await readJson(req);
      const userId = Number(body.id);
      const nextPassword = String(body.password || "");
      if (!Number.isFinite(userId) || !nextPassword) {
        return sendJson(res, 400, { ok: false, error: "Kullanıcı ve yeni parola gerekli." });
      }
      await updateJsonPassword(userId, nextPassword);
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname === "/api/users" && req.method === "DELETE") {
      const session = await requireJsonRole(req, ["admin"]);
      if (!session.ok) return sendJson(res, 403, { ok: false, error: session.error });
      const body = await readJson(req);
      const userId = Number(body.id);
      const users = await readJsonFile(usersFile, []);
      const user = users.find((item) => item.id === userId);
      if (!user) return sendJson(res, 404, { ok: false, error: "Kullanıcı bulunamadı." });
      if (user.username === "admin") return sendJson(res, 400, { ok: false, error: "Varsayılan admin kullanıcı silinemez." });
      await writeJsonFile(usersFile, users.filter((item) => item.id !== userId));
      const sessions = await readJsonFile(sessionsFile, []);
      await writeJsonFile(sessionsFile, sessions.filter((item) => item.user_id !== userId));
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname === "/api/state" && req.method === "GET") {
      if (!(await getJsonSession(req))) return sendJson(res, 401, { ok: false, error: "Unauthorized" });
      return sendJson(res, 200, visibleSnapshot(await readJsonFile(stateFile, {}), (await getJsonSession(req)).user.role));
    }

    if (url.pathname === "/api/state" && req.method === "PUT") {
      if (!(await getJsonSession(req))) return sendJson(res, 401, { ok: false, error: "Unauthorized" });
      const payload = await readJson(req);
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) return sendJson(res, 400, {error:"State must be an object"});
      try { validateHrState(payload); } catch { return sendJson(res,400,{error:"Invalid HR data"}); }
      await writeJsonFile(stateFile, payload ?? {});
      res.setHeader("ETag", snapshotTag(payload));
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname === "/api/state" && req.method === "POST") {
      if (!(await getJsonSession(req))) return sendJson(res, 401, { ok: false, error: "Unauthorized" });
      const payload = await readJson(req);
      const state = await readJsonFile(stateFile, {});
      const next = { ...state, ...payload };
      try { validateHrState(next); } catch { return sendJson(res,400,{error:"Invalid HR data"}); }
      await writeJsonFile(stateFile, next);
      res.setHeader("ETag", snapshotTag(next));
      return sendJson(res, 200, next);
    }

    if (url.pathname === "/api/backup" && req.method === "GET") {
      if (!(await requireJsonRole(req, ["admin"])).ok) return sendJson(res, 403, { ok: false, error: "Yönetici yetkisi gerekli." });
      const snapshot = await readJsonFile(stateFile, {});
      const stamp = new Date().toISOString();
      res.writeHead(200, {"content-type":"application/json; charset=utf-8","cache-control":"no-store","content-disposition":'attachment; filename="erp-backup-'+stamp.slice(0,10)+'.json"'});
      return res.end(JSON.stringify({format:"atlas-erp-state-backup",version:1,createdAt:stamp,state:snapshot},null,2));
    }

    if (url.pathname === "/api/reset" && req.method === "POST") {
      if (!(await requireJsonRole(req, ["admin"])).ok) return sendJson(res, 403, { ok: false, error: "Bu işlem için yönetici yetkisi gerekli." });
      await writeJsonFile(stateFile, {});
      return sendJson(res, 200, { ok: true });
    }

    return serveStaticOrIndex(url, res);
  } catch (error) {
    sendJson(res, error.statusCode || 500, { ok: false, error: error.statusCode ? error.message : "Internal Server Error" });
  }
}

async function serveStaticOrIndex(url, res) {
  const filePath = resolveStatic(url.pathname);
  if (filePath) {
    const data = await readFile(filePath);
    res.writeHead(200, { "content-type": mime(filePath) });
    res.end(data);
    return;
  }

  const indexPath = join(rootDir, "index.html");
  const indexData = await readFile(indexPath);
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(indexData);
}

async function ensureJsonStore() {
  await mkdir(dataDir, { recursive: true });
  const adminPassword = process.env.ADMIN_PASSWORD?.trim();
  if (!adminPassword) throw new Error("ADMIN_PASSWORD ortam değişkeni gerekli.");
  const users = await readJsonFile(usersFile, null);
  if (!Array.isArray(users) || users.length === 0) {
    await writeJsonFile(usersFile, [
      createJsonUserRecord(
        { username: "admin", displayName: "Sistem Yöneticisi", role: "admin", password: adminPassword },
        [],
      ),
    ]);
  }
  await readJsonFile(sessionsFile, []);
  await readJsonFile(stateFile, {});
}

async function readJsonFile(file, fallback) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await writeJsonFile(file, fallback);
    return fallback;
  }
}

async function writeJsonFile(file, value) {
  await mkdir(dataDir, { recursive: true });
  const temporary = file + "." + randomBytes(8).toString("hex") + ".tmp";
  await writeFile(temporary, JSON.stringify(value ?? {}, null, 2), {encoding:"utf8",mode:0o600});
  await rename(temporary, file);
}

function createJsonUserRecord({ username, displayName, role, password }, users) {
  const salt = randomBytes(16).toString("hex");
  return {
    id: Math.max(0, ...users.map((user) => Number(user.id) || 0)) + 1,
    username,
    display_name: displayName,
    password_hash: hashPassword(password, salt),
    password_salt: salt,
    role: normalizeRole(role),
    created_at: nowISO(),
  };
}

async function updateJsonPassword(userId, password) {
  const users = await readJsonFile(usersFile, []);
  const user = users.find((item) => item.id === userId);
  if (!user) throw new Error("Kullanıcı bulunamadı.");
  const salt = randomBytes(16).toString("hex");
  user.password_salt = salt;
  user.password_hash = hashPassword(password, salt);
  await writeJsonFile(usersFile, users);
}

async function getJsonSession(req) {
  const cookies = parseCookies(req.headers.cookie || "");
  const sessionId = cookies[sessionCookieName];
  if (!sessionId) return null;
  const sessions = await readJsonFile(sessionsFile, []);
  const users = await readJsonFile(usersFile, []);
  const session = sessions.find((item) => item.id === sessionId);
  if (!session || new Date(session.expires_at).getTime() < Date.now()) return null;
  const user = users.find((item) => item.id === session.user_id);
  if (!user) return null;
  return { ...session, user };
}

async function requireJsonRole(req, roles) {
  const session = await getJsonSession(req);
  if (!session) return { ok: false, error: "Oturum açmanız gerekiyor." };
  if (!roles.includes(session.user.role)) return { ok: false, error: "Bu işlem için yetkiniz yok." };
  return { ok: true, session, user: session.user };
}

async function ensureDataFile() {
  await mkdir(dataDir, { recursive: true });
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS app_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      company_name TEXT NOT NULL,
      currency TEXT NOT NULL,
      active_tab TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS partners (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      status TEXT NOT NULL,
      budget_revenue REAL NOT NULL,
      budget_cost REAL NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      related_type TEXT NOT NULL,
      related_id TEXT NOT NULL,
      owner TEXT NOT NULL,
      due_date TEXT NOT NULL,
      status TEXT NOT NULL,
      notes TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      number TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      description TEXT NOT NULL,
      net REAL NOT NULL,
      vat_rate REAL NOT NULL,
      vat REAL NOT NULL,
      total REAL NOT NULL,
      due_date TEXT NOT NULL,
      status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purchase_bills (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      number TEXT NOT NULL,
      supplier_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      description TEXT NOT NULL,
      expense_account TEXT NOT NULL,
      net REAL NOT NULL,
      vat_rate REAL NOT NULL,
      vat REAL NOT NULL,
      total REAL NOT NULL,
      due_date TEXT NOT NULL,
      status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS journal_entries (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      source TEXT NOT NULL,
      module TEXT NOT NULL,
      description TEXT NOT NULL,
      partner_id TEXT,
      project_id TEXT,
      reference TEXT
    );

    CREATE TABLE IF NOT EXISTS journal_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_id TEXT NOT NULL,
      line_order INTEGER NOT NULL,
      account_id TEXT NOT NULL,
      debit REAL NOT NULL DEFAULT 0,
      credit REAL NOT NULL DEFAULT 0,
      note TEXT NOT NULL,
      FOREIGN KEY (entry_id) REFERENCES journal_entries (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payment_plans (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      direction TEXT NOT NULL,
      partner_id TEXT NOT NULL,
      partner_name TEXT NOT NULL,
      project_id TEXT NOT NULL,
      source_type TEXT NOT NULL,
      source_id TEXT NOT NULL,
      date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      amount REAL NOT NULL,
      paid_amount REAL NOT NULL,
      allocations_json TEXT NOT NULL,
      status TEXT NOT NULL,
      notes TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cash_transactions (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      direction TEXT NOT NULL,
      partner_id TEXT NOT NULL,
      partner_name TEXT NOT NULL,
      cash_account TEXT NOT NULL,
      amount REAL NOT NULL,
      reference TEXT NOT NULL,
      note TEXT NOT NULL,
      unmatched_amount REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stock_items (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      unit TEXT NOT NULL,
      category TEXT NOT NULL,
      min_level REAL NOT NULL,
      quantity REAL NOT NULL,
      cost REAL NOT NULL,
      project_id TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      item_id TEXT NOT NULL,
      item_name TEXT NOT NULL,
      project_id TEXT NOT NULL,
      type TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit_cost REAL NOT NULL,
      total_cost REAL NOT NULL,
      note TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bank_accounts (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      iban TEXT NOT NULL,
      balance REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bank_transactions (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      bank_account_id TEXT NOT NULL,
      bank_account_name TEXT NOT NULL,
      direction TEXT NOT NULL,
      amount REAL NOT NULL,
      reference TEXT NOT NULL,
      note TEXT NOT NULL,
      project_id TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS checks (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      party_type TEXT NOT NULL,
      partner_id TEXT NOT NULL,
      partner_name TEXT NOT NULL,
      serial TEXT NOT NULL,
      bank_name TEXT NOT NULL,
      amount REAL NOT NULL,
      issue_date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      status TEXT NOT NULL,
      note TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS delivery_notes (
      id TEXT PRIMARY KEY,
      number TEXT NOT NULL,
      date TEXT NOT NULL,
      project_id TEXT NOT NULL,
      project_name TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      item_name TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit TEXT NOT NULL,
      note TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS progress_bills (
      id TEXT PRIMARY KEY,
      number TEXT NOT NULL,
      date TEXT NOT NULL,
      project_id TEXT NOT NULL,
      project_name TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      percentage REAL NOT NULL,
      amount REAL NOT NULL,
      vat_rate REAL NOT NULL,
      vat REAL NOT NULL,
      total REAL NOT NULL,
      status TEXT NOT NULL,
      note TEXT NOT NULL,
      due_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS number_sequences (
      code TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      prefix TEXT NOT NULL,
      next_number INTEGER NOT NULL,
      padding INTEGER NOT NULL
    );
  `);
}

async function ensureDataStore() {
  await ensureDataFile();

  const schemaVersion = getSchemaVersion();
  if (schemaVersion < SCHEMA_VERSION) {
    await importLegacyStateToTables();
    setSchemaVersion(SCHEMA_VERSION);
  }

  runMigrations();

  const hasState = db.prepare("SELECT COUNT(*) AS count FROM app_state WHERE id = 1").get().count > 0;
  if (!hasState) {
    const snapshot = buildStateFromTables();
    db.prepare("INSERT INTO app_state (id, payload, updated_at) VALUES (1, ?, ?)").run(
      JSON.stringify(snapshot),
      new Date().toISOString(),
    );
  }

  const userCount = db.prepare("SELECT COUNT(*) AS count FROM users").get().count;
  if (userCount === 0) {
    const defaultPassword = process.env.ADMIN_PASSWORD;
    if (!defaultPassword || defaultPassword.length < 12) throw new Error("Set ADMIN_PASSWORD to at least 12 characters before initializing the database");
    const salt = randomBytes(16).toString("hex");
    const hash = hashPassword(defaultPassword, salt);
    db.prepare(
      `
        INSERT INTO users (username, display_name, password_hash, password_salt, role, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `,
    ).run("admin", "Sistem Yöneticisi", hash, salt, "admin", nowISO());
    console.log("Initial administrator created");
  }
}

async function readState() {
  // The full snapshot preserves fields not represented by legacy SQL columns.
  const saved = db.prepare("SELECT payload FROM app_state WHERE id = 1").get();
  if (saved) return JSON.parse(saved.payload);
  const snapshot = buildStateFromTables();
  if (Object.keys(snapshot).length === 0) {
    const row = db.prepare("SELECT payload FROM app_state WHERE id = 1").get();
    if (!row) return {};
    try {
      return JSON.parse(row.payload || "{}");
    } catch {
      return {};
    }
  }
  return snapshot;
}

async function writeState(state) {
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    const error = new Error("State must be an object"); error.statusCode = 400; throw error;
  }
  try { validateHrState(state); } catch { const error=new Error("Invalid personnel, attendance or payroll data");error.statusCode=400;throw error; }
  const payload = normalizeExportState(state ?? {});
  db.exec("BEGIN");
  try {
    syncTablesFromState(payload);
    const serialized = JSON.stringify(payload, null, 2);
    db.prepare(
      `
        INSERT INTO app_state (id, payload, updated_at)
        VALUES (1, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          payload = excluded.payload,
          updated_at = excluded.updated_at
      `,
    ).run(serialized, new Date().toISOString());
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  // SQLite is authoritative; a failed secondary export must never roll back a committed write.
  const temporary = stateFile + "." + randomBytes(8).toString("hex") + ".tmp";
  try {
    await writeFile(temporary, JSON.stringify(payload, null, 2), {encoding:"utf8",mode:0o600});
    await rename(temporary, stateFile);
  } catch { console.error("Snapshot mirror failed; committed SQLite snapshot is preserved"); }
}

async function importLegacyState() {
  try {
    const raw = await readFile(stateFile, "utf8");
    return JSON.parse(raw || "{}");
  } catch {
    return {};
  }
}

async function readJson(req) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > 10 * 1024 * 1024) { const error = new Error("Request body too large"); error.statusCode = 413; throw error; }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8") || "{}";
  try { return JSON.parse(text); }
  catch { const error = new Error("Invalid JSON"); error.statusCode = 400; throw error; }
}

function sendJson(res, statusCode, payload) {
  if (statusCode === 200 && payload && typeof payload === "object" && !Array.isArray(payload)) {
    // State responses and successful writes return the current persisted revision.
    if (res.erpStateResponse && !Object.hasOwn(payload, "ok")) res.setHeader("ETag", snapshotTag(payload));
    else if (res.erpStateResponse && payload.ok === true && db) {
      const row = db.prepare("SELECT payload FROM app_state WHERE id=1").get();
      if (row) res.setHeader("ETag", snapshotTag(JSON.parse(row.payload)));
    }
  }
  res.writeHead(statusCode, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload, null, 2));
}

function resolveStatic(pathname) {
  if (pathname === "/") return join(rootDir, "index.html");
  const safePath = pathname.replace(/^\/+/, "");
  if (!safePath || safePath.includes("..")) return "";
  const publicFiles = new Set(["index.html", "styles.css", "app.js", "kullanim-rehberi.html", "workspace-picker.js", "workspace-switch.js", "workspace-preview.html", "hr-preview.html", "database/personnel-model.js", "database/payroll-csv.js", "database/payroll-import.js", "hr-module.js", "xlsx-export.js", "firm-session.js", "database/hr-state.js", "management-module.js", "database/management-report.js", "database/finance-risk.js", "database/commercial-analysis.js", "database/trial-balance.js", "database/project-cost.js", "database/financial-insights.js"]);
  if (!publicFiles.has(safePath)) return "";
  return join(rootDir, safePath);
}

function runMigrations() {
  const migrationVersion = db.prepare(
    "SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations",
  ).get().version;
  if (migrationVersion >= SCHEMA_VERSION) return;

  for (let version = migrationVersion + 1; version <= SCHEMA_VERSION; version += 1) {
    db.prepare("INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, ?)").run(
      version,
      nowISO(),
    );
  }
}

function setSchemaVersion(version) {
  db.prepare("INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (?, ?)").run(
    version,
    nowISO(),
  );
}

function getSchemaVersion() {
  return db.prepare("SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations").get().version;
}

function normalizeExportState(state) {
  return {
    ...state,
    activeTab: state.activeTab || "dashboard",
    company: {
      ...state.company,
      name: state.company?.name || "Atlas Insaat ERP",
      currency: state.company?.currency || "TRY",
      numbering: {
        sales: normalizeSequence(state.company?.numbering?.sales, { prefix: "SF", next: 1, padding: 4 }),
        purchasing: normalizeSequence(state.company?.numbering?.purchasing, { prefix: "AF", next: 1, padding: 4 }),
        delivery: normalizeSequence(state.company?.numbering?.delivery, { prefix: "IRS", next: 1, padding: 4 }),
        progress: normalizeSequence(state.company?.numbering?.progress, { prefix: "HAK", next: 1, padding: 4 }),
      },
    },
  };
}

function normalizeSequence(sequence, fallback) {
  return {
    prefix: String(sequence?.prefix || fallback.prefix).trim().toUpperCase() || fallback.prefix,
    next: Number.isFinite(Number(sequence?.next)) ? Math.max(1, Math.floor(Number(sequence.next))) : fallback.next,
    padding: Number.isFinite(Number(sequence?.padding)) ? Math.max(2, Math.floor(Number(sequence.padding))) : fallback.padding,
  };
}

function syncTablesFromState(state) {
  db.prepare("DELETE FROM settings").run();
  db.prepare("DELETE FROM partners").run();
  db.prepare("DELETE FROM projects").run();
  db.prepare("DELETE FROM documents").run();
  db.prepare("DELETE FROM invoices").run();
  db.prepare("DELETE FROM purchase_bills").run();
  db.prepare("DELETE FROM journal_lines").run();
  db.prepare("DELETE FROM journal_entries").run();
  db.prepare("DELETE FROM payment_plans").run();
  db.prepare("DELETE FROM cash_transactions").run();
  db.prepare("DELETE FROM stock_items").run();
  db.prepare("DELETE FROM stock_movements").run();
  db.prepare("DELETE FROM bank_accounts").run();
  db.prepare("DELETE FROM bank_transactions").run();
  db.prepare("DELETE FROM checks").run();
  db.prepare("DELETE FROM delivery_notes").run();
  db.prepare("DELETE FROM progress_bills").run();
  db.prepare("DELETE FROM number_sequences").run();

  db.prepare(
    "INSERT OR REPLACE INTO settings (id, company_name, currency, active_tab) VALUES (1, ?, ?, ?)",
  ).run(state.company?.name || "Atlas Insaat ERP", state.company?.currency || "TRY", state.activeTab || "dashboard");

  const numbering = state.company?.numbering || {};
  const sequences = [
    ["sales", "Satış", numbering.sales || { prefix: "SF", next: 1, padding: 4 }],
    ["purchasing", "Satınalma", numbering.purchasing || { prefix: "AF", next: 1, padding: 4 }],
    ["delivery", "İrsaliye", numbering.delivery || { prefix: "IRS", next: 1, padding: 4 }],
    ["progress", "Hakediş", numbering.progress || { prefix: "HAK", next: 1, padding: 4 }],
  ];
  for (const [code, title, config] of sequences) {
    db.prepare(
      "INSERT INTO number_sequences (code, title, prefix, next_number, padding) VALUES (?, ?, ?, ?, ?)",
    ).run(
      code,
      title,
      String(config.prefix || code).trim().toUpperCase() || code.toUpperCase(),
      Number.isFinite(Number(config.next)) ? Number(config.next) : 1,
      Number.isFinite(Number(config.padding)) ? Number(config.padding) : 4,
    );
  }

  for (const partner of state.partners || []) {
    db.prepare("INSERT INTO partners (id, type, name) VALUES (?, ?, ?)").run(partner.id, partner.type, partner.name);
  }

  for (const project of state.projects || []) {
    db.prepare(
      `INSERT INTO projects (id, code, name, status, budget_revenue, budget_cost, start_date, end_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      project.id,
      project.code,
      project.name,
      project.status,
      project.budgetRevenue,
      project.budgetCost,
      project.startDate,
      project.endDate,
    );
  }

  for (const document of state.documents || []) {
    db.prepare(
      `INSERT INTO documents (id, created_at, title, type, related_type, related_id, owner, due_date, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      document.id,
      document.createdAt || nowISO(),
      document.title,
      document.type,
      document.relatedType,
      document.relatedId || "",
      document.owner,
      document.dueDate,
      document.status,
      document.notes || "",
    );
  }

  for (const invoice of state.invoices || []) {
    db.prepare(
      `INSERT INTO invoices (id, date, number, customer_id, project_id, description, net, vat_rate, vat, total, due_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      invoice.id,
      invoice.date,
      invoice.number,
      invoice.customerId,
      invoice.projectId || "",
      invoice.description || "",
      invoice.net,
      invoice.vatRate,
      invoice.vat,
      invoice.total,
      invoice.dueDate,
      invoice.status || "open",
    );
  }

  for (const bill of state.purchaseBills || []) {
    db.prepare(
      `INSERT INTO purchase_bills (id, date, number, supplier_id, project_id, description, expense_account, net, vat_rate, vat, total, due_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      bill.id,
      bill.date,
      bill.number,
      bill.supplierId,
      bill.projectId || "",
      bill.description || "",
      bill.expenseAccount,
      bill.net,
      bill.vatRate,
      bill.vat,
      bill.total,
      bill.dueDate,
      bill.status || "open",
    );
  }

  for (const entry of state.journalEntries || []) {
    db.prepare(
      `INSERT INTO journal_entries (id, date, source, module, description, partner_id, project_id, reference)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      entry.id,
      entry.date,
      entry.source,
      entry.module,
      entry.description,
      entry.partnerId || null,
      entry.projectId || null,
      entry.reference || "",
    );
    (entry.lines || []).forEach((line, index) => {
      db.prepare(
        `INSERT INTO journal_lines (entry_id, line_order, account_id, debit, credit, note)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(entry.id, index, line.accountId, line.debit || 0, line.credit || 0, line.note || "");
    });
  }

  for (const plan of state.paymentPlans || []) {
    db.prepare(
      `INSERT INTO payment_plans (id, title, direction, partner_id, partner_name, project_id, source_type, source_id, date, due_date, amount, paid_amount, allocations_json, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      plan.id,
      plan.title,
      plan.direction,
      plan.partnerId,
      plan.partnerName,
      plan.projectId || "",
      plan.sourceType || "manual",
      plan.sourceId || "",
      plan.date,
      plan.dueDate,
      plan.amount,
      plan.paidAmount || 0,
      JSON.stringify(plan.allocations || []),
      plan.status || "open",
      plan.notes || "",
    );
  }

  for (const tx of state.cashTransactions || []) {
    db.prepare(
      `INSERT INTO cash_transactions (id, date, direction, partner_id, partner_name, cash_account, amount, reference, note, unmatched_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      tx.id,
      tx.date,
      tx.direction,
      tx.partnerId,
      tx.partnerName,
      tx.cashAccount,
      tx.amount,
      tx.reference || "",
      tx.note || "",
      tx.unmatchedAmount || 0,
    );
  }

  for (const item of state.stockItems || []) {
    db.prepare(
      `INSERT INTO stock_items (id, code, name, unit, category, min_level, quantity, cost, project_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(item.id, item.code, item.name, item.unit, item.category || "", item.minLevel || 0, item.quantity || 0, item.cost || 0, item.projectId || "");
  }

  for (const move of state.stockMovements || []) {
    db.prepare(
      `INSERT INTO stock_movements (id, date, item_id, item_name, project_id, type, quantity, unit_cost, total_cost, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(move.id, move.date, move.itemId, move.itemName, move.projectId || "", move.type, move.quantity, move.unitCost || 0, move.totalCost || 0, move.note || "");
  }

  for (const account of state.bankAccounts || []) {
    db.prepare("INSERT INTO bank_accounts (id, code, name, iban, balance) VALUES (?, ?, ?, ?, ?)").run(
      account.id,
      account.code,
      account.name,
      account.iban || "",
      account.balance || 0,
    );
  }

  for (const tx of state.bankTransactions || []) {
    db.prepare(
      `INSERT INTO bank_transactions (id, date, bank_account_id, bank_account_name, direction, amount, reference, note, project_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(tx.id, tx.date, tx.bankAccountId, tx.bankAccountName, tx.direction, tx.amount, tx.reference || "", tx.note || "", tx.projectId || "");
  }

  for (const check of state.checks || []) {
    db.prepare(
      `INSERT INTO checks (id, type, party_type, partner_id, partner_name, serial, bank_name, amount, issue_date, due_date, status, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(check.id, check.type, check.partyType, check.partnerId || "", check.partnerName || "", check.serial, check.bankName || "", check.amount, check.issueDate, check.dueDate, check.status, check.note || "");
  }

  for (const note of state.deliveryNotes || []) {
    db.prepare(
      `INSERT INTO delivery_notes (id, number, date, project_id, project_name, customer_id, customer_name, item_name, quantity, unit, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(note.id, note.number, note.date, note.projectId || "", note.projectName || "", note.customerId || "", note.customerName || "", note.itemName, note.quantity, note.unit, note.note || "");
  }

  for (const bill of state.progressBills || []) {
    db.prepare(
      `INSERT INTO progress_bills (id, number, date, project_id, project_name, customer_id, customer_name, percentage, amount, vat_rate, vat, total, status, note, due_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(bill.id, bill.number, bill.date, bill.projectId || "", bill.projectName || "", bill.customerId || "", bill.customerName || "", bill.percentage, bill.amount, bill.vatRate, bill.vat, bill.total, bill.status || "taslak", bill.note || "", bill.dueDate || bill.date);
  }
}

function buildStateFromTables() {
  const settings = db.prepare("SELECT * FROM settings WHERE id = 1").get();
  const partners = db.prepare("SELECT * FROM partners ORDER BY name").all().map((row) => ({ id: row.id, type: row.type, name: row.name }));
  const projects = db.prepare("SELECT * FROM projects ORDER BY start_date DESC").all().map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    status: row.status,
    budgetRevenue: row.budget_revenue,
    budgetCost: row.budget_cost,
    startDate: row.start_date,
    endDate: row.end_date,
  }));
  const documents = db.prepare("SELECT * FROM documents ORDER BY due_date DESC").all().map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    title: row.title,
    type: row.type,
    relatedType: row.related_type,
    relatedId: row.related_id,
    owner: row.owner,
    dueDate: row.due_date,
    status: row.status,
    notes: row.notes,
  }));
  const invoices = db.prepare("SELECT * FROM invoices ORDER BY date DESC").all().map((row) => ({
    id: row.id,
    date: row.date,
    number: row.number,
    customerId: row.customer_id,
    projectId: row.project_id,
    description: row.description,
    net: row.net,
    vatRate: row.vat_rate,
    vat: row.vat,
    total: row.total,
    dueDate: row.due_date,
    status: row.status,
  }));
  const purchaseBills = db.prepare("SELECT * FROM purchase_bills ORDER BY date DESC").all().map((row) => ({
    id: row.id,
    date: row.date,
    number: row.number,
    supplierId: row.supplier_id,
    projectId: row.project_id,
    description: row.description,
    expenseAccount: row.expense_account,
    net: row.net,
    vatRate: row.vat_rate,
    vat: row.vat,
    total: row.total,
    dueDate: row.due_date,
    status: row.status,
  }));
  const entries = db.prepare("SELECT * FROM journal_entries ORDER BY date DESC, rowid DESC").all();
  const lines = db.prepare("SELECT * FROM journal_lines ORDER BY entry_id, line_order ASC").all();
  const journalEntries = entries.map((entry) => ({
    id: entry.id,
    date: entry.date,
    source: entry.source,
    module: entry.module,
    description: entry.description,
    partnerId: entry.partner_id || null,
    projectId: entry.project_id || null,
    reference: entry.reference || "",
    lines: lines
      .filter((line) => line.entry_id === entry.id)
      .map((line) => ({ accountId: line.account_id, debit: line.debit, credit: line.credit, note: line.note })),
  }));
  const paymentPlans = db.prepare("SELECT * FROM payment_plans ORDER BY date DESC").all().map((row) => ({
    id: row.id,
    title: row.title,
    direction: row.direction,
    partnerId: row.partner_id,
    partnerName: row.partner_name,
    projectId: row.project_id,
    sourceType: row.source_type,
    sourceId: row.source_id,
    date: row.date,
    dueDate: row.due_date,
    amount: row.amount,
    paidAmount: row.paid_amount,
    allocations: safeJson(row.allocations_json, []),
    status: row.status,
    notes: row.notes,
  }));
  const cashTransactions = db.prepare("SELECT * FROM cash_transactions ORDER BY date DESC").all().map((row) => ({
    id: row.id,
    date: row.date,
    direction: row.direction,
    partnerId: row.partner_id,
    partnerName: row.partner_name,
    cashAccount: row.cash_account,
    amount: row.amount,
    reference: row.reference,
    note: row.note,
    unmatchedAmount: row.unmatched_amount,
  }));
  const stockItems = db.prepare("SELECT * FROM stock_items ORDER BY name").all().map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    unit: row.unit,
    category: row.category,
    minLevel: row.min_level,
    quantity: row.quantity,
    cost: row.cost,
    projectId: row.project_id,
  }));
  const stockMovements = db.prepare("SELECT * FROM stock_movements ORDER BY date DESC").all().map((row) => ({
    id: row.id,
    date: row.date,
    itemId: row.item_id,
    itemName: row.item_name,
    projectId: row.project_id,
    type: row.type,
    quantity: row.quantity,
    unitCost: row.unit_cost,
    totalCost: row.total_cost,
    note: row.note,
  }));
  const bankAccounts = db.prepare("SELECT * FROM bank_accounts ORDER BY name").all().map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    iban: row.iban,
    balance: row.balance,
  }));
  const bankTransactions = db.prepare("SELECT * FROM bank_transactions ORDER BY date DESC").all().map((row) => ({
    id: row.id,
    date: row.date,
    bankAccountId: row.bank_account_id,
    bankAccountName: row.bank_account_name,
    direction: row.direction,
    amount: row.amount,
    reference: row.reference,
    note: row.note,
    projectId: row.project_id,
  }));
  const checks = db.prepare("SELECT * FROM checks ORDER BY due_date DESC").all().map((row) => ({
    id: row.id,
    type: row.type,
    partyType: row.party_type,
    partnerId: row.partner_id,
    partnerName: row.partner_name,
    serial: row.serial,
    bankName: row.bank_name,
    amount: row.amount,
    issueDate: row.issue_date,
    dueDate: row.due_date,
    status: row.status,
    note: row.note,
  }));
  const deliveryNotes = db.prepare("SELECT * FROM delivery_notes ORDER BY date DESC").all().map((row) => ({
    id: row.id,
    number: row.number,
    date: row.date,
    projectId: row.project_id,
    projectName: row.project_name,
    customerId: row.customer_id,
    customerName: row.customer_name,
    itemName: row.item_name,
    quantity: row.quantity,
    unit: row.unit,
    note: row.note,
  }));
  const progressBills = db.prepare("SELECT * FROM progress_bills ORDER BY date DESC").all().map((row) => ({
    id: row.id,
    number: row.number,
    date: row.date,
    projectId: row.project_id,
    projectName: row.project_name,
    customerId: row.customer_id,
    customerName: row.customer_name,
    percentage: row.percentage,
    amount: row.amount,
    vatRate: row.vat_rate,
    vat: row.vat,
    total: row.total,
    status: row.status,
    note: row.note,
    dueDate: row.due_date,
  }));
  const numberSequences = db.prepare("SELECT * FROM number_sequences ORDER BY code").all().reduce((acc, row) => {
    acc[row.code] = {
      prefix: row.prefix,
      next: row.next_number,
      padding: row.padding,
    };
    return acc;
  }, {});

  if (!settings && partners.length === 0 && projects.length === 0 && documents.length === 0 && invoices.length === 0 && purchaseBills.length === 0 && journalEntries.length === 0) {
    return {};
  }

  return {
    activeTab: settings?.active_tab || "dashboard",
    company: {
      name: settings?.company_name || "Atlas Insaat ERP",
      currency: settings?.currency || "TRY",
      numbering: {
        sales: numberSequences.sales || { prefix: "SF", next: 1, padding: 4 },
        purchasing: numberSequences.purchasing || { prefix: "AF", next: 1, padding: 4 },
        delivery: numberSequences.delivery || { prefix: "IRS", next: 1, padding: 4 },
        progress: numberSequences.progress || { prefix: "HAK", next: 1, padding: 4 },
      },
    },
    partners,
    projects,
    documents,
    invoices,
    purchaseBills,
    journalEntries,
    paymentPlans,
    cashTransactions,
    stockItems,
    stockMovements,
    bankAccounts,
    bankTransactions,
    checks,
    deliveryNotes,
    progressBills,
  };
}

async function importLegacyStateToTables() {
  const legacy = await importLegacyState();
  if (!legacy || Object.keys(legacy).length === 0) return;
  syncTablesFromState(legacy);
  const serialized = JSON.stringify(normalizeExportState(legacy), null, 2);
  db.prepare(
    `
      INSERT INTO app_state (id, payload, updated_at)
      VALUES (1, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        payload = excluded.payload,
        updated_at = excluded.updated_at
    `,
  ).run(serialized, nowISO());
  await writeFile(stateFile, serialized, "utf8");
}

function safeJson(text, fallback) {
  try {
    return JSON.parse(text || "null") ?? fallback;
  } catch {
    return fallback;
  }
}

function nowISO() {
  return new Date().toISOString();
}

function addDaysISO(dateISO, days) {
  const date = new Date(dateISO);
  date.setDate(date.getDate() + days);
  return date.toISOString();
}

function hashPassword(password, salt) {
  return scryptSync(password, salt, 64).toString("hex");
}

function verifyPassword(password, user) {
  const hashed = hashPassword(password, user.password_salt);
  const a = Buffer.from(hashed, "hex");
  const b = Buffer.from(user.password_hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

function authenticate(username, password) {
  if (typeof username!=="string"||typeof password!=="string"||!username||!password||username.length>128||password.length>1024) return { ok: false };
  const user = db.prepare("SELECT * FROM users WHERE username = ?").get(String(username).trim());
  if (!user) return { ok: false };
  if (!verifyPassword(String(password), user)) return { ok: false };
  return { ok: true, user };
}

function createUser({ username, displayName, role, password }) {
  const salt = randomBytes(16).toString("hex");
  const hash = hashPassword(password, salt);
  const result = db.prepare(
    `
      INSERT INTO users (username, display_name, password_hash, password_salt, role, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `,
  ).run(username, displayName, hash, salt, normalizeRole(role), nowISO());
  return Number(result.lastInsertRowid);
}

function updatePassword(userId, password) {
  const salt = randomBytes(16).toString("hex");
  const hash = hashPassword(password, salt);
  db.prepare("UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?").run(hash, salt, userId);
}

function normalizeRole(role) {
  const value = String(role || "staff").toLowerCase();
  return ["admin", "accountant", "manager", "staff"].includes(value) ? value : "staff";
}

function getSession(req) {
  const cookies = parseCookies(req.headers.cookie || "");
  const sessionId = cookies[sessionCookieName];
  if (!sessionId) return null;
  const session = db.prepare(
    `
      SELECT sessions.*, users.username, users.display_name, users.role
      FROM sessions
      JOIN users ON users.id = sessions.user_id
      WHERE sessions.id = ?
    `,
  ).get(sessionId);
  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
    return null;
  }
  return {
    id: session.id,
    user: {
      id: session.user_id,
      username: session.username,
      display_name: session.display_name,
      role: session.role,
    },
  };
}

function requireSession(req) {
  return Boolean(getSession(req));
}

function requireRole(req, allowedRoles) {
  const session = getSession(req);
  if (!session) return { ok: false, error: "Oturum açmanız gerekiyor." };
  if (!allowedRoles.includes(session.user.role)) {
    return { ok: false, error: "Bu işlem için yetkiniz yok." };
  }
  return { ok: true, session };
}

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    display_name: user.display_name,
    role: user.role,
  };
}

function parseCookies(cookieHeader) {
  return Object.fromEntries(
    cookieHeader
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((pair) => {
        const index = pair.indexOf("=");
        if (index === -1) return [pair, ""];
        return [decodeURIComponent(pair.slice(0, index)), decodeURIComponent(pair.slice(index + 1))];
      }),
  );
}

function setCookie(res, name, value) {
  res.setHeader("Set-Cookie", `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
}

function clearCookie(res, name) {
  res.setHeader("Set-Cookie", `${encodeURIComponent(name)}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
}
