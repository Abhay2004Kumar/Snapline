// Original articulated coat. Dimensions in metres. Local +Z faces the viewer.
import * as T from "three";
import {GLTFExporter} from "three/examples/jsm/exporters/GLTFExporter.js";
import {writeFileSync,mkdirSync} from "node:fs";

// GLTFExporter uses the browser FileReader interface for binary output.
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer();
    this.onloadend?.();
  }
};
const root=new T.Group();
root.name="SundayCoat";
const fabric=new T.MeshStandardMaterial({color:0x3a4340,roughness:.91,side:T.DoubleSide});
const trim=new T.MeshStandardMaterial({color:0x68726b,roughness:.8,side:T.DoubleSide});
const lining=new T.MeshStandardMaterial({color:0x120e10,side:T.DoubleSide});
const brass=new T.MeshStandardMaterial({color:0xbc8e45,metalness:.42});
const linen=new T.MeshStandardMaterial({color:0xecd5a8,side:T.DoubleSide});
const stitch=new T.MeshStandardMaterial({color:0xb00e19,emissive:0x430408});
function mesh(parent,geo,material,x=0,y=0,z=0) {
  const m=new T.Mesh(geo,material);
  m.position.set(x,y,z);parent.add(m);return m;
}
function panel(parent,rows,m,fold=.005) {
  const data=[],idx=[];
  const segments=40;
  rows.forEach(([y,w,d],j)=>{
    for(let i=0;i<segments;i++){
      const a=i*2*Math.PI/segments;
      const wrinkle=fold*(Math.sin(a*11+j*.26)+.6*Math.cos(a*7-j*.2));
      data.push((w+wrinkle)*Math.sin(a),y,(d+wrinkle)*Math.cos(a));
      if(j){
        const k=i+j*segments,l=(i+1)%segments+j*segments;
        idx.push(k,l,k-segments,k-segments,l,l-segments);
      }
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(data,3));g.setIndex(idx);g.computeVertexNormals();
  mesh(parent,g,m);
}
function seam(parent,points,r,m) {
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  mesh(parent,new T.TubeGeometry(curve,18,r,6),m);
}
function button(parent,x,y,z,r=.013){
  mesh(parent,new T.SphereGeometry(r,12,8),brass,x,y,z).scale.z=.47;
}
function joint(parent,name,x,y,z){
  const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
}
panel(root,[[1.43,.11,.086],[1.38,.215,.11],[1.33,.238,.13],[1.2,.209,.133],[1.01,.189,.112],[.94,.204,.13],[.72,.245,.158],[.5,.285,.189],[.43,.29,.193]],fabric,.009);
panel(root,[[1.48,.11,.091],[1.39,.124,.108],[1.34,.13,.115]],trim);
panel(root,[[1.477,.098,.079],[1.33,.096,.09],[1.25,.01,.01]],lining);
panel(root,[[1.034,.199,.123],[.99,.2,.124]],trim,.002);
seam(root,[[.022,1.27,.143],[.022,1.02,.127],[.019,.72,.169],[.033,.43,.2]],.0035,trim);
for(let i=0;i<4;i++)button(root,.003,1.22-i*.114,.148-Math.sin(i*1.1)*.015);
for(const side of [-1,1]){
  const lapel=new T.BufferGeometry();
  lapel.setAttribute("position",new T.Float32BufferAttribute([
    side*.091,1.462,.072,side*.17,1.352,.104,side*.115,1.329,.137,side*.156,1.31,.125,.013,1.147,.15
  ],3));
  lapel.setIndex([0,1,2,0,2,4,2,3,4]);lapel.computeVertexNormals();mesh(root,lapel,trim);
  seam(root,[[side*.11,.89,.13],[side*.18,.808,.102]],.014,trim);
  const arm=joint(root,side>0?"Shoulder":"LeftShoulder",.217*side,1.335,0);
  panel(arm,[[.055,.01,.01],[.033,.064,.07],[-.02,.089,.092],[-.14,.081,.082],[-.298,.071,.071],[-.343,.067,.071]],fabric);
  const fore=joint(arm,side>0?"Elbow":"LeftElbow",0,-.313,0);
  panel(fore,[[.045,.052,.056],[0,.074,.075],[-.13,.067,.073],[-.28,.068,.072],[-.335,.071,.077]],fabric);
  panel(fore,[[-.274,.075,.078],[-.301,.075,.079]],trim,.002);
  button(fore,0,-.286,.08,.011);
  panel(fore,[[-.31,.058,.066],[-.372,.063,.064]],linen,.002);
  panel(fore,[[-.37,.056,.057],[-.292,.053,.056],[-.24,.001,.001]],lining);
  for(const sign of [-1,1]) seam(fore,[[-.045,-.348,sign*.048],[-.019,-.363,sign*.064],[.005,-.34,sign*.067],[.022,-.36,sign*.064],[.045,-.345,sign*.048]],.005,stitch);
}
const data=await new GLTFExporter().parseAsync(root,{binary:true});
mkdirSync("public/models",{recursive:true});
writeFileSync("public/models/sunday-coat.glb",new Uint8Array(data));
console.log("Tailored coat",data.byteLength,"bytes");
