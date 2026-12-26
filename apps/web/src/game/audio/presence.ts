import type {Session} from "@/store/gameView";
import {chairFor,opposite} from "../puzzles/runner";
import {guestAt} from "../puzzles/portrait";
import type {Turn} from "../puzzles/duet";

type Snapshot=ReturnType<Session["story"]["store"]["getState"]>;

// A continuous, non-musical spatial cue. Crossing the rug moves the guest's
// breath to the opposite ear. At the camera it follows the chosen exposure.
export function bearing(s:Snapshot){
  if(s.part!=="table" && s.part!=="archive"){
    const mark=guestAt(chairFor(s.trail)!,s.turns as Turn[],s.beat);
    return (mark-1.5)*.52;
  }
  const step=s.trail.wet.at(-1);
  const side=step?opposite(step):s.rehearsal;
  return side==="L"?-.62:side==="R"?.62:0;
}
function createBus(ctx:AudioContext){
  const master=ctx.createGain();
  master.gain.value=0;
  master.connect(ctx.destination);
  const panner=ctx.createStereoPanner();
  panner.connect(master);
  const air=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
  const samples=air.getChannelData(0);
  for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
  function breath(frequency:number,q:number) {
    const noise=ctx.createBufferSource();
    noise.buffer=air; noise.loop=true;
    const filter=ctx.createBiquadFilter();
    filter.type="bandpass"; filter.frequency.value=frequency; filter.Q.value=q;
    const gain=ctx.createGain();
    gain.gain.value=0;
    noise.connect(filter).connect(gain).connect(panner);
    noise.start();
    return {gain:gain.gain,freq:filter.frequency};
  }
  const body=breath(370,1.7);
  const mouth=breath(940,3.5);
  const cue=breath(600,2);
  const cycle=ctx.createOscillator();
  cycle.frequency.value=.19;
  const movement=ctx.createGain();
  movement.gain.value=0;
  cycle.connect(movement).connect(body.gain);
  cycle.connect(mouth.freq);
  cycle.start();
  function accent(center:number,level:number,duration:number) {
    const t=ctx.currentTime;
    cue.freq.setValueAtTime(center,t);
    cue.gain.cancelScheduledValues(t);
    cue.gain.setTargetAtTime(level,t,.009);
    cue.gain.setTargetAtTime(0,t+.034,duration/5);
  }
  function update(game:Session,s:Snapshot,prev?:Snapshot){
    const {presence,cues,muted}=game.options.store.getState();
    const mode=game.view.getState().mode;
    const quiet=muted || mode==="pause" || document.hidden || s.part==="complete";
    const t=ctx.currentTime;
    master.gain.setTargetAtTime(quiet?0:.78,t,.014);
    const strength=presence*(s.arrived?1:s.trail.wet.length?.77:.36);
    panner.pan.setTargetAtTime(bearing(s),t,.126);
    body.gain.setTargetAtTime(strength*.59,t,.2);
    movement.gain.setTargetAtTime(strength*.53,t,.25);
    mouth.gain.setTargetAtTime(strength*.12,t,.16);
    cycle.frequency.setTargetAtTime(s.trail.blocked || s.fault ? .38 : s.arrived?.23:.16,t,.35);
    if(!prev || quiet) return;
    // Material selection changes the vocal tract of the same unseen guest.
    if(s.pulse>=0 && s.pulse!==prev.pulse){
      const surface=s.pulse===0 && s.playback==="inside"?s.lastTap:s.pattern.taps[s.pulse];
      accent(surface==="wood"?295:1560,cues*.85,.28);
    } else if(s.trail!==prev.trail || s.pose!==prev.pose || s.beat!==prev.beat) {
      accent(s.trail.blocked?140:490,cues*.52,.48);
    } else if(s.proof!==prev.proof || s.arrived!==prev.arrived || s.fault!==prev.fault || s.part!==prev.part) {
      accent(s.proof?1750:210,cues*.64,.69);
    }
  }
  return {ctx,update};
}
export function bindPresence(game:Session) {
  let bus:ReturnType<typeof createBus>|undefined;
  const abort=new AbortController();
  const opts={signal:abort.signal,capture:true};
  const refresh=()=>bus?.update(game,game.story.store.getState());
  function unlock(){
    if(!window.AudioContext || game.options.store.getState().muted) return;
    try {
      if(!bus) bus=createBus(new AudioContext());
      if(bus.ctx.state==="suspended") void bus.ctx.resume().catch(()=>{});
      refresh();
    } catch { /* Visual feedback always works even with audio disabled. */ }
  }
  window.addEventListener("pointerdown",unlock,opts);
  window.addEventListener("keydown",unlock,opts);
  document.addEventListener("visibilitychange",refresh,opts);
  const subscriptions=[
    game.options.store.subscribe((s,p)=>{if(p.muted && !s.muted) unlock();refresh();}),
    game.view.subscribe((s,p)=>{if(s.mode!==p.mode) refresh();}),
    game.story.store.subscribe((s,prev)=>bus?.update(game,s,prev))
  ];
  return ()=>{
    abort.abort();
    subscriptions.forEach(stop=>stop());
    if(bus) void bus.ctx.close().catch(()=>{});
  };
}
