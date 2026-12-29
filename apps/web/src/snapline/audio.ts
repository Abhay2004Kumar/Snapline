import type {Run,Effect} from "./run";

// Short synthesized transients. Each tuple describes a resonator's start
// and end frequency, decay time, amplitude, delay and optional waveform.
type Voice=[number,number,number,number,number?,OscillatorType?];
const sounds:Record<Effect,Voice[]>={
  arm:[[460,475,.12,.10],[920,1340,.24,.052,.045]],
  snap:[[1460,260,.095,.115,0,"triangle"],[2040,1200,.14,.05,.023],[240,91,.21,.09]],
  cut:[[142,48,.32,.23],[1140,1120,.28,.08,.015],[1770,1650,.32,.042,.047]],
  dash:[[95,392,.34,.15],[190,788,.36,.062,.016],[122,65,.23,.08,.08]],
  jump:[[235,538,.26,.105],[475,880,.22,.037,.039]],
  land:[[111,58,.145,.145],[298,211,.073,.043,.01,"triangle"]],
  wall:[[205,72,.21,.11,0,"triangle"],[360,119,.12,.07,.018]],
  warn:[[706,726,.135,.105],[706,726,.155,.094,.17]],
  fire:[[1240,192,.17,.125],[660,115,.21,.057,.014,"triangle"]],
  pulse:[[166,53,.48,.17],[320,105,.41,.082,.045],[600,193,.36,.032,.086]],
  hit:[[150,43,.36,.21,0,"triangle"],[334,158,.14,.092],[254,109,.24,.096,.101,"triangle"]]
};

function cockpit(ctx:AudioContext){
  const bus=ctx.createGain(),output=ctx.createGain(),compress=ctx.createDynamicsCompressor();
  output.gain.value=0;
  compress.threshold.value=-15;compress.knee.value=9;compress.ratio.value=5;
  compress.attack.value=.004;compress.release.value=.14;
  bus.connect(compress).connect(output).connect(ctx.destination);

  // Quiet electric drive and cable resonance. No looped noise or proximity buzz.
  function resonator(){
    const osc=ctx.createOscillator(),level=ctx.createGain();
    level.gain.value=0;osc.connect(level).connect(bus);osc.start();
    return (hz:number,gain:number,t:number)=>{
      osc.frequency.setTargetAtTime(hz,t,.09);
      level.gain.setTargetAtTime(gain,t,.07);
    };
  }
  const drive=resonator(),glide=resonator(),wire=resonator();
  let last=-1;
  function update(r:Run,pilotSpeed?:number){
    const t=ctx.currentTime;
    if(t-last<.04)return;
    last=t;
    const speed=Math.min(1.5,Math.abs(pilotSpeed??r.speed)/17);
    const hz=114+41*speed+1.7*Math.sin(t*1.2);
    drive(hz,.024+.007*speed,t);
    glide(hz*2,.006+.009*speed,t);
    wire(334+Math.min(1.8,r.wireTime)*82,r.path.length?.021:0,t);
  }

  let lastCut=-1;
  function cue(type:Effect,side=0){
    const now=ctx.currentTime;
    if(type==="cut"){if(now-lastCut<.06)return;lastCut=now;}
    const pan=ctx.createStereoPanner();
    pan.pan.value=Math.max(-.78,Math.min(.78,side));
    pan.connect(bus);
    for(const [from,to,duration,volume,delay=0,shape="sine"] of sounds[type]){
      const osc=ctx.createOscillator(),gain=ctx.createGain(),t=now+delay;
      osc.type=shape;
      osc.frequency.setValueAtTime(from,t);
      osc.frequency.exponentialRampToValueAtTime(to,t+duration);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(volume,t+.008);
      gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
      osc.connect(gain).connect(pan);osc.start(t);osc.stop(t+duration+.01);
    }
  }
  return {ctx,update,cue,output};
}
export function audioRig(){
  let graph:ReturnType<typeof cockpit>|undefined;
  function set(volume:number,awake:boolean){
    if(!window.AudioContext)return;
    if(awake && volume && !graph){
      try{graph=cockpit(new AudioContext());}catch{return;}
    }
    if(!graph)return;
    const {ctx,output}=graph;
    if(awake && ctx.state==="suspended")void ctx.resume().catch(()=>{});
    output.gain.setTargetAtTime(awake?volume*.88:0,ctx.currentTime,awake?.086:.023);
  }
  return {set,update:(r:Run,speed?:number)=>graph?.update(r,speed),cue:(type:Effect,side:number)=>graph?.cue(type,side),
    close(){void graph?.ctx.close().catch(()=>{});graph=undefined;}};
}
