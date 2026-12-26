import { Suspense, useEffect, useRef, useSyncExternalStore } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Hall } from "@/game/environment/Hall";
import { STEP } from "@/game/physics/probe";
import type { Session } from "@/store/gameView";
import { resolution, type Quality } from "@/game/settings";

type Props = {
  quality:Quality;
  onLost:()=>void;
  onReady:()=>void;
  onRest:(height:number)=>void;
  drop:number;
  game?:Session;
  paused:boolean;
};

function Lifecycle({onLost,onReady}:Pick<Props,"onLost"|"onReady">) {
  const canvas = useThree(s=>s.gl.domElement);
  const first = useRef(true);
  useFrame(({gl,scene,camera})=>{
    if(!first.current) return;
    first.current=false;
    // Prepare programs for the hidden dining room and stairwell before play.
    void gl.compileAsync(scene,camera).then(()=>{
      performance.mark("hall-ready");
      onReady();
    },onLost);
  });
  useEffect(()=>{
    canvas.addEventListener("webglcontextlost",onLost);
    return ()=>canvas.removeEventListener("webglcontextlost",onLost);
  },[canvas,onLost]);
  return null;
}

function onResize(update:()=>void){
  window.addEventListener("resize",update);
  return ()=>window.removeEventListener("resize",update);
}

export default function GameCanvas({onLost,onReady,onRest,drop,game,paused,quality}:Props) {
  const dpr=useSyncExternalStore(onResize,()=>resolution(quality,window.innerWidth,Math.max(390,window.innerHeight)),()=>1);
  return <Canvas dpr={dpr} gl={{antialias:true,alpha:false}}
    camera={{position:[0,1.43,3.24],rotation:[-.145,0,0],fov:57,near:.04,far:24}}>
    <color attach="background" args={["#121819"]}/>
    <fog attach="fog" args={["#223032",4.2,16]}/>
    <Suspense fallback={null}>
      <Physics timeStep={STEP} gravity={[0,-9.81,0]} colliders={false} updatePriority={-1} paused={paused}>
        <Hall drop={drop} onRest={onRest} game={game}/>
        <Lifecycle onLost={onLost} onReady={onReady}/>
      </Physics>
    </Suspense>
  </Canvas>;
}
