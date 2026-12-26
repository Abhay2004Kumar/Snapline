import * as T from "three";
import type {Run} from "./run";
import {Panels,finish,carbon,steel,porcelain,ember,ice,rubber,glass,lamp} from "./armor";

const black=0x090d19,white=0xecffff;
const sides=[-1,1];

function helmet(p:Panels){
 p.shell(carbon,[[-.139,.164,.216,-.024],[-.099,.231,.309,-.014],[.018,.273,.335],[.088,.223,.263]]);
 p.shell(steel,[[-.134,.17,.249,-.033],[-.122,.20,.282,-.035],[-.091,.239,.298,-.025]]);
 p.shell(black,[[-.092,.233,.323,-.021],[-.056,.275,.371,-.019],[.06,.279,.349,-.014]],glass,.91,32);
 p.shell(ice,[[-.032,.282,.377,-.02],[-.021,.283,.378,-.02]],lamp,.9,32);
 p.shell(porcelain,[[.027,.287,.371,-.018],[.049,.293,.379,-.018],[.099,.264,.32,.008],[.135,.195,.239,.014],[.153,.106,.156,.023],[.157,.05,.088,.022]],1,.9,32);
 p.shell(ember,[[.04,.047,.385,-.017],[.055,.049,.383,-.017],[.101,.048,.325,.006],[.138,.045,.242,.013],[.156,.04,.158,.022],[.159,.038,.089,.022]]);
 p.box(black,[0,.032,.163],[.236,.052,.074],[.18,0,0],1,.014);
 p.box(ice,[0,.03,.202],[.17,.011,.005],[0,0,0],lamp);
 for(const s of sides){
   p.box(porcelain,[s*.116,-.083,.03],[.034,.069,.211],[-.31,0,0],1,.014);
   p.box(steel,[s*.114,.058,.129],[.04,.041,.189],[.14,s*.16,0],1,.012);
   p.disc(black,[s*.139,-.022,.042],.072,.037,true);
   p.disc(steel,[s*.161,-.022,.042],.058,.01,true);
   p.disc(ice,[s*.167,-.022,.042],.048,.005,true,lamp);
   p.disc(carbon,[s*.171,-.022,.042],.039,.008,true);
   p.disc(porcelain,[s*.176,-.022,.042],.015,.005,true);
   for(let i=0;i<3;i++)p.box(black,[s*.134,-.077,.085+i*.019],[.009,.025,.008],[-.47,0,0]);
 }
}

function jacket(p:Panels){
 p.shell(carbon,[[-.056,.286,.214],[.115,.291,.218],[.32,.437,.279],[.439,.456,.265],[.512,.246,.192]],rubber);
 for(let i=0;i<3;i++)p.shell(i===0?steel:0x293048,[[.023+i*.055,.304+i*.017,.232],[.046+i*.055,.314+i*.017,.246],[.068+i*.055,.304+i*.017,.233]]);
 p.shell(porcelain,[[.179,.313,.251],[.331,.46,.311],[.426,.481,.307],[.47,.414,.281],[.506,.249,.209]]);
 p.shell(carbon,[[.164,.213,.12,.092],[.264,.35,.112,.117],[.408,.359,.133,.106],[.488,.191,.12,.075]]);
 for(const s of sides){
   p.box(steel,[s*.156,.343,.134],[.176,.105,.053],[0,s*.35,s*.52],1,.018);
   p.box(ice,[s*.167,.347,.165],[.126,.018,.013],[0,s*.35,s*.52],lamp);
   p.box(black,[s*.126,.255,.132],[.134,.049,.041],[0,s*.37,s*.52],1,.009);
   p.box(ember,[s*.125,.254,.156],[.094,.017,.009],[0,s*.37,s*.52]);
 }
 // Raised flywheel and segmented charge display.
 p.box(steel,[0,.261,.166],[.135,.25,.066],[.11,0,0],1,.024);
 p.box(black,[0,.254,.199],[.113,.221,.02],[.11,0,0],1,.009);
 for(let i=0;i<3;i++)p.box(i===0?ember:ice,[0,.176+i*.037,.202+i*.004],[.062+i*.009,.014,.009],[0,0,0],lamp);
 for(const [r,z,tint,kind] of [[.129,.183,black,1],[.115,.206,steel,1],[.101,.22,ice,lamp],[.081,.231,carbon,1],[.061,.24,black,glass]]){
   p.disc(tint,[0,.374,z],r,.025,false,kind);
 }
 for(let j=-1;j<2;j++)p.box(j===1?white:ember,[.029*j,.374,.254],[.018,.057,.008],[0,0,-.47],lamp);
 p.shell(carbon,[[.47,.214,.186],[.614,.163,.15]],rubber);
 p.shell(0xe12f09,[[.481,.291,.257],[.502,.344,.295],[.551,.311,.278],[.583,.247,.201]],rubber);
 p.shell(ember,[[.506,.345,.302],[.522,.342,.306],[.546,.303,.289]],1);
}

