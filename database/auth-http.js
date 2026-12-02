export function createAuthHttpHandler(auth,{allowLogin}){
 return async(req,res)=>{
  const path=new URL(req.url,"http://localhost").pathname;
  if(!["/api/workspace-auth/login","/api/workspace-auth/logout"].includes(path))return false;
  const send=(status,body)=>{res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"});res.end(JSON.stringify(body));return true;};
  if(req.method!=="POST")return send(405,{error:"Method not allowed"});
  try{
   if(path.endsWith("/logout")){
    const token=/^Bearer ([^\s]+)$/.exec(req.headers.authorization||"")?.[1];
    if(!token)return send(401,{error:"Authentication required"});
    await auth.logout(token);return send(200,{ok:true});
   }
   if(!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"]||""))return send(415,{error:"JSON required"});
   let size=0;const chunks=[];
   for await(const chunk of req){const b=Buffer.from(chunk);size+=b.length;if(size>8192)return send(413,{error:"Payload too large"});chunks.push(b);}
   let body;try{body=JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{return send(400,{error:"Invalid JSON"});}
   if(!body||typeof body.username!=="string"||typeof body.password!=="string")return send(400,{error:"Invalid credentials"});
   if(!await allowLogin(body.username,req))return send(429,{error:"Too many attempts"});
   const session=await auth.login(body.username,body.password);
   return session?send(200,session):send(401,{error:"Invalid credentials"});
  }catch{return send(503,{error:"Authentication unavailable"});}
 };
}
