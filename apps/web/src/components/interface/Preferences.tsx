import {useStore} from "zustand";
import type {Session} from "@/store/gameView";
import type {Quality} from "@/game/settings";
import {chairFor} from "@/game/puzzles/runner";
import {Print} from "./Print";
import {Consent} from "./Pilot";

export function Preferences({game}:{game:Session}){
  const {store,change}=game.options;
  const values=useStore(store);
  return <div className="preferences">
    <label>Picture quality
      <select value={values.quality} onChange={e=>change({quality:e.target.value as Quality})}>
        <option value="low">Low · 540p</option>
        <option value="balanced">Balanced · 720p</option>
        <option value="high">High · 1080p</option>
      </select>
    </label>
    {(["reduced","contrast","large","muted"] as const).map(k=>
      <label key={k}>{{reduced:"Reduce motion",contrast:"High contrast",large:"Larger text",muted:"Mute all sound"}[k]}
        <input type="checkbox" checked={values[k]} onChange={e=>change({[k]:e.target.checked})}/>
      </label>)}
    {(["cues","presence"] as const).map(k=>
      <label key={k}>{k==="cues"?"Interaction volume":"Guest breathing"}
        <input type="range" min="0" max="100" disabled={values.muted} value={Math.round(values[k]*100)}
          onChange={e=>change({[k]:e.target.valueAsNumber/100})}/>
        <output>{Math.round(values[k]*100)}%</output>
      </label>)}
    <p>Listen for the side the guest moves to. Every clue is visible with sound off.</p>
    <Consent game={game}/>
  </div>;
}

export function Book({game}:{game:Session}){
  const {trail,pattern,turns,part,settled}=useStore(game.story.store);
  const chair=chairFor(trail);
  return <article className="notebook">
    <p className="label">My knock</p><p>{pattern.taps.join("  ·  ")}</p>
    <p>{settled?`The ${chair==="L"?"left":"right"} chair moved while I stood still.`:
      "My shoes are wet. Whoever walked beside me left the carpet dry."}</p>
    {part!=="table" && <><p className="label">At the table</p><p>{turns.join("  ·  ")}</p></>}
    {part!=="table" && part!=="archive" && <>
      <Print guest={2} pose={1} date="October 1993" developed/>
      <p>“Stand on the street side if you want to go.”</p>
      <p className="label">Cable release collected</p>
    </>}
  </article>;
}
