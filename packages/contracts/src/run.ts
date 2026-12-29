export type Point={x:number;z:number};
export type Pilot={angle:number;speed:number;boost:number;cooldown:number;reload:number;spawn:number};
export type Drone=Point & {id:number;pilot?:Pilot};
export type Control={drive:number;turn:number;look:number;boost:boolean;jump:boolean;wire:boolean};
export const controls=():Control=>({drive:0,turn:0,look:0,boost:false,jump:false,wire:false});
export const stages=[
  {name:"Skybreak",setting:"sunset rooftop",rank:"Rookie",target:12,duration:75,shield:4,speed:2.3,interval:3.9,warning:1.35,bolt:19,pattern:["bolt"]},
  {name:"Ultraviolet",setting:"mountain sanctuary",rank:"Skilled",target:15,duration:70,shield:4,speed:3,interval:3.5,warning:1.15,bolt:22,pattern:["fan","bolt"]},
  {name:"Flashpoint",setting:"volcanic foundry",rank:"Expert",target:18,duration:65,shield:3,speed:3.7,interval:2.8,warning:1,bolt:25,pattern:["pulse","fan"]},
  {name:"Zero Hour",setting:"orbital station",rank:"Extreme",target:22,duration:60,shield:3,speed:4.4,interval:2,warning:.85,bolt:28,pattern:["fan","pulse","fan"]},
] as const;
export const radius=40,step=1/60;
export const {target,duration}=stages[0];
export const pulseRange=25;
// Only the solid body hurts. Leave room inside the 2.25-unit cable lock for a close pass.
const bodyRadius=.95,clearance=1.4;
export type Pattern=typeof stages[number]["pattern"][number];
export type Attack=Point & {owner:number;angle:number;kind:Pattern;delay:number};
export type Shot=Point & {angle:number;range:number;ring:boolean};
export const offsets=(kind:Pattern)=>kind==="fan"?[-.28,0,.28]:[0];
export const distance=(a:Point,b:Point)=>Math.hypot(b.x-a.x,b.z-a.z);
const point=(p:Point)=>({x:p.x,z:p.z});
function along(p:Point,a:Point,b:Point){
  const dx=b.x-a.x,dz=b.z-a.z;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz);
}
// The cable sweeps the region between the curved trail and its closing chord.
// Include a generous edge so a straight pass through a drone works as well.
export function caught(p:Point,path:Point[],end:Point){
  if(path.length===0)return false;
  let inside=false,prev=end;
  for(let i=0;i<=path.length;i++){
    const v=path[i]??end;
    if(along(p,prev,v)<2.25)return true;
    if((prev.z>p.z)!==(v.z>p.z) && p.x<(v.x-prev.x)*(p.z-prev.z)/(v.z-prev.z)+prev.x)inside=!inside;
    prev=v;
  }
  return inside;
}
// Staggered approach, two flanks, an arc, then a near encirclement.
const formations=[
  [[0,10],[-2,0],[3,-12],[-17,4],[20,8],[6,-26]],
  [[-6,12],[6,12],[-13,2],[13,2],[-20,-9],[20,-9]],
  [[0,10],[-10,11],[10,11],[-19,16],[19,16],[0,-20]],
  [[-5,11],[8,12],[-14,22],[15,19],[0,34],[1,-12]]
];
type Stage=Omit<typeof stages[number],"shield"|"duration"|"target"|"warning">&{warning:number;shield:number;duration:number;target:number};
export function newRun(level=0,seed=Math.floor(Math.random()*0x100000000)){
  const stage:Stage=stages[level];
  return {x:0,z:20,y:0,vy:0,angle:0,speed:0,lean:0,time:0,travel:0,
    level,stage,seed,shield:Number(stage.shield),immune:0,collision:false,volley:0,nextAttack:level===0?3.2:2.5,
    attack:null as Attack|null,shots:[] as Shot[],
    cooldown:0,boost:0,score:0,cuts:0,combo:0,comboTime:0,
    path:[] as Point[],snap:[] as Point[],snapTime:0,trail:[] as Point[],wireTime:0,spawns:6,
    drones:formations[level].map(([x,z],id):Drone=>({x,z,id})),
    result:"" as ""|"clear"|"timeout"|"down"};
}
export type Run=ReturnType<typeof newRun>;
export type Effect="jump"|"dash"|"snap"|"cut"|"wall"|"land"|"arm"|"warn"|"fire"|"pulse"|"hit";

