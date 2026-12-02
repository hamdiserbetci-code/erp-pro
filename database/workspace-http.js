export function createWorkspaceHttpHandler(execute){
  return async function handle(req,res){
    const url=new URL(req.url,"http://localhost");
    const match=/^\/api\/workspaces\/([a-zA-Z0-9_-]{1,128})\/state$/.exec(url.pathname);
    if(!match)return false;
    const send=(status,body)=>{res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});res.end(JSON.stringify(body));return true;};
    const token=/^Bearer ([^\s]+)$/.exec(req.headers.authorization||"")?.[1];
    if(!token)return send(401,{error:"Authentication required"});
    if(!["GET","PUT"].includes(req.method))return send(405,{error:"Method not allowed"});
    let body={};
    if(req.method==="PUT"){
      if(!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"]||""))return send(415,{error:"JSON required"});
      const chunks=[];let size=0;
      try{
        for await(const chunk of req){size+=chunk.length;if(size>10*1024*1024)return send(413,{error:"Payload too large"});chunks.push(chunk);}
        body=JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if(!body||typeof body!=="object"||Array.isArray(body))return send(400,{error:"Invalid body"});
      }catch{return send(400,{error:"Invalid JSON"});}
    }
    try{
      const result=await execute({sessionToken:token,workspaceId:match[1],method:req.method,payload:body.state,revision:body.revision});
      return send(result.status,result.body);
    }catch{return send(503,{error:"Workspace service unavailable"});}
  };
}
