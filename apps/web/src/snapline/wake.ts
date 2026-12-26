import * as T from "three";

// Record the blade's world position, including its height during a jump.
// Keep the most recent sample live between distance-based history updates.
export function wake(boot:T.Object3D,side:number){
 const count=44;
 const points=Array.from({length:count},()=>new T.Vector3());
 const pos=new T.BufferAttribute(new Float32Array(count*6),3);
 const geometry=new T.PlaneGeometry(1,1,1,count-1);
 geometry.setAttribute("position",pos);
 const intensity={value:1};
 const material=new T.ShaderMaterial({
   uniforms:{intensity},side:T.DoubleSide,blending:T.AdditiveBlending,transparent:true,depthWrite:false,
   vertexShader:`
   varying vec2 st;
   void main(){st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
   fragmentShader:`
   varying vec2 st;
   uniform float intensity;
   void main(){
     float d=abs(st.x-.5)*2.;
     float power=exp(-d*4.7);
     vec3 c=vec3(.05,.64,1.)*(power*1.65+.34*exp(-abs(d-.35)*45.));
     c+=vec3(.8,1.,1.)*(1.-smoothstep(.012,.08,d));
     gl_FragColor=vec4(c,intensity*st.y);
   }`
 });
 const mesh=new T.Mesh(geometry,material);
 mesh.frustumCulled=false;
 const heel=new T.Vector3();
 let used=0;
 function draw(preview:boolean,speed:number,reset:boolean){
   heel.set(0,-.111,.184).applyMatrix4(boot.matrixWorld);
   if(preview){
     used=count;
     points.forEach((p,j)=>{
       const f=j/(count-1);
       p.set(heel.x+f*(.93+side*.78)-2.85*f*f,heel.y,heel.z+f*4.8);
     });
   }else{
     if(reset)used=0;
     if(used<2||points[1].distanceToSquared(heel)>.021){
       const first=points.pop()!;
       points.unshift(first);
       used=Math.min(used+1,count);
     }
     points[0].copy(heel);
   }
   intensity.value=preview?1:Math.min(1.4,Math.abs(speed)/9);
   for(let j=0;j<used;j++){
     const p=points[j],a=points[Math.max(0,j-1)],b=points[Math.min(j+1,used-1)];
     const dx=b.x-a.x,dz=b.z-a.z;
     const w=(.28-.21*j/count)/Math.max(.001,Math.hypot(dx,dz));
     pos.setXYZ(j*2,p.x+dz*w,p.y,p.z-dx*w);
     pos.setXYZ(j*2+1,p.x-dz*w,p.y,p.z+dx*w);
   }
   pos.needsUpdate=true;geometry.setDrawRange(0,(used-1)*6);
 }
 return {mesh,draw};
}
