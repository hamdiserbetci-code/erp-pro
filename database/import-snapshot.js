import {readFile,stat} from "node:fs/promises";
import {createHash} from "node:crypto";
import {createPostgresStore} from "./postgres-store.js";
const keys=["partners","projects","documents","invoices","purchaseBills","journalEntries","paymentPlans","cashTransactions","cashBoxes","stockItems","stockMovements","bankAccounts","bankTransactions","checks","deliveryNotes","progressBills"];
function canonical(value){
  if(Array.isArray(value)) return "["+value.map(canonical).join(",")+"]";
  if(value!==null&&typeof value==="object") return "{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+canonical(value[k])).join(",")+"}";
  return JSON.stringify(value);
}
const hash=v=>createHash("sha256").update(canonical(v)).digest("hex");
async function main(){
  const [file,workspace,...flags]=process.argv.slice(2);
  if(!file||!workspace||!/^[a-zA-Z0-9_-]{1,128}$/.test(workspace)||flags.some(f=>f!=="--apply")||flags.length>1) throw new Error("Usage: node database/import-snapshot.js backup.json workspace [--apply]");
  if((await stat(file)).size>50*1024*1024) throw new Error("Backup exceeds 50 MB");
  const raw=JSON.parse(await readFile(file,"utf8"));
  if(raw?.format!=="atlas-erp-state-backup"||raw.version!==1) throw new Error("Unsupported backup envelope");
  const state=raw.state;
  if(!state||typeof state!=="object"||Array.isArray(state)||!state.company||typeof state.company!=="object") throw new Error("Invalid state");
  for(const key of keys){
    if(!Array.isArray(state[key])) throw new Error("Missing list: "+key);
    const ids=new Set();
    for(const row of state[key]){
      if(!row||typeof row!=="object"||Array.isArray(row)||!["string","number"].includes(typeof row.id)||!String(row.id).trim()) throw new Error("Invalid record identity: "+key);
      const id=String(row.id);
      if(ids.has(id)) throw new Error("Duplicate record identity: "+key);
      ids.add(id);
    }
  }
  const digest=hash(state);
  console.log(JSON.stringify({workspace,mode:flags.length?"apply":"dry-run",sha256:digest,counts:Object.fromEntries(keys.map(k=>[k,state[k].length]))},null,2));
  if(!flags.length) return;
  const store=await createPostgresStore();
  try{
    await store.health();
    if(await store.read(workspace)) throw new Error("Target workspace already exists; overwrite prohibited");
    await store.write(workspace,state,"0");
    const saved=await store.read(workspace);
    if(!saved||hash(saved.payload)!==digest) throw new Error("Post-write verification failed; inspect target before retrying");
    console.log("Import verified; revision "+saved.revision);
  }finally{await store.close();}
}
main().catch(error=>{console.error("Migration failed:",error.code||error.message);process.exitCode=1;});
