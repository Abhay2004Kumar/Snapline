import {afterAll,beforeAll,expect,it} from "vitest";
import request from "supertest";
import {MongoMemoryReplSet} from "mongodb-memory-server-core";
import {randomUUID} from "node:crypto";
import {database,day,type Store} from "../src/db";
import {createApp} from "../src/app";
import {summarize} from "../src/report";
import type {Metric} from "@after-you/contracts";

const origin="http://127.0.0.1:3000",key=randomUUID(),group="tests";
let replica:MongoMemoryReplSet,store:Store,app:ReturnType<typeof createApp>;
beforeAll(async()=>{
  replica=await MongoMemoryReplSet.create({replSet:{count:1,ip:"127.0.0.1",args:["--setParameter","ttlMonitorSleepSecs=1"]}});
  store=database(replica.getUri("after_you_test"));
  await store.setup();
  app=createApp(store,{origin,group,key});
},120000);
afterAll(async()=>{await store?.close();await replica?.stop();},30000);
const post=(path:string,cookie="")=>request(app).post("/api/"+path).set("Origin",origin).set("Cookie",cookie);
const registration=()=>({runId:randomUUID(),version:1,analyticsOptIn:true,chapterRevision:"flat-1",buildId:"0.6.0"});
const start=()=>({type:"game_started",eventId:randomUUID(),activeMs:0,payload:{quality:"balanced"}});
const feedback=()=>({version:1,submissionId:randomUUID(),enjoyment:4,difficulty:3,wantsAnother:true,performance:"smooth",comments:"private note"});
async function open(){
  const data=registration();
  const result=await post("sessions").send(data).expect(201);
  const header=result.headers["set-cookie"][0];
  expect(header).toMatch(/HttpOnly.*SameSite=Strict/);
  return {data,sessionId:result.body.sessionId,cookie:header.split(";")[0]};
}
it("creates all unique indexes and shared expiry deadlines",async()=>{
  for(const table of [store.sessions,store.players,store.feedback,store.events]){
    const indexes=await table.indexes();
    expect(indexes.some(i=>i.expireAfterSeconds===0)).toBe(true);
    expect(indexes.some(i=>i.unique)).toBe(true);
  }
});
it("rejects invalid input, foreign origins and large payloads before insertion",async()=>{
  await request(app).post("/api/sessions").send(registration()).expect(403);
  await post("sessions").send({...registration(),analyticsOptIn:false}).expect(400);
  await post("feedback").send("text").expect(415);
  await post("feedback").send({...feedback(),comments:"a".repeat(5000)}).expect(413);
  await post("feedback").send({...feedback(),difficulty:0}).expect(400);
  for(const events of [[{...start(),payload:{knock:[1,2]}}],[{...start(),photo:"x"}],[{...start(),type:"position"}],Array(21).fill(start())]){
    await post("analytics").send({version:1,sessionId:randomUUID(),events}).expect(400);
  }
  await request(app).get("/api/missing").expect(404);
  const limited=createApp(store,{origin,group,limit:1});
  await request(limited).get("/api/health").expect(200);
  await request(limited).get("/api/health").expect("Retry-After",/\d+/).expect(429);
});
it("resumes only the owner, deduplicates concurrent writes and revokes the credential",async()=>{
  const a=await open(),b=await open();
  await post("sessions",b.cookie).send(a.data).expect(404);
  const next=registration();
  const opened=await Promise.all([1,2].map(()=>post("sessions",a.cookie).send(next)));
  expect(opened.map(x=>x.status).sort()).toEqual([200,201]);
  expect(opened[0].body.sessionId).toBe(opened[1].body.sessionId);
  const event=start(),data={version:1,sessionId:a.sessionId,events:[event]};
  await post("analytics").send(data).expect(401);
  await post("analytics",b.cookie).send(data).expect(404);
  const accepted=await Promise.all([1,2].map(()=>post("analytics",a.cookie).send(data).expect(200)));
  expect(accepted.flatMap(r=>r.body.accepted)).toEqual([event.eventId]);
  await post("analytics",a.cookie).send({...data,events:[{...event,activeMs:1}]}).expect(409);
  const end={type:"game_completed",activeMs:8900,eventId:randomUUID(),payload:{}};
  const retry={...data,events:[end,event,start()]};
  const saved=await post("analytics",a.cookie).send(retry).expect(200);
  expect(saved.body.duplicates).toHaveLength(2);
  await post("analytics",a.cookie).send(retry).expect(200);
  expect(await store.events.countDocuments({sessionId:a.sessionId})).toBe(2);
  await request(app).delete("/api/sessions").set("Origin",origin).set("Cookie",a.cookie).expect(204);
  await post("analytics",a.cookie).send(data).expect(401);
  await post("sessions",a.cookie).send(a.data).expect(404);
});
it("accepts standalone and owned receipts exactly once and protects reports",async()=>{
  const a=await open();
  const data={...feedback(),sessionId:a.sessionId};
  await post("feedback").send(data).expect(401);
  await post("feedback",a.cookie).send(data).expect(201);
  await post("feedback",a.cookie).send(data).expect(200);
  await post("feedback",a.cookie).send({...data,enjoyment:1}).expect(409);
  await post("feedback").send(feedback()).expect(201);
  const report=()=>request(app).get("/api/reports/summary");
  await report().set("Cookie",a.cookie).expect(401);
  await report().set("Authorization","Bearer incorrect").expect(403);
  await report().query({from:"2000-01-01T00:00:00Z"}).set("Authorization","Bearer "+key).expect(400);
  const result=await report().set("Authorization","Bearer "+key).expect(200).expect("Cache-Control",/no-store/);
  expect(result.body.linked.count).toBe(1);
  expect(result.body.standalone.count).toBe(1);
  expect(result.text).not.toContain("private note");
  expect(result.text).not.toContain(a.sessionId);
});
it("counts distinct profiles, completion, restart and abandonment, then reopens a run",()=>{
  const now=new Date(),from=new Date(+now-day*3);
  const runs=["a","b","c"].map((sessionId,i)=>({sessionId,playerKey:i===2?"other":"same",lastSeenAt:from}));
  const rows:(Metric & {sessionId:string})[]=runs.map(r=>({...start(),sessionId:r.sessionId,type:"game_started",payload:{quality:"balanced"}}));
  function finish(sessionId:string){rows.unshift({sessionId,eventId:randomUUID(),activeMs:100,type:"game_completed",payload:{}});}
  finish("a");
  rows.push({sessionId:"b",eventId:randomUUID(),activeMs:50,type:"player_restarted",payload:{lastCheckpoint:"entrance"}},
    {sessionId:"c",eventId:randomUUID(),activeMs:60,type:"checkpoint_reached",payload:{checkpoint:"answered"}});
  const read=()=>summarize(runs,rows,[],from,now,now);
  expect(read()).toMatchObject({profiles:2,starts:3,completed:1,restarted:1,inactive:1,abandoned:{answered:1}});
  finish("c");
  expect(read()).toMatchObject({completed:2,inactive:0,medianMs:100});
});

it("expires the profile, run, events and linked receipt on the isolated replica",async()=>{
  const a=await open();
  const sessionId=a.sessionId;
  await post("analytics",a.cookie).send({version:1,sessionId,events:[start()]}).expect(200);
  await post("feedback",a.cookie).send({...feedback(),sessionId}).expect(201);
  const run=await store.sessions.findOne({sessionId});
  expect(run?.expiresAt.getTime()).toBe(run!.startedAt.getTime()+30*day);
  const playerKey=run!.playerKey;
  const expiry={$set:{expiresAt:new Date(Date.now()-day)}};
  await Promise.all([
    store.sessions.updateOne({sessionId},expiry),store.players.updateOne({playerKey},expiry),
    store.events.updateMany({sessionId},expiry),store.feedback.updateMany({sessionId},expiry)
  ]);
  await expect.poll(async()=>Promise.all([
    store.players.countDocuments({playerKey}),store.sessions.countDocuments({sessionId}),
    store.events.countDocuments({sessionId}),store.feedback.countDocuments({sessionId})
  ]),{timeout:15000,interval:250}).toEqual([0,0,0,0]);
},20000);
