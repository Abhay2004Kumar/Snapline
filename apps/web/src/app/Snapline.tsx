"use client";

import {useEffect,useRef,useState} from "react";
import {ArrowLeft,ArrowRight,ChevronRight,ChevronsRight,Keyboard,Users,Pause,Volume2,VolumeX,X} from "lucide-react";
import {Fullscreen} from "@/components/Fullscreen";
import type {Engine,Hud} from "@/snapline/engine";
import {RoomPanel} from "./RoomPanel";
import {TouchRide} from "./TouchRide";
import {stages} from "@/snapline/run";
import "./snapline.css";

function Wordmark(){
 return <h1 className="wordmark"><span className="sr-only">Snapline</span>
   <svg viewBox="0 0 590 99" aria-hidden="true" fill="currentColor">
     <g transform="translate(23 5) skewX(-14)" fillRule="evenodd">
       <path d="M14 0H70V19H20V34H67V74L53 88H0V69H47V53H0V14Z"/>
       <path d="M75 88V0H96L125 48V0H145V88H125L95 40V88Z"/>
       <path d="M150 88L167 0H211L228 88H206L203 69H175L172 88ZM178 51H199L194 19H184Z"/>
       <path d="M234 88V0H291L304 13V47L291 60H255V88ZM255 19V41H283V19Z"/>
       <g fill="var(--heat)">
        <path d="M312 0H334V68H371V88H312Z"/>
        <path d="M377 0H399V88H377Z"/>
        <path d="M407 88V0H428L457 48V0H477V88H457L427 40V88Z"/>
        <path d="M485 0H552V19H507V34H545V53H507V69H552V88H485Z"/>
       </g>
     </g>
   </svg>
 </h1>;
}
function Mark(){
 return <svg width="46" height="29" viewBox="0 0 53 32" fill="currentColor" aria-hidden="true">
 <path d="M0 29 20 2H34L14 29ZM21 29 41 2H52L32 29Z"/><path fill="#fff" d="M39 29 50 14H53L48 29Z"/>
 </svg>;
}
const pad=(n:number)=>String(n).padStart(2,"0");
const hints=[["W / S","Accelerate / brake"],["A / D","Steer · or drag mouse"],["Space","Hold to draw, release to cut"],["Shift","Dash through drones"],["E","Jump · or right click"],["P / Esc","Pause / resume"]];
const touchHints=[["Stick ↑ / ↓","Skate / brake and reverse"],["Stick ← / →","Steer"],["Cable","Hold to draw, release to cut"],["Dash","Burst through danger"],["Jump","Clear a shock ring"],["Ⅱ","Pause the run"]];
function RunHud({hud,game}:{hud:Hud;game:React.RefObject<Engine|null>}){
 const {pilot,online}=hud;
 return <>
   {online&&online.countdown>0&&<div className="ready">
     <b>{pilot?"Drone":"Skater"}</b>
     <span>{pilot?"Ram the skater or fire · Run down the clock":"Cut "+hud.stage.target+" drones in 60 seconds"}</span>
     <strong>{online.countdown}</strong>
   </div>}
   <div className="run-info"><div><small>{online?"Cuts":"Drones"}</small><strong>{pad(hud.cuts)} <em>/ {hud.stage.target}</em></strong></div>
   <div><small>{pilot?"Blaster":"Score"}</small><strong>{pilot?(hud.reload>0?hud.reload.toFixed(1):"RDY"):String(hud.score).padStart(5,"0")}</strong></div></div>
   <div className="shield" aria-label={hud.shield+" shield points"}>
     <small>{hud.collision?"Collision · −1 shield":pad(hud.level+1)+" / "+hud.stage.name}</small>
     <div>{pilot?"Rider":"Shield"} {Array.from({length:hud.stage.shield},(_,i)=><i key={i} className={i<hud.shield?"lit":""}/>)}</div>
   {online&&<div className="role-tag" data-role={pilot?"drone":"skater"}>{pilot?"Drone":"Skater"} · {online.room?.code}</div>}
   </div>
   {!pilot&&hud.immune>0&&<div className="strike" style={{opacity:Math.min(1,hud.immune**3)}}/>}
   {pilot?(pilot.spawn>0?<div className="incoming">Relaunch · {pilot.spawn.toFixed(1)}s</div>:hud.charging?<div className="incoming">Charging · {hud.delay.toFixed(1)}s</div>:null):hud.jumpNow?<div className="incoming">Jump now<small>Shock ring approaching</small></div>:hud.attack&&<div className="incoming">
     {hud.attack==="pulse"?"Shock ring":hud.attack==="fan"?"Spread shot":"Incoming shot"} · {hud.delay.toFixed(1)}s
     <small>{hud.attack==="pulse"?"Jump over the ring":"Dodge the red line"+(hud.attack==="fan"?"s":"")}</small>
   </div>}
   <div className={"timer"+(hud.left<11?" critical":"")}>{pad(Math.floor(hud.left/60))}:{pad(hud.left%60)}</div>
   <div className="drive"><b>{hud.speed}</b> KM/H <div className="dash-meter"><span style={{width:(1-hud.cool/2.4)*100+"%"}}/></div>
    <span className="key-only">{hud.cool>0?"Dash · "+hud.cool.toFixed(1):"Shift · dash ready"}</span></div>
   <div className="radar" aria-label="Drone radar">
     {hud.contacts.map(d=><i key={d.id} className={d.id===-1?"rider-dot":d.charging?"charging":""} style={{left:50+d.x*.83+"%",top:50+d.z*.83+"%"}}/>)}
   </div>
   <div className="play-tip">
     {pilot?<span><b className="key-only">WASD fly · Space fire · E face rider · Shift dash</b><b className="touch-only">Fly · Fire · Turn to skater</b></span>:<>
     {hud.combo>1&&<strong>×{hud.combo} CHAIN</strong>}
     {hud.wire?<span>{hud.locked?"Release · "+hud.locked+" locked":"Drawing cable"}</span>:
       hud.stage.duration-hud.left<7?<span><b className="key-only">WASD to skate &nbsp; / &nbsp; Hold SPACE near drones · Release on cyan</b><b className="touch-only">Slide ↑ to skate · Hold Cable near drones</b></span>:null}
     </>}
   </div>
   <TouchRide game={game} hud={hud}/>
 </>;
}

