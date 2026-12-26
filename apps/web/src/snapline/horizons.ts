import * as T from "three";
import {noise,vertex} from "./city";

// Each background has its own program. Only the active level draws a dome.
const moon=`
vec3 horizon(vec3 r,vec2 p){
 float h=r.y;
 vec3 sky=mix(vec3(.83,.33,.7),vec3(.22,.08,.48),smoothstep(-.05,.26,h));
 sky=mix(sky,vec3(.025,.026,.14),smoothstep(.14,.62,h));
 float curtain=noise(vec2(p.x*5.+clock*.1,clock*.08));
 float band=h-.28-.16*curtain-.05*sin(8.*p.x+clock*.2);
 sky+=vec3(.16,.57,.77)*exp(-abs(band)*12.)*(.3+.7*noise(vec2(p.x*95.,clock*.24)));
 sky+=stars(p)*smoothstep(.02,.32,h);
 float d=distance(r,normalize(vec3(.16,.188,-1.)));
 sky+=vec3(.72,.26,.68)*exp(-d*7.);
 vec3 pearl=mix(vec3(1.,.55,.93),vec3(.92,.97,1.),smoothstep(.07,.34,h));
 pearl-=.13*noise(p*39.)*noise(p*124.);
 sky=mix(sky,pearl,1.-smoothstep(.097,.099,d));
 sky+=vec3(.95,.54,.94)*(.5*exp(-abs(d-.115)*750.)+.18*exp(-abs(d-.124)*750.));
 float veil=noise(vec2(p.x*5.-clock*.025,h*44.))*.72+.28*noise(p*vec2(12.,80.));
 sky=mix(sky,vec3(.81,.54,.96),smoothstep(.50,.9,veil)*.65);
 return sky;
}`;

const furnace=`
vec3 horizon(vec3 r,vec2 p){
 float h=r.y;
 float cloud=noise(p*vec2(8.,6.)-clock*.026)*.58+noise(p*vec2(17.,22.)-clock*.04)*.28+noise(p*46.)*.14;
 vec3 sky=mix(vec3(1.,.53,.17),vec3(.21,.061,.076),smoothstep(.03,.4,h+cloud*.12));
 sky=mix(sky,vec3(.052,.041,.105),smoothstep(.19,.55,h));
 sky+=vec3(.38,.22,.12)*(cloud-.35)*1.6;
 float d=distance(r,normalize(vec3(.53,.214,-1.)));
 sky+=vec3(1.,.51,.14)*exp(-d*8.);
 sky=mix(sky,vec3(1.,.9,.55),1.-smoothstep(.085,.087,d));
 // Layered basalt ridges. A hot fissure runs down from each caldera.
 for(int i=0;i<3;i++){
   float j=float(i);
   float u=(p.x+.47*j)*2.2;
   float x=abs(fract(u+.5)-.5);
   float crest=.09-j*.033+.125*noise(vec2(u*2.,j));
   crest+=.064*noise(vec2(u*8.,j))+.022*noise(vec2(u*30.,j));
   float cone=.24-.038*j-max(x-.044,0.)*.91;
   float ridge=max(cone,crest-.065);
   float lava=abs(fract(u+.5+(noise(p*76.)-.5)*.048)-.5);
   float hot=(1.-smoothstep(.0,.036,lava))*(.54+.6*noise(vec2(u*81.,h*57.+clock*.54)));
   vec3 rock=mix(vec3(.55,.173,.11),vec3(.103,.057,.109),j*.5);
   rock+=.046*cloud+vec3(1.,.32,.025)*(hot+.66*exp(-abs(h-cone)*270.)*step(x,.05));
   sky+=vec3(1.,.30,.035)*exp(-abs(h-cone)*30.-x*17.);
   sky=mix(sky,rock,1.-smoothstep(ridge-.001,ridge+.001,h));
 }
 return sky;
}`;

const orbit=`
vec3 horizon(vec3 r,vec2 p){
 float mist=noise(5.*p+vec2(.01*clock,0.))*.55+noise(p*13.)*.30+noise(p*46.)*.15;
 float nebula=exp(-abs(r.y+.22*sin(3.*p.x)-.19+mist*.4)*4.);
 vec3 sky=vec3(.008,.02,.072)+vec3(.055,.48,.52)*nebula*mist*mist;
 sky+=vec3(.26,.15,.41)*smoothstep(.48,.83,mist)*.7+stars(p);
 vec3 center=normalize(vec3(.37,.28,-1.));
 vec3 right=normalize(cross(center,vec3(0.,1.,0.)));
 vec3 up=cross(right,center);
 vec2 uv=vec2(dot(r,right),dot(r,up));
 uv=mat2(.951,-.31,.31,.951)*uv;
 float radius=length(uv);
 float disc=length(uv*vec2(1.,5.2));
 if(dot(r,center)>0.){
   if(radius<.226){
     float z=sqrt(max(0.,.226*.226-radius*radius));
     float light=max(0.,dot(vec3(uv,z)/.226,normalize(vec3(-.86,.73,.08))));
     vec2 q=vec2(uv.x*6.+clock*.008,(uv.y-.16*z)*71.);
     float belts=noise(q)*.65+noise(q*3.)*.35;
     vec3 gas=mix(vec3(.023,.31,.55),vec3(.66,1.,.85),belts);
     sky=vec3(.015,.043,.138)+gas*pow(light,.68);
     sky+=vec3(.12,.85,1.)*pow(radius/.226,12.)*(.38+light);
   }
   sky+=vec3(.11,.87,1.)*(.44*exp(-abs(radius-.226)*68.)+.48*exp(-abs(radius-.226)*560.));
   if(uv.y<0.||radius>.226){
     float bands=smoothstep(.268,.283,disc)*(1.-smoothstep(.396,.419,disc));
     bands*=.46+.5*noise(vec2(disc*365.,1.));
     bands*=1.-.94*smoothstep(.0,.005,.009-abs(disc-.353));
     sky=mix(sky,vec3(.65,.98,.91),bands);
     sky+=vec3(.55,.86,1.)*exp(-abs(disc-.44)*600.);
   }
 }
 return sky;
}`;

export function horizon(level:number,clock:{value:number}){
 const material=new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{clock},vertexShader:vertex,
   fragmentShader:`
     varying vec3 v;
     uniform float clock;
     ${noise}
     float stars(vec2 p){
       vec2 q=p*178.;
       float s=hash(floor(q));
       return step(.983,s)*(1.-smoothstep(.01,.29,length(fract(q)-.5)))*(.75+.25*sin(clock*2.+s*520.));
     }
     ${[moon,furnace,orbit][level-1]}
     void main(){
       vec3 ray=normalize(v-cameraPosition);
       vec2 p=vec2(atan(ray.x,-ray.z),ray.y);
       gl_FragColor=vec4(horizon(ray,p),1.);
     }`
 });
 const dome=new T.Mesh(new T.SphereGeometry(370,48,32),material);
 dome.renderOrder=-3;
 return dome;
}
