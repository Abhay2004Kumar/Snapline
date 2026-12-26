import {useEffect,useMemo} from "react";
import {CanvasTexture,SRGBColorSpace} from "three";
import {useStore} from "zustand";
import type {Session} from "@/store/gameView";
import {markX,guestAt} from "../puzzles/portrait";
import {chairFor} from "../puzzles/runner";
import type {Turn} from "../puzzles/duet";

function Plaque({text,x,y,z,flat=false}:{text:string;x:number;y:number;z:number;flat?:boolean}){
  const map=useMemo(()=>{
    const canvas=document.createElement("canvas");
    canvas.width=384;canvas.height=112;
    const c=canvas.getContext("2d")!;
    c.fillStyle="#241914";c.fillRect(0,0,384,112);
    c.strokeStyle="#d0a772";c.lineWidth=4;c.strokeRect(6,6,372,100);
    c.fillStyle="#ffdfa5";c.textAlign="center";c.font="42px Georgia";
    c.fillText(text,192,70);
    const texture=new CanvasTexture(canvas);
    texture.colorSpace=SRGBColorSpace;
    return texture;
  },[text]);
  useEffect(()=>()=>map.dispose(),[map]);
  return <mesh position={[x,y,z]} rotation={flat?[-Math.PI/2,0,Math.PI]:[0,Math.PI,0]}>
    <planeGeometry args={[flat?.59:.92,flat?.19:.26]}/>
    <meshBasicMaterial map={map}/>
  </mesh>;
}

export function Gallery({game,archive,cameraReady,exit}:{
  game:Session;archive:boolean;cameraReady:boolean;exit:boolean;
}){
  const {trail,turns,beat,part,proof,pattern,pulse}=useStore(game.story.store);
  const guest=cameraReady?guestAt(chairFor(trail)!,turns as Turn[],beat):0;
  return <>
    {archive && !cameraReady && <group position={[5.27,.89,-5.02]}>
      <mesh><boxGeometry args={[.52,.16,.76]}/><meshStandardMaterial color="#6a4222"/></mesh>
      <mesh position={[0,.085,0]}><boxGeometry args={[.41,.012,.57]}/><meshStandardMaterial color="#f0dcab"/></mesh>
      <mesh position={[-.27,0,0]}><sphereGeometry args={[.038,12,8]}/><meshStandardMaterial color="#d49334"/></mesh>
    </group>}
    {cameraReady && [-3,-2.32,-1.64,-.96,-.28].map((z,i)=>
      <mesh key={z} position={[4.4+(i%2?.11:-.11),.017,z]} rotation={[-Math.PI/2,0,i%2?.12:-.12]} scale={[.072,.16,1]}>
        <circleGeometry args={[1,24]}/><meshBasicMaterial color="#dcc390" transparent opacity={.48}/>
      </mesh>)}
    {!archive && <mesh position={[2.75,1.56,-5.46]}>
      <boxGeometry args={[.14,3.14,2.04]}/><meshStandardMaterial color="#49241a"/>
    </mesh>}
    {!cameraReady && <>
      {Array.from({length:19},(_,i)=><mesh key={i} position={[2.88+i*.17,1.57,-3.5]}>
        <boxGeometry args={[.154,3.15,.12]}/><meshStandardMaterial color={i%2?"#45261a":"#583221"}/>
      </mesh>)}
      <Plaque text="DARKROOM" x={4.4} y={1.6} z={-3.58}/>
    </>}
    {!exit && <>
      <mesh position={[4.4,1.27,4.38]}>
        <boxGeometry args={[1.55,2.54,.12]}/><meshStandardMaterial color="#d0b587"/>
      </mesh>
      <mesh position={[4.4,1.31,4.31]}>
        <planeGeometry args={[1.43,2.34]}/><meshStandardMaterial color="#211d21" side={2}/>
      </mesh>
      {[3.78,5.02].map(x=><mesh key={x} position={[x,1.31,4.295]}>
        <boxGeometry args={[.025,2.17,.015]}/><meshStandardMaterial color="#b28e68"/>
      </mesh>)}
      {[.23,1.8,2.39].map(y=><mesh key={y} position={[4.4,y,4.295]}>
        <boxGeometry args={[1.25,.026,.015]}/><meshStandardMaterial color="#b28e68"/>
      </mesh>)}
      {pattern.taps.map((tap,i)=><mesh key={i} position={[4.73-i*.22,1.05,4.27]} rotation={[Math.PI/2,0,Math.PI/4]}>
        {tap==="brass"?<cylinderGeometry args={[.044,.044,.02,24]}/>:<boxGeometry args={[.068,.02,.068]}/>}
        <meshStandardMaterial color={tap==="brass"?"#ffe0a0":"#a6572c"} emissive={pulse===i?"#ffcb75":"#000000"}/>
      </mesh>)}
      <Plaque text={part==="farewell"?(proof?.result==="stay"?"INSIDE":"OUTSIDE"):"AFTER YOU"} x={4.4} y={1.46} z={4.27}/>
      <mesh position={[3.88,1.05,4.26]} scale={[1,1,part==="farewell" && proof?.result==="leave"?1:.08]}>
        <sphereGeometry args={[.063,16,12]}/><meshStandardMaterial color="#dfaf55"/>
      </mesh>
      <mesh position={[4.4,.82,4.27]}><boxGeometry args={[.49,.058,.045]}/><meshStandardMaterial color="#a9763f"/></mesh>
    </>}
    {[1,2].map(i=><Plaque key={i} text={i===1?"HOME":"STREET"} flat x={markX(i)} y={.035} z={2.57}/>)}
    {cameraReady && <mesh position={[markX(guest),.04,3.04]} rotation={[-Math.PI/2,0,.08]} scale={[.095,.197,1]}>
      <circleGeometry args={[1,32]}/><meshBasicMaterial color="#ffe1a0" transparent opacity={.86}/>
    </mesh>}
  </>;
}
