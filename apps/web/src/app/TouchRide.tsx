import {useRef,type PointerEvent,type RefObject} from "react";
import {Crosshair,ArrowUp,ChevronsRight,Scissors} from "lucide-react";
import type {Engine,Hud} from "@/snapline/engine";
import {stickAxes} from "@/snapline/mobile";

type Game=RefObject<Engine|null>;

function Stick({game}:{game:Game}){
  const owner=useRef<number|null>(null);
  function move(e:PointerEvent<HTMLDivElement>){
    if(owner.current!==e.pointerId)return;
    const el=e.currentTarget,rect=el.getBoundingClientRect();
    const radius=rect.width*.34;
    const pos=stickAxes(e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2,radius);
    el.style.setProperty("--dx",pos.x*radius+"px");
    el.style.setProperty("--dy",pos.y*radius+"px");
    game.current?.steer(pos.drive,pos.turn);
  }
  function release(e:PointerEvent<HTMLDivElement>){
    if(e.pointerId!==owner.current)return;
    owner.current=null;
    e.currentTarget.style.removeProperty("--dx");
    e.currentTarget.style.removeProperty("--dy");
    game.current?.steer(0,0);
  }
  return <div className="stick" role="group" aria-label="Drag to skate, steer or reverse"
    onPointerDown={e=>{
      if(owner.current!==null)return;
      owner.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);move(e);
    }} onPointerMove={move} onPointerUp={release} onPointerCancel={release}
    onLostPointerCapture={release}>
    <i/><i/><i/><i/><span/>
  </div>;
}

function Action({game,code,label,hud}:{game:Game;code:string;label:string;hud:Hud}){
  const owner=useRef<number|null>(null);
  function release(e:PointerEvent<HTMLButtonElement>){
    if(owner.current!==e.pointerId)return;
    owner.current=null;e.currentTarget.removeAttribute("data-held");
    game.current?.key(code,false);
  }
  const cable=code==="Space",dash=code==="ShiftLeft";
  const pilot=hud.pilot;
  const time=dash?hud.cool:cable&&pilot?hud.reload:0;
  const cooling=time>0;
  const action=pilot?(cable?"Fire":dash?"Dash":"Turn"):label;
  return <button className={"pad-"+label} aria-label={action}
    data-locked={!pilot&&cable&&hud.locked>0} data-cooling={cooling}
    onPointerDown={e=>{
      if(owner.current!==null)return;
      owner.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.dataset.held="";game.current?.key(code,true);
    }} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
    {pilot&&cable?<Crosshair/>:cable?<Scissors/>:dash?<ChevronsRight/>:<ArrowUp/>}
    {cooling?time.toFixed(1):!pilot&&cable&&hud.locked?"Cut":action}
  </button>;
}

export function TouchRide({game,hud}:{game:Game;hud:Hud}){
  return <div className="touch-ride" onContextMenu={e=>e.preventDefault()}>
    <Stick game={game}/>
    <Action game={game} hud={hud} code="KeyE" label="Jump"/>
    <Action game={game} hud={hud} code="ShiftLeft" label="Dash"/>
    <Action game={game} hud={hud} code="Space" label="Cable"/>
  </div>;
}
