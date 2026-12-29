import type {ClientMessage,Room,ServerMessage} from "@after-you/contracts/room";
import type {Run} from "./run";

export type Online={self:number;room?:Room;connecting:boolean;notice:string;countdown:number};
export const emptyRoom=():Online=>({self:0,connecting:false,notice:"",countdown:0});

export function connect(first:ClientMessage,onMessage:(msg:ServerMessage)=>void,failed:(message:string)=>void){
  const base=process.env.NEXT_PUBLIC_ROOM_ORIGIN;
  const local=["localhost","127.0.0.1"].includes(location.hostname);
  if(!base&&!local)throw Error("Multiplayer needs the API_ORIGIN setting. Solo is available.");
  const url=new URL("/live",base||"http://127.0.0.1:4000");
  url.protocol=url.protocol==="https:"?"wss:":"ws:";
  const socket=new WebSocket(url);
  let disposed=false;
  const timeout=window.setTimeout(()=>socket.close(),75000);
  function send(msg:ClientMessage){
    if(socket.readyState===WebSocket.OPEN&&socket.bufferedAmount<8192)socket.send(JSON.stringify(msg));
  }
  socket.onopen=()=>{window.clearTimeout(timeout);send(first);};
  socket.onmessage=e=>{
    if(disposed)return;
    const msg=JSON.parse(e.data) as ServerMessage;
    onMessage(msg);
  };
  socket.onclose=()=>{
    window.clearTimeout(timeout);
    if(!disposed)failed("Room connection lost. Check the server or try again. Solo is available.");
  };
  return {send,close(){disposed=true;window.clearTimeout(timeout);socket.close();}};
}

// Blend positions between two authoritative snapshots. Respawns and large
// discontinuities snap immediately so a new drone never sweeps across the arena.
export function interpolate(a:Run|undefined,b:Run,f:number):Run{
  if(!a||f>=1)return b;
  const mix=(v:number,w:number)=>v+(w-v)*f;
  const angle=(v:number,w:number)=>v+Math.atan2(Math.sin(w-v),Math.cos(w-v))*f;
  return {...b,x:mix(a.x,b.x),z:mix(a.z,b.z),y:mix(a.y,b.y),angle:angle(a.angle,b.angle),
    travel:mix(a.travel,b.travel),lean:mix(a.lean,b.lean),
    drones:b.drones.map(d=>{
      const prev=a.drones.find(v=>v.id===d.id);
      if(!prev?.pilot||!d.pilot||d.pilot.spawn)return d;
      return {...d,x:mix(prev.x,d.x),z:mix(prev.z,d.z),pilot:{...d.pilot,angle:angle(prev.pilot.angle,d.pilot.angle)}};
    })};
}
