import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";

export function seeded(seed:number){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
export const noise=`
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
`;
const sky=`
varying vec3 v;
uniform float clock;
${noise}
void main(){
 vec3 ray=normalize(v-cameraPosition);
 float h=max(0.,ray.y);
 vec3 sun=normalize(vec3(.54,.255,-1.));
 float d=distance(ray,sun);
 vec3 color=mix(vec3(.94,.28,.26),vec3(.30,.17,.50),smoothstep(-.04,.24,h));
 color=mix(color,vec3(.038,.047,.16),smoothstep(.12,.58,h));
 vec2 q=ray.xz/max(.02,h)*vec2(1.,3.);
 float cloud=noise(q*.6+clock*.009)*.59+noise(q*1.8)*.28+noise(q*4.9)*.13;
 color+=vec3(.26,.15,.18)*smoothstep(.46,.84,cloud)*(1.-smoothstep(.32,.57,h));
 color+=vec3(.68,.19,.04)*exp(-d*5.);
 float fill=1.-smoothstep(.154,.155,d);
 float strip=smoothstep(.13,.15,fract((h+.018)*83.))+(h>.223?1.:0.);
 color=mix(color,mix(vec3(1.,.33,.10),vec3(1.,1.,.73),smoothstep(.06,.39,h)),fill*min(strip,1.));
 color+=vec3(1.,.48,.26)*(.34*exp(-abs(d-.168)*550.)+.45*exp(-abs(d-.32)*960.));
 vec2 st=vec2(atan(ray.x,ray.z),ray.y)*320.;
 color+=step(.994,hash(floor(st)))*smoothstep(.14,.43,h)*(1.-smoothstep(.0,.37,length(fract(st)-.5)))*.9;
 gl_FragColor=vec4(color,1.);
}`;
export const vertex=`
varying vec3 v;
void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}
`;

export function skyline(clock:{value:number}){
 const city=new T.Scene();
 const dome=new T.Mesh(new T.SphereGeometry(370,48,32),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{clock},vertexShader:vertex,fragmentShader:sky
 }));
 dome.renderOrder=-3;city.add(dome);
 // A continuous banked loop with lit carriage windows scrolling along its UVs.
 for(let i=0;i<2;i++){
   const line=new T.Mesh(new T.TorusGeometry(64+i*19,.48,10,192),new T.ShaderMaterial({
     uniforms:{clock,route:{value:i}},vertexShader:`
     varying vec2 st;
     void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
     fragmentShader:`
     varying vec2 st;
     uniform float clock,route;
     void main(){
       vec3 tint=mix(vec3(.16,.86,1.),vec3(1.,.32,.18),route);
       float h=sin(6.283185*st.y);
       float u=fract(5.*st.x+clock*(.24-.46*route));
       float train=1.-step(.176,u);
       float window=step(.19,fract(u*125.))*step(.29,fract(u*25.));
       vec3 color=vec3(.067,.081,.16)+tint*.07*h;
       color+=tint*(.8*smoothstep(.81,.95,h)+.42*smoothstep(.80,.95,-h));
       color+=train*(tint*(.25+.69*window*step(abs(h),.47))+vec3(.5)*step(u,.014));
       gl_FragColor=vec4(color,1.);
     }`
   }));
   line.rotation.set(-Math.PI/2+(i===0?.05:.10),i===0?-.082:.094,0);
   line.position.y=i===0?14:34;
   city.add(line);
 }
 const random=seeded(795);
 const boxes:T.BufferGeometry[]=[];
 const stripes:T.BufferGeometry[]=[];
 const neon=["#29efff","#ff6639","#ffa16c","#ffa5b0","#635fff","#f85669"];
 function add(x:number,y:number,z:number,w:number,h:number,d:number,tint?:string){
   const geometry=new T.BoxGeometry(w,h,d);
   geometry.translate(x,y,z);
   const color=new T.Color(tint??"#101630");
   const attr=new Float32Array(geometry.attributes.position.count*3);
   for(let i=0;i<attr.length;i+=3)color.toArray(attr,i);
   geometry.setAttribute("color",new T.BufferAttribute(attr,3));
   (tint?stripes:boxes).push(geometry);
 }
 for(let i=0;i<295;i++){
   const a=i*2.39996,dist=55+random()**.75*137;
   const x=Math.sin(a)*dist,z=-Math.cos(a)*dist;
   const width=3+random()*10,depth=width*(.6+random()*.5);
   const gap=Math.abs(Math.atan2(Math.sin(a-.50),Math.cos(a-.50)));
   const height=dist*(.045+Math.pow(random(),1.8)*(.17+Math.min(1,gap*2)*.42))*(gap<.22?.54:1);
   const accent=neon[Math.floor(random()*neon.length)];
   add(x,height/2-15,z,width,height+30,depth);
   add(x,height+.8,z,width*.67,1.6,depth*.82);
   if(random()>.39){
     add(x,height+3,z,.13,6,.12);
     add(x,height+6,z,.24,.32,.24,"#ff6048");
   }
   if(i%5===2){
     // Setbacks and illuminated outriggers break up the flat rooflines.
     add(x+width*.23,height+2,z,width*.38,5,depth*.55);
     add(x+width*.23,height+4.5,z,width*.39,.15,depth*.56,accent);
     add(x-width*.48,height*.61,z,.53,height*.86,depth+.29);
     add(x-width*.48,height*.91,z,.16,height*.29,depth+.33,accent);
   }
   if(i%3===0){
     for(let j=0;j<3;j++)add(x,height-.55-j*.51,z,width+.04,.14,depth+.04,accent);
   }else if(i%3===1){
     add(x-width*.36,height*.53,z,.16,height*.88,depth+.05,accent);
     add(x+width*.43,height*.8,z,.10,height*.3,depth+.04,accent);
   }
 }
 const buildings=mergeGeometries(boxes);
 city.add(new T.Mesh(buildings,new T.ShaderMaterial({vertexShader:`
 varying vec3 v; varying vec3 n;
 void main(){v=position;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
 fragmentShader:`varying vec3 v;varying vec3 n;
 ${noise}
 void main(){
   float depth=distance(cameraPosition,v);
   vec2 p=vec2(v.x+v.z,v.y);
   float seed=hash(vec2(floor(dot(n,v)*7.1),n.x));
   vec2 grid=p*vec2(1.6+seed*1.55,1.65);
   vec2 f=fract(grid);
   float light=hash(floor(grid)+seed);
   float on=step(.79,light)*step(.26,f.x)*step(.47,f.y)*step(.16,hash(floor(grid*.14)));
   vec3 wall=mix(vec3(.025,.044,.108),vec3(.12,.13,.26),seed*.66+n.x*.25);
   float row=fract(grid.y*.125);
   wall+=.026*step(.90,f.x)+.04*step(.915,row);
   wall*=.81+.19*step(.12,row);
   // Occasional luminous vertical wayfinding panels on tower facades.
   vec2 signUV=fract(p*vec2(.079,.048)+seed);
   if(seed>.62 && signUV.x<.18 && signUV.y>.36){
     vec2 q=signUV*vec2(5.555,1.);
     vec3 ad=mix(vec3(.16,.69,1.),vec3(1.,.27,.1),step(.81,seed));
     float chevron=fract(q.y*10.+abs(q.x-.5)*.82);
     float symbol=step(.5,chevron)*step(.48,q.y)*step(q.y,.86)*step(abs(q.x-.5),.31);
     wall=mix(wall,ad,.29+.62*symbol);
   }
   wall+=on*mix(vec3(.32,.64,.99),vec3(1.,.40,.24),step(.62,seed))*(.3+.56*light);
   float fog=smoothstep(41.,220.,depth);
   vec3 ray=normalize(v-cameraPosition);
   vec3 haze=mix(vec3(.21,.19,.50),vec3(1.,.38,.29),pow(max(0.,dot(ray,normalize(vec3(.55,.06,-1.)))),8.));
   wall=mix(wall,haze,fog*.93);
   gl_FragColor=vec4(wall,1.);
 }` })));
 // Thin signals, crowns and flight lanes, batched separately from the facades.
 city.add(new T.Mesh(mergeGeometries(stripes),new T.MeshBasicMaterial({vertexColors:true})));
 [...boxes,...stripes].forEach(g=>g.dispose());
 const points=new Float32Array(1000*3);
 for(let i=0;i<points.length;i++)points[i]=(random()-.5)*124;
 const dust=new T.BufferGeometry();
 dust.setAttribute("position",new T.BufferAttribute(points,3));
 city.add(new T.Points(dust,new T.PointsMaterial({size:.055,color:0xc2e6ff,transparent:true,opacity:.65})));
 return city;
}