export default function Snapline(){
 const canvas=useRef<HTMLCanvasElement>(null),game=useRef<Engine|null>(null);
 const [hud,view]=useState<Hud|null>(null);
 const [failed,fail]=useState(false);
 const [volume,level]=useState(55);
 const previous=useRef(55);
 useEffect(()=>{
   let live=true;
   const saved=Number(localStorageValue());
   const start=Number.isFinite(saved)&&saved>=0&&saved<=100?saved:55;
   import("@/snapline/engine").then(({engine})=>{
     if(!live||!canvas.current)return;
     level(start);
     game.current=engine(canvas.current,view,start/100);
   }).catch(()=>{if(live)fail(true);});
   return ()=>{live=false;game.current?.destroy();game.current=null;};
 },[]);
 function mix(value:number){
   if(value===0 && volume>0)previous.current=volume;
   level(value);game.current?.setVolume(value/100);
   try{localStorage.setItem("snapline.volume",String(value));}catch{}
 }
 const mode=hud?.mode;
 const play=mode==="play";
 const stage=hud?.stage??stages[0];
 const number=pad((hud?.level??0)+1);
 const next=hud?.mode==="clear"&&stages[hud.level+1];
 return <main className="snap" data-mode={mode??"loading"} aria-label="Snapline arcade">
   <canvas ref={canvas} aria-label={stage.name+" "+stage.setting+" arena"}/>
   <div className="grade"/>
   {!play&&<div className="arena-id"><Mark/><i/>{number} <span>/</span> {stage.name}</div>}
   <div className="tools">
     <div className="soundbar"><button aria-label={volume?"Mute audio":"Enable audio"} onClick={e=>{mix(volume?0:previous.current);e.currentTarget.blur();}}>{volume?<Volume2/>:<VolumeX/>}</button>
       <input type="range" aria-label="Game volume" min="0" max="100" value={volume} style={{background:"linear-gradient(90deg,#ff6332 "+volume+"%,#ffffff40 "+volume+"%)"}} onChange={e=>mix(e.currentTarget.valueAsNumber)} onPointerUp={e=>e.currentTarget.blur()}/>
       <output>{volume}%</output>
     </div>
     <Fullscreen/>
     {play&&<button aria-label="Pause" onClick={()=>game.current?.pause()}><Pause/></button>}
   </div>
   {hud && mode==="menu"&&<>
     <section className="intro">
       <div className="run-label"><i/>{stage.rank} <span>/</span> {stage.duration} SEC</div>
       <Wordmark/>
       <p>Cut {stage.target} drones. {["Dodge incoming fire.","Evade three-shot spreads.","Jump the shock rings.","Survive the crossfire."][hud.level]}</p>
       <div className="levels" role="group" aria-label="Select level">
         Level {stages.map((st,i)=><button key={st.name} title={st.name+" · "+st.setting+" · "+st.rank} aria-label={"Level "+(i+1)+" "+st.name} aria-pressed={hud.level===i} onClick={()=>game.current?.choose(i)}>{pad(i+1)}</button>)}
       </div>
       <div className="launch">
         <button className="burn" onClick={()=>game.current?.start()}><span>Start run</span><ChevronsRight/></button>
         <button className="outline-btn" onClick={()=>game.current?.rooms()}><Users/> Multiplayer</button>
       </div>
       <button className="learn" onClick={()=>game.current?.help()}><Keyboard size={17}/> Controls</button>
     </section>
     <div className="footkeys"><kbd>WASD</kbd>Skate <kbd>SPACE</kbd>Cable <kbd>SHIFT</kbd>Dash</div>
     {hud.best>0&&<div className="record">Best &nbsp; {hud.best.toLocaleString("en-US")}</div>}
   </>}
   {hud&&mode==="rooms"&&<RoomPanel game={game} hud={hud}/>}
   {hud && play && <RunHud hud={hud} game={game}/>}
   {failed||mode==="lost"?<div className="center-ui"><h2>Graphics unavailable</h2><p>Enable WebGL 2 and hardware acceleration.</p><button className="burn" onClick={()=>location.reload()}>Retry</button></div>
   :!hud?<div className="center-ui"><Mark/><p>Loading Skybreak…</p></div>:null}
   {mode==="help"&&<section className="sheet">
     <button aria-label="Close controls" className="close" onClick={()=>game.current?.home()}><X/></button>
     <div className="run-label">{number} / {stage.name}</div><h2>Controls</h2>
     <p>Hold <span className="key-only">Space</span><span className="touch-only">Cable</span> near a drone. Release on cyan to cut it and cancel its shot. Hitting a drone costs one shield. Dash through it safely or jump over it. Dodge red lines and jump shock rings.</p>
     {[hints,touchHints].map((bindings,i)=><div key={i} className={i?"touch-only":"key-only"}>
       {bindings.map(([key,label])=><div className="binding" key={key}><kbd>{key}</kbd>{label}</div>)}
     </div>)}
     <button className="burn" onClick={()=>game.current?.start()}>Start run <ChevronRight/></button>
   </section>}
   {hud && (mode==="pause"||mode==="clear"||mode==="down"||mode==="timeout")&&<div className="center-ui">
     <div className="run-label">{number} &nbsp; / &nbsp; {stage.name}</div>
     <h2>{mode==="pause"?(hud.online?"Match live":"Paused"):mode==="clear"?(next?"Level clear":"Final level clear"):mode==="down"?"Shields down":"Time’s up"}</h2>
     <p>{hud.cuts} / {stage.target} drones &nbsp; · &nbsp; {hud.score} points</p>
     <div className="launch">
       <button className="burn" onClick={()=>mode==="pause"?game.current?.toggle():game.current?.start()}>{mode==="pause"?"Resume":next?"Next level":"Run again"}<ArrowRight/></button>
       <button className="outline-btn" onClick={()=>game.current?.home()}><ArrowLeft/>{hud.online?"Leave":"Menu"}</button>
     </div>
     {!hud.online&&mode==="pause"&&<button className="retry" onClick={()=>game.current?.start()}>Restart run</button>}
   </div>}
 </main>;
}
function localStorageValue(){
 try{return localStorage.getItem("snapline.volume")??"55";}catch{return "55";}
}
