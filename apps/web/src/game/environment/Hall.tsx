import { useEffect, useMemo, useRef } from "react";
import { useLoader, useFrame } from "@react-three/fiber";
import { RigidBody, CuboidCollider, useAfterPhysicsStep, useBeforePhysicsStep, type RapierRigidBody } from "@react-three/rapier";
import { Mesh, TextureLoader } from "three";
import { LightRig } from "./LightRig";
import { buildHall } from "./hallModel";
import { DROP_HEIGHT, HALF, restingOnFloor } from "../physics/probe";
import { flatBounds, obstacles } from "../physics/hallBounds";
import { Gallery } from "./Gallery";
import { Rain, Stairs } from "./Stairs";
import { useStore } from "zustand";
import { Dining, Prints } from "./Guest";
import { Player } from "../player/Player";
import type { Session } from "@/store/gameView";

function DropProbe({onRest}:{onRest:(y:number)=>void}) {
  const body = useRef<RapierRigidBody>(null);
  const shadow = useRef<Mesh>(null);
  const quietSteps = useRef(0);
  useAfterPhysicsStep(()=>{
    const obj = body.current;
    if (!obj || quietSteps.current>=12) return;
    const height = obj.translation().y;
    quietSteps.current = restingOnFloor(height,obj.linvel().y) ? quietSteps.current+1 : 0;
    if (quietSteps.current===12) onRest(height);
  });
  useFrame(()=>{
    if(!shadow.current || !body.current) return;
    shadow.current.scale.setScalar(1/(1+body.current.translation().y*.8));
  });
  return <>
    <mesh ref={shadow} position={[.26,.012,.39]} rotation={[-Math.PI/2,0,0]}>
      <planeGeometry args={[.36,.36]}/><meshBasicMaterial color="#130706" transparent opacity={.52}/>
    </mesh>
    <RigidBody ref={body} position={[.26,DROP_HEIGHT,.39]} rotation={[0,.24,0]} enabledRotations={[false,false,false]} ccd>
      <CuboidCollider args={[HALF,HALF,HALF]} restitution={.35}/>
      <mesh>
        <boxGeometry args={[HALF*2,HALF*2,HALF*2]}/>
        <meshStandardMaterial color="#62341e" roughness={.64}/>
      </mesh>
      {[-1,1].map(side=><mesh key={side} position={[side*.096,0,0]}>
        <boxGeometry args={[.023,.276,.276]}/>
        <meshStandardMaterial color="#edb45b" metalness={.34} roughness={.44}/>
      </mesh>)}
      <mesh position={[0,0,.137]} rotation={[0,0,Math.PI/4]}>
        <boxGeometry args={[.079,.079,.008]}/><meshStandardMaterial color="#ffe3a7"/>
      </mesh>
    </RigidBody>
  </>;
}

export function Hall({drop,onRest,game}:{drop:number;onRest:(y:number)=>void;game?:Session}) {
  if (game) return <PlayableHall game={game}/>;
  return <Room><DropProbe key={drop} onRest={onRest}/></Room>;
}

function PlayableHall({game}:{game:Session}) {
  const stage=useStore(game.story.store,s=>s.stage);
  const opened=stage==="seated";
  const part=useStore(game.story.store,s=>s.part);
  const exit=useStore(game.story.store,s=>s.opened);
  const archive=part!=="table";
  const cameraReady=archive && part!=="archive";
  const bounds=useMemo(()=>opened?flatBounds(archive,cameraReady,exit):obstacles,[opened,archive,cameraReady,exit]);
  useBeforePhysicsStep(()=>game.story.tick());
  useFrame(({camera,size})=>{
    if(stage!=="door") return;
    const aspect=size.width/size.height;
    camera.position.set(aspect>1?-.44:0,1.31,-2.1);
    camera.rotation.set(-.035,aspect>1?.145:0,0,"YXZ");
  });
  return <Room opened={opened} bounds={bounds} game={game} playing={stage!=="door"}>
    {stage!=="door" && <Prints game={game}/>}
    <Stairs game={game}/>
    <group visible={opened}>
      <Rain game={game} x={0} y={1.94} z={-10.22} width={1.82} height={1.64}/>
      <Rain game={game} x={4.4} y={1.73} z={7.5} width={2.24} height={2.05}/>
      <Dining game={game}/>
      <Gallery game={game} archive={archive} cameraReady={cameraReady} exit={exit}/>
    </group>
  </Room>;
}

function Room({game,playing=false,opened=false,bounds=obstacles,children}:{game?:Session;playing?:boolean;opened?:boolean;bounds?:typeof obstacles;children:React.ReactNode}) {
  const atlas = useLoader(TextureLoader, "/art/materials.webp");
  const models=useMemo(()=>game?[buildHall(atlas),buildHall(atlas,true)]:[buildHall(atlas)],[atlas,game]);
  const model=models[opened?1:0];
  useEffect(()=>()=>models.forEach(room=>room.children.forEach(mesh=>{
    if(mesh instanceof Mesh) { mesh.geometry.dispose(); mesh.material.dispose(); }
  })),[models]);
  return <>
    {models.map(room=><primitive key={room.uuid} object={room} visible={room===model}/>)}
    <hemisphereLight args={["#a6c5d4","#b98b74",.64]}/>
    <LightRig game={game}/>
    <RigidBody type="fixed" key={String(opened)}>
      {bounds.map(({name,center,half})=>
        <CuboidCollider key={name} args={half} position={center}/>)}
    </RigidBody>
    {game && playing && <Player game={game} model={model}/>}
    {children}
  </>;
}
