import {randomInt} from "node:crypto";
import type {Server} from "node:http";
import {WebSocket,WebSocketServer} from "ws";
import {controls,newMatch,simulate,stages,step,type Run,type Control} from "@after-you/contracts/run";
import {roomSize,type Room,type ServerMessage,type Cue} from "@after-you/contracts/room";

type Peer={id:number;ws:WebSocket;control:Control;lastInput:number;alive:boolean;room?:Table};
type Table={state:Room;seats:Map<number,Peer>;run?:Run;countdown:number;events:Cue[];lastActive:number};
const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const makeCode=()=>Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join("");

function send(peer:Peer,msg:ServerMessage){
  if(peer.ws.readyState===WebSocket.OPEN)peer.ws.send(JSON.stringify(msg));
}
function notify(t:Table){
  for(const p of t.seats.values())send(p,{type:"room",room:t.state,self:p.id});
}
function resetLobby(t:Table){
  t.state.phase="lobby";t.state.winner=null;t.state.rider=null;
  t.run=undefined;t.events=[];t.countdown=0;
}
function frame(t:Table){
  if(!t.run)return;
  const packet:ServerMessage={type:"frame",run:t.run,countdown:t.countdown,events:t.events};
  const json=JSON.stringify(packet,(_,v)=>typeof v==="number"?Math.round(v*1000)/1000:v);
  for(const p of t.seats.values()){
    if(p.ws.readyState===WebSocket.OPEN && p.ws.bufferedAmount<65536)p.ws.send(json);
  }
  t.events=[];
}

function inputFrom(value:unknown,prev:Control):Control|null{
  if(!value||typeof value!=="object")return null;
  const v=value as Control;
  if(![v.turn,v.drive,v.look].every(Number.isFinite)||
    Math.abs(v.turn)>1||Math.abs(v.drive)>1||
    ![v.wire,v.boost,v.jump].every(b=>typeof b==="boolean"))return null;
  return {drive:v.drive,turn:v.turn,look:Math.max(-.4,Math.min(.4,prev.look+v.look)),
    jump:v.jump||prev.jump,boost:v.boost||prev.boost,wire:v.wire};
}

