import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useStore } from "zustand";
import { DoubleSide, Group, Mesh, PlaneGeometry, Shape } from "three";
import type { Session } from "../../store/gameView";
import { chairFor, opposite, panelZ, type Side } from "../puzzles/runner";

const lane = (side:Side) => side==="L" ? -.43 : .43;

function Imprint({wet,side,z,instant=false}:{wet:boolean;side:Side;z:number;instant?:boolean}) {
  const group=useRef<Group>(null);
  const progress=useRef(instant || wet ? 1 : -.28);
  const shape=useMemo(()=>{
    const sole=new Shape();
    sole.moveTo(-.048,-.135);
    sole.bezierCurveTo(-.078,-.065,-.115,.061,-.084,.145);
    sole.bezierCurveTo(-.031,.202,.098,.177,.088,.084);
    sole.bezierCurveTo(.065,-.036,.043,-.034,.064,-.103);
    sole.bezierCurveTo(.073,-.193,-.043,-.204,-.048,-.135);
    return sole;
  },[]);
  useFrame((_,dt)=>{
    if (!group.current) return;
    progress.current=Math.min(1,progress.current+dt*2.1);
    const t=Math.max(.001,progress.current);
    group.current.scale.set(t,t*(wet?1:.82),1);
  });
  return <group position={[lane(side),.017,z]} rotation={[-Math.PI/2,0,0]}>
    <group ref={group} rotation={[0,0,side==="L"?.105:-.105]}>
      <mesh position={[0,-.013,0]} scale={[1.16,1.09,1]}>
        <shapeGeometry args={[shape]}/>
        <meshBasicMaterial color={wet?"#977654":"#f1cb8a"} transparent opacity={wet?.47:.81}/>
      </mesh>
      <mesh position={[0,0,.002]}>
        <shapeGeometry args={[shape]}/>
        <meshBasicMaterial color={wet?"#120f0c":"#745039"}/>
      </mesh>
      {wet ? Array.from({length:6},(_,i)=>
        <mesh key={i} position={[0,-.137+i*.049,.004]} rotation={[0,0,.08]}>
          <planeGeometry args={[i<3?.08:.131,.014]}/>
          <meshBasicMaterial color="#3b2d20"/>
        </mesh>) : <>
        <mesh position={[-.016,.012,.004]} scale={[.06,.129,1]}>
          <circleGeometry args={[1,18]}/>
          <meshBasicMaterial color="#d1aa71" transparent opacity={.68}/>
        </mesh>
        {Array.from({length:5},(_,i)=>
          <mesh key={i} position={[(i-2)*.045*(side==="L"?-1:1),.224-i*i*.003,.004]}>
            <circleGeometry args={[.03-i*.003,14]}/>
            <meshBasicMaterial color="#dfbd84"/>
          </mesh>)}
      </>}
    </group>
  </group>;
}

function Boat({crushed}:{crushed:boolean}) {
  const boat=useRef<Group>(null);
  useFrame((_,dt)=>{
    if (boat.current) boat.current.scale.y += ((crushed?.1:1)-boat.current.scale.y)*Math.min(1,dt*5);
  });
  return <group ref={boat} position={[-.45,.022,2.47]} rotation={[0,.23,0]}>
    <mesh rotation={[0,Math.PI/4,0]} scale={[1,.8,.6]}>
      <coneGeometry args={[.125,.23,4]}/>
      <meshStandardMaterial color="#f6e0ba"/>
    </mesh>
    <mesh position={[0,.04,0]} rotation={[0,Math.PI/4,0]} scale={[1.6,1,.72]}>
      <cylinderGeometry args={[.208,.1,.08,4]}/>
      <meshStandardMaterial color="#f9e8c7"/>
    </mesh>
  </group>;
}

export function Prints({game}:{game:Session}) {
  const {trail,rehearsal,restored}=useStore(game.story.store);
  const reduced=useStore(game.options.store,s=>s.reduced);
  return <>
    <Boat crushed={!!trail.wet.length || rehearsal==="L"}/>
    {rehearsal && <Imprint key={rehearsal} wet={false} side={rehearsal} z={2.82} instant={reduced}/>}
    {trail.wet.map((side,i)=><group key={i+side}>
      <Imprint wet side={side} z={panelZ(i)+.11}/>
      {(!trail.blocked || i<trail.wet.length-1) &&
        <Imprint wet={false} side={opposite(side)} z={panelZ(i)-.13} instant={restored || reduced}/>}
    </group>)}
    <group position={[.84,.027,2.96]}>
      {[-2,-1,0,1,2].map(i=><mesh key={i} position={[i*.01,0,.07]} rotation={[Math.PI/2,0,i*.085]}>
        <cylinderGeometry args={[.008,.015,.172,6]}/><meshStandardMaterial color="#d09b50"/>
      </mesh>)}
    </group>
  </>;
}

