import * as T from "three";
import {noise,seeded,skyline} from "./city";
import {horizon} from "./horizons";

type Vec=[number,number,number];
const tau=Math.PI*2;
const haze=[0,0x925eb9,0xc2441d,0x12334b];

// Build each landmark in a local frame looking toward the player. Bake the
// transforms, face shading and colors into one draw per group of structures.
class Scenery{
 private frame=new T.Matrix4();
 private points:number[]=[];
 private colors:number[]=[];
 private center=new T.Vector3();
 private sun=new T.Vector3(-.65,.69,.31).normalize();
 constructor(private level:number){}

 place(angle:number,distance:number,y=0,bank=0){
   this.frame.makeRotationY(-angle);
   this.frame.multiply(new T.Matrix4().makeRotationZ(bank));
   this.frame.setPosition(distance*Math.sin(angle),y,-distance*Math.cos(angle));
 }
 add(g:T.BufferGeometry,tint:number,at:Vec,rotation:Vec=[0,0,0],lit=false){
   const transform=new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation));
   transform.setPosition(...at);g.applyMatrix4(transform.premultiply(this.frame));
   const base=new T.Color(tint).convertLinearToSRGB();
   const {position,normal}=g.attributes;
   for(let i=0;i<(g.index?.count??position.count);i++){
     const k=g.index?.getX(i)??i;
     const brightness=lit?1:.56+.43*this.center.fromBufferAttribute(normal,k).dot(this.sun);
     this.points.push(position.getX(k),position.getY(k),position.getZ(k));
     this.colors.push(base.r*brightness,base.g*brightness,base.b*brightness);
   }
   g.dispose();
 }
 box(tint:number,at:Vec,size:Vec,roll=0,lit=false){
   this.add(new T.BoxGeometry(...size),tint,at,[0,0,roll],lit);
 }
 column(tint:number,at:Vec,top:number,base:number,h:number,lit=false,sides=8){
   this.add(new T.CylinderGeometry(top,base,h,sides,1,false,Math.PI/sides),tint,at,[0,0,0],lit);
 }
 mesh(){
   const geo=new T.BufferGeometry();
   geo.setAttribute("position",new T.Float32BufferAttribute(this.points,3));
   geo.setAttribute("color",new T.Float32BufferAttribute(this.colors,3));
   return new T.Mesh(geo,new T.ShaderMaterial({
     vertexColors:true,uniforms:{mist:{value:new T.Color(haze[this.level]).convertLinearToSRGB()}},
     vertexShader:`
       varying vec3 shade;
       uniform vec3 mist;
       void main(){
         vec4 p=modelMatrix*vec4(position,1.);
         float fog=.73*smoothstep(52.,210.,distance(p.xyz,cameraPosition));
         shade=mix(color,mist,fog);
         gl_Position=projectionMatrix*viewMatrix*p;
       }`,
     fragmentShader:`varying vec3 shade;void main(){gl_FragColor=vec4(shade,1.);}`
   }));
 }
}

