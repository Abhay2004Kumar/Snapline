import {createStore} from "zustand/vanilla";
import type {Metric,Station,Milestone,Registration,Batch,Submission} from "@after-you/contracts";
import type {Story} from "@/game/progression/story";
import type {preferences} from "@/game/settings";

type Envelope<T>=T extends Metric?Pick<T,"type"|"payload">:never;
type Notice=Envelope<Metric>;
const consent="tim.after-you.reporting";
const pending="revoking";
const read=()=>{try{return localStorage.getItem(consent);}catch{return null;}};
function remember(value:string|null){
  try{if(value) localStorage.setItem(consent,value);else localStorage.removeItem(consent);}catch{}
}
class DeliveryError extends Error{
  constructor(readonly status:number,readonly retryAfter=0){super("Delivery failed");}
}
async function send<T>(path:string,body?:Registration|Batch|Submission,signal?:AbortSignal){
  const timeout=AbortSignal.timeout(9000);
  const response=await fetch("/api/"+path,{
    method:body?"POST":"DELETE",credentials:body && "submissionId" in body && !body.sessionId?"omit":"same-origin",keepalive:true,
    signal:signal?AbortSignal.any([timeout,signal]):timeout,
    headers:body?{"Content-Type":"application/json"}:{},body:JSON.stringify(body)
  });
  if(!response.ok) throw new DeliveryError(response.status,Number(response.headers.get("Retry-After"))*1000);
  return response.status===204?undefined as T:await response.json() as T;
}
export async function feedback(data:Submission){
  const result=await send<{submissionId:string}>("feedback",data);
  if(result.submissionId!==data.submissionId) throw new DeliveryError(503);
}
function channel(runId:string,signal:AbortSignal){
  let sessionId="",busy:Promise<void>|undefined,retry=0,wake=0,diagnostics=0;
  let queue:Metric[]=[];
  async function drain(){
    if(!sessionId) sessionId=(await send<{sessionId:string}>("sessions",{
      version:1,analyticsOptIn:true,runId,chapterRevision:"flat-1",buildId:"0.6.0"
    },signal)).sessionId;
    while(!signal.aborted && queue.length){
      const events=queue.slice(0,20);
      try{
        const ack=await send<{accepted:string[];duplicates:string[]}>("analytics",{version:1,sessionId,events},signal);
        const ids=new Set([...ack.accepted,...ack.duplicates]);
        if(events.some(e=>!ids.has(e.eventId))) throw new DeliveryError(503);
      }catch(err){
        if(!(err instanceof DeliveryError) || ![400,409,413,415].includes(err.status)) throw err;
        diagnostics+=events.length;
      }
      queue=queue.filter(e=>!events.includes(e));
      retry=0;
    }
  }
  function flush(){
    if(busy || signal.aborted || Date.now()<wake || retry>4) return busy;
    if(sessionId && !queue.length) return;
    busy=drain().catch(error=>{
      if(signal.aborted) return;
      if(error instanceof DeliveryError && error.status<500 && error.status!==429){
        diagnostics+=queue.length;queue=[];retry=5;return;
      }
      const delay=Math.max(1000*2**retry++,error.retryAfter||0);
      wake=Date.now()+delay;
      if(retry<=4) window.setTimeout(flush,delay+10);
    }).finally(()=>{busy=undefined;});
    return busy;
  }
  signal.addEventListener("abort",()=>{queue=[];},{once:true});
  function add(event:Metric){
    if(signal.aborted || retry>4) return;
    if(queue.length>=100){
      const index=queue.findIndex(e=>!["game_started","game_completed","checkpoint_reached","puzzle_completed"].includes(e.type));
      if(index<0) return;
      queue.splice(index,1);
    }
    queue.push(event);
    if(queue.length>=10 || ["checkpoint_reached","game_completed","player_restarted"].includes(event.type)) void flush();
  }
  return {add,flush,id:()=>sessionId,dropped:()=>diagnostics};
}

