import {expect,it} from "vitest";
import {controls,newMatch,newRun,simulate,step} from "../../src/snapline/run";
import {interpolate} from "../../src/snapline/network";

const silent=()=>{};

it("keeps the solo opening familiar, then varies individual pursuit paths by seed",()=>{
  const runs=[newRun(0,11),newRun(0,22),newRun(0,11)];
  const tick=()=>runs.forEach(run=>simulate(run,controls(),silent));
  for(let i=0;i<60;i++)tick();
  expect(runs[0].drones).toEqual(runs[1].drones);
  for(let i=0;i<120;i++)tick();
  expect(runs[0].drones).toEqual(runs[2].drones);
  expect(runs[0].drones).not.toEqual(runs[1].drones);
});

it("flies only on pilot input and limits simultaneous shots",()=>{
  const r=newMatch(3,[8,9]),pilots=new Map([[8,controls()],[9,controls()]]);
  const start=r.drones.map(d=>d.z);
  const tick=()=>simulate(r,controls(),silent,pilots);
  for(let i=0;i<210;i++)tick();
  expect(r.drones.map(d=>d.z)).toEqual(start);
  expect(r.attack).toBeNull();
  pilots.get(8)!.drive=1;
  for(let i=0;i<25;i++)tick();
  expect(r.drones[0].z).toBeGreaterThan(start[0]);
  expect(r.drones[1].z).toEqual(start[1]);
  for(const c of pilots.values())c.wire=true;
  tick();
  expect(r.attack?.owner).toBe(8);
  expect(r.drones[1].pilot?.reload).toBe(0);
  for(let i=0;i<70;i++)tick();
  expect(r.attack?.owner).toBe(9);
  expect(r.shots).toHaveLength(1);
});

it("cycles through all six pilots when everyone holds fire",()=>{
  const seats=[12,3,70,6,22,39],r=newMatch(0,seats);
  const pilots=new Map(seats.map(id=>[id,{...controls(),wire:true}]));
  const order:number[]=[];
  r.immune=20;
  for(let i=0;i<420;i++){
    simulate(r,controls(),silent,pilots);
    if(r.attack&&r.attack.owner!==order.at(-1))order.push(r.attack.owner);
  }
  expect(order).toEqual(seats);
});

it("returns a cut pilot to the same seat and awards the skater the final cut",()=>{
  const r=newMatch(1,[21]),pilots=new Map([[21,controls()]]);
  const cut=()=>{
    r.path=[{x:r.drones[0].x,z:r.drones[0].z}];
    simulate(r,controls(),silent,pilots);
  };
  cut();
  expect(r.cuts).toBe(1);
  expect(r.drones[0].pilot!.spawn).toBeGreaterThan(1);
  cut();
  expect(r.cuts).toBe(1);
  for(let i=0;i<85;i++)simulate(r,controls(),silent,pilots);
  expect(r.drones[0].id).toBe(21);
  expect(r.drones[0].pilot!.spawn).toBe(0);
  r.cuts=r.stage.target-1;
  cut();
  expect(r.result).toBe("clear");
});

it("lets drones win on time and interpolates movement without blending across a respawn",()=>{
  const a=newMatch(0,[21]),b=newMatch(0,[21]);
  b.time=b.stage.duration-step/2;
  b.drones[0].x=12;
  expect(interpolate(a,b,.5).drones[0].x).toBe(6);
  b.drones[0].pilot!.spawn=.4;
  expect(interpolate(a,b,.5).drones[0].x).toBe(12);
  simulate(b,controls(),silent,new Map());
  expect(b.result).toBe("timeout");
});
