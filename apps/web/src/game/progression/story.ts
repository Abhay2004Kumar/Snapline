import {createStore} from "zustand/vanilla";
import {beats,emptyKnock,tap,type Signature,type Surface} from "../guest/signature";
import {chairFor,crossing,initialTrail,panelZ,stamp,undo,type Side,type Trail} from "../puzzles/runner";
import {checkpointSlot,type Part,type SaveStatus} from "./checkpoints";

import {mismatch,type Turn} from "../puzzles/duet";
import {expose,exposures,markX,poseAt,printable,type Exposure,type Pose,type Proof} from "../puzzles/portrait";
import {nearStation,stations} from "./stations";

type Chapter = {
  part:Part;
  near:boolean;
  turns:(Turn|null)[];
  fault:ReturnType<typeof mismatch>;
  beat:Exposure;
  pose:Pose|null;
  proof:Proof|null;
  retaking:boolean;
  opened:boolean;
  playback:"original"|"together"|"echo"|"inside"|"outside";
  lastTap:Surface|null;
  duration:number;
  splits?:number[];
  epilogue:boolean;
  stage:"door"|"runner"|"seated";
  pattern:Signature;
  trail:Trail;
  status:SaveStatus;
  failures:number;
  hints:number;
  hintTier:number;
  pulse:number;
  paced:boolean;
  arrived:boolean;
  settled:boolean;
  restored:boolean;
  replay:boolean;
  rehearsal:Side|null;
};

function first():Chapter {
  return {part:"table",epilogue:false,splits:[],near:false,turns:[null,null,null,null],fault:null,beat:4,pose:null,
    proof:null,retaking:false,opened:false,playback:"original",lastTap:null,duration:0,stage:"door",pattern:emptyKnock(),trail:initialTrail(),status:"ok",
    failures:0,hints:0,hintTier:0,pulse:-1,paced:false,arrived:false,settled:false,
    restored:false,replay:false,rehearsal:null};
}