// Smooth changes of intent at independent intervals. Sampling from the seed
// keeps a recorded solo run reproducible, regardless of display frame rate.
function intent(seed:number,id:number,t:number){
  const sample=(n:number)=>{
    let a=seed^Math.imul(id+13,0x9e3779b1)^Math.imul(n+7,0x45d9f3b);
    a=Math.imul(a^(a>>>16),0x7feb352d);
    a=Math.imul(a^(a>>>15),0x846ca68b);
    return ((a^(a>>>16))>>>0)/2147483648-1;
  };
  const n=Math.floor(t),f=t-n;
  return sample(n)+(sample(n+1)-sample(n))*f*f*(3-2*f);
}

function pursue(bot:Drone,r:Run,range:number){
  const dir=Math.atan2(r.z-bot.z,r.x-bot.x);
  const variation=Math.min(1,Math.max(0,r.time-1.2));
  const flank=intent(r.seed,bot.id,r.time*.94)*variation;
  const thrust=intent(r.seed+137,bot.id,r.time*.58)*variation;
  const wobble=Math.sin(r.time*(.85+r.level*.2)+bot.id*4)*(1+r.level*.86)+flank*(range<8?3.3:2.2);
  const speed=range>7?(r.stage.speed+r.time*.025)*(1+thrust*.46):range<3?-1.8-r.level*.5:thrust*2;
  bot.x+=(Math.cos(dir)*speed-Math.sin(dir)*wobble)*step;
  bot.z+=(Math.sin(dir)*speed+Math.cos(dir)*wobble)*step;
}

function bearing(bot:Drone,r:Run){
  return Math.atan2(r.x-bot.x,bot.z-r.z);
}

function deploy(r:Run,id:number,angle:number,spawn:number):Drone{
  const drone:Drone={id,x:Math.sin(angle)*24,z:-Math.cos(angle)*24};
  drone.pilot={angle:bearing(drone,r),speed:0,boost:0,cooldown:0,reload:0,spawn};
  return drone;
}

export function newMatch(level:number,ids:number[]){
  const r=newRun(level);
  r.stage={...r.stage,warning:.72,shield:4,duration:60,target:4+ids.length*2};
  r.shield=r.stage.shield;
  r.nextAttack=1;
  r.z=12;
  r.drones=ids.map((id,i)=>deploy(r,id,(i-(ids.length-1)*.5)*.67,0));
  return r;
}

type Effects=(type:Effect,p:Point)=>void;
function fly(d:Drone,p:Pilot,r:Run,c:Control,fx:Effects){
  p.cooldown=Math.max(0,p.cooldown-step);
  p.boost=Math.max(0,p.boost-step);
  p.reload=Math.max(0,p.reload-step);
  p.angle+=c.turn*step*2.8+c.look;
  if(c.jump)p.angle=bearing(d,r);
  c.look=0;c.jump=false;
  if(c.boost&&!p.cooldown){p.boost=.27;p.cooldown=2.4;fx("dash",d);}
  c.boost=false;
  if(r.attack?.owner===d.id){p.speed=0;return;}
  p.speed=p.boost?24:p.speed+(c.drive*(c.drive<0?6:11)-p.speed)*.14;
  d.x+=Math.sin(p.angle)*p.speed*step;d.z-=Math.cos(p.angle)*p.speed*step;
}

