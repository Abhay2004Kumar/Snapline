import {connect,emptyRoom,interpolate,type Online} from "./network";
import type {ServerMessage} from "@after-you/contracts/room";
import {audioRig} from "./audio";
import {createScene} from "./scene";
import {distance,caught,controls,stages,newMatch,newRun,simulate,step,type Run} from "./run";

export type Mode="menu"|"rooms"|"help"|"play"|"pause"|"clear"|"timeout"|"down"|"lost";
export function snapshot(r:Run,mode:Mode,best:number,online?:Online){
  const drone=online&&online.room?.rider!==online.self?r.drones.find(d=>d.id===online.self):undefined;
  const pilot=drone?.pilot;
  const center=drone??r,angle=pilot?.angle??r.angle;
  const contacts=r.drones.filter(d=>d.id!==drone?.id&&!d.pilot?.spawn).map(d=>({id:d.id,x:d.x,z:d.z}));
  if(pilot)contacts.push({id:-1,x:r.x,z:r.z});
  const reload=pilot?Math.max(pilot.reload,r.nextAttack-r.time,0):0;
  return {mode,best,online,pilot,reload,level:r.level,stage:r.stage,shield:r.shield,immune:r.immune,collision:r.collision&&r.immune>.55,
    jumpNow:r.shots.some(b=>b.ring&&distance(b,r)>b.range&&distance(b,r)-b.range<7),
    charging:!!drone&&r.attack?.owner===drone.id,attack:r.attack?.kind,delay:r.attack?.delay??0,score:r.score,cuts:r.cuts,left:Math.max(0,Math.ceil(r.stage.duration-r.time)),
    speed:Math.round(Math.abs(pilot?.speed??r.speed)*3.6),combo:r.comboTime>0?r.combo:0,cool:pilot?.cooldown??r.cooldown,
    wire:!!r.path.length,locked:r.drones.filter(d=>!d.pilot?.spawn&&caught(d,r.path,r)).length,
    contacts:contacts.map(d=>({id:d.id,charging:d.id===r.attack?.owner,x:(d.x-center.x)*Math.cos(angle)+(d.z-center.z)*Math.sin(angle),
      z:(d.z-center.z)*Math.cos(angle)-(d.x-center.x)*Math.sin(angle)}))};
}
export type Hud=ReturnType<typeof snapshot>;