function sanctuary(b:Scenery){
 const rand=seeded(749);
 const ink=0x201947,roof=0x362969,pink=0xff88c9,gold=0xffcb87;
 // Narrow, tiered pillars emerge from the violet haze.
 for(let i=0;i<125;i++){
   const a=i*2.4,d=82+rand()*118;
   const gap=Math.cos(a-.16)>.941;
   const h=(gap?.036:.067+rand()**2*.46)*d;
   const w=4+rand()*13;
   b.place(a,d);
   b.column(0x453480,[0,h*.5-18,0],w*.39,w,h+36,false,6);
   b.column(0x433a82,[0,h-1,0],w*.17,w*.49,4,false,6);
   for(let k=0;k<3;k++)b.column(0x312457,[w*(rand()-.5),h-3,0],.05,w*.16,rand()*15+4,false,5);
 }
 for(let i=0;i<9;i++){
   b.place(i*tau/9-.09,73+rand()*12);
   const y0=2+rand()*5;
   b.column(0x39265b,[0,y0-12,0],7,11,24);
   const tiers=3+i%3;
   for(let j=0;j<tiers;j++){
     const y=y0+4.3*j,w=7.2-j*.79;
     b.box(ink,[0,y+1.35,0],[w*1.22,2.9,w*1.22]);
     b.box(j%2?gold:pink,[0,y+1.7,0],[w*1.26,.98,w*1.26],0,true);
     for(let n=-3;n<=3;n++)b.box(ink,[n*w*.195,y+1.7,w*.64],[.3,2,.27]);
     b.column(roof,[0,y+3.64,0],w*.53,w*1.61,2.26,false,4);
     b.box(ink,[0,y+2.57,0],[w*2.26,.38,w*2.26]);
     for(const s of [-1,1]){
       b.box(roof,[s*w*.97,y+3,w],[.61*w,.44,1.2],s*.32);
       b.box(pink,[s*w*.97,y+2.81,w+.64],[.61*w,.105,.12],s*.32,true);
       b.box(gold,[s*w*1.14,y+2.29,w+.5],[.37,.81,.37],0,true);
     }
   }
   b.column(ink,[0,y0+tiers*4.3+2,0],.11,.62,5);
   b.column(pink,[0,y0+tiers*4.3+4.7,0],.25,.25,.51,true);
 }
 // Torii gates and hanging lanterns above the outer walkway.
 for(let i=0;i<8;i++){
   b.place(.43+i*tau/8,53);
   const red=0xa23068;
   for(const s of [-1,1]){
     b.box(red,[s*8,5,0],[1.18,23,1.21],-s*.046);
     b.box(pink,[s*8,5,.62],[.09,21,.04],-s*.046,true);
     b.box(ink,[s*8.2,1,0],[1.8,3.8,1.76]);
     b.box(ink,[s*11.1,17.3,0],[7.4,.96,2.26],s*.21);
     b.box(pink,[s*11.1,16.8,1.14],[7.4,.16,.1],s*.21,true);
     b.box(ink,[s*10.6,14.5,0],[.12,4,.12]);
     b.column(gold,[s*10.6,12.3,0],.66,.66,1.52,true);
   }
   b.box(red,[0,13.3,0],[23,.69,1.01]);
   b.box(red,[0,15.8,0],[26.5,1.16,1.64]);
   b.box(ink,[0,16.55,0],[15.6,1.08,2.32]);
   b.box(gold,[0,14.55,.6],[1.52,2.7,.51],0,true);
   for(let j=-5;j<=5;j++){
     const x=j*1.36,y=11.4+.046*x*x;
     b.box(ink,[x,y,.27],[1.45,.11,.13],.091*x);
     if(j%2===0){
       b.column(ink,[x,y-.48,.25],.4,.4,1.27);
       b.column(pink,[x,y-.48,.25],.51,.51,1,true);
       b.box(gold,[x,y-1.34,.25],[.075,.65,.08],0,true);
     }
   }
 }
}