// One visible warning at a time. Start each search after the last shooter so
// that earlier seats cannot monopolize the shared firing window.
function fireNext(r:Run,pilots:ReadonlyMap<number,Control>,fx:Effects){
  if(r.attack||r.time<r.nextAttack)return;
  for(let i=0;i<r.drones.length;i++){
    const index=(r.volley+i)%r.drones.length;
    const d=r.drones[index],p=d.pilot;
    if(!p||p.reload||p.spawn||!pilots.get(d.id)?.wire)continue;
    r.volley=index+1;
    r.attack={...point(d),owner:d.id,angle:bearing(d,r),kind:"bolt",delay:r.stage.warning};
    p.reload=3.2;r.nextAttack=r.time+1.05;
    fx("warn",d);
    return;
  }
}

function damage(r:Run,fx:(type:Effect,p:Point)=>void,collision=false){
  if(r.boost>0||r.immune>0)return;
  r.shield--;r.immune=1.45;r.collision=collision;
  r.combo=r.comboTime=0;
  fx("hit",r);
}

// A charging drone holds its position and aim. Cutting it cancels the volley.
// Bolts keep travelling after launch. The low shock ring expands from its source.
function combat(r:Run,old:Point,fx:Effects,online:boolean){
  if(r.attack){
    const a=r.attack;
    if(!r.drones.some(d=>d.id===a.owner&&!d.pilot?.spawn))r.attack=null;
    else if((a.delay-=step)<=0){
      for(const offset of offsets(a.kind)){
        r.shots.push({...point(a),angle:a.angle+offset,range:0,ring:a.kind==="pulse"});
      }
      fx(a.kind==="pulse"?"pulse":"fire",a);
      r.attack=null;
    }
  }
  if(!online && !r.attack && r.time>=r.nextAttack && r.drones.length){
    // A supporting drone can fire while the closest target is being chased.
    const rank=(d:Drone)=>Math.abs(distance(d,r)-10);
    const near=r.drones.reduce((a,b)=>rank(a)<rank(b)?a:b);
    if(distance(near,r)<32){
      const pattern=r.stage.pattern;
      const kind=pattern[r.volley++%pattern.length];
      const lead=r.level*.09*r.speed;
      r.attack={...point(near),owner:near.id,delay:r.stage.warning,
        kind:kind==="pulse"&&distance(near,r)>18?"fan":kind,
        angle:Math.atan2(r.x+Math.sin(r.angle)*lead-near.x,near.z-r.z+Math.cos(r.angle)*lead)};
      r.nextAttack=r.time+r.stage.interval;fx("warn",near);
    }
  }
  r.shots=r.shots.filter(b=>{
    const move=step*(b.ring?13+r.level:r.stage.bolt);
    const before=point(b);
    b.range+=move;
    if(!b.ring){b.x+=Math.sin(b.angle)*move;b.z-=Math.cos(b.angle)*move;}
    const contact=b.ring?Math.abs(distance(r,b)-b.range)<.71:
      along({x:0,z:0},{x:before.x-old.x,z:before.z-old.z},{x:b.x-r.x,z:b.z-r.z})<.86;
    if(contact && r.y<(b.ring?.49:.92)){
      damage(r,fx);
      if(!b.ring)return false;
    }
    return b.ring?b.range<pulseRange:Math.hypot(b.x,b.z)<radius+1;
  });
}
export function simulate(r:Run,c:Control,fx:Effects,pilots?:ReadonlyMap<number,Control>){
  if(r.result)return;
  r.time+=step;
  r.immune=Math.max(0,r.immune-step);
  r.cooldown=Math.max(0,r.cooldown-step);
  r.snapTime=Math.max(0,r.snapTime-step);
  r.comboTime=Math.max(0,r.comboTime-step);
  if(!r.comboTime)r.combo=0;
  const old=point(r);
  r.lean+=(c.turn-r.lean)*.14;
  r.angle+=c.turn*step*(r.boost>0?1.7:2.45)+c.look;
  c.look=0;
  if(c.jump && r.y===0){r.vy=9;fx("jump",r);}
  c.jump=false;
  r.y+=r.vy*step;
  r.vy-=25*step;
  if(r.y<=0){
    if(r.vy< -2)fx("land",r);
    r.y=r.vy=0;
  }
  if(c.boost && r.cooldown<=0){
    r.boost=.34;r.cooldown=2.4;fx("dash",r);
  }
  c.boost=false;
  r.boost=Math.max(0,r.boost-step);
  const desired=c.drive>0?17:c.drive<0?-8:0;
  r.speed=r.boost>0?34:r.speed+(desired-r.speed)*(c.drive===0?.032:.065);
  r.x+=Math.sin(r.angle)*r.speed*step;r.z-=Math.cos(r.angle)*r.speed*step;
  const d=Math.hypot(r.x,r.z);
  if(d>radius){
    r.x*=radius/d;r.z*=radius/d;
    const nx=r.x/radius,nz=r.z/radius;
    const dot=Math.sin(r.angle)*nx-Math.cos(r.angle)*nz;
    r.angle=Math.atan2(Math.sin(r.angle)-2*dot*nx,Math.cos(r.angle)+2*dot*nz);
    r.boost=0;r.speed*=.72;fx("wall",r);
  }
  r.travel+=distance(old,r);
  if(!pilots&&(!r.trail.length||distance(r.trail.at(-1)!,r)>.15))r.trail.push(point(r));
  if(r.trail.length>32)r.trail.shift();
  if(c.wire){
    if(!r.path.length){r.path.push(old);fx("arm",r);}
    if(distance(r.path.at(-1)!,r)>.4)r.path.push(point(r));
    if(r.path.length>120)r.path.shift();
    r.wireTime+=step;
  }
  const released=!c.wire && r.path.length>0;
  if(released){
    r.snap=[...r.path,point(r)];r.snapTime=.26;r.wireTime=0;fx("snap",r);
  }
  let contact=false;
  r.drones=r.drones.filter(bot=>{
    if(bot.pilot?.spawn){
      bot.pilot.spawn=Math.max(0,bot.pilot.spawn-step);
      bot.pilot.angle=bearing(bot,r);
      return true;
    }
    const range=distance(bot,r);
    if((r.boost>0 && along(bot,old,r)<2.4)||(released && caught(bot,r.path,r))){
      r.cuts++;r.combo++;r.comboTime=4;r.score+=100+25*Math.min(8,r.combo-1);
      fx("cut",point(bot));
      if(!bot.pilot)return false;
      // Relaunch opposite the skater, keeping the same player's slot.
      const angle=Math.atan2(-r.x,r.z)+(r.cuts%5-2)*.53;
      Object.assign(bot,deploy(r,bot.id,angle,1.35));
      return true;
    }
    const before={x:bot.x-old.x,z:bot.z-old.z};
    if(bot.pilot)fly(bot,bot.pilot,r,pilots?.get(bot.id)??controls(),fx);
    else if(r.attack?.owner!==bot.id)pursue(bot,r,range);
    const bound=Math.max(1,Math.hypot(bot.x,bot.z)/(radius-1));
    bot.x/=bound;bot.z/=bound;
    // Sweep relative motion for both moving and stationary charging drones.
    if(r.y<clearance && along({x:0,z:0},before,{x:bot.x-r.x,z:bot.z-r.z})<bodyRadius)contact=true;
    return true;
  });
  if(released)r.path=[];
  while(!pilots && r.drones.length<6 && r.spawns<r.stage.target){
    const id=r.spawns++,a=id*2.4+r.level*.84;
    r.drones.push({id,x:Math.sin(a)*28,z:Math.cos(a)*28});
  }
  if(r.cuts>=r.stage.target){r.result="clear";return;}
  if(contact)damage(r,fx,true);
  if(pilots)fireNext(r,pilots,fx);
  combat(r,old,fx,!!pilots);
  if(r.shield<=0)r.result="down";
  else if(r.time>=r.stage.duration)r.result="timeout";
}
