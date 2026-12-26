"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { createSession } from "@/store/gameView";
import { GameOverlay } from "@/components/interface/GameOverlay";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { buttonVariants, Button } from "@/components/ui/button";
import { Fullscreen } from "@/components/Fullscreen";
import { bindPresence } from "@/game/audio/presence";

const GameCanvas = dynamic(() => import("./GameCanvas"), { ssr:false });

class SceneBoundary extends Component<{children: ReactNode; onError:()=>void}> {
  state = { failed:false };
  static getDerivedStateFromError() {return {failed:true};}
  componentDidCatch() { this.props.onError(); }
  render() {return this.state.failed ? null : this.props.children;}
}

type Phase = "checking" | "loading" | "ready" | "unsupported" | "lost" | "failed";
const issues = {
  unsupported: ["WebGL 2 is unavailable", "Enable hardware acceleration in a current version of Chrome or Firefox, then restart the browser."],
  lost: ["Graphics connection lost", "Close other 3D applications and try loading the hallway again."],
  failed: ["The hallway couldn’t load", "Check your connection and reload the scene."],
};

export function GameLoader({probe=false}:{probe?:boolean}) {
  const [session] = useState(createSession);
  const mode = useStore(session.view,s=>s.mode);
  const options=useStore(session.options.store);
  const [phase,setPhase] = useState<Phase>("checking");
  const [drop,setDrop] = useState(0);
  const [height,setHeight] = useState<number|null>(null);
  const onReady = useCallback(() => setPhase(p => p==="loading" ? "ready" : p),[]);
  const onLost = useCallback(() => setPhase("lost"),[]);
  const onError = useCallback(() => setPhase("failed"),[]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        if (!probe) {
          session.options.load();
          session.view.setState({read:session.story.load()});
        }
        const gl = document.createElement("canvas").getContext("webgl2");
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
        setPhase(gl ? "loading" : "unsupported");
      } catch { setPhase("unsupported"); }
    });
    return () => cancelAnimationFrame(frame);
  },[probe,session]);
  useEffect(()=>{
    if(!probe && phase==="ready") return bindPresence(session);
  },[session,probe,phase]);
  useEffect(()=>{
    if(!probe && phase==="ready") return session.pilot.bind();
  },[session,probe,phase]);
  useEffect(() => {
    if(phase!=="loading") return;
    const timer = setTimeout(onError,30000);
    return () => clearTimeout(timer);
  },[phase,onError]);
  const live = phase==="loading" || phase==="ready";
  const issue = phase==="unsupported" || phase==="lost" || phase==="failed" ? issues[phase] : null;
  return <main className="stage" aria-label="After You" data-phase={phase} data-mode={probe?"probe":mode}
    data-quality={options.quality} data-reduced={options.reduced} data-contrast={options.contrast} data-large={options.large}>
    {live && <SceneBoundary onError={onError}>
      <GameCanvas quality={options.quality} onReady={onReady} onLost={onLost} drop={drop} onRest={setHeight}
        game={probe?undefined:session} paused={mode==="pause" || mode==="inspect"}/>
    </SceneBoundary>}
    {phase!=="ready" ? <div className="notice" role="status">
      <span className="label">After You</span>
      {!issue && <div className="loading-rail" aria-hidden="true"><i/><i/><i/><i/></div>}
      <h2>{issue?.[0] ?? (phase==="checking"?"Checking the lock…":"Opening the door…")}</h2>
      {!issue && <p className="load-note">Mum never used the bell.</p>}
      {issue && <><p>{issue[1]}</p><Button onClick={()=>location.reload()}>Try again</Button></>}
      <Link className={buttonVariants({variant:"ghost",className:"mt-5"})} href="/after-you">Return to title</Link>
    </div> : !probe ? <GameOverlay game={session}/> : <div className="hud">
      <div className="top">
        <Link className={buttonVariants({variant:"ghost"})} href="/after-you"><ArrowLeft size={16}/> Title screen</Link>
        <Fullscreen/>
      </div>
      <div className="bottom">
        <div><p className="scene-title">The Hallway</p>Phase 01 <i/> Environment study</div>
        <span className="sr-only" role="status" data-drop={drop} data-height={height ?? ""}>
          {height===null ? "Block falling" : "Block settled"}
        </span>
        <Button disabled={height===null} onClick={()=>{setHeight(null);setDrop(n=>n+1);}}>
          <RotateCcw size={16}/> Drop again
        </Button>
      </div>
    </div>}
  </main>;
}