function upperArm(p:Panels,s:number){
 p.shell(carbon,[[-.326,.115,.13],[-.203,.144,.158],[-.053,.181,.191],[.05,.146,.172]],rubber);
 p.shell(s<0?porcelain:ember,[[-.12,.179,.201],[-.106,.21,.226],[-.033,.218,.256],[.035,.196,.219],[.081,.127,.133],[.09,.079,.092]]);
 p.shell(black,[[-.153,.16,.177],[-.126,.194,.219],[-.117,.193,.217]]);
 p.shell(ice,[[-.142,.177,.198],[-.133,.185,.212]],lamp);
 for(let j=-1;j<2;j++)p.box(j===1?carbon:s<0?ember:white,[s*.107,-.046,j*.035],[.012,.067,.02],[.38,0,0]);
 p.shell(steel,[[-.238,.143,.159],[-.21,.151,.168]]);
}
function glove(p:Panels,s:number){
 p.disc(steel,[0,0,0],.072,.136,true);
 p.disc(black,[s*.07,0,0],.049,.016,true);
 p.shell(carbon,[[-.31,.105,.101],[-.212,.122,.138],[-.063,.158,.177],[.019,.125,.131]],rubber);
 p.shell(porcelain,[[-.249,.126,.144],[-.219,.141,.159],[-.099,.171,.191,.008],[-.064,.162,.171,.009]]);
 p.box(carbon,[0,-.143,.087],[.088,.178,.035],[.14,0,0],1,.016);
 p.box(ice,[0,-.14,.106],[.023,.115,.008],[.14,0,0],lamp);
 p.shell(ember,[[-.279,.126,.14],[-.255,.137,.152]]);
 p.shell(black,[[-.39,.09,.117,-.02],[-.344,.103,.141],[-.292,.09,.106]],rubber);
 for(let j=0;j<4;j++)p.box(0x293144,[0,-.387+.004*j,-.064+.033*j],[.092,.058,.031],[0,0,s*.22],1,.011);
 p.box(steel,[s*.045,-.341,0],[.026,.061,.101],[0,0,0],1,.009);
}

