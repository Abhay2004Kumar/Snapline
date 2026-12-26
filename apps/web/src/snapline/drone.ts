import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {Panels,carbon,steel,porcelain,ember,glass,lamp} from "./armor";

// Common hull for the six interceptors. The lens and targeting brackets
// share a separate material per target so locks can change independently.
export function interceptor(){
 const p=new Panels();
 p.shell(carbon,[[-.45,.37,.49],[-.28,.77,.79],[.05,.98,.94],[.3,.84,.86],[.43,.45,.58]]);
 p.shell(steel,[[.23,.96,.91],[.35,.79,.89],[.44,.52,.65]]);
 p.shell(ember,[[.34,.84,.92],[.41,.71,.84],[.46,.52,.66],[.48,.37,.51]]);
 p.disc(steel,[0,0,.36],.374,.23);
 p.disc(carbon,[0,0,.485],.33,.065,false,glass);
 p.disc(steel,[0,0,-.37],.348,.23);
 p.disc(carbon,[0,0,-.484],.305,.065,false,glass);
 p.disc(0xffefab,[0,0,.605],.101,.025,false,lamp);
 for(const s of [-1,1]){
   p.box(steel,[s*.61,.025,0],[.57,.21,.36],[0,s*.24,s*.18],1,.045);
   p.shell(carbon,[[-.44,.12,.26,.1,s*.72],[-.06,.37,.79,-.025,s*.82],[.2,.36,.77,-.12,s*.93],[.54,.18,.49,-.23,s*1.13]]);
   p.shell(ember,[[-.28,.09,.26,.23,s*.81],[.04,.33,.44,.172,s*.88],[.29,.32,.41,.043,s*1.02],[.62,.09,.21,-.143,s*1.21]]);
   p.box(porcelain,[s*.96,.184,.295],[.225,.052,.054],[-.38,0,-s*.38]);
   p.box(0xffd084,[s*.75,-.286,.24],[.051,.51,.065],[.15,0,-s*.28],lamp);
 }
 const brackets=[];
 for(let j=0;j<4;j++){
   const arc=new T.RingGeometry(.71,.758,12,1,j*Math.PI/2+.42,.73);
   brackets.push(arc);
 }
 const reticle=mergeGeometries(brackets);
 brackets.forEach(g=>g.dispose());
 const lens=new T.SphereGeometry(.236,24,12);
 lens.scale(1,1,.43);
 // The aft grille stays readable when the rider passes a locked drone.
 const slots=[-1,0,1].map(i=>{
   const slot=new T.BoxGeometry(.079,.286,.046);
   slot.rotateZ(-.39);slot.translate(i*.139,0,-.526);return slot;
 });
 const grille=mergeGeometries(slots);
 slots.forEach(g=>g.dispose());
 return {hull:p.geometry(),reticle,lens,grille};
}
