import {attachRooms} from "./rooms";
import {createApp} from "./app";
import {database} from "./db";
import {config} from "./config";

export async function start(uri:string,stop?:()=>Promise<unknown>){
  const settings=config();
  const store=database(uri);
  try{
    await store.setup();
    const host=process.env.RENDER==="true"?"0.0.0.0":"127.0.0.1";
    const server=createApp(store,settings).listen(settings.port,host);
    await new Promise<void>((resolve,reject)=>{
      server.once("listening",resolve);
      server.once("error",reject);
    });
    console.log("After You API listening on",host,settings.port,"for",settings.group);
    const stopRooms=attachRooms(server,settings.origin);
    const shutdown=()=>{stopRooms();server.close(async()=>{await store.close();await stop?.();});};
    process.once("SIGTERM",shutdown);
    process.once("SIGINT",shutdown);
  }catch{
    await store.close();
    await stop?.();
    throw Error("Check the API port, MongoDB permissions and indexes.");
  }
}