function thigh(p:Panels,s:number){
 p.shell(carbon,[[-.44,.151,.154],[-.331,.169,.184],[-.168,.199,.216],[-.029,.196,.221],[.049,.152,.151]],rubber);
 p.shell(steel,[[-.273,.186,.206],[-.232,.198,.215]]);
 p.shell(ember,[[-.245,.201,.22],[-.215,.202,.22]]);
 p.box(black,[s*.085,-.172,0],[.066,.219,.155],[.12,0,0],1,.024);
 p.box(porcelain,[s*.107,-.175,0],[.038,.186,.139],[.12,0,0],1,.017);
 p.box(steel,[s*.131,-.152,.003],[.013,.023,.102],[.12,0,0]);
 p.box(steel,[0,-.312,.079],[.106,.044,.043],[.11,0,0],1,.012);
}
function shin(p:Panels,s:number){
 p.shell(carbon,[[-.439,.125,.147],[-.239,.172,.192,.024],[-.083,.146,.177],[.014,.145,.174]],rubber);
 p.disc(steel,[0,0,0],.091,.169,true);
 p.disc(black,[s*.085,0,0],.064,.017,true);
 p.disc(carbon,[-s*.086,0,0],.054,.013,true);
 p.disc(steel,[-s*.094,0,0],.025,.009,true);
 p.disc(ember,[s*.095,0,0],.029,.009,true);
 p.box(porcelain,[0,0,-.08],[.154,.148,.091],[.09,0,0],1,.039);
 p.shell(porcelain,[[-.377,.151,.159],[-.351,.155,.169],[-.204,.206,.237,.023],[-.127,.199,.216,.015],[-.105,.164,.196,.008]]);
 p.box(steel,[0,-.231,.109],[.128,.256,.061],[.24,0,0],1,.019);
 p.box(black,[0,-.229,.138],[.097,.231,.038],[.24,0,0],1,.014);
 p.box(ice,[0,-.226,.159],[.038,.173,.01],[.24,0,0],lamp);
 for(let i=0;i<3;i++)p.box(carbon,[s*.10,-.168-i*.023,.017],[.014,.012,.09],[.31,0,0]);
 p.shell(ember,[[-.396,.151,.162],[-.373,.158,.172]]);
}
function skate(p:Panels,s:number){
 p.shell(black,[[-.085,.176,.395,-.064],[-.05,.183,.398,-.064],[.008,.173,.362,-.054],[.075,.147,.192]]);
 p.shell(porcelain,[[-.06,.187,.401,-.064],[-.041,.19,.403,-.064],[-.021,.166,.398,-.061]]);
 p.disc(steel,[s*.078,.012,0],.068,.051,true);
 p.disc(ice,[s*.106,.012,0],.042,.009,true,lamp);
 p.disc(black,[s*.112,.012,0],.028,.008,true);
 p.box(ember,[0,-.015,.113],[.154,.11,.117],[.21,0,0],1,.02);
 p.box(black,[0,-.023,.17],[.131,.084,.036],[.21,0,0],1,.012);
 p.box(white,[0,-.023,.188],[.098,.036,.012],[.21,0,0],lamp);
 p.box(steel,[0,-.083,-.036],[.115,.048,.464],[0,0,0],1,.017);
 p.box(ice,[0,-.119,-.036],[.048,.044,.48],[0,0,0],lamp,.012);
 p.box(white,[0,-.121,-.036],[.051,.011,.461],[0,0,0],lamp);
}