function forge(b:Scenery){
 const vents:number[]=[];
 const rand=seeded(193),black=0x38273a,alloy=0x644551,heat=0xff8412,hot=0xffdf66;
 for(let i=0;i<144;i++){
   b.place(i*2.4,65+rand()*73);
   const h=rand()**2*13+2;
   b.column(black,[0,h*.5-8,0],rand()*4+1,9,h+16,false,6);
 }
 for(let i=0;i<16;i++){
   const angle=i*tau/16-.21,d=58+rand()*10;
   b.place(angle,d);
   const h=9+rand()*12;
   b.column(black,[0,0,0],6,7,8);
   b.column(alloy,[0,h*.5,0],3.5,5,h,false,12);
   for(let j=0;j<4;j++){
     const y=h*(.35+j*.16),w=4.78-j*.23;
     b.column(black,[0,y,0],w,w,.71);
     b.column(heat,[0,y+.42,0],w,w,.14,true);
   }
   b.column(black,[0,h,0],4.3,4,.95);
   b.column(hot,[0,h+.63,0],3.56,3.7,.45,true);
   vents.push(Math.sin(angle)*d,h+.7,-Math.cos(angle)*d);
   for(const s of [-1,1]){
     for(let j=0;j<3;j++){
       const height=h*(.48+.17*j);
       b.column(alloy,[s*(5+j),height*.5,2],.4,.4,height);
       b.column(hot,[s*(5+j),height,2],.42,.42,.32,true);
       b.box(alloy,[s*(3+j*.5),height,2],[4+j,.68,.66]);
     }
     b.box(black,[s*3.64,h*.48,2.6],[1.48,h,1.45]);
     b.box(heat,[s*3.64,h*.48,3.35],[.42,h*.85,.07],0,true);
     b.box(alloy,[s*6,h*.34,0],[1.6,h*.69,2.1]);
   }
   if(i%2===0 && i!==0){
     // Suspended steel trusses with hazard lights along the gantry.
     b.box(black,[0,h+4,0],[38,1,2.6]);
     b.box(black,[0,h+7,0],[38,.72,2.6]);
     b.box(heat,[0,h+3.49,1.32],[38,.14,.1],0,true);
     for(let j=-6;j<=6;j++){
       b.box(alloy,[3*j,h+5.5,0],[.5,4.36,.76],j%2?.78:-.78);
       b.box(hot,[3*j,h+7.39,.67],[.55,.21,.65],0,true);
     }
     for(const s of [-1,1])b.box(black,[s*14,h*.5,0],[1.9,h+13,2]);
   }
 }
 for(let i=0;i<48;i++){
   b.place(i*tau/48,44);
   b.box(black,[0,0,0],[5.3,2.8,2.7]);
   b.box(i%2?heat:hot,[0,1.44,0],[5.4,.1,2.8],0,true);
   for(let j=0;j<4;j++)b.box(black,[j*1.3-2,1.57,0],[.38,.22,2.9]);
 }
 return vents;
}

