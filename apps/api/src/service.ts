import {createHash,randomBytes,randomUUID} from "node:crypto";
import {isDeepStrictEqual} from "node:util";
import type {Batch,Metric,Registration,Submission} from "@after-you/contracts";
import {type Store,type Run,retention} from "./db";

export class Problem extends Error {
  constructor(readonly status:number,code:string){super(code);}
}
export const digest=(key:string)=>createHash("sha256").update(key).digest("hex");
const unique=(e:unknown)=>e instanceof Error && "code" in e && e.code===11000;
const conflict=()=>new Problem(409,"id_conflict");

function key(event:Metric){
  switch(event.type){
    case "game_started": case "game_completed":case "player_restarted":return event.type;
    case "puzzle_started":case "puzzle_completed":case "player_stuck":return event.type+"/"+event.payload.station;
    case "checkpoint_reached":return "checkpoint/"+event.payload.checkpoint;
    case "puzzle_attempted":case "puzzle_failed":return event.type+"/"+event.payload.attemptId;
    default:return event.eventId;
  }
}

export function services(store:Store,group:string){
  async function identify(token:string|undefined){
    if(!token || !/^[a-f0-9]{64}$/.test(token)) return null;
    const player=await store.orm.ay_players.where({digest:digest(token)}).first();
    return player && player.expiresAt>new Date()?player.playerKey:null;
  }
  async function owned(sessionId:string,token?:string){
    const playerKey=await identify(token);
    if(!playerKey) throw new Problem(401,"consent_required");
    const run=await store.orm.ay_sessions.where({sessionId,playerKey,group}).first();
    if(!run || run.expiresAt<=new Date()) throw new Problem(404,"session_unavailable");
    return run;
  }
  async function open(input:Registration,token?:string){
    const now=new Date(),expiresAt=new Date(+now+retention);
    let playerKey=await identify(token);
    const {runId,buildId,chapterRevision}=input;
    const existing=await store.orm.ay_sessions.where({runId}).first();
    function resume(row:Run){
      if(!playerKey || row.playerKey!==playerKey || row.group!==group || row.expiresAt<=now)
        throw new Problem(404,"session_unavailable");
      return {status:200,sessionId:row.sessionId,credential:undefined};
    }
    if(existing) return resume(existing);
    let credential:string|undefined;
    if(!playerKey){
      credential=randomBytes(32).toString("hex");
      playerKey=randomUUID();
      await store.orm.ay_players.create({playerKey,digest:digest(credential),createdAt:now,expiresAt});
    } else {
      await store.players.updateOne({playerKey},{$max:{expiresAt}});
    }
    const sessionId=randomUUID();
    try{
      await store.orm.ay_sessions.create({sessionId,runId,buildId,chapterRevision,playerKey,group,
        startedAt:now,lastSeenAt:now,expiresAt});
    }catch(error){
      // A concurrent registration can win the unique runId race.
      const winner=await store.sessions.findOne({runId});
      if(!winner) throw error;
      if(credential && winner.playerKey!==playerKey) await store.players.deleteOne({playerKey});
      return resume(winner);
    }
    return {status:201,sessionId,credential};
  }
  async function ingest({sessionId,events}:Batch,token?:string){
    const run=await owned(sessionId,token);
    const accepted:string[]=[],duplicates:string[]=[];
    const receivedAt=new Date();
    const ids=new Map<string,Metric>();
    for(const e of events){
      if(ids.has(e.eventId) && !isDeepStrictEqual(e,ids.get(e.eventId))) throw conflict();
      ids.set(e.eventId,e);
    }
    for(const e of ids.values()){
      const dedupeKey=key(e);
      try{
        await store.events.insertOne({...e,dedupeKey,receivedAt,sessionId,expiresAt:run.expiresAt});
        accepted.push(e.eventId);
      }catch(error){
        if(!unique(error)) throw error;
        const prior=await store.events.findOne({sessionId,eventId:e.eventId});
        if(prior && (prior.type!==e.type || prior.activeMs!==e.activeMs ||
          !isDeepStrictEqual(prior.payload,e.payload))) throw conflict();
        duplicates.push(e.eventId);
      }
    }
    if(accepted.length) await store.sessions.updateOne({sessionId},{$max:{lastSeenAt:receivedAt}});
    return {accepted,duplicates};
  }
  async function submit(input:Submission,token?:string){
    if(input.sessionId) await owned(input.sessionId,token);
    const createdAt=new Date();
    try{
      await store.feedback.insertOne({...input,group,createdAt,expiresAt:new Date(+createdAt+retention)});
      return 201;
    }catch(error){
      if(!unique(error)) throw error;
      const prior=await store.feedback.findOne({submissionId:input.submissionId},{projection:{_id:0,createdAt:0,expiresAt:0}});
      if(!isDeepStrictEqual(prior,{...input,group})) throw conflict();
      return 200;
    }
  }
  async function revoke(token?:string){
    if(token) await store.players.deleteOne({digest:digest(token)});
  }
  return {open,ingest,submit,revoke};
}
