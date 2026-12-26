import {MongoMemoryReplSet} from "mongodb-memory-server-core";
import {start} from "./listen";
const replica=await MongoMemoryReplSet.create({replSet:{count:1,ip:"127.0.0.1"}});
await start(replica.getUri("after_you_local"),()=>replica.stop());
