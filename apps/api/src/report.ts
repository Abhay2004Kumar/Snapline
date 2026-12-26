import {stations,milestones,type Metric,type Report,type Ratings,type Submission} from "@after-you/contracts";
import {day,type Store,type Run} from "./db";
const mean=(list:number[])=>list.length?Math.round(list.reduce((a,b)=>a+b,0)/list.length):null;
function ratings(rows:Submission[]):Ratings{
  const counts=(field:"enjoyment"|"difficulty")=>[1,2,3,4,5].map(i=>rows.filter(r=>r[field]===i).length);
  return {count:rows.length,enjoyment:counts("enjoyment"),difficulty:counts("difficulty"),
    favorites:stations.map(s=>rows.filter(r=>r.favoritePuzzle===s).length),
    yes:rows.filter(r=>r.wantsAnother).length,
    performance:["smooth","occasional","frequent"].map(s=>rows.filter(r=>r.performance===s).length)};
}
type History=Pick<Run,"sessionId"|"playerKey"|"lastSeenAt">;
export function summarize(runs:History[],events:(Metric & {sessionId:string})[],feedback:Submission[],from:Date,to:Date,now:Date):Report{
  const histories=new Map<string,Metric[]>();
  for(const event of events){
    const list=histories.get(event.sessionId)??[];
    list.push(event);
    histories.set(event.sessionId,list);
  }
  const profiles=new Set<string>();
  const durations={completed:[] as number[],restarted:[] as number[],inactive:[] as number[]};
  const abandoned:Record<string,number>={};
  const puzzles:Report["puzzles"]=stations.map(station=>({station,started:0,completed:0,attempts:0,
    solvedAttempts:0,failed:0,hinted:0,hints:[0,0],stuck:0}));
  let starts=0,ongoing=0;
  for(const run of runs){
    const list=histories.get(run.sessionId)??[];
    if(!list.some(e=>e.type==="game_started")) continue;
    starts++;
    profiles.add(run.playerKey);
    const duration=list.reduce((max,e)=>Math.max(max,e.activeMs),0);
    if(list.some(e=>e.type==="game_completed")) durations.completed.push(duration);
    else if(list.some(e=>e.type==="player_restarted")) durations.restarted.push(duration);
    else if(+now-run.lastSeenAt.getTime()>=day){
      durations.inactive.push(duration);
      const stage=milestones.filter(m=>list.some(e=>e.type==="checkpoint_reached" && e.payload.checkpoint===m)).at(-1)??"unknown";
      abandoned[stage]=(abandoned[stage]??0)+1;
    }else ongoing++;
    for(const puzzle of puzzles){
      const at=list.filter(e=>"station" in e.payload && e.payload.station===puzzle.station);
      if(!at.some(e=>e.type==="puzzle_started")) continue;
      puzzle.started++;
      const attempts=new Set(at.flatMap(e=>e.type==="puzzle_attempted"?[e.payload.attemptId]:[])).size;
      puzzle.attempts+=attempts;
      if(at.some(e=>e.type==="puzzle_completed")){puzzle.completed++;puzzle.solvedAttempts+=attempts;}
      puzzle.failed+=at.filter(e=>e.type==="puzzle_failed").length;
      if(at.some(e=>e.type==="hint_requested")) puzzle.hinted++;
      if(at.some(e=>e.type==="player_stuck")) puzzle.stuck++;
      for(const e of at) if(e.type==="hint_requested") puzzle.hints[e.payload.tier-1]++;
    }
  }
  const sorted=durations.completed.sort((a,b)=>a-b);
  const n=sorted.length;
  return {from:from.toISOString(),to:to.toISOString(),starts,profiles:profiles.size,
    completed:n,restarted:durations.restarted.length,inactive:durations.inactive.length,ongoing,
    untracked:runs.length-starts,abandoned,puzzles,
    medianMs:n?mean([sorted[Math.floor((n-1)/2)],sorted[Math.floor(n/2)]]):null,
    meanMs:{completed:mean(sorted),restarted:mean(durations.restarted),inactive:mean(durations.inactive)},
    linked:ratings(feedback.filter(f=>f.sessionId)),standalone:ratings(feedback.filter(f=>!f.sessionId))};
}
export async function report(store:Store,group:string,from:Date,to:Date,now:Date){
  const window={$gte:from,$lt:to};
  const runs=await store.sessions.find({group,startedAt:window,expiresAt:{$gt:now}}).toArray();
  const ids=runs.map(r=>r.sessionId);
  const [events,feedback]=await Promise.all([
    store.events.find({sessionId:{$in:ids},expiresAt:{$gt:now}}).toArray(),
    store.feedback.find({group,createdAt:window,expiresAt:{$gt:now}},{projection:{comments:0}}).toArray()
  ]);
  return summarize(runs,events,feedback,from,to,now);
}