export function engine(canvas:HTMLCanvasElement,post:(s:Hud)=>void,initialVolume:number){
 const mobile=window.matchMedia("(pointer: coarse)").matches;
 const scene=createScene(canvas,mobile),sound=audioRig(),listeners=new AbortController();
 let run=newRun(),input=controls(),mode:Mode="menu",best=0,volume=initialVolume;
 let online:Online|undefined,socket:ReturnType<typeof connect>|undefined;
 let previous:Run|undefined,backdrop:Run|undefined,received=0,sent=0;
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
 function publish(){post(snapshot(run,mode,best,online?{...online}:undefined));}
 function disconnect(){
   socket?.close();socket=undefined;
   online=undefined;previous=undefined;backdrop=undefined;
 }
 function rooms(){
   disconnect();online=emptyRoom();change("rooms");
 }
 function receive(msg:ServerMessage){
   if(!online)return;
   if(msg.type==="error"){
     online.notice=msg.message;online.connecting=false;
     if(!online.room){socket?.close();socket=undefined;}
     publish();return;
   }
   if(msg.type==="room"){
     const {room,self}=msg;
     const joining=online.room?.phase!=="countdown"&&room.phase==="countdown";
     online={room,self,notice:"",connecting:false,countdown:joining?3:online.countdown};
     backdrop=room.phase==="finished"?newRun(room.level):undefined;
     if(room.phase==="lobby"||room.phase==="finished"){
       previous=undefined;
       if(room.phase==="lobby")run=newRun(room.level);
       change("rooms");
     }else if(joining){
       run=newMatch(room.level,room.players.filter(p=>p.id!==room.rider).map(p=>p.id));
       previous=undefined;sent=received=0;change("play");
     }else publish();
     return;
   }
   previous=received&&run.time>0&&msg.run.time>=run.time?run:undefined;
   received=performance.now();run=msg.run;online.countdown=Math.ceil(msg.countdown);
   if(mode==="play"&&!document.hidden){
     for(const e of msg.events){
       scene.burst(e.type,e.point);sound.cue(e.type,0);
     }
   }
 }
 function failed(message:string){
   disconnect();online={...emptyRoom(),notice:message};change("rooms");
 }
 function enter(name:string,code?:string){
   if(!online||online.room||online.connecting)return;
   online.connecting=true;online.notice="";publish();
   // Unlock Web Audio during the gesture, before the server assigns roles.
   sound.set(volume,true);sound.set(volume,false);
   try{
     socket=connect(code===undefined?{type:"create",level:run.level,name}:{type:"join",code,name},receive,failed);
   }catch(e){failed(e instanceof Error?e.message:"Unable to connect.");}
 }
 function setVolume(value:number){
   volume=value;
   sound.set(volume,mode==="play"||mode==="menu"||mode==="help");
 }
 function change(next:Mode){
   mode=next;pressed.clear();drive=turn=0;input=controls();drag=-1;last=performance.now();accumulator=0;dirty=true;
   sound.set(volume,mode==="play"||mode==="menu"||mode==="help");
   publish();
 }
 function choose(level:number){
   if(!stages[level])return;
   run=newRun(level);readBest();
   try{localStorage.setItem("snapline.level",String(level));}catch{}
   change("menu");
 }
 function start(){
   if(online)return;
   if(mode==="clear"&&run.level+1<stages.length)choose(run.level+1);
   run=newRun(run.level);scene.draw(run,0,false,true);change("play");
 }
 function pause(){
   if(mode==="play"){
     socket?.send({type:"input",input:controls()});
     change("pause");
   }
 }
 function toggle(){
   if(mode==="play")pause();
   else if(mode==="pause")change("play");
   else if(mode==="help")change("menu");
   else if(mode==="rooms")home();
 }
 function home(){disconnect();run=newRun(run.level);readBest();change("menu");}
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
   if(e.target instanceof HTMLInputElement&&e.code!=="Escape")return;
   if(e.code==="Escape"||e.code==="KeyP"){toggle();return;}
   if(e.target instanceof HTMLButtonElement && mode!=="play")return;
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
 canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();disconnect();change("lost");},opts);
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
     if(!online)accumulator+=elapsed;
     const axis=(a:string,b:string)=>Number(pressed.has(a)||pressed.has(b));
     input.drive=drive||axis("KeyW","ArrowUp")-axis("KeyS","ArrowDown");
     input.turn=turn||axis("KeyD","ArrowRight")-axis("KeyA","ArrowLeft");
     if(online?.room?.phase==="match" && t-sent>=33){
       socket?.send({type:"input",input});
       input.jump=input.boost=false;input.look=0;
       input.wire=pressed.has("Space");sent=t;
     }
     while(!online&&accumulator>=step){
       simulate(run,input,(effect,p)=>{
         scene.burst(effect,p);
         const side=(p.x-run.x)*Math.cos(run.angle)+(p.z-run.z)*Math.sin(run.angle);
         sound.cue(effect,side/8);
       });
       input.wire=pressed.has("Space");
       accumulator-=step;
     }
     if(!online&&run.result){
       best=Math.max(best,run.score);
       try{localStorage.setItem(bestKey(),String(best));}catch{}
       change(run.result);
     }
     if(t-published>=60){publish();published=t;}
   }
   const pilot=online?run.drones.find(d=>d.id===online?.self)?.pilot:undefined;
   sound.update(run,pilot?.speed);
   const display=online?interpolate(previous,run,Math.max(0,(t-received)/50)):run;
   scene.draw(backdrop??display,elapsed,mode==="menu"||mode==="help"||mode==="rooms",false,online?.self);
 }
 draw(performance.now());publish();
 return {start,rooms,enter,launch:()=>socket?.send({type:"start"}),steer,choose,home,pause,toggle,key,setVolume,help:()=>change("help"),
   destroy:()=>{disconnect();listeners.abort();cancelAnimationFrame(frame);sound.close();scene.dispose();}};
}
export type Engine=ReturnType<typeof engine>;
