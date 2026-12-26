import {useMemo,useRef} from "react";
import {useFrame,useLoader} from "@react-three/fiber";
import {useStore} from "zustand";
import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";
import {BufferGeometry,Float32BufferAttribute,Group,Mesh,BoxGeometry,MeshStandardMaterial} from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type {Session} from "@/store/gameView";

function stairwell(){
  const batches=new Map<string,BoxGeometry[]>();
  function board(colour:string,x:number,y:number,z:number,w:number,h:number,d:number,pitch=0) {
    const g=new BoxGeometry(w,h,d);
    g.rotateX(pitch);g.translate(x,y,z);
    const parts=batches.get(colour)??[];
    parts.push(g);batches.set(colour,parts);
  }
  const oak="#4a2619", edge="#946441",wall="#354745",brass="#bd8952";
  board(oak,0,-.09,1.36,4,.18,3.1);
  board("#602831",0,.009,1.38,1.68,.016,3.09);
  board(wall,0,3.22,0,4,.1,7);
  board(wall,0,1,-3.18,4,4.5,.12);
  for(let i=0;i<8;i++){
    const z=-.33-.37*i,y=-.145*(i+1);
    board(oak,0,y-.099,z,4,.19,.37);
    board(edge,0,y,z+.163,4,.035,.052);
    board("#612730",0,y+.012,z,1.68,.015,.37);
    for(const sign of [-1,1]) {
      board(edge,sign*.786,y+.024,z,.026,.009,.366);
      board(oak,sign*.94,y+.55,z,.05,1.11,.05);
      board(brass,sign*.94,y+.67,z,.064,.054,.064);
    }
  }
  for(const sign of [-1,1]){
    board(wall,sign*1.91,1.12,0,.12,4.32,6.52);
    board(oak,sign*1.82,.2,0,.11,1.84,6.5);
    board(edge,sign*1.8,1.17,0,.16,.074,6.5);
    for(let j=0;j<7;j++){
      const z=2.66-j*.87;
      board(edge,sign*1.752,.38,z,.035,1.4,.765);
      board(oak,sign*1.725,.38,z,.044,1.345,.715);
    }
    board(oak,sign*.94,.46,-1.62,.088,.096,3.1,-.374);
    board(brass,sign*.94,.515,-1.62,.066,.018,3.1,-.374);
    board(oak,sign*.94,.496,-.14,.13,1.05,.13);
    board(brass,sign*.94,1.035,-.14,.16,.05,.16);
    board(oak,sign*1.25,1.2,1.57,.24,3.48,.26);
    board(brass,sign*1.15,1.2,1.72,.018,3.48,.02);
    for(let i=0;i<10;i++) board("#571a24",sign*(1.06+i*.08),1.52,1.55+.045*(i%2),.096,3.04,.22);
  }
  board(oak,0,1.06,-3.03,3.06,3.52,.2);
  for(let i=-2;i<=2;i++) for(let j=0;j<4;j++)
    board("#82a9b6",i*.57,-.2+j*.82,-2.91,.524,.769,.035);
  const result=new Group();
  for(const [color,parts] of batches) {
    const glass=color==="#82a9b6";
    const material=new MeshStandardMaterial({color,roughness:.71,emissive:glass?"#618b9a":0,emissiveIntensity:.6});
    result.add(new Mesh(mergeGeometries(parts),material));
    parts.forEach(g=>g.dispose());
  }
  return result;
}

// A single batch of streaks falls just inside the pane. No per-drop scene nodes.
export function Rain({game,x,y,z,width,height}:{game:Session;x:number;y:number;z:number;width:number;height:number}){
  const reduced=useStore(game.options.store,s=>s.reduced || s.quality==="low");
  const points=useMemo(()=>{
    const g=new BufferGeometry(),coords=[];
    for(let i=0;i<146;i++) coords.push(0,0,0,0,0,0);
    g.setAttribute("position",new Float32BufferAttribute(coords,3));
    return g;
  },[]);
  const time=useRef(0);
  useFrame((_,dt)=>{
    if(reduced || game.view.getState().mode==="pause") return;
    time.current+=Math.min(.05,dt);
    const pos=points.getAttribute("position");
    for(let i=0;i<146;i++){
      const u=(i*.618034%1-.5)*width;
      const v=height/2-((i*.7423+time.current*(.45+i%12*.081))%1)*height;
      pos.setXYZ(2*i,u,v,0);
      pos.setXYZ(2*i+1,u+.004,v+.026+i%7*.013,0);
    }
    pos.needsUpdate=true;
  });
  return <lineSegments visible={!reduced} position={[x,y,z]} geometry={points} frustumCulled={false}>
    <lineBasicMaterial color="#cee8f4" transparent opacity={.42} depthWrite={false}/>
  </lineSegments>;
}

export function Stairs({game}:{game:Session}){
  const model=useLoader(GLTFLoader,"/models/sunday-coat.glb");
  const suit=useMemo(()=>{
    const coat=model.scene.clone(true);
    return {coat,arm:coat.getObjectByName("Shoulder")!,elbow:coat.getObjectByName("Elbow")!,
      other:coat.getObjectByName("LeftShoulder")!};
  },[model]);
  const room=useMemo(()=>stairwell(),[]);
  const active=useStore(game.story.store,s=>s.epilogue);
  useFrame(({camera})=>{
    if(!active) return;
    const outside=game.story.store.getState().playback==="outside";
    const reduced=game.options.store.getState().reduced;
    const t=reduced?3.2:game.story.endingSeconds();
    const wave=Math.min(1,Math.max(0,(t-.4)/1.55));
    const lift=wave*wave*(3-2*wave);
    const step=Math.max(0,Math.min(7,(t-1)*1.31));
    const stride=step%1, drop=Math.floor(step)+stride*stride*(3-2*stride);
    // Both endings use the same coat and red repair, seen from opposite sides.
    const {coat,arm,elbow,other}=suit;
    if(outside){
      coat.position.set(-.08,.025+Math.sin(t*2)*.008,.17);
      coat.rotation.set(0,-.12,0);
      arm.rotation.set(-.08,0,.11+.91*lift);
      elbow.rotation.set(-.18,0,lift*(1.87+.25*Math.sin(t*4.2)));
      other.rotation.set(-.08,0,-.14);
    }else{
      coat.position.set(-.22+.018*Math.sin(step*Math.PI),-.145*drop,.26-.37*step);
      coat.rotation.set(-.07,Math.PI+.055*Math.sin(step*Math.PI),0);
      arm.rotation.set(-.28,0,.12+.86*lift);
      elbow.rotation.set(-.5,0,-.21*lift);
      other.rotation.set(.32*Math.cos(step*Math.PI),0,-.14);
    }
    camera.position.set(16,outside?1.39:2.08,outside?2.88:2.18);
    camera.rotation.set(outside?-.158:-.49,0,0);
  });
  return <group visible={active} position={[16,0,0]}>
    <primitive object={room}/>
    <primitive object={suit.coat}/>
    {active && <Rain game={game} x={0} y={1.03} z={-2.88} width={2.67} height={3.13}/>}
  </group>;
}