// A curved ribbon with a rolled hem, folds and a forked end.
function scarf(parent:T.Object3D){
 const geo=new T.PlaneGeometry(1,1,40,8);
 const pos=geo.getAttribute("position"),uv=geo.getAttribute("uv");
 const mat=new T.ShaderMaterial({
   side:T.DoubleSide,vertexShader:`
   varying vec2 st;
   varying vec3 n;
   void main(){st=uv;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`
   varying vec2 st;
   varying vec3 n;
   void main(){
     float edge=min(st.y,1.-st.y);
     float fold=dot(normalize(n),normalize(vec3(.45,.8,.6)));
     vec3 c=mix(vec3(.74,.062,.009),vec3(1.,.39,.034),.6+.39*fold);
     c+=vec3(.18,.17,.084)*smoothstep(.74,1.,st.y);
     if(edge<.048)c=vec3(1.,.62,.13);
     float u=st.x-.048*st.y;
     if(u>.74&&u<.86&&fract((u-.74)*25.)<.5&&edge>.16)c=vec3(1.,.87,.63);
     gl_FragColor=vec4(c,1.);
   }`
 });
 const cloth=new T.Mesh(geo,mat);cloth.frustumCulled=false;
 cloth.position.set(.063,.525,.12);parent.add(cloth);
 return (t:number,menu:boolean,speed:number)=>{
   // Counter the torso lean so wind always pulls the tip along the horizon.
   cloth.quaternion.copy(parent.quaternion).invert();
   for(let j=0;j<pos.count;j++){
     const u=uv.getX(j),v=uv.getY(j)-.5;
     const f=u-.094*(1-2*Math.abs(v))*u**7;
     const wave=f*9-t*(4+speed*2);
     const x=f*((menu?.28:-.72)+.089*Math.sin(wave))+.07*v*Math.cos(wave);
     const y=.14*f+.073*Math.sin(wave)*f-.16*f*f*(1-speed)+v*(.17-.059*f)+.015*Math.cos(9*v+wave);
     pos.setXYZ(j,x,y,f*(menu?1.05:.49+.94*speed)+.06*v*Math.sin(5*v+wave));
   }
   pos.needsUpdate=true;geo.computeVertexNormals();
 };
}

export function rider(){
 const root=new T.Group(),material=finish();
 function joint(parent:T.Object3D,x:number,y:number,z:number,build:(p:Panels)=>void){
   const panels=new Panels();build(panels);
   const part=new T.Mesh(panels.geometry(),material);
   part.position.set(x,y,z);parent.add(part);return part;
 }
 const pelvis=joint(root,0,0,0,p=>{
   p.shell(carbon,[[-.103,.287,.188],[-.048,.355,.242],[.068,.349,.241],[.11,.309,.204]],rubber);
   p.shell(steel,[[.032,.373,.252],[.089,.365,.251]]);
   p.box(black,[0,.061,.126],[.162,.085,.048],[0,0,0],1,.015);
   p.box(ember,[0,.061,.153],[.111,.022,.009],[0,0,0],lamp);
 });
 const spine=joint(pelvis,0,.078,0,jacket);
 const head=joint(spine,0,.682,-.012,helmet);
 const wave=scarf(spine);
 const limbs=sides.map(s=>{
   const shoulder=joint(spine,s*.258,.404,0,p=>upperArm(p,s));
   const elbow=joint(shoulder,0,-.306,0,p=>glove(p,s));
   const hip=joint(pelvis,s*.103,0,0,p=>thigh(p,s));
   const knee=joint(hip,0,-.43,0,p=>shin(p,s));
   const boot=joint(knee,0,-.43,0,p=>skate(p,s));
   return {s,shoulder,elbow,hip,knee,boot};
 });
 function pose(r:Run,t:number,menu:boolean){
   const speed=menu?.46:Math.min(1,Math.abs(r.speed)/17);
   const stride=menu?.81:Math.sin(r.travel*.57)*speed;
   const air=Math.min(1,r.y*1.7),dash=r.boost/.34;
   root.position.set(r.x,r.y,r.z);root.rotation.y=menu?.71:-r.angle;
   pelvis.position.y=.95-.077*speed-.084*dash+.006*Math.sin(t*3)-.023*stride**2;
   spine.rotation.set(-.17-.39*speed-.26*dash-.15*air,menu?-.26:.26*stride,-r.lean*.34);
   head.rotation.set(-spine.rotation.x*.87,menu?1.07+.04*Math.sin(t*1.3):-r.lean*.43,menu?.086:0);
   limbs.forEach(({s,shoulder,elbow,hip,knee,boot})=>{
     const swing=menu?-s*.54:s*stride*.78;
     shoulder.rotation.set(-.39+swing-.45*dash,0,s*(.25+.26*speed+.54*air)+r.lean*.21);
     elbow.rotation.x=.76+.29*swing+.3*air;
     // Equal length links. Solve sagittal reach after accounting for the lateral push.
     const lateral=s*(.064+.084*speed+.077*s*stride)+.083*r.lean;
     const down=pelvis.position.y-.142-air*(.21+s*.077);
     const forward=-.295*s*stride+.16*air;
     const reach=Math.hypot(down,lateral);
     const bend=Math.acos(Math.min(1,Math.hypot(reach,forward)/.86));
     hip.rotation.set(Math.atan2(forward,reach)+bend,0,Math.atan2(lateral,down),"ZXY");
     knee.rotation.x=-2*bend;
     boot.rotation.set(-hip.rotation.x+2*bend,0,-hip.rotation.z);
     boot.rotateY(-s*(.12+.18*speed));
   });
   wave(t,menu,speed);
 }
 return {root,pose,spine,boots:limbs.map(l=>l.boot)};
}
