import {useState,type RefObject} from "react";
import {Copy,Users,X} from "lucide-react";
import {roomSize} from "@after-you/contracts/room";
import type {Engine,Hud} from "@/snapline/engine";

export function RoomPanel({game,hud}:{game:RefObject<Engine|null>;hud:Hud}){
  const [name,setName]=useState(""),[code,setCode]=useState("");
  const [copied,setCopied]=useState(false);
  const {room,self,notice,connecting}=hud.online!;
  const host=room?.host===self;
  const finished=room?.phase==="finished";
  const canJoin=!connecting&&code.length===6;
  function join(){
    if(!canJoin)return;
    const callSign=name.trim()||"Guest-"+Math.floor(Math.random()*1000000).toString().padStart(6,"0");
    game.current?.enter(callSign,code);
  }
  const leave=()=>game.current?.home();
  async function copy(){
    try{await navigator.clipboard.writeText(room!.code);setCopied(true);}
    catch{setCopied(false);}
  }
  return <section className="sheet lobby" aria-label="Multiplayer room">
    <button className="close" aria-label="Close room" onClick={leave}><X/></button>
    <div className="run-label"><Users size={17}/>{hud.stage.name} / Online</div>
    <h2>{finished?(room.winner==="skater"?"Skater wins":"Drones win"):room?"Crew lobby":"Multiplayer"}</h2>
    {notice&&<div role="alert">{notice}</div>}
    {!room?<form onSubmit={e=>{e.preventDefault();join();}}>
      <p>2–{roomSize} players. One random skater against a drone crew. Enter a name to host, or just a room code to join as a guest.</p>
      <label>Call sign<input value={name} maxLength={16} placeholder="Optional when joining" disabled={connecting}
        onChange={e=>setName(e.target.value)} autoComplete="off"/></label>
      <button type="button" className="burn" disabled={connecting||!name.trim()} onClick={()=>game.current?.enter(name.trim())}>Create room</button>
      <div className="join-row"><label>Room code<input value={code} placeholder="ABC123"
        disabled={connecting} autoComplete="off" onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6))}/></label>
        <button className="outline-btn" type="submit" disabled={!canJoin}>Join room</button>
      </div>
      {connecting&&<p role="status">Connecting… The server may need a moment to wake up.</p>}
    </form>:<>
      {finished&&<p>{hud.cuts} / {hud.stage.target} cuts · {hud.shield} shields left</p>}
      <div className="code-strip">
        <strong data-testid="room-code">{room.code}</strong>
        <button onClick={copy}><Copy size={15}/>{copied?"Copied":"Copy code"}</button>
      </div>
      <div className="crew" aria-label="Players">
        {room.players.map(p=><div key={p.id}>
          <b>{p.name}{p.id===self?" (you)":""}</b>
          {finished&&<span>{p.id===room.rider?"Skater":"Drone"}</span>}
          {p.id===room.host&&<em>Host</em>}
        </div>)}
      </div>
      <p>{room.players.length<2?"Share the code with another player.":host?"Roles are drawn each round. Drones respawn after each cut.":"Waiting for the host to start."}</p>
      {host&&<button className="burn" disabled={room.players.length<2} onClick={()=>game.current?.launch()}>{finished?"Rematch":"Start match"}</button>}
    </>}
    <button className="retry" onClick={leave}>{room?"Leave room":"Back to menu"}</button>
  </section>;
}
