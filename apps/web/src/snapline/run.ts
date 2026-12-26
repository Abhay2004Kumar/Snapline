export type Point={x:number;z:number};
export type Drone=Point & {id:number};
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
export function newRun(level=0){
  const stage=stages[level];
  return {x:0,z:20,y:0,vy:0,angle:0,speed:0,lean:0,time:0,travel:0,
    level,stage,shield:Number(stage.shield),immune:0,collision:false,volley:0,nextAttack:level===0?3.2:2.5,
    attack:null as Attack|null,shots:[] as Shot[],
    cooldown:0,boost:0,score:0,cuts:0,combo:0,comboTime:0,
    path:[] as Point[],snap:[] as Point[],snapTime:0,trail:[] as Point[],wireTime:0,spawns:6,
    drones:formations[level].map(([x,z],id)=>({x,z,id})),
    result:"" as ""|"clear"|"timeout"|"down"};
}
export type Run=ReturnType<typeof newRun>;
export type Effect="jump"|"dash"|"snap"|"cut"|"wall"|"land"|"arm"|"warn"|"fire"|"pulse"|"hit";

function damage(r:Run,fx:(type:Effect,p:Point)=>void,collision=false){
  if(r.boost>0||r.immune>0)return;
  r.shield--;r.immune=1.45;r.collision=collision;
  r.combo=r.comboTime=0;
  fx("hit",r);
}

// A charging drone holds its position and aim. Cutting it cancels the volley.
// Bolts keep travelling after launch. The low shock ring expands from its source.
function combat(r:Run,old:Point,fx:(type:Effect,p:Point)=>void){
  if(r.attack){
    const a=r.attack;
    if(!r.drones.some(d=>d.id===a.owner))r.attack=null;
    else if((a.delay-=step)<=0){
      for(const offset of offsets(a.kind)){
        r.shots.push({...point(a),angle:a.angle+offset,range:0,ring:a.kind==="pulse"});
      }
      fx(a.kind==="pulse"?"pulse":"fire",a);
      r.attack=null;
    }
  }
  if(!r.attack && r.time>=r.nextAttack && r.drones.length){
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
export function simulate(r:Run,c:Control,fx:(type:Effect,p:Point)=>void){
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
  if(!r.trail.length||distance(r.trail.at(-1)!,r)>.15)r.trail.push(point(r));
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
    const range=distance(bot,r);
    if((r.boost>0 && along(bot,old,r)<2.4)||(released && caught(bot,r.path,r))){
      r.cuts++;r.combo++;r.comboTime=4;r.score+=100+25*Math.min(8,r.combo-1);
      fx("cut",bot);return false;
    }
    const before={x:bot.x-old.x,z:bot.z-old.z};
    if(r.attack?.owner!==bot.id){
      const dir=Math.atan2(r.z-bot.z,r.x-bot.x),wobble=Math.sin(r.time*(.85+r.level*.2)+bot.id*4)*(1+r.level*.86);
      const speed=range>7?r.stage.speed+r.time*.025:range<3?-1.8-r.level*.5:0;
      bot.x+=(Math.cos(dir)*speed-Math.sin(dir)*wobble)*step;
      bot.z+=(Math.sin(dir)*speed+Math.cos(dir)*wobble)*step;
      const bound=Math.max(1,Math.hypot(bot.x,bot.z)/(radius-1));
      bot.x/=bound;bot.z/=bound;
    }
    // Sweep relative motion for both moving and stationary charging drones.
    if(r.y<clearance && along({x:0,z:0},before,{x:bot.x-r.x,z:bot.z-r.z})<bodyRadius)contact=true;
    return true;
  });
  if(released)r.path=[];
  while(r.drones.length<6 && r.spawns<r.stage.target){
    const id=r.spawns++,a=id*2.4+r.level*.84;
    r.drones.push({id,x:Math.sin(a)*28,z:Math.cos(a)*28});
  }
  if(r.cuts>=r.stage.target){r.result="clear";return;}
  if(contact)damage(r,fx,true);
  combat(r,old,fx);
  if(r.shield<=0)r.result="down";
  else if(r.time>=r.stage.duration)r.result="timeout";
}
