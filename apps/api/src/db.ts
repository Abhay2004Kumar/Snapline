import {MongoClient} from "mongodb";
import mongo from "@prisma/orm-mongo/runtime";
import {defineContract} from "@prisma/orm-mongo/contract-builder";
import type {Metric,Submission} from "@after-you/contracts";

export const day=86_400_000;
export const retention=30*day;
const contract=defineContract({},({field,model,type})=>{
  const id=()=>field.scalar(type.ObjectId()).mongo({field:"_id"});
  const str=()=>field.scalar(type.String());
  const date=()=>field.scalar(type.DateJsDate());
  return {models:{
    Player:model("Player",{collection:"ay_players",fields:{
      id:id(),playerKey:str(),digest:str(),createdAt:date(),expiresAt:date()
    }}),
    Session:model("Session",{collection:"ay_sessions",fields:{
      id:id(),runId:str(),sessionId:str(),playerKey:str(),group:str(),buildId:str(),chapterRevision:str(),
      startedAt:date(),lastSeenAt:date(),expiresAt:date()
    }})
  }};
});
export type Run={sessionId:string;playerKey:string;runId:string;group:string;buildId:string;chapterRevision:string;
  startedAt:Date;lastSeenAt:Date;expiresAt:Date};
export type Row=Metric & {sessionId:string;dedupeKey:string;receivedAt:Date;expiresAt:Date};
export type ResponseRow=Submission & {createdAt:Date;expiresAt:Date;group:string};

export function database(uri:string){
  const client=new MongoClient(uri,{maxPoolSize:8,serverSelectionTimeoutMS:8000,connectTimeoutMS:8000});
  const db=client.db();
  if(["admin","config","local","test"].includes(db.databaseName)) throw Error("Choose a dedicated database");
  const prisma=mongo({mongoClient:client,dbName:db.databaseName,contract,log:{
    info(){}, warn(){}, error(){console.error("Prisma operation failed");}
  }});
  const players=db.collection("ay_players");
  const sessions=db.collection<Run>("ay_sessions");
  const events=db.collection<Row>("ay_events");
  const feedback=db.collection<ResponseRow>("ay_feedback");
  async function setup(){
    const expiry={key:{expiresAt:1 as const},expireAfterSeconds:0};
    // Only additive indexes on this application's collections. Never push a schema over a shared database.
    await Promise.all([
      players.createIndexes([{key:{playerKey:1},unique:true},{key:{digest:1},unique:true},expiry]),
      sessions.createIndexes([{key:{sessionId:1},unique:true},{key:{runId:1},unique:true},
        {key:{group:1,startedAt:1}},{key:{playerKey:1,startedAt:1}},expiry]),
      events.createIndexes([{key:{sessionId:1,eventId:1},unique:true},{key:{sessionId:1,dedupeKey:1},unique:true},
        {key:{sessionId:1,activeMs:1}},expiry]),
      feedback.createIndexes([{key:{submissionId:1},unique:true},{key:{group:1,createdAt:1}},{key:{sessionId:1}},expiry])
    ]);
  }
  async function close(){await prisma.close();await client.close();}
  return {client,db,orm:prisma.orm,players,sessions,events,feedback,setup,close};
}
export type Store=ReturnType<typeof database>;