export function attachRooms(server:Server,origin:string){
  const allowed=new Set([origin]);
  if(origin.startsWith("http://"))allowed.add(origin.includes("127.0.0.1")?
    origin.replace("127.0.0.1","localhost"):origin.replace("localhost","127.0.0.1"));
  const hub=new WebSocketServer({server,path:"/live",maxPayload:1024,perMessageDeflate:false,
    verifyClient:({origin}:{origin:string})=>allowed.has(origin)});
  const rooms=new Map<string,Table>(),peers=new Set<Peer>();
  let nextId=1;
  function leave(p:Peer){
    peers.delete(p);
    const t=p.room;if(!t)return;
    const s=t.state;
    t.seats.delete(p.id);s.players=s.players.filter(v=>v.id!==p.id);
    if(!s.players.length){rooms.delete(s.code);return;}
    s.host=s.players[0].id;
    if(s.rider===p.id||s.players.length<2){
      resetLobby(t);
    }else if(t.run){
      t.run.drones=t.run.drones.filter(v=>v.id!==p.id);
      if(t.run.attack?.owner===p.id)t.run.attack=null;
    }
    notify(t);
  }
  function receive(p:Peer,message:unknown){
    if(!message||typeof message!=="object")return;
    const m=message as Record<string,unknown>;
    const error=(message:string)=>send(p,{type:"error",message});
    if(m.type==="create"||m.type==="join"){
      if(p.room)return;
      const name=typeof m.name==="string"?m.name.trim():"";
      if(!name||name.length>16||/[\p{Cc}\p{Cf}]/u.test(name))return error("Choose a name of 1–16 characters.");
      let t:Table|undefined;
      if(m.type==="create"){
        if(rooms.size>=100)return error("Rooms are busy. Try again shortly.");
        if(typeof m.level!=="number"||!Number.isInteger(m.level)||!stages[m.level])return error("Choose an arena.");
        let code=makeCode();while(rooms.has(code))code=makeCode();
        t={state:{code,level:m.level,host:p.id,players:[],rider:null,phase:"lobby",winner:null},
          seats:new Map(),countdown:0,events:[],lastActive:Date.now()};
        rooms.set(code,t);
      }else{
        t=typeof m.code==="string"?rooms.get(m.code.toUpperCase()):undefined;
        if(!t)return error("Room not found. Check the six-character code.");
        if(t.state.phase==="match"||t.state.phase==="countdown")return error("Round in progress. Join after it ends.");
        if(t.seats.size>=roomSize)return error("Room full.");
        if(t.state.players.some(v=>v.name.toLowerCase()===name.toLowerCase()))return error("That name is taken in this room.");
        if(t.state.phase==="finished")resetLobby(t);
      }
      p.room=t;t.lastActive=Date.now();t.seats.set(p.id,p);t.state.players.push({id:p.id,name});notify(t);return;
    }
    const t=p.room;if(!t)return;
    const s=t.state;
    if(m.type==="start"){
      if(p.id!==s.host)return error("Only the host can start.");
      if(t.seats.size<2)return error("Invite another player to start.");
      if(s.phase!=="lobby"&&s.phase!=="finished")return;
      const ids=[...t.seats.keys()];
      for(let i=ids.length-1;i>0;i--){
        const j=randomInt(i+1);[ids[i],ids[j]]=[ids[j],ids[i]];
      }
      s.rider=ids.shift()!;s.winner=null;s.phase="countdown";
      t.run=newMatch(s.level,ids);t.countdown=3;t.events=[];
      for(const seat of t.seats.values())seat.control=controls();
      notify(t);frame(t);
    }else if(m.type==="input"&&s.phase==="match"){
      const next=inputFrom(m.input,p.control);
      if(next){p.control=next;p.lastInput=Date.now();}
    }
  }
  hub.on("connection",ws=>{
    if(peers.size>=320){ws.close(1013,"Server busy");return;}
    const p:Peer={id:nextId++,ws,control:controls(),alive:true,lastInput:Date.now()};
    peers.add(p);
    let start=Date.now(),count=0;
    ws.on("error",()=>ws.terminate());
    ws.on("close",()=>leave(p));
    ws.on("pong",()=>{p.alive=true;});
    ws.on("message",(buf,binary)=>{
      if(Date.now()-start>=1000){start=Date.now();count=0;}
      if(binary||++count>90){ws.close(1008);return;}
      let msg:unknown;
      try{msg=JSON.parse(buf.toString());}catch{ws.close(1007);return;}
      receive(p,msg);
    });
  });

  let last=performance.now(),acc=0,ticks=0;
  const timer=setInterval(()=>{
    const now=performance.now(),wall=Date.now();
    acc+=Math.min(.15,(now-last)/1000);last=now;
    while(acc>=step){
      acc-=step;ticks++;
      for(const t of rooms.values()){
        const s=t.state,r=t.run;
        if(!r||s.rider===null||s.phase==="finished")continue;
        t.lastActive=wall;
        if(s.phase==="countdown"){
          t.countdown=Math.max(0,t.countdown-step);
          if(!t.countdown){s.phase="match";notify(t);}
        }else{
          const inputs=new Map<number,Control>();
          for(const p of t.seats.values()){
            if(wall-p.lastInput>500)p.control=controls();
            inputs.set(p.id,p.control);
          }
          simulate(r,inputs.get(s.rider)!, (type,p)=>t.events.push({type,point:{x:p.x,z:p.z}}),inputs);
          if(!r.snapTime)r.snap=[];
        }
        if(ticks%3===0||r.result)frame(t);
        if(r.result){s.winner=r.result==="clear"?"skater":"drones";s.phase="finished";notify(t);}
      }
    }
  },1000/60);
  const heartbeat=setInterval(()=>{
    for(const p of peers){
      if(!p.alive||Date.now()-(p.room?.lastActive??p.lastInput)>(p.room?900000:60000)){p.ws.terminate();continue;}
      p.alive=false;p.ws.ping();
    }
  },15000);
  return ()=>{
    clearInterval(timer);clearInterval(heartbeat);
    for(const p of peers)p.ws.terminate();
    hub.close();
  };
}
