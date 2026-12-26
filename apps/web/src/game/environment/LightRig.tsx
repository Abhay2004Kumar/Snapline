import {useFrame} from "@react-three/fiber";
import {useMemo} from "react";
import {Color,PointLight,type Vector3} from "three";
import type {Session} from "@/store/gameView";

function lamp(x:number,y:number,z:number,colour:string,power:number,range:number) {
  return {x,y,z,colour:new Color(colour),power,range,distance:0};
}
// Reuse five light slots. A new count would recompile the materials on each transition.
function createRig(){
    const door=lamp(-.35,1.22,-3.11,"#ffba6e",0,3.6);
    const lights=Array.from({length:5},()=>new PointLight());
    const sources=[
      lamp(-1.18,1.46,-.05,"#ffb565",3.1,4.3),lamp(1.14,1.92,-2.13,"#ffb565",3.1,4.3),
      lamp(.63,1.42,-3.7,"#9ce5ff",4,5),lamp(-.53,2.6,2.2,"#ffd6a0",2.8,5),
      lamp(.17,1.27,3.78,"#85bad8",.85,2.65),door,
      lamp(-.25,1.48,-8.08,"#ffae53",1.65,3),lamp(0,1.82,-7.86,"#ffc275",3.8,5.1),
      lamp(-1.25,1.35,-6.2,"#f5bd90",1.3,4.3),lamp(4.48,2.3,-5.39,"#ffbc75",6,5),
      lamp(4.5,2.3,-.99,"#e8af74",4.8,5),lamp(4.42,2.22,2.8,"#ffaf70",5.4,5),
      lamp(4.4,2.2,6.32,"#95cde8",6,4.6),
      lamp(14.72,2.24,1.04,"#ffc279",7.3,4.5),lamp(16.7,1.6,-1.95,"#9ed8ff",9,5),
      lamp(17.34,.83,1.21,"#e19565",3.1,4.3)
    ];
  function update(pos:Vector3, game?:Session){
    const state=game?.story.store.getState();
    door.power=state?.stage==="door"?(state.pulse===-1 || game?.options.store.getState().reduced?2.7:6):0;
    for(const source of sources){
      const sideRoom=source.x>2.8;
      const behindWall=(sideRoom!==(pos.x>2.8) && pos.z> -4.5) || ((source.x>12)!==(pos.x>12));
      source.distance=source.power && !behindWall?(pos.x-source.x)**2+(pos.z-source.z)**2:1e6;
    }
    sources.sort((a,b)=>a.distance-b.distance);
    const cutoff=sources[5].distance;
    lights.forEach((light,i)=>{
      const s=sources[i];
      light.position.set(s.x,s.y,s.z);
      light.color.copy(s.colour);
      light.distance=s.range;
      light.decay=1.7;
      light.intensity=s.power*Math.min(1,(cutoff-s.distance)/3);
    });
  }
  return {lights,update};
}
export function LightRig({game}:{game?:Session}){
  const {lights,update}=useMemo(()=>createRig(),[]);
  useFrame(({camera})=>update(camera.position,game));
  return <>{lights.map(light=><primitive key={light.uuid} object={light}/>)}</>;
}