function Chair({side,chosen,game}:{
  side:Side;chosen:boolean;game:Session;
}) {
  const group=useRef<Group>(null);
  const cushion=useRef<Mesh>(null);
  const fabric=useMemo(()=>{
    const geometry=new PlaneGeometry(1.34,.57,34,18);
    geometry.userData.flat=geometry.getAttribute("position").array.slice();
    return geometry;
  },[]);
  const last=useRef(-1);
  useFrame(()=>{
    if (!group.current || !cushion.current || !chosen) return;
    const elapsed=game.options.store.getState().reduced && game.story.store.getState().arrived?3:game.story.chairSeconds();
    const t=Math.min(1,elapsed/1.5);
    const eased=t*t*(3-2*t);
    const sink=Math.max(0,(elapsed-1.5)/1.5);
    group.current.position.z=-7.38+eased*.58;
    group.current.rotation.y=(side==="L"?1:-1)*eased*.24;
    cushion.current.scale.y=1-sink*.54;
    cushion.current.position.y=.502-sink*.027;
    if(sink===last.current) return;
    last.current=sink;
    const vertices=fabric.getAttribute("position");
    const base=fabric.userData.flat;
    for(let i=0;i<vertices.count;i++){
      const x=base[i*3], y=base[i*3+1];
      const lift=sink*Math.exp(-(((Math.abs(x)-.135)/.095)**2 + ((y-.025)/.17)**2));
      vertices.setXYZ(i,x,y+lift*.058,Math.sin(x*32)*.012+lift*.21);
    }
    vertices.needsUpdate=true;
    fabric.computeVertexNormals();
  });
  return <>
    <mesh geometry={fabric} position={[lane(side)*1.56,.55,-7.5]}>
      <meshStandardMaterial color="#d8c4a7" side={DoubleSide} roughness={1}/>
    </mesh>
    <group ref={group} position={[lane(side)*1.58,0,-7.38]}>
      <mesh position={[0,.418,0]}>
        <boxGeometry args={[.66,.087,.56]}/><meshStandardMaterial color="#532d19"/>
      </mesh>
      <mesh ref={cushion} position={[0,.502,0]}>
        <boxGeometry args={[.61,.112,.53]}/><meshStandardMaterial color="#8a2832"/>
      </mesh>
      {[-.28,.28].map(x=><group key={x}>
        <mesh position={[x,.215,-.236]}><cylinderGeometry args={[.041,.022,.43,10]}/><meshStandardMaterial color="#693d24"/></mesh>
        <mesh position={[x,.57,.233]}><cylinderGeometry args={[.032,.025,1.135,12]}/><meshStandardMaterial color="#63351d"/></mesh>
        <mesh position={[x,1.15,.233]}><sphereGeometry args={[.047,14,10]}/><meshStandardMaterial color="#bd8647"/></mesh>
      </group>)}
      {[-.16,-.08,0,.08,.16].map(x=><mesh key={x} position={[x,.735,.233]}>
        <cylinderGeometry args={[.016,.019,.62,10]}/><meshStandardMaterial color="#552912"/>
      </mesh>)}
      <mesh position={[0,1.048,.23]}><boxGeometry args={[.61,.14,.066]}/><meshStandardMaterial color="#703914"/></mesh>
      <mesh position={[0,1.084,.265]}><boxGeometry args={[.58,.014,.008]}/><meshStandardMaterial color="#e8b766"/></mesh>
      <mesh position={[0,.014,0]} rotation={[-Math.PI/2,0,0]}>
        <circleGeometry args={[.45,24]}/><meshBasicMaterial color="#110808" transparent opacity={.48}/>
      </mesh>
    </group>
  </>;
}

export function Dining({game}:{game:Session}) {
  const trail=useStore(game.story.store,s=>s.trail);
  return <>
    {(["L","R"] as const).map(side=><Chair key={side} side={side} chosen={side===chairFor(trail)}
      game={game}/>)}
  </>;
}