export function deck(clock:{value:number},mirror:T.Texture,stage:{value:number}){
 const uniforms={clock,stage,mirror:{value:mirror},size:{value:new T.Vector2()},player:{value:new T.Vector2()}};
 const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:`
 varying vec3 v; uniform float clock; uniform sampler2D mirror; uniform vec2 size;uniform vec2 player;
 ${noise}
 uniform float stage;
 float line(float dist,float width){return 1.-smoothstep(width,width+max(.001,fwidth(dist)),dist);}
 void main(){
   vec2 p=v.xz;
   float d=length(p);
   vec2 uv=gl_FragCoord.xy/size;
   float grain=hash(floor(p*230.));
   float wet=noise(p*vec2(2.,31.))*.6+.4*noise(p*vec2(5.,5.));
   uv.y=1.-uv.y+(wet-.5)*.059;
   uv.x+=(grain-.5)*.004;
   vec3 reflected=texture2D(mirror,uv).rgb;
   reflected+=texture2D(mirror,uv+vec2(.001,.011)).rgb;
   reflected+=texture2D(mirror,uv-vec2(.001,.012)).rgb;
   float fres=pow(1.-normalize(cameraPosition-v).y,3.);
   vec3 base=vec3(.033,.058,.113)+vec3(.025,.044,.071)*wet;
   base+=reflected*(.042+.128*fres)*(.68+.62*wet);
   float detail=1.-smoothstep(5.,24.,distance(p,cameraPosition.xz));
   vec3 blue=stage<.5?vec3(.02,.77,1.):stage<1.5?vec3(.64,.25,1.):stage<2.5?vec3(1.,.43,.07):vec3(.03,1.,.66);
   float angle=atan(p.y,p.x);
   if(stage<.5){
   vec2 cell=abs(mod(p+2.,4.)-2.);
   float grid=min(cell.x,cell.y);
   float joint=max(cell.x,cell.y);
   float bolt=length(cell-.129);
   base+=detail*vec3(.12,.24,.32)*line(abs(bolt-.029),.006);
   base+=detail*vec3(.19,.34,.45)*line(abs(grid-.093),.009)*(1.-step(.58,joint));
   base*=1.-detail*.35*line(abs(grid-.12),.014)*step(.8,joint)*step(joint,1.18);
   base*=1.-.72*line(grid,.016);
   base+=vec3(.10,.27,.44)*line(abs(grid-.043),.006)*.6*detail;
   float lane=abs(abs(p.x)-3.85);
   float circle=abs(d-30.);
   float band=min(circle,lane);
   vec3 fire=vec3(1.,.29,.064);
   base+=blue*(line(band,.028)*.85+.22*exp(-band*4.))*.84;
   base+=blue*line(abs(band-.18),.009)*step(.72,fract(p.y*1.7))*.78;
   base+=fire*(line(abs(d-39.5),.095)+.52*exp(-abs(d-39.5)*1.6));
   base+=vec3(.09,.43,.54)*line(abs(d-17.),.072)*step(.58,fract(atan(p.y,p.x)*19.));
   float chevron=abs(mod(p.y-abs(p.x)*.57+4.,8.)-4.);
   base+=vec3(.38,.64,.7)*line(chevron,.081)*step(abs(p.x),1.3)*.35;
   float pit=abs(abs(p.x)-3.46);
   float ticks=fract((p.y+abs(p.x)*.55)*1.28);
   base+=vec3(.88,.41,.19)*step(.74,ticks)*line(pit,.115)*detail*.76;
   }else if(stage<1.5){
     // Inlaid violet diamonds and a twelve-petal flower around the center.
     vec2 q=mat2(.707,.707,-.707,.707)*p;
     vec2 cell=abs(mod(q+1.5,3.)-1.5);
     float grout=min(cell.x,cell.y);
     base*=vec3(1.32,.8,1.27);
     base+=vec3(.24,.11,.34)*detail*line(grout,.018);
     base+=vec3(1.,.71,.31)*detail*line(abs(length(cell)-.215),.016)*.74;
     float petal=abs(d-12.-5.*cos(angle*12.));
     float path=min(abs(d-18.),abs(d-31.));
     float stripe=min(petal,path);
     base+=vec3(.78,.24,1.)*(line(stripe,.043)*.56+.21*exp(-stripe*2.7));
     base+=vec3(.98,.68,.32)*line(abs(path-.25),.016)*.72;
     base+=blue*.55*line(abs(d-25.),.05)*step(.78,fract(angle*31.83+clock*.06));
   }else if(stage<2.5){
     // Offset hexagonal cooling plates over the thermal vents.
     vec2 size=vec2(3.2,5.54256);
     vec2 a=mod(p+size*.5,size)-size*.5,b=mod(p,size)-size*.5;
     vec2 q=dot(a,a)<dot(b,b)?a:b;
     float seam=abs(1.6-max(abs(q.x),dot(abs(q),vec2(.5,.8660254))));
     float heat=.64+.36*sin(clock*1.6+dot(p-q,vec2(.4,.85)));
     base*=vec3(1.18,.87,.78);
     base+=vec3(1.,.34,.026)*heat*detail*(.65*line(seam,.022)+.18*exp(-seam*7.));
     base+=vec3(.28,.16,.12)*detail*line(abs(seam-.12),.008);
     float band=abs(max(abs(p.x),abs(p.y))-14.);
     float marks=step(.45,fract((p.x+p.y)*.87));
     base=mix(base,vec3(.91,.57,.15),.68*marks*line(band,.26));
     base+=blue*line(abs(band-.42),.035)*.78;
     base+=blue*line(abs(d-32.),.087);
   }else{
     // Instrument dial and segmented glass around the orbital hub.
     float sector=fract(angle*7.63944);
     float spoke=min(sector,1.-sector)*d;
     float groove=abs(mod(d+2.,4.)-2.);
     base*=vec3(.63,1.18,1.12);
     base+=vec3(.17,.36,.46)*line(min(groove,spoke),.019)*(.35+.65*detail);
     float track=min(abs(d-9.),abs(d-27.));
     base+=blue*(line(track,.052)+.22*exp(-track*3.));
     base+=vec3(.65,.89,1.)*line(abs(track-.43),.12)*step(.86,fract(sector*4.))*.61;
     float channel=abs(abs(p.x)-5.);
     base+=blue*line(channel,.044)*.84;
     base+=blue*line(abs(channel-.22),.027)*step(.35,fract(p.y*.52+clock*.38))*.66;
   }
   if(stage>.5)base+=blue*(line(abs(d-39.5),.088)+.45*exp(-abs(d-39.5)*1.73));
   float under=length((p-player)*vec2(1.,.78));
   base+=blue*.30*exp(-under*1.7);
   base*=.38+.62*smoothstep(.2,1.1,under);
   base+=.018*grain;
   gl_FragColor=vec4(base,1.);
 }`});
 const floor=new T.Mesh(new T.CircleGeometry(41.4,144),material);
 floor.rotation.x=-Math.PI/2;
 return {floor,uniforms};
}
