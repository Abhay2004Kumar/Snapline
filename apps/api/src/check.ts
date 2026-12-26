import {databaseUri} from "./config";
import {database} from "./db";
import {randomUUID} from "node:crypto";

async function check(){
  const store=database(databaseUri());
  try{
    await store.db.command({ping:1});
    const hello=await store.db.command({hello:1});
    console.log("MongoDB ping OK. Replica or router:",Boolean(hello.setName || hello.msg==="isdbgrid"));
    await store.orm.ay_players.where({playerKey:randomUUID()}).first();
    console.log("Prisma lookup OK. No records changed.");
  }finally{await store.close();}
}
check().catch(e=>{
  console.error("Connection check failed.",e?.name,typeof e?.code==="number"?e.code:"","Check the URI, DNS, database permissions and network allowlist.");
  process.exitCode=1;
});
