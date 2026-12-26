import {audioRig} from "./audio";
import {createScene} from "./scene";
import {distance,caught,controls,stages,newRun,simulate,step,type Run} from "./run";

export type Mode="menu"|"help"|"play"|"pause"|"clear"|"timeout"|"down"|"lost";
export function snapshot(r:Run,mode:Mode,best:number){
  return {mode,best,level:r.level,stage:r.stage,shield:r.shield,immune:r.immune,collision:r.collision&&r.immune>.55,
    jumpNow:r.shots.some(b=>b.ring&&distance(b,r)>b.range&&distance(b,r)-b.range<7),
    attack:r.attack?.kind,delay:r.attack?.delay??0,score:r.score,cuts:r.cuts,left:Math.max(0,Math.ceil(r.stage.duration-r.time)),
    speed:Math.round(Math.abs(r.speed)*3.6),combo:r.comboTime>0?r.combo:0,cool:r.cooldown,
    wire:!!r.path.length,locked:r.drones.filter(d=>caught(d,r.path,r)).length,
    contacts:r.drones.map(d=>({id:d.id,charging:d.id===r.attack?.owner,x:(d.x-r.x)*Math.cos(r.angle)+(d.z-r.z)*Math.sin(r.angle),
      z:(d.z-r.z)*Math.cos(r.angle)-(d.x-r.x)*Math.sin(r.angle)}))};
}
export type Hud=ReturnType<typeof snapshot>;

export function engine(canvas:HTMLCanvasElement,post:(s:Hud)=>void,initialVolume:number){
 const mobile=window.matchMedia("(pointer: coarse)").matches;
 const scene=createScene(canvas,mobile),sound=audioRig(),listeners=new AbortController();
 let run=newRun(),input=controls(),mode:Mode="menu",best=0,volume=initialVolume;
 const pressed=new Set<string>();
 let drive=0,turn=0;
 function steer(acceleration:number,steering:number){
   if(mode==="play"){drive=acceleration;turn=steering;}
 }
 const opts={signal:listeners.signal};
 window.addEventListener("resize",()=>{dirty=true;},opts);
 function bestKey(){return run.level?"snapline.best."+run.level:"snapline.best";}
 function readBest(){
   try{best=Number(localStorage.getItem(bestKey()))||0;}catch{best=0;}
 }
 try{
   const saved=Number(localStorage.getItem("snapline.level"));
   if(stages[saved])run=newRun(saved);
 }catch{}
 readBest();
 let accumulator=0,frame=0,last=performance.now(),published=0,drag=-1,dirty=true;
 function setVolume(value:number){
   volume=value;
   sound.set(volume,mode==="play"||mode==="menu"||mode==="help");
 }
 function change(next:Mode){
   mode=next;pressed.clear();drive=turn=0;input=controls();drag=-1;last=performance.now();accumulator=0;dirty=true;
   sound.set(volume,mode==="play"||mode==="menu"||mode==="help");
   post(snapshot(run,mode,best));
 }
 function choose(level:number){
   if(!stages[level])return;
   run=newRun(level);readBest();
   try{localStorage.setItem("snapline.level",String(level));}catch{}
   change("menu");
 }
 function start(){
   if(mode==="clear"&&run.level+1<stages.length)choose(run.level+1);
   run=newRun(run.level);scene.draw(run,0,false,true);change("play");
 }
 function pause(){if(mode==="play")change("pause");}
 function toggle(){
   if(mode==="play")pause();
   else if(mode==="pause")change("play");
   else if(mode==="help")change("menu");
 }
 function home(){run=newRun(run.level);change("menu");}
 function key(code:string,down:boolean){
   if(!down){pressed.delete(code);return;}
   if(mode!=="play")return;
   pressed.add(code);
   if(code.startsWith("Shift"))input.boost=true;
   if(code==="KeyE")input.jump=true;
   if(code==="Space")input.wire=true;
 }
 window.addEventListener("keydown",e=>{
   if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
   if(e.code==="Escape"||e.code==="KeyP"){toggle();return;}
   if(e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement && mode!=="play")return;
   if(e.code==="Enter" && ["menu","clear","timeout","down"].includes(mode)){start();return;}
   if(mode==="play"){
     if(e.code==="Space"||e.code.startsWith("Arrow"))e.preventDefault();
     key(e.code,true);
   }
 },opts);
 window.addEventListener("keyup",e=>key(e.code,false),opts);
 window.addEventListener("blur",pause,opts);
 if(mobile)window.matchMedia("(orientation: portrait)").addEventListener("change",pause,opts);
 document.addEventListener("visibilitychange",()=>{
   if(document.hidden){pause();sound.set(0,false);}
   else {last=performance.now();if(mode==="menu"||mode==="help")setVolume(volume);}
 },opts);
 canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();change("lost");},opts);
 canvas.addEventListener("contextmenu",e=>e.preventDefault(),opts);
 canvas.addEventListener("pointerdown",e=>{
   if(mode!=="play")return;
   if(e.button===2){input.jump=true;return;}
   drag=e.pointerId;canvas.setPointerCapture(e.pointerId);
 },opts);
 canvas.addEventListener("pointermove",e=>{
   if(mode==="play" && drag===e.pointerId)input.look+=(e.movementX||0)*.005;
 },opts);
 canvas.addEventListener("lostpointercapture",()=>{drag=-1;},opts);
 function draw(t:number){
   frame=requestAnimationFrame(draw);
   const elapsed=Math.min(.1,Math.max(0,(t-last)/1000));
   if(document.hidden || mode==="lost")return;
   if(mode!=="play" && !dirty && (mode!=="menu" || elapsed<(mobile?1/24:1/30)))return;
   last=t;dirty=false;
   if(mode==="play"){
     accumulator+=elapsed;
     const axis=(a:string,b:string)=>Number(pressed.has(a)||pressed.has(b));
     input.drive=drive||axis("KeyW","ArrowUp")-axis("KeyS","ArrowDown");
     input.turn=turn||axis("KeyD","ArrowRight")-axis("KeyA","ArrowLeft");
     while(accumulator>=step){
       simulate(run,input,(effect,p)=>{
         scene.burst(effect,p);
         const side=(p.x-run.x)*Math.cos(run.angle)+(p.z-run.z)*Math.sin(run.angle);
         sound.cue(effect,side/8);
       });
       input.wire=pressed.has("Space");
       accumulator-=step;
     }
     if(run.result){
       best=Math.max(best,run.score);
       try{localStorage.setItem(bestKey(),String(best));}catch{}
       change(run.result);
     }
     if(t-published>=60){post(snapshot(run,mode,best));published=t;}
   }
   sound.update(run);
   scene.draw(run,elapsed,mode==="menu"||mode==="help");
 }
 draw(performance.now());post(snapshot(run,mode,best));
 return {start,steer,choose,home,pause,toggle,key,setVolume,help:()=>change("help"),
   destroy:()=>{listeners.abort();cancelAnimationFrame(frame);sound.close();scene.dispose();}};
}
export type Engine=ReturnType<typeof engine>;
