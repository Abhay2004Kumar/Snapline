import * as T from "three";
import {offsets,pulseRange,type Run} from "./run";

// Reuse warning lines and projectile meshes across volleys and restarts.
export function weapons(world:T.Scene,flare:T.Texture){
 const magenta=0xff2161;
 const hot=new T.MeshBasicMaterial({color:0xffe9f4});
 const warning=new T.MeshBasicMaterial({color:magenta,transparent:true,depthWrite:false});
 const beam=new T.BoxGeometry(1,1,1);
 const guides=Array.from({length:3},()=>{
   const line=new T.Mesh(beam,warning);
   world.add(line);return line;
 });
 const circle=new T.RingGeometry(.96,1,96);
 circle.rotateX(-Math.PI/2);
 const zone=new T.Mesh(circle,warning);
 world.add(zone);
 const bolt=new T.CapsuleGeometry(.135,.85,4,10);
 bolt.rotateX(Math.PI/2);
 const light=new T.SpriteMaterial({color:magenta,map:flare,blending:T.AdditiveBlending,depthWrite:false});
 const sheath=new T.MeshBasicMaterial({color:magenta,transparent:true,opacity:.5,depthWrite:false});
 const casing=new T.CapsuleGeometry(.205,.82,3,8);
 const rim=new T.MeshBasicMaterial({color:magenta,side:T.DoubleSide});
 // At 28 units/s a shot crosses the entire arena in under three seconds.
 // Keep space for three simultaneous fans and their impact rings.
 const pool=Array.from({length:10},()=>{
   const body=new T.Mesh(bolt,hot),glow=new T.Sprite(light);
   glow.scale.set(2.9,2.9,1);body.add(glow);
   const shell=new T.Mesh(casing,sheath);
   shell.rotation.x=Math.PI/2;body.add(shell);
   const ring=new T.Mesh(circle,rim);
   const edge=new T.Mesh(circle,hot);
   edge.scale.setScalar(.976);edge.position.y=.04;ring.add(edge);
   world.add(ring,body);return {ring,body};
 });
 return (r:Run)=>{
   const a=r.attack;
   const fan=a?offsets(a.kind):[];
   const progress=a?1-a.delay/r.stage.warning:0;
   warning.opacity=.46+.43*progress;
   guides.forEach((line,i)=>{
     line.visible=!!a&&a.kind!=="pulse"&&i<fan.length;
     if(!a||!line.visible)return;
     const angle=a.angle+fan[i];
     line.rotation.y=-angle;
     line.position.set(a.x+Math.sin(angle)*41,.06,a.z-Math.cos(angle)*41);
     line.scale.set(.065+.115*progress,.042,82);
   });
   zone.visible=!!a;
   if(a){
     zone.position.set(a.x,.1,a.z);
     zone.scale.setScalar(a.kind==="pulse"?1+pulseRange*(1-progress):1.2+.9*(1-progress));
   }
   pool.forEach(({body,ring},i)=>{
     const b=r.shots[i];
     body.visible=!!b&&!b.ring;ring.visible=!!b&&b.ring;
     if(!b)return;
     if(b.ring){
       ring.position.set(b.x,.19,b.z);ring.scale.set(b.range,1,b.range);
     }else{
       body.position.set(b.x,.68,b.z);body.rotation.y=-b.angle;
     }
   });
 };
}