export function createStory(slot=checkpointSlot()) {
  const store=createStore<Chapter>(first);
  let activeTicks=0;
  let time=0, lastTap=0, pulseEnd=0, run="", loaded=false;
  let queue:{tick:number;index:number}[]=[];
  let reposition:{x:number;z:number;yaw?:number}|null=null;
  let previousZ=3.24;
  let chairTicks=0;
  let endingStart=0;
  let read=false;
  // Session-local test recorder. No input patterns or timestamps leave the device.
  const events:string[]=[];
  function record(event:string) {
    if(store.getState().retaking) return;
    if (events.length>=100) events.shift();
    events.push(event);
  }
  function load() {
    if (!loaded) {
      loaded=true;
      const {data,status}=slot.load();
      store.setState({status});
      if (data) {
        run=data.run;
        read=data.read;
        const seated=!!data.route;
        const p=data.progress;
        const part=p?.part??"table";
        activeTicks=p?.activeTicks??0;
        if (seated) {
          reposition=part==="table"?{x:0,z:-4.94}:stations[part];
          chairTicks=180;
        }
        store.setState({restored:true,part,splits:p?.splits,proof:p?.proof??null,beat:p?.proof?.beat??4,
          turns:p?.turns.length?p.turns:first().turns,duration:activeTicks,
          stage:seated?"seated":"runner",
          pattern:data.signature,trail:{wet:data.route??[],blocked:false},arrived:seated,settled:seated,
          failures:data.failures,hints:data.hints});
      }
    }
    return read;
  }
  function save() {
    const s=store.getState();
    if (s.stage==="door" || s.retaking) return;
    const status=slot.write({version:2,progress:{part:s.part,activeTicks,splits:s.splits,
      turns:s.part==="table"?[]:s.turns as Turn[],
      proof:s.part==="farewell" || s.part==="complete"?s.proof:null},chapter:"flat",run,read,signature:s.pattern,
      route:s.stage==="seated"?s.trail.wet:null,failures:s.failures,hints:s.hints});
    if (status!==s.status) store.setState({status});
  }
  function restart() {
    const status=slot.write(null,true);
    activeTicks=0;
    read=false;
    reposition={x:0,z:3.24};
    previousZ=3.24;
    chairTicks=0;
    queue=[];
    events.length=0;
    store.setState({...first(),status});
  }
  function knock(surface:Surface) {
    const s=store.getState();
    if (s.stage!=="door" || s.replay || s.pattern.taps.length===4) return;
    store.setState({pattern:tap(s.pattern,surface,time-lastTap),pulse:s.pattern.taps.length});
    lastTap=time;
    pulseEnd=time+12;
  }
  function play(playback:Chapter["playback"]="original") {
    const {pattern,replay,paced,arrived,settled}=store.getState();
    if (!pattern.taps.length || replay || (arrived && !settled)) return;
    queue=beats(pattern,paced).map(({tick},index)=>({tick:time+tick+1,index}));
    if(playback==="inside") queue.shift();
    if(playback==="outside") queue.push({tick:queue[3].tick+40,index:4});
    const epilogue=playback==="inside" || playback==="outside";
    if(epilogue) {
      endingStart=time;
      // Let the coat turn before the reply reaches the stairwell.
      for(const beat of queue) beat.tick+=78;
    }
    store.setState({replay:true,pulse:playback==="inside"?0:-1,playback,epilogue});
    pulseEnd=time+12;
  }
  function tick() {
    if (typeof document!=="undefined" && document.hidden) return;
    time++;
    const state=store.getState();
    if(state.part!=="complete" && !state.retaking && state.pattern.taps.length) activeTicks++;
    if (store.getState().arrived && chairTicks<180 && ++chairTicks===180) {
      store.setState({settled:true});
      play();
    }
    if (queue.length && queue[0].tick<=time) {
      const beat=queue.shift()!;
      store.setState({pulse:beat.index});
      pulseEnd=time+12;
    } else if (time>=pulseEnd && store.getState().pulse!==-1) {
      const playback=store.getState().playback;
      store.setState({pulse:-1,replay:queue.length>0 || store.getState().epilogue});
      if(!queue.length){
        if(playback==="together") play("echo");
        if(playback==="echo") advance("archive");
      }
    }
    if(store.getState().epilogue && time-endingStart>=360 && !queue.length && store.getState().pulse===-1) completeEnding();
  }
  function completeEnding(){
    if(!store.getState().epilogue) return;
    queue=[];
    store.setState({pulse:-1,replay:false,epilogue:false});
    advance("complete");
  }
  function enter() {
    const s=store.getState();
    if (s.stage!=="door" || s.pattern.taps.length!==4 || s.replay) return;
    run=crypto.randomUUID();
    store.setState({stage:"runner",pulse:-1,splits:[activeTicks]});
    record("signature_sealed");
    save();
  }
  function commit(next:Trail) {
    const s=store.getState();
    if (s.stage!=="runner" || next===s.trail) return;
    const seated=!!chairFor(next);
    store.setState({trail:next,restored:false,stage:seated?"seated":"runner",
      splits:seated?s.splits?.concat(activeTicks):s.splits,
      failures:s.failures+Number(next.blocked),rehearsal:null});
    if (next.blocked) record("puzzle_failed");
    if (seated) record("puzzle_completed");
    if (seated || next.blocked) save();
  }
  function guide(side:Side) {
    const s=store.getState();
    if (s.stage!=="runner" || s.trail.blocked) return;
    const next=stamp(s.trail,side);
    reposition={x:chairFor(next)?0:side==="L"?-.43:.43,z:panelZ(s.trail.wet.length)};
    commit(next);
  }
  function rewind(all=false) {
    const s=store.getState();
    if (s.stage!=="runner") return;
    const next=all?initialTrail():undo(s.trail);
    const row=next.wet.length-1;
    reposition=row<0?{x:0,z:3.24}:{x:next.wet[row]==="L"?-.43:.43,z:panelZ(row)};
    commit(next);
  }
  function position(x:number,z:number) {
    const s=store.getState();
    if (s.stage==="runner" && !reposition) {
      if (!s.trail.wet.length && z>2.72 && Math.abs(x)>.1) {
        const rehearsal=x>0?"L":"R";
        if (s.rehearsal!==rehearsal) store.setState({rehearsal});
      }
      commit(crossing(s.trail,x,z,previousZ));
    }
    if (s.stage==="seated" && !s.arrived && z< -4.56) {
      queue=[];
      store.setState({arrived:true,replay:false,pulse:-1});
      record("guest_seated");
    }
    if(s.stage==="seated" && !reposition){
      const near=nearStation(s.part,x,z);
      const pose=s.part==="camera"?poseAt(x,z):null;
      if(near!==s.near || pose!==s.pose) store.setState({near,pose});
      if(s.part==="farewell" && s.opened && z>5.08 && x>3.6 && x<5.2 && !s.replay) play("outside");
    }
    previousZ=z;
  }
  function takePosition() {
    const result=reposition;
    reposition=null;
    if(result) previousZ=result.z;
    return result;
  }
  function advance(part:Part) {
    const s=store.getState();
    store.setState({part,near:false,hintTier:0,restored:false,duration:activeTicks,
      splits:s.retaking?s.splits:s.splits?.concat(activeTicks)});
    record(part==="complete"?"chapter_completed":"reached_"+part);
    if(!s.retaking) save();
  }
  function canUse(part:Part) {
    const s=store.getState();
    return s.settled && s.part===part && s.near && !s.replay && !reposition;
  }
  function travel(){
    const s=store.getState();
    if(!s.settled || s.part==="complete" || s.opened) return;
    reposition=stations[s.part];
  }
  function setTurn(i:number,turn:Turn) {
    if(!canUse("table") || !Number.isInteger(i) || i<0 || i>3) return;
    const turns=store.getState().turns.slice();
    turns[i]=turn;
    store.setState({turns,fault:null});
  }
  function duet(){
    if(!canUse("table")) return;
    const s=store.getState();
    const fault=mismatch(s.pattern,chairFor(s.trail)!,s.turns);
    if(fault){
      if(fault.index<0) return;
      store.setState({fault,failures:s.failures+1});
      record("duet_failed");
      save();
    } else play("together");
  }
  function takeRelease(){
    if(canUse("archive")) advance("camera");
  }
  function setBeat(beat:Exposure) {
    if(canUse("camera") && !store.getState().proof && exposures.includes(beat)) store.setState({beat});
  }
  function stand(pose:Pose){
    if(!canUse("camera") || store.getState().proof || (pose!==1 && pose!==2)) return;
    reposition={x:markX(pose),z:2.86,yaw:Math.PI};
    store.setState({pose:null});
  }
  function shoot(){
    const s=store.getState();
    if(!canUse("camera") || !s.pose || s.proof) return;
    const proof=expose(chairFor(s.trail)!,s.turns as Turn[],s.beat,s.pose);
    store.setState({proof});
    if(!printable(proof)) {
      record("portrait_failed");
      store.setState({failures:s.failures+1});
      save();
    }
  }
  function discard(){
    if(canUse("camera")) store.setState({proof:null});
  }
  function insert(){
    const s=store.getState();
    if(!canUse("camera") || !s.proof) return;
    const checked=expose(chairFor(s.trail)!,s.turns as Turn[],s.proof.beat,s.proof.pose);
    if(!printable(checked) || checked.result!==s.proof.result) return;
    advance("farewell");
  }
  function finish(tap?:Surface){
    const s=store.getState();
    if(!canUse("farewell") || s.opened) return;
    if(s.proof?.result==="leave" && !tap) store.setState({opened:true});
    if(s.proof?.result==="stay" && tap){
      store.setState({lastTap:tap});
      play("inside");
    }
  }
  function retake(){
    if(store.getState().part!=="complete") return;
    reposition=stations.camera;
    store.setState({part:"camera",beat:4,retaking:true,opened:false,proof:null,pose:null,
      near:false,restored:false,playback:"original",lastTap:null,hintTier:0});
  }
  function hint() {
    const s=store.getState();
    if (s.stage!=="runner" && (!s.settled || s.part==="complete")) return;
    const tier=(s.hintTier+1)%3;
    store.setState({hintTier:tier,hints:s.hints+Number(tier!==0)});
    if (tier) { record("hint_requested"); save(); }
  }
  return {store,events,load,restart,knock,play:()=>play(),tick,enter,position,guide,rewind,hint,takePosition,
    clock:()=>({runId:run,activeMs:Math.min(86400000,Math.round(activeTicks*1000/60))}),
    travel,setTurn,duet,takeRelease,setBeat,stand,shoot,discard,insert,finish,retake,
    chairSeconds:()=>chairTicks/60,
    endingSeconds:()=>Math.min(6,(time-endingStart)/60),completeEnding,
    markRead(){if(!read){read=true;save();}},
    clearKnock(){
      if(store.getState().stage!=="door") return;
      queue=[];
      store.setState({pattern:emptyKnock(),pulse:-1,replay:false});
    }};
}
export type Story = ReturnType<typeof createStory>;
