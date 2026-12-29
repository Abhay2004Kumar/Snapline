import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {buildArena} from "./arenas";
import {deck,seeded} from "./city";
import {interceptor} from "./drone";
import {finish} from "./armor";
import {mobileBudget,mobileQuality} from "./mobile";
import {weapons} from "./weapons";
import {wake} from "./wake";
import {rider} from "./rider";
import {caught,type Run,type Point,type Effect} from "./run";

function flare(){
 const c=document.createElement("canvas");c.width=c.height=96;
 const ctx=c.getContext("2d")!,gradient=ctx.createRadialGradient(48,48,0,48,48,48);
 gradient.addColorStop(0,"#ffffffff");gradient.addColorStop(.15,"#ffffff94");
 gradient.addColorStop(.45,"#ffffff26");gradient.addColorStop(1,"#ffffff00");
 ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);return new T.CanvasTexture(c);
}
function stripe(color:number,width:number){
 const pos=new T.BufferAttribute(new Float32Array(130*6),3);
 const g=new T.BufferGeometry();g.setAttribute("position",pos);
 const index=[];
 for(let i=0;i<258;i+=2)index.push(i,i+1,i+2,i+2,i+1,i+3);
 g.setIndex(index);
 const m=new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;
 function draw(points:Point[],height:number,alpha:number,offset=0){
   m.opacity=alpha;
   for(let j=0;j<points.length;j++){
     const p=points[j],other=points[j+1]??points[j-1]??p;
     const dx=other.x-p.x,dz=other.z-p.z;
     const inv=(j===points.length-1?-1:1)/(Math.hypot(dx,dz)||1);
     const size=width*(.04+.96*j/points.length);
     for(let n=0;n<2;n++){
       const w=offset+(n-.5)*size;
       pos.setXYZ(j*2+n,p.x+dz*inv*w,height+(n-.5)*size*.64,p.z-dx*inv*w);
     }
   }
   pos.needsUpdate=true;g.setDrawRange(0,Math.max(0,points.length-1)*6);
 }
 return {mesh,draw};
}

