import {existsSync} from "node:fs";
import {fileURLToPath} from "node:url";

const envPath=fileURLToPath(new URL("../.env",import.meta.url));
if(existsSync(envPath)) process.loadEnvFile(envPath);

export function databaseUri(){
  const uri=process.env.MONGODB_URI;
  if(!uri || !/^mongodb(\+srv)?:\/\//.test(uri)) throw Error("Check apps/api/.env");
  return uri;
}
export function config(){
  const port=Number(process.env.PORT || 4000);
  const origin=process.env.WEB_ORIGIN || "http://127.0.0.1:3000";
  const url=new URL(origin);
  if(url.origin!==origin || !["https:","http:"].includes(url.protocol) ||
    (url.protocol!=="https:" && !["127.0.0.1","localhost"].includes(url.hostname))) throw Error("Check WEB_ORIGIN");
  if(!Number.isInteger(port)||port<1||port>65535) throw Error("Check PORT");
  const key=process.env.REPORT_TOKEN;
  if(key && key.length<32) throw Error("REPORT_TOKEN must have at least 32 characters");
  return {origin,port,key,group:process.env.PILOT_GROUP==="pilot"?"pilot":"development"};
}
