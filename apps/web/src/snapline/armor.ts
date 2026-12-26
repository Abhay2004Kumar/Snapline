import * as T from "three";
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Painted shells, carbon, glass and light strips share one pass per moving part.
export const carbon=0x151928, steel=0x414962, porcelain=0xe5f2ff, ember=0xff5115, ice=0x52faff;
export const rubber=0, lacquer=1, glass=2, lamp=3;
type XYZ=[number,number,number];
type Ring=[y:number,width:number,depth:number,z?:number,x?:number];

export function finish(){
 return new T.ShaderMaterial({
   vertexShader:`
   attribute vec4 coating;
   varying vec4 paint;
   varying vec3 n,world;
   void main(){
     paint=coating;
     n=mat3(modelMatrix)*normal;
     world=(modelMatrix*vec4(position,1.)).xyz;
     gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
   fragmentShader:`
   varying vec4 paint;
   varying vec3 n,world;
   void main(){
     if(paint.a>2.5){gl_FragColor=vec4(paint.rgb,1.);return;}
     vec3 N=normalize(n),V=normalize(cameraPosition-world);
     vec3 R=reflect(-V,N);
     float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);
     float gloss=step(.5,paint.a);
     float sky=smoothstep(-.42,.85,N.y);
     vec3 sunset=vec3(1.,.39,.13), blue=vec3(.17,.71,1.);
     vec3 base=paint.rgb*mix(vec3(.31,.33,.51),vec3(1.,1.,1.12),sky);
     base+=paint.rgb*(sunset*max(0.,N.x-.2)+blue*max(0.,-N.x-.1)*.47);
     vec3 env=mix(vec3(.018,.025,.066),vec3(.17,.31,.53),smoothstep(.02,.7,R.y));
     env+=mix(blue,sunset,smoothstep(-.8,.65,R.x))*.36*exp(-abs(R.y-.13)*12.);
     if(paint.a>1.5)base=env*.83;
     else base+=env*gloss*.36;
     // Narrow reflected softboxes and the two stadium rims.
     float strip=1.-smoothstep(.019,.052,abs(R.y-.55+.24*R.x));
     base+=gloss*(strip*.35+pow(max(0.,dot(R,normalize(vec3(-.7,.8,.2)))),25.)*.45);
     base+=mix(blue,sunset,smoothstep(-.45,.42,N.x))*(edge*.87+.34*pow(max(0.,-N.z),6.));
     gl_FragColor=vec4(base,1.);
   }`
 });
}

export class Panels{
 private xyz:number[]=[];
 private normal:number[]=[];
 private paint:number[]=[];
 private index:number[]=[];

 private add(g:T.BufferGeometry,color:number,at:XYZ,rotation:XYZ,kind:number){
   g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)));
   g.translate(...at);
   const {position,normal}=g.attributes;
   const tint=new T.Color(color).convertLinearToSRGB();
   const start=this.xyz.length/3;
   for(let i=0;i<position.count;i++){
     this.xyz.push(position.getX(i),position.getY(i),position.getZ(i));
     this.normal.push(normal.getX(i),normal.getY(i),normal.getZ(i));
     this.paint.push(tint.r,tint.g,tint.b,kind);
   }
   for(let i=0;i<(g.index?.count??position.count);i++)this.index.push(start+(g.index?.getX(i)??i));
   g.dispose();
 }

 box(color:number,at:XYZ,size:XYZ,rotation:XYZ=[0,0,0],kind=lacquer,radius=0){
   const geo=radius?new RoundedBoxGeometry(...size,1,radius):new T.BoxGeometry(...size);
   this.add(geo,color,at,rotation,kind);
 }

 disc(color:number,at:XYZ,r:number,depth:number,side=false,kind=lacquer){
   this.add(new T.CylinderGeometry(r,r,depth,24),color,at,side?[0,0,Math.PI/2]:[Math.PI/2,0,0],kind);
 }

 // Cross sections run from bottom to top. Offset the centers to sweep a panel.
 shell(color:number,rows:Ring[],kind=lacquer,power=.76,sides=16){
   const p:number[]=[],index:number[]=[];
   const curve=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),power);
   rows.forEach(([y,w,d,z=0,x=0],j)=>{
     for(let i=0;i<sides;i++){
       const a=i*Math.PI*2/sides;
       p.push(x+w*.5*curve(Math.sin(a)),y,z+d*.5*curve(Math.cos(a)));
       const k=j*sides+i,l=j*sides+(i+1)%sides;
       if(j>0)index.push(k-sides,l-sides,k,k,l-sides,l);
     }
   });
   for(const top of [false,true]){
     const k=p.length/3,first=top?(rows.length-1)*sides:0;
     p.push(...p.slice(first*3,(first+sides)*3));
     for(let i=1;i<sides-1;i++)index.push(k,k+i+(top?0:1),k+i+(top?1:0));
   }
   const geo=new T.BufferGeometry();
   geo.setAttribute("position",new T.Float32BufferAttribute(p,3));geo.setIndex(index);
   geo.computeVertexNormals();
   this.add(geo,color,[0,0,0],[0,0,0],kind);
 }

 geometry(){
   const g=new T.BufferGeometry();
   g.setAttribute("position",new T.Float32BufferAttribute(this.xyz,3));
   g.setAttribute("normal",new T.Float32BufferAttribute(this.normal,3));
   g.setAttribute("coating",new T.Float32BufferAttribute(this.paint,4));
   g.setIndex(this.index);
   return g;
 }
}