export function createScene(canvas:HTMLCanvasElement,mobile=false){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"high-performance"});
 renderer.autoClear=false;
 const stage={value:0};
 const clock={value:0},world=new T.Scene(),objects=new T.Scene();
 const arenas=new Map<number,T.Scene>();
 const reflection=new T.WebGLRenderTarget(640,360,{minFilter:T.LinearFilter});
 const {floor,uniforms}=deck(clock,reflection.texture,stage);world.add(floor);
 const camera=new T.PerspectiveCamera(52,1,.08,450);
 const mirror=new T.PerspectiveCamera();
 const avatar=rider();objects.add(avatar.root);
 const disc=flare(),random=seeded(21);
 function halo(parent:T.Object3D,x:number,y:number,z:number,color:number,width:number,h:number,opacity:number){
   const glow=new T.Sprite(new T.SpriteMaterial({map:disc,color,opacity,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
   glow.position.set(x,y,z);glow.scale.set(width,h,1);parent.add(glow);return glow;
 }
 const drawWeapons=weapons(world,disc);
 const orange=0xff571d,ice=0x21dfff;
 // Merge the boundary panels, light bars and ramp-like fins into three static batches.
 const rails=[[],[],[]] as T.BufferGeometry[][];
 for(let i=0;i<96;i++){
   const angle=i*Math.PI/48;
   const block=(index:number,dist:number,y:number,width:number,h:number,depth:number)=>{
     const g=new T.BoxGeometry(width,h,depth);g.translate(0,y,dist);g.rotateY(angle);rails[index].push(g);
   };
   block(0,40.9,.23,2.65,.49,.78);
   block(i%8<2?1:2,40.48,.36,2.42,.055,.12);
   if(i%4===0){
     block(0,41.15,.79,.38,1.7,.46);
     block(0,41.15,.4,.76,.86,.68);
     block(2,40.77,.42,.48,.079,.075);
     block(2,40.77,.61,.48,.036,.075);
     block(1,41,1.41,.43,.096,.56);
     halo(objects,41*Math.sin(angle),1.41,41*Math.cos(angle),orange,3,1,.55);
   }
 }
 const rimColors=[[0x172038,orange,ice],[0x362353,0xffb559,0xe78dff],[0x352531,0xffbb44,0xff7111],[0x183452,0xccffff,0x43f9bb]];
 const boundary=rails.map((pieces,i)=>{
   const panel=new T.Mesh(mergeGeometries(pieces),new T.MeshBasicMaterial({color:rimColors[0][i]}));
   objects.add(panel);
   pieces.forEach(g=>g.dispose());
   return panel;
 });
 const {hull,reticle,lens,grille}=interceptor(),paint=finish();
 const foot=new T.RingGeometry(.78,.824,48);foot.rotateX(-Math.PI/2);
 const pool=new T.PlaneGeometry(3.7,3.7);pool.rotateX(-Math.PI/2);
 const dots=Array.from({length:6},()=>{
   const root=new T.Group(),body=new T.Group(),eye=new T.MeshBasicMaterial({color:0xff4d26});
   root.add(body);objects.add(root);
   body.add(new T.Mesh(hull,paint),new T.Mesh(grille,eye));
   const arc=new T.Mesh(reticle,eye);arc.position.z=.37;body.add(arc);
   const iris=new T.Mesh(lens,eye);iris.position.z=.513;body.add(iris);
   const glow=halo(body,0,0,.67,orange,3.1,1.18,.92);
   const ground=new T.Mesh(pool,new T.MeshBasicMaterial({map:disc,transparent:true,opacity:.68,
     blending:T.AdditiveBlending,depthWrite:false}));
   ground.position.y=.026;root.add(ground);
   const base=new T.Mesh(foot,eye);base.position.y=.017;root.add(base);
   return {root,body,glow,eye,arc,ground,base};
 });
 const wire=stripe(0xb8ffff,.14),wireGlow=stripe(ice,.5),chord=stripe(0xffb640,.075);
 const snap=stripe(0xffd188,.33);
 for(const line of [wire,wireGlow,chord,snap])world.add(line.mesh);
 const trails=avatar.boots.map((boot,i)=>{
   const trail=wake(boot,i===0?-1:1);
   world.add(trail.mesh);
   const jet=halo(boot,0,-.033,.213,ice,.73,.34,.87);
   return {trail,jet};
 });
 halo(avatar.spine,0,.374,.27,ice,.59,.59,.27);
 const specks=new T.InstancedMesh(new T.OctahedronGeometry(.1),new T.MeshBasicMaterial({color:0xffb34b}),180);
 specks.frustumCulled=false;world.add(specks);
 const streakVertices=new T.BufferAttribute(new Float32Array(56*6),3);
 const streakGeometry=new T.BufferGeometry();
 streakGeometry.setAttribute("position",streakVertices);
 const streaks=new T.LineSegments(streakGeometry,new T.LineBasicMaterial({
    color:0x76eaff,transparent:true,opacity:.44,depthWrite:false,blending:T.AdditiveBlending
 }));
 streaks.frustumCulled=false;world.add(streaks);
 const particles:{x:number;y:number;z:number;vx:number;vy:number;vz:number;t:number}[]=[];
 const dummy=new T.Object3D();
 let shake=0,camYaw=0,menu=true;
 const focus=new T.Vector3();
 function burst(type:Effect,p:Point){
   if(type==="hit")shake=.26;
   if(type==="cut"||type==="wall"||type==="dash"){
     shake=type==="cut"?.13:.06;
     for(let j=0;j<(type==="cut"?45:18);j++)particles.push({x:p.x,y:type==="cut"?1:.14,z:p.z,
       vx:(random()-.5)*15,vz:(random()-.5)*15,vy:random()*9-2,t:.46+random()*.31});
   }
 }
 const sample=mobileQuality();
 let quality=1;
 function resize(){
   const w=canvas.clientWidth||1,h=canvas.clientHeight||1;
   camera.aspect=w/h;
   const budget=mobile?mobileBudget(w,h,window.devicePixelRatio,quality):{
     ratio:Math.min(window.devicePixelRatio,1.4,Math.sqrt(1600000/(w*h))),reflection:.48
   };
   renderer.setDrawingBufferSize(w,h,budget.ratio);
   renderer.getDrawingBufferSize(uniforms.size.value);
   const size=uniforms.size.value;
   reflection.setSize(Math.max(1,Math.floor(size.x*budget.reflection)),Math.max(1,Math.floor(size.y*budget.reflection)));
 }
 resize();
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 function draw(r:Run,dt:number,preview:boolean,reset=false,self?:number){
   const aircraft=self?r.drones.find(d=>d.id===self&&d.pilot):undefined;
   const pilot=aircraft?.pilot,view=aircraft??r;
   const heading=pilot?.angle??r.angle;
   const viewSpeed=pilot?.speed??r.speed;
   if(mobile&&!preview&&dt>0){
     const next=sample(dt);
     if(quality!==next){quality=next;resize();}
   }
   clock.value+=dt;
   if(!arenas.has(r.level))arenas.set(r.level,buildArena(r.level,clock));
   const city=arenas.get(r.level)!;
   if(stage.value!==r.level){
     boundary.forEach((panel,i)=>panel.material.color.setHex(rimColors[r.level][i]));
     stage.value=r.level;
   }
   drawWeapons(r);
   const t=clock.value;
   if(preview){
     camera.fov=camera.aspect<1.16?43:39;
     const thin=camera.aspect<1.16;
     camera.position.set(-1.61+.075*Math.sin(t*.31),thin?1.44:1.13,thin?26.2:24.24);
     focus.set(thin?.147:-camera.aspect*.725,thin?2.04:1.02,19.5);
   }else{
     if(menu||reset){camYaw=heading;particles.length=0;shake=0;}
     camYaw+=Math.atan2(Math.sin(heading-camYaw),Math.cos(heading-camYaw))*(1-Math.exp(-8*dt));
     const portrait=Math.max(0,Math.min(1,(1-camera.aspect)*1.9));
     camera.fov=61+Math.abs(viewSpeed)*.28+portrait*16;
     const nx=Math.sin(camYaw),nz=-Math.cos(camYaw);
     const follow=5.25+portrait*1.13;
     camera.position.set(view.x-nx*follow,2.65+(pilot ? .44 : r.y*.58)+portrait*.92,view.z-nz*follow);
     focus.set(view.x+nx*3,pilot ? .73 : .84+r.y*.65,view.z+nz*3);
     camera.position.y+=shake*(random()-.5);
   }
   const clearTrails=menu!==preview||reset;
   menu=preview;shake*=Math.exp(-dt*9);
   const roll=preview?-.035:pilot?0:-.04*r.lean;
   camera.lookAt(focus);camera.rotateZ(roll);
   camera.updateProjectionMatrix();camera.updateMatrixWorld();
   streaks.visible=!preview && viewSpeed>19;
   if(streaks.visible){
     streaks.position.copy(camera.position);streaks.quaternion.copy(camera.quaternion);
     streaks.material.opacity=Math.min(.63,(viewSpeed-19)*.05);
     for(let i=0;i<56;i++){
       const a=i*2.4,x=Math.cos(a)*4,y=Math.sin(a)*2.1;
       const z=-2.5-(i*3.7-(pilot?t*24:r.travel)*.95+10000)%7;
       streakVertices.setXYZ(i*2,x,y,z);
       streakVertices.setXYZ(i*2+1,x,y,z-1.8);
     }
     streakVertices.needsUpdate=true;
   }
   uniforms.player.value.set(r.x,r.z);
   avatar.pose(r,t,preview);
   avatar.root.updateMatrixWorld();
   trails.forEach(({trail,jet},i)=>{
     jet.material.opacity=.81+Math.sin(t*14+i)*.12+r.boost;
     trail.draw(preview,r.speed,clearTrails);
   });
   const path=r.path.length?[...r.path,r]:[];
   wire.draw(path,.76,1);wireGlow.draw(path,.76,.31);
   chord.draw(path.length?[path[0],r]:[],.64,1);
   const collapse=Math.max(0,1-r.snapTime/.26);
   snap.draw(r.snapTime>0?r.snap.map((p,i,arr)=>{
     const u=i/(arr.length-1),a=arr[0],b=arr[arr.length-1];
     return {x:T.MathUtils.lerp(p.x,a.x+(b.x-a.x)*u,collapse),z:T.MathUtils.lerp(p.z,a.z+(b.z-a.z)*u,collapse)};
   }):[],.76,1-collapse);
   dots.forEach(({root,body,eye,glow,ground,arc,base},i)=>{
     const d=r.drones[i];
     // Shrink only the projected model between the camera and skater.
     // The marker stays full size and collision stays in the simulation.
     const depth=d?(d.x-view.x)*Math.sin(camYaw)-(d.z-view.z)*Math.cos(camYaw):-3;
     root.visible=!preview && depth> -2.6 && (!d?.pilot?.spawn||d.id===self);
     if(!root.visible)return;
     root.position.set(d.x,0,d.z);
     body.scale.setScalar(d.id===self?1:.39+.61*T.MathUtils.smoothstep(depth,-2.6,1.45));
     body.position.y=1.03+.15*Math.sin(t*3+d.id);
     const aim=r.attack?.owner===d.id?r.attack:null;
     body.rotation.y=aim?Math.PI-aim.angle:d.pilot?Math.PI-d.pilot.angle:Math.atan2(r.x-d.x,r.z-d.z);
     const locked=caught(d,r.path,r);
     body.rotation.order="YXZ";
     body.rotation.z=.17*Math.sin(t*2.4+d.id);
     body.rotation.x=-.09+.062*Math.sin(t*4+d.id);
     arc.rotation.z=locked?Math.PI*.25:t*.95+d.id;
     arc.scale.setScalar(locked?1.23+.11*Math.sin(t*11):1);
     base.scale.setScalar(locked?1.4:1);
     glow.material.opacity=aim?1.5+.4*Math.sin(t*21):.92;
     const color=locked?0x4fffff:aim?0xff2066:d.id===self?0xffd142:0xff5017;
     eye.color.setHex(color);glow.material.color.setHex(color);ground.material.color.setHex(color);
   });
   specks.count=0;
   for(let i=particles.length-1;i>=0;i--){
     const p=particles[i];p.t-=dt;
     if(p.t<=0){particles.splice(i,1);continue;}
     p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=15*dt;
     dummy.position.set(p.x,p.y,p.z);dummy.scale.set(p.t,p.t,p.t*3);
     dummy.lookAt(p.x+p.vx,p.y+p.vy,p.z+p.vz);dummy.updateMatrix();
     if(specks.count<180)specks.setMatrixAt(specks.count++,dummy.matrix);
   }
   specks.instanceMatrix.needsUpdate=true;
   mirror.copy(camera);mirror.position.y*=-1;
   mirror.lookAt(focus.x,-focus.y,focus.z);mirror.rotateZ(-roll);
   renderer.setRenderTarget(reflection);renderer.clear();renderer.render(city,mirror);renderer.render(objects,mirror);
   renderer.setRenderTarget(null);renderer.clear();renderer.render(city,camera);renderer.render(objects,camera);renderer.render(world,camera);
 }
 function dispose(){
   observer.disconnect();
   const materials=new Set<T.Material>(),geometry=new Set<T.BufferGeometry>();
   for(const scene of [world,...arenas.values(),objects])scene.traverse(o=>{
     if(o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Sprite || o instanceof T.LineSegments){
       geometry.add(o.geometry);
       for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
     }
   });
   materials.forEach(m=>m.dispose());geometry.forEach(g=>g.dispose());
   specks.dispose();reflection.dispose();disc.dispose();renderer.dispose();
 }
 return {draw,dispose,burst};
}