// A tapered, flickering exhaust plume rises from each chimney. All sixteen
// plumes share one geometry and use the same clock as the reflection pass.
function exhaust(vents:number[],clock:{value:number}){
 const positions:number[]=[],uv:number[]=[];
 for(let i=0;i<vents.length;i+=3){
   const [x,y,z]=vents.slice(i,i+3);
   const a=Math.atan2(x,-z);
   for(const [u,v] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
     positions.push(x+(u-.5)*12*Math.cos(a),y+v*14,z+(u-.5)*12*Math.sin(a));
     uv.push(u,v);
   }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
 geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
 return new T.Mesh(geo,new T.ShaderMaterial({
   uniforms:{clock},side:T.DoubleSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
   vertexShader:`
     varying vec2 st; varying float seed;
     void main(){
       st=uv;
       seed=floor(float(gl_VertexID)/6.)*5.34;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
   fragmentShader:`
     varying vec2 st; varying float seed;
     uniform float clock;
     ${noise}
     void main(){
       vec2 q=vec2(st.x*5.+seed,st.y*3.-clock*2.3);
       float billow=noise(q)+.45*noise(2.8*q);
       float intensity=1.-smoothstep(.03,.62,abs(st.x-.5)*1.4+st.y*.52+st.y*st.y*.47-billow*.25);
       gl_FragColor=vec4(1.,.19+.62*pow(intensity,4.),.042,intensity*.92);
     }`
 }));
}

function station(b:Scenery){
 const rand=seeded(42),steel=0x586985,white=0xabc2d7,ice=0x71ffdf;
 for(let i=0;i<300;i++){
   const a=i*2.39996;
   b.place(a,80+rand()*100,rand()*11+4+Math.sin(a*3.1)*5);
   b.add(new T.DodecahedronGeometry(.23+rand()**5*5.1),steel,[0,0,0],[rand()*5,rand()*5,rand()*5]);
 }
 for(let i=0;i<10;i++){
   b.place(i*tau/10-.15,64+rand()*16,5+rand()*4,(i%3-1)*.2);
   b.box(steel,[0,-9,0],[2.8,23,2.8]);
   b.box(white,[0,0,0],[26,.84,1.29]);
   b.column(white,[0,2,0],1.23,1.7,8);
   b.column(ice,[0,4.6,0],1.46,1.46,.56,true);
   b.column(steel,[0,7,0],.14,.5,5);
   b.column(ice,[0,9.4,0],.19,.2,.55,true);
   for(const s of [-1,1]){
     for(let n=0;n<3;n++){
       const x=s*(4.6+3.8*n);
       b.box(0x264793,[x,0,.91],[3.58,6.3,.16]);
       b.box(ice,[x,3.16,.91],[3.66,.12,.25],0,true);
       for(let j=-2;j<=2;j++)b.box(0x6f8abc,[x,j,1.01],[3.5,.063,.1]);
       b.box(white,[x,0,1.01],[.084,6.29,.1]);
     }
   }
 }
 // Two slender, broken orbital tracks recede above the launch platform.
 for(let j=0;j<2;j++){
   for(let i=0;i<84;i++){
     if(i%14===0||i<13||i>78)continue;
     const a=tau*i/84;
     b.place(a,85+j*12,20+j*16+Math.sin(a+.1)*17*(j?1:-1));
     b.box(steel,[0,0,0],[6.7+j*.84,1.23,2],Math.cos(a)*(j?.17:-.19));
     if(i===13||i===78||i%14===1||i%14===13){
       b.box(white,[0,0,0],[2.2,2.65,3.5]);
       b.box(ice,[0,0,1.8],[1.5,.65,.26],0,true);
     }
     b.box(ice,[0,-.41,1.13],[6.4+j*.84,.18,.2],Math.cos(a)*(j?.17:-.19),true);
   }
 }
}

function gyroscope(){
 const b=new Scenery(3);
 // Two nested arcs rotate in their own plane outside the playable disc.
 for(let j=0;j<2;j++){
   const radius=59+j*6;
   for(let i=0;i<92;i++){
     if((i+7*j)%23<3)continue;
     const a=i*tau/92;
     b.place(0,0,0,a);
     b.box(j?0x657691:0xa6bcce,[0,radius,0],[3.94,2.7,2.3]);
     b.box(0x172441,[0,radius,1.22],[3.62,1.7,.36]);
     b.box(0x62fcef,[0,radius-1,1.49],[3.3,.19,.2],0,true);
     if(i%4===0)b.box(0xffbb77,[0,radius,1.51],[1.4,.26,.21],0,true);
   }
 }
 const mesh=b.mesh();
 mesh.rotation.order="YXZ";mesh.rotation.y=-.54;mesh.rotation.x=-.24;
 return mesh;
}

function drifting(level:number,clock:{value:number}){
 const random=seeded(628);
 const positions=Float32Array.from({length:1100*3},()=>random());
 const geo=new T.BufferGeometry();
 geo.setAttribute("position",new T.BufferAttribute(positions,3));
 const colors=[0,0xffabe6,0xffad37,0xbaffff];
 const material=new T.ShaderMaterial({
   uniforms:{clock,speed:{value:[0,-2.3,6.4,.45][level]},tint:{value:new T.Color(colors[level]).convertLinearToSRGB()}},
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   vertexShader:`
     uniform float clock,speed;
     varying float fade;
     void main(){
       vec3 p=(position-.5)*118.;
       p.y=mod(position.y*35.+clock*speed,35.)-3.;
       p.x+=sin(clock*.92+position.z*116.)*1.65;
       vec4 view=viewMatrix*vec4(p,1.);
       fade=smoothstep(1.,9.,-view.z)*(1.-smoothstep(23.,32.,p.y));
       gl_Position=projectionMatrix*view;
       gl_PointSize=clamp(115./max(1.,-view.z),1.,6.);
     }`,
   fragmentShader:`
     uniform vec3 tint;
     varying float fade;
     void main(){
       gl_FragColor=vec4(tint,fade*(1.-smoothstep(.04,.5,length(gl_PointCoord-.5)))*.8);
     }`
 });
 const dust=new T.Points(geo,material);dust.frustumCulled=false;return dust;
}

export function buildArena(level:number,clock:{value:number}){
 if(level===0)return skyline(clock);
 const scene=new T.Scene(),b=new Scenery(level);
 if(level===1)sanctuary(b);
 if(level===2)scene.add(exhaust(forge(b),clock));
 if(level===3)station(b);
 scene.add(horizon(level,clock),b.mesh(),drifting(level,clock));
 if(level===3){
   const wheel=gyroscope();
   scene.onBeforeRender=()=>{wheel.rotation.z=clock.value*.036;wheel.updateMatrixWorld();};
   scene.add(wheel);
 }
 return scene;
}