export function reporting(story:Story,options:ReturnType<typeof preferences>){
  const state=createStore(()=>({enabled:false,revoking:false}));
  let transport:ReturnType<typeof channel>|undefined;
  let cancel=new AbortController();
  let last:Milestone="entrance",heartbeat=0,finished=false,revoking=false;
  let proofId="",duetId="";
  const started=new Map<Station,{at:number;failures:number;stuck:boolean}>();
  function emit(event:Notice){
    if(!transport || finished || story.store.getState().retaking) return;
    transport.add({...event,activeMs:story.clock().activeMs,eventId:crypto.randomUUID()});
  }
  function checkpoint(checkpoint:Milestone){
    last=checkpoint;
    emit({type:"checkpoint_reached",payload:{checkpoint}});
  }
  function begin(station:Station){
    if(started.has(station)) return;
    started.set(station,{at:story.clock().activeMs,failures:0,stuck:false});
    emit({type:"puzzle_started",payload:{station}});
  }
  function attempt(station:Station,reason?:"blocked"|"phrase"|"framing"){
    begin(station);
    const attemptId=crypto.randomUUID();
    emit({type:"puzzle_attempted",payload:{station,attemptId}});
    if(reason){
      started.get(station)!.failures++;
      emit({type:"puzzle_failed",payload:{station,attemptId,reason}});
    }
    return attemptId;
  }
  function complete(station:Station,attemptId:string){
    if(attemptId) emit({type:"puzzle_completed",payload:{station,attemptId}});
    started.delete(station);
  }
  function open(fresh:boolean){
    const s=story.store.getState();
    const {runId,activeMs}=story.clock();
    if(!runId || s.stage==="door" || s.retaking || transport || state.getState().revoking) return;
    if(fresh){
      if(!state.getState().enabled) return;
      remember(runId);
    } else if(read()!==runId) return;
    state.setState({enabled:true});
    transport=channel(runId,cancel.signal);
    finished=s.part==="complete";
    heartbeat=activeMs;
    last=s.stage==="runner"?"entrance":({table:"seated",archive:"answered",camera:"release",farewell:"proof",complete:"complete"} as const)[s.part];
    if(fresh){
      emit({type:"game_started",payload:{quality:options.store.getState().quality}});
      checkpoint("entrance");
    }else if(!finished) void transport.flush();
  }
  function disable(){
    cancel.abort();cancel=new AbortController();transport=undefined;started.clear();
    state.setState({enabled:false});
  }
  async function revoke(){
    if(revoking || read()!==pending && !state.getState().revoking) return;
    revoking=true;
    try{
      await send("sessions");
      if(read()===pending) remember(null);
      state.setState({revoking:false});
    }catch{/* Retry on reconnect or the next visit. */}
    finally{revoking=false;}
  }
  function choose(value:boolean){
    if(value){
      if(story.store.getState().stage==="door" && !state.getState().revoking) state.setState({enabled:true});
    } else {
      const active=Boolean(transport || read());
      disable();
      if(active){remember(pending);state.setState({revoking:true});void revoke();}
    }
  }
  function bind(){
    if(read()===pending){state.setState({revoking:true});void revoke();}
    open(false);
    const unbind=story.store.subscribe((s,p)=>{
      if(p.stage==="door" && s.stage==="runner") open(true);
      if(!transport || finished || s.retaking || s.stage==="door") return;
      if(s.trail!==p.trail && s.trail.wet.length>p.trail.wet.length) begin("runner");
      if(s.trail.blocked && !p.trail.blocked) attempt("runner","blocked");
      if(s.stage==="seated" && p.stage==="runner"){
        complete("runner",attempt("runner"));checkpoint("seated");
      }
      if(s.turns!==p.turns && s.part==="table") begin("duet");
      if(s.fault && s.failures>p.failures) attempt("duet","phrase");
      if(s.replay && !p.replay && s.playback==="together") duetId=attempt("duet");
      if(s.part==="camera" && (s.pose!==p.pose || s.beat!==p.beat)) begin("portrait");
      if(s.proof && !p.proof && s.part==="camera") proofId=attempt("portrait",s.failures>p.failures?"framing":undefined);
      if(s.hints>p.hints && s.hintTier && (s.stage==="runner" || s.part==="table" || s.part==="camera")){
        const station=s.stage==="runner"?"runner":s.part==="table"?"duet":"portrait";
        begin(station);
        emit({type:"hint_requested",payload:{station,tier:s.hintTier===1?1:2}});
      }
      if(p.part!==s.part){
        if(s.part==="archive"){complete("duet",duetId);checkpoint("answered");}
        if(s.part==="camera") checkpoint("release");
        if(s.part==="farewell"){complete("portrait",proofId);checkpoint("proof");}
        if(s.part==="complete"){checkpoint("complete");emit({type:"game_completed",payload:{}});finished=true;}
      }
    });
    const flush=()=>{void transport?.flush();};
    const timer=window.setInterval(()=>{
      if(!transport || finished) return;
      const t=story.clock().activeMs;
      if(t-heartbeat>=60000){heartbeat=t;emit({type:"session_active",payload:{lastCheckpoint:last}});}
      for(const [station,progress] of started){
        if(!progress.stuck && progress.failures>=3 && t-progress.at>=90000){
          progress.stuck=true;
          emit({type:"player_stuck",payload:{station,failureCount:progress.failures,interval:"90s+"}});
        }
      }
      flush();
    },5000);
    function sync(e:StorageEvent){
      if(e.key!==consent) return;
      if(e.newValue===pending || !e.newValue || (transport && e.newValue!==story.clock().runId)) disable();
      state.setState({revoking:e.newValue===pending});
    }
    window.addEventListener("storage",sync);
    window.addEventListener("online",revoke);
    window.addEventListener("pagehide",flush);
    return ()=>{
      flush();unbind();window.clearInterval(timer);
      window.removeEventListener("storage",sync);
      window.removeEventListener("online",revoke);
      window.removeEventListener("pagehide",flush);
    };
  }
  return {state,bind,choose,sessionId:async()=>{
    const active=transport;
    await active?.flush();
    return active===transport?active?.id()||undefined:undefined;
  },pause(reason:"menu"|"hidden"|"blur"|"lockLost"){
    emit({type:"game_paused",payload:{reason}});
    if(reason==="hidden") void transport?.flush();
  },restart(){
    emit({type:"player_restarted",payload:{lastCheckpoint:last}});
    transport=undefined;started.clear();finished=false;proofId="";duetId="";
    state.setState({enabled:false});
  }};
}
