import {it,expect} from "vitest";
import {caught,controls,distance,duration,newRun,radius,simulate,stages,step,target} from "../../src/snapline/run";

const silent=()=>{};
it("cuts the inside of a loop and the swept edge but leaves distant drones alone",()=>{
  const path=[{x:0,z:0},{x:10,z:0},{x:10,z:10}],end={x:0,z:10};
  expect(caught({x:5,z:5},path,end)).toBe(true);
  expect(caught({x:0,z:4},path,end)).toBe(true);
  expect(caught({x:14,z:11},path,end)).toBe(false);
  expect(caught({x:0,z:0},[],end)).toBe(false);
});
it("releases only once and keeps the cable bounded",()=>{
  const r=newRun(),c=controls();c.drive=1;c.wire=true;
  for(let i=0;i<60;i++)simulate(r,c,silent);
  expect(r.cuts).toBe(0);
  c.wire=false;simulate(r,c,silent);
  expect(r.score).toBe(100);
  expect(r.path).toHaveLength(0);
  simulate(r,c,silent);expect(r.cuts).toBe(1);
  c.wire=true;
  for(let i=0;i<1200;i++){simulate(r,c,silent);expect(Math.hypot(r.x,r.z)).toBeLessThanOrEqual(radius+.00001);}
  expect(r.path.length).toBeLessThanOrEqual(120);
});
it("lands from a jump, enforces dash cooldown, and stops on timeout",()=>{
  const r=newRun(),c=controls();c.jump=c.boost=true;
  simulate(r,c,silent);expect(r.y).toBeGreaterThan(0);
  for(let i=0;i<60;i++)simulate(r,c,silent);
  c.boost=true;simulate(r,c,silent);
  expect(r.y).toBe(0);expect(r.boost).toBe(0);
  r.time=duration-step/2;
  simulate(r,c,silent);
  expect(r.result).toBe("timeout");
  const final=r.time;
  simulate(r,c,silent);expect(r.time).toBe(final);
});
it.each(stages.map((stage,i)=>[stage.name,i] as const))("can clear %s by steering, cutting and dodging",(_,level)=>{
  const r=newRun(level,1),c=controls();
  let id=0;
  for(let i=0;i<r.stage.duration/step && !r.result;i++){
    const bot=r.drones.find(d=>d.id===id)??r.drones.reduce((a,b)=>distance(r,a)<distance(r,b)?a:b);
    id=bot.id;
    const diff=Math.atan2(bot.x-r.x,r.z-bot.z)-r.angle;
    const turn=Math.atan2(Math.sin(diff),Math.cos(diff));
    c.turn=Math.abs(turn)<.05?0:Math.sign(turn);c.drive=Math.abs(turn)<.6?1:0;
    if(level>0)c.jump=r.shots.some(b=>Math.abs(distance(b,r)-(b.ring?b.range:0))<6);
    c.wire=!caught(bot,r.path,r);simulate(r,c,silent);
  }
  expect(r.result).toBe("clear");expect(r.cuts).toBe(level?r.stage.target:target);
});

it("telegraphs a fixed line, damages idle riders and ends on a depleted shield",()=>{
  const r=newRun(),c=controls();
  let warnings=0,hits=0;
  const fx=(e:string)=>{if(e==="warn")warnings++;if(e==="hit")hits++;};
  while(!r.attack&&!r.result)simulate(r,c,fx);
  expect(r.attack?.kind).toBe("bolt");
  const angle=r.attack!.angle;
  for(let i=0;i<40;i++)simulate(r,c,fx);
  expect(r.attack?.angle).toBe(angle);
  expect(r.shots).toHaveLength(0);
  while(!r.result)simulate(r,c,fx);
  expect(r.result).toBe("down");expect(hits).toBe(4);expect(warnings).toBeGreaterThanOrEqual(4);
});

it("cancels a charge if its owner gets cut",()=>{
  const r=newRun(),c=controls();
  r.nextAttack=0;simulate(r,c,silent);
  const attacker=r.attack!;
  r.path=[attacker];simulate(r,c,silent);
  expect(r.attack).toBeNull();
  for(let i=0;i<100;i++)simulate(r,c,silent);
  expect(r.shots).toHaveLength(0);
});

it("fans fire three shots, with one hit per damage window",()=>{
  const r=newRun(1),c=controls();
  r.nextAttack=0;simulate(r,c,silent);
  r.attack!.delay=0;simulate(r,c,silent);
  expect(r.shots).toHaveLength(3);
  for(const b of r.shots){b.x=r.x;b.z=r.z;}
  simulate(r,c,silent);
  expect(r.shield).toBe(3);
});
it.each(["dash","jump","ground"])("resolves shock rings against %s",move=>{
  const r=newRun(2),c=controls();
  r.nextAttack=0;simulate(r,c,silent);
  expect(r.attack?.kind).toBe("pulse");
  r.attack!.delay=0;
  for(let i=0;i<45;i++){
    if(i===18)c.jump=move==="jump";
    if(i===29)c.boost=move==="dash";
    simulate(r,c,silent);
  }
  expect(r.shield).toBe(move==="ground"?2:3);
});

it("charges one shield for direct contact even while drawing the cable",()=>{
  const r=newRun(),c=controls();
  r.combo=4;r.comboTime=3;c.wire=true;
  r.drones=[{x:r.x,z:r.z,id:0},{x:r.x+.4,z:r.z,id:1}];
  r.shots=[{x:r.x,z:r.z,angle:0,ring:false,range:0}];
  let hits=0;
  const fx=(e:string)=>{if(e==="hit")hits++;};
  simulate(r,c,fx);
  expect(r.collision).toBe(true);
  expect(r.combo).toBe(0);
  expect(r.cuts).toBe(0);
  expect(r.shield).toBe(3);
  for(let i=0;i<20;i++)simulate(r,c,fx);
  expect(hits).toBe(1);
  expect(r.shield).toBe(3);
  r.drones=[];r.spawns=r.stage.target;
  for(let i=0;i<80;i++)simulate(r,c,fx);
  r.drones.push({x:r.x,z:r.z,id:2});
  simulate(r,c,fx);
  expect(r.shield).toBe(2);
});

it("loses the last shield on contact with a charging drone",()=>{
  const r=newRun(),c=controls();
  r.shield=1;r.nextAttack=0;
  simulate(r,c,silent);
  r.x=r.attack!.x;r.z=r.attack!.z;
  simulate(r,c,silent);
  expect(r.result).toBe("down");
  expect(r.shield).toBe(0);
});

it.each(["dash","release","jump","near pass"])("avoids contact damage on a %s",action=>{
  const r=newRun(),c=controls();
  const x=r.x+(action==="near pass"?1.5:0);
  r.drones=[{x,z:r.z,id:0}];
  if(action==="dash")c.boost=true;
  if(action==="release")r.path=[{x:r.x,z:r.z+2}];
  if(action==="jump")r.y=1.6;
  simulate(r,c,silent);
  expect(r.shield).toBe(r.stage.shield);
  expect(r.cuts).toBe(action==="dash"||action==="release"?1:0);
});
