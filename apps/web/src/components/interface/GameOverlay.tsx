import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useStore } from "zustand";
import { ArrowLeft, BookOpen, FlipHorizontal2, Pause, Play } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Fullscreen } from "@/components/Fullscreen";
import { targets, type Target } from "@/game/interactions/resolve";
import { resumeGame } from "@/game/player/input";
import type { Session } from "@/store/gameView";
import { Landing, RunnerHud, SaveWarning, Pattern } from "./Chapter";
import { Objective, StationPanel } from "./Stations";
import { Preferences, Book } from "./Preferences";

function Inspection({item}:{item:Target}) {
  const [back,setBack] = useState(false);
  if (item === "letter") return <>
    <h2 id="panel-name" className="label">Mum’s letter</h2>
    <article className="letter" aria-live="polite">
      {back ? <>
        <p className="postscript">One more thing.</p>
        <p>If the bell goes while you’re here, don’t answer it.</p>
        <p>I took the batteries out in April.</p>
      </> : <>
        <p>Darling,</p>
        <p>I left the photographs where you used to hide on rainy days.</p>
        <p>Look at the one of the old house. Do you remember who took it?</p>
        <p className="signature">Love, Mum</p>
      </>}
    </article>
    <Button variant="ghost" onClick={()=>setBack(v=>!v)}><FlipHorizontal2 size={16}/>Turn over</Button>
  </>;
  return item === "painting" ? <>
    <p className="label">The hallway</p>
    <h2 id="panel-name">The old house</h2>
    <div className="landscape" role="img" aria-label="A faded image of a country house in the mist"/>
    <p className="observation">I always thought this was a painting. Up close, I can see the grain of a photograph.</p>
  </> : <>
    <p className="label">The hallway</p>
    <h2 id="panel-name">The front door</h2>
    <p className="observation">The handle turns halfway. Someone’s put the chain across on the other side.</p>
  </>;
}

function Panel({game}:{game:Session}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab,setTab]=useState("Controls");
  const {inspecting, sensitivity, read} = useStore(game.view);
  useEffect(()=>{
    const panel = dialog.current!;
    panel.showModal();
    return ()=>panel.close();
  },[]);
  const resume = () => resumeGame(game);
  return <dialog ref={dialog} className="panel" aria-labelledby="panel-name"
    onCancel={e=>{e.preventDefault();resume();}}
    onKeyDown={e=>{
      if(e.repeat) return;
      if (e.code==="Escape" || (inspecting && (e.code==="KeyE" || e.code==="KeyI")) ||
          (!inspecting && e.code==="KeyP")) {
        e.preventDefault();
        e.stopPropagation();
        resume();
      }
    }}>
    {inspecting ? <>
      <Inspection item={inspecting}/>
      <Button variant="ghost" onClick={resume}><ArrowLeft size={15}/>Back to hallway</Button>
    </> : <>
      <p className="label">After You</p>
      <h2 id="panel-name">Paused</h2>
      <div className="pause-tabs">
        {["Controls","Settings","Contact book"].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}
      </div>
      {tab==="Settings"?<Preferences game={game}/>:tab==="Contact book"?<Book game={game}/>:<>
      <div className="bindings">
        <span>Walk</span><kbd>W A S D</kbd>
        <span>Look around</span><kbd>Mouse / Drag / Arrows</kbd>
        <span>Focus nearby object</span><kbd>F</kbd>
        <span>Inspect or put down</span><kbd>E</kbd>
        <span>Step left / right</span><kbd>1 / 2</kbd>
        <span>Look down or ahead</span><kbd>V</kbd>
        <span>Undo / reset runner</span><kbd>Z / R</kbd>
        <span>Hint / replay knock</span><kbd>H / B</kbd>
        <span>Guide to next station</span><kbd>G</kbd>
        {read && <><span>Reread letter</span><kbd>I</kbd></>}
        <span>Pause or resume</span><kbd>Esc / P</kbd>
      </div>
      <label className="sensitivity">Look sensitivity
        <input type="range" min=".4" max="2" step=".1" value={sensitivity}
          onChange={e=>game.view.setState({sensitivity:e.currentTarget.valueAsNumber})}/>
        <span>{sensitivity.toFixed(1)}×</span>
      </label>
      </>}
      <Button onClick={resume}><Play size={15} /> Resume</Button>
      <div className="pause-links">
      <Button variant="ghost" onClick={()=>{
        if(window.confirm("Erase the saved chapter in this browser and start again at the landing?")) game.restart();
      }}>Restart chapter</Button>
      <Link className={buttonVariants({variant:"ghost"})} href="/after-you">Title screen</Link>
      </div>
    </>}
  </dialog>;
}

export function GameOverlay({game}:{game:Session}) {
  const {mode,target,nearby,locked,fallback,read} = useStore(game.view);
  const stage=useStore(game.story.store,s=>s.stage);
  const settled=useStore(game.story.store,s=>s.settled);
  const part=useStore(game.story.store,s=>s.part);
  const ending=useStore(game.story.store,s=>s.epilogue);
  const outside=useStore(game.story.store,s=>s.playback==="outside");
  if (stage==="door") return <Landing game={game}/>;
  if(ending && mode!=="pause") return <div className="hud last-scene">
    <div className="top">
      <Button variant="ghost" onClick={()=>game.suspend("pause")}>Pause</Button>
      <Button variant="ghost" onClick={()=>game.story.completeEnding()}>Skip to credits</Button>
    </div>
    <div className="guide">
      <p role="status">{outside?"That’s my cuff. I can feel it waving.":"The sleeve finds the rail without a hand."}</p>
      <Pattern game={game}/>
    </div>
  </div>;
  if(mode==="operate" || part==="complete") return <StationPanel key={part} game={game}/>;
  if (mode!=="explore") return <Panel key={mode} game={game}/>;
  return <div className="hud gameplay" data-target={target ?? ""} data-locked={locked}>
    <div className="top">
      <Button variant="ghost" aria-label="Pause" onClick={()=>game.suspend("pause")}>
        <Pause size={15}/> Pause
      </Button>
      <div className="flex gap-2">
        {read && <Button variant="icon" aria-label="Reread letter" title="Reread letter (I)"
          onClick={()=>game.suspend("inspect","letter")}><BookOpen/></Button>}
        <Fullscreen/>
      </div>
    </div>
    {settled?<><SaveWarning game={game}/><Objective game={game}/></>:<RunnerHud game={game}/>}
    <div aria-hidden="true" className={target?"reticle focused":"reticle"}/>
    <div className="prompt" role="status">
      {target && <span><kbd>E</kbd> {targets[target].label}</span>}
    </div>
    <div className="guide">
      {nearby > 1 ? <span><kbd>F</kbd> Cycle objects</span> :
        nearby && !target ? <span><kbd>F</kbd> Focus object</span> :
        stage==="runner" && !target && !read && <span>Find the letter on the table</span>}
      {!locked && <div className="guide-keys">
        <span><kbd>WASD</kbd> Walk</span>
        <span>{fallback ? "Drag or use arrows to look" : "Click to capture mouse · Drag to look"}</span>
        <span><kbd>Esc</kbd> Pause</span>
      </div>}
    </div>
  </div>;
}
