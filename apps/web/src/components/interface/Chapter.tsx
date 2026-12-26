import { useEffect } from "react";
import {Consent} from "./Pilot";
import { useStore } from "zustand";
import Link from "next/link";
import { ArrowLeft, ArrowRight, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Fullscreen } from "@/components/Fullscreen";
import type { Session } from "@/store/gameView";

export function SaveWarning({game}:{game:Session}) {
  const status=useStore(game.story.store,s=>s.status);
  if(status==="ok") return null;
  return <p role="alert" className="save-warning">{status==="unavailable"?"Saving unavailable. You can still play.":
    status==="changed"?"Save changed in another tab. Saving paused.":"Unrecognized save preserved. Saving paused."}</p>;
}

export function Pattern({game}:{game:Session}) {
  const {pattern,pulse,playback,lastTap}=useStore(game.story.store);
  const materials=pattern.taps.slice();
  if(playback==="inside" && lastTap) materials[0]=lastTap;
  if(playback==="outside") materials.push("brass");
  return <div className="beats" aria-label="Your knock">
    {Array.from({length:Math.max(4,materials.length)},(_,i)=><span key={i} className={pulse===i?"struck":""} data-surface={materials[i] ?? "empty"}>
      <i/>{materials[i]??"—"}
    </span>)}
  </div>;
}

export function Landing({game}:{game:Session}) {
  const {story}=game;
  const muted=useStore(game.options.store,s=>s.muted);
  const {pattern,replay,paced}=useStore(story.store);
  const complete=pattern.taps.length===4;
  useEffect(()=>{
    const press=(event:KeyboardEvent)=>{
      if(event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if(event.code==="Digit1") story.knock("wood");
      if(event.code==="Digit2") story.knock("brass");
      if(event.code==="KeyB") story.play();
      if(event.code==="Backspace") story.clearKnock();
      if(event.code==="Enter" && !(event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement)) story.enter();
    };
    window.addEventListener("keydown",press);
    return ()=>window.removeEventListener("keydown",press);
  },[story]);
  return <section className="landing">
    <div className="top">
      <Link href="/after-you" className={buttonVariants({variant:"ghost"})}><ArrowLeft size={16}/> Title screen</Link>
      <div className="flex gap-2">
        <Button variant="ghost" aria-label={muted?"Enable sound":"Mute sound"} onClick={()=>game.options.change({muted:!muted})}>
          {muted?<VolumeX size={16}/>:<Volume2 size={16}/>} {muted?"Sound off":"Sound on"}
        </Button>
        <Fullscreen/>
      </div>
    </div>
    <div className="door-story">
      <p className="label">Chapter I &nbsp; / &nbsp; The landing</p>
      <h2>Our knock</h2>
      <p className="door-note">“The bell’s gone again. Do our knock.<br/>I’ll know it’s you.”</p>
      <p className="byline">— Mum</p>
      <p className="directions" role="status">{complete?"The latch lifts. Someone remembers.":"Tap four times, in any order. Take your time."}</p>
      <Pattern game={game}/>
      <div className="choices">
        {complete ? <Button disabled={replay} onClick={()=>story.enter()}>Enter the hallway <ArrowRight size={17}/></Button> :
          <>
            <Button disabled={replay} onClick={()=>story.knock("wood")}><kbd>1</kbd>Wood</Button>
            <Button disabled={replay} onClick={()=>story.knock("brass")}><kbd>2</kbd>Brass</Button>
          </>}
      </div>
      <div className="knock-tools">
        <Button variant="ghost" disabled={replay || !pattern.taps.length} onClick={()=>story.play()}>Replay</Button>
        <Button variant="ghost" disabled={!pattern.taps.length} onClick={()=>story.clearKnock()}><RotateCcw size={13}/>Clear</Button>
        <label><input type="checkbox" checked={paced} onChange={e=>story.store.setState({paced:e.currentTarget.checked})}/> Even spacing</label>
      </div>
      <Consent game={game}/>
    </div>
    <SaveWarning game={game}/>
  </section>;
}

export function RunnerHud({game}:{game:Session}) {
  const {story}=game;
  const {trail,hintTier,stage,arrived,restored,replay}=useStore(story.store);
  let line="Leave a dry path for the other pair of feet.";
  if(trail.wet.length) line="A second footprint appears beside yours.";
  if(trail.blocked) line=trail.wet.length===1?"Something was already standing on the left.":"The dry trail breaks. It can’t cross here.";
  if(hintTier===1) line="Look beside your shoes. Where can the other feet change sides?";
  if(hintTier===2) line="Start on the right. Only change sides at the brass strip.";
  if(stage==="seated") line=arrived ? "You’re still standing." : "The door is open. Walk through the middle.";
  return <>
    <SaveWarning game={game}/>
    <div className="trail" data-rows={trail.wet.join("")} data-blocked={trail.blocked}>
      <span className="label">{stage==="seated"?"Dining room":"The wet runner"}</span>
      <p role="status">{line}</p>
      {stage==="runner" && <>
        <div className="stitches" aria-label="Wet steps">
          {[0,1,2,3].map(i=><span key={i} className={trail.blocked && i===trail.wet.length-1?"snag":""}>
            {trail.wet[i] ?? "·"}
          </span>)}
        </div>
        <div className="path-keys">
          {trail.blocked ? <Button variant="ghost" onClick={()=>story.rewind()}>Z Undo</Button> :
            <><Button variant="ghost" aria-label="Step left" onClick={()=>game.guide("L")}>1 Left</Button>
            <Button variant="ghost" aria-label="Step right" onClick={()=>game.guide("R")}>2 Right</Button></>}
          <Button variant="ghost" aria-label="Look down or ahead" onClick={game.glance}>V View</Button>
          <Button variant="ghost" onClick={()=>story.hint()}>H {hintTier===2?"Hide":"Hint"}</Button>
          <Button variant="ghost" onClick={()=>story.rewind(true)}>R Reset</Button>
        </div>
      </>}
      {restored && <small>Checkpoint restored</small>}
      {replay && <Pattern game={game}/>}
    </div>
  </>;
}
