import {afterEach,beforeEach,expect,it} from "vitest";
import {createServer,type Server} from "node:http";
import {once} from "node:events";
import {WebSocket} from "ws";
import type {ServerMessage} from "@after-you/contracts/room";
import {controls} from "@after-you/contracts/run";
import {attachRooms} from "../src/rooms";

const origin="http://127.0.0.1:3000";
let url:string,server:Server,stop:()=>void;
beforeEach(async()=>{
  server=createServer();
  stop=attachRooms(server,origin);
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const address=server.address();
  if(!address||typeof address==="string")throw Error("Missing TCP address");
  url="ws://127.0.0.1:"+address.port+"/live";
});
afterEach(async()=>{
  stop();
  await new Promise<void>(resolve=>server.close(()=>resolve()));
});

async function connect(){
  const ws=new WebSocket(url,{origin});
  await once(ws,"open");
  function wait<T extends ServerMessage["type"]>(type:T,match:(m:Extract<ServerMessage,{type:T}>)=>boolean=()=>true){
    return new Promise<Extract<ServerMessage,{type:T}>>(resolve=>{
      function handler(buf:Buffer){
        const m=JSON.parse(buf.toString());
        if(m.type===type&&match(m)){ws.off("message",handler);resolve(m);}
      }
      ws.on("message",handler);
    });
  }
  return {ws,wait,send:(m:unknown)=>ws.send(JSON.stringify(m))};
}
async function create(){
  const host=await connect();
  host.send({type:"create",level:2,name:"Alpha"});
  const {room,self}=await host.wait("room");
  expect(room.host).toBe(self);
  return {host,code:room.code};
}

it("restricts upgrades to the configured browser origin",async()=>{
  const client=new WebSocket(url,{origin:"https://other.example"});
  const [err]=await once(client,"error");
  expect(err.message).toContain("401");
});

it("checks names, capacity, invalid codes, host privileges and host transfer",async()=>{
  const {host,code}=await create();
  host.send({type:"start"});
  expect((await host.wait("error")).message).toMatch(/another player/);
  const peer=await connect();
  const join={type:"join",name:"Beta",code:code.toLowerCase()};
  peer.send({...join,code:"000000"});
  expect((await peer.wait("error")).message).toMatch(/not found/);
  peer.send({...join,name:"ALPHA"});
  expect((await peer.wait("error")).message).toMatch(/taken/);
  peer.send(join);
  const {self}=await peer.wait("room");
  peer.send({type:"start"});
  expect((await peer.wait("error")).message).toMatch(/host/);
  for(let i=2;i<7;i++){
    const next=await connect();
    next.send({...join,name:"Pilot"+i});
    expect((await next.wait("room")).room.players).toHaveLength(i+1);
  }
  const extra=await connect();
  extra.send({...join,name:"Extra"});
  expect((await extra.wait("error")).message).toMatch(/full/);
  host.ws.close();
  const transfer=await peer.wait("room",m=>m.room.host===self);
  expect(transfer.room.players).toHaveLength(6);
});

it("draws exactly one skater, blocks late joins and ignores client positions and invalid input",async()=>{
  const {host,code}=await create();
  const peer=await connect(),late=await connect();
  peer.send({type:"join",name:"Beta",code});
  const {self}=await peer.wait("room");
  host.send({type:"start"});
  const {room}=await peer.wait("room",m=>m.room.phase==="countdown");
  expect(room.players.filter(p=>p.id===room.rider)).toHaveLength(1);
  late.send({type:"join",name:"Gamma",code});
  expect((await late.wait("error")).message).toMatch(/progress/);
  await peer.wait("room",m=>m.room.phase==="match");
  const pilot=room.rider===self?host:peer;
  pilot.send({type:"input",input:{...controls(),drive:12},x:12,shield:0});
  const {run}=await peer.wait("frame",m=>m.run.time>.12);
  expect(run.shield).toBe(4);
  expect(run.drones).toHaveLength(1);
  expect(run.drones[0].id).not.toBe(room.rider);
  expect(run.drones[0].z).toBe(-24);
  pilot.send({type:"input",input:{...controls(),drive:1}});
  await peer.wait("frame",m=>m.run.drones[0].z>-23);
  const idle=await peer.wait("frame",m=>m.run.time>1.7);
  expect(idle.run.drones[0].pilot?.speed).toBeLessThan(.01);
  peer.ws.close();
  expect((await host.wait("room")).room.phase).toBe("lobby");
},12000);
