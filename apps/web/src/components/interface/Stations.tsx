import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {useStore} from "zustand";
import {Button} from "@/components/ui/button";
import {ArrowLeft,Camera,RotateCcw} from "lucide-react";
import type {Session} from "@/store/gameView";
import {resumeGame} from "@/game/player/input";
import {raised,type Turn} from "@/game/puzzles/duet";
import {chairFor} from "@/game/puzzles/runner";
import {exposures,guestAt,marks,printable,type Pose} from "@/game/puzzles/portrait";
import {stations} from "@/game/progression/stations";
import {Pattern,SaveWarning} from "./Chapter";
import {Print} from "./Print";
import {Consent,Feedback} from "./Pilot";

type Props={game:Session};
const clues={
  table:["Which rings lift before you touch them?","Give the raised rings to the guest. Copy the rubbing on the others."],
  archive:["Look at the red thread on each cuff.","Turn the last print over, then take the cable release."],
  camera:["The guest moves only on the beats you gave away.","Wind until the guest reaches the opposite inner mark. Take the proof with one coat on each side."],
  farewell:["The print has already decided who goes.","If you’re outside, walk forward. Inside, answer once."],
  complete:[],
};
export function Objective({game}:Props){
  const {story}=game;
  const s=useStore(story.store);
  const {part,near,opened,proof}=s;
  const prompts={
    table:"Someone has lifted two rings under the linen.",
    archive:near?"There are photographs under the cable.":"The drawer to the right of the table has opened.",
    camera:near?"Two marks on the floor. One cable release.":"Follow the prints down the side passage to the camera.",
    farewell:opened?"Walk forward through the door.":proof?.result==="stay"?"Your coat is on the other side.":"The handle rises out of the paper.",
    complete:""
  };
  return <div className="trail objective" data-part={part} data-rows={s.trail.wet.join("")}>
    <span className="label">{s.retaking?"Retake  /  ":""}{({table:"Table for two",archive:"Print cupboard",camera:"Portrait alcove",farewell:"The brass sill",complete:""})[part]}</span>
    <p role="status">{s.hintTier?clues[part][s.hintTier-1]:prompts[part]}</p>
    {!opened && <Button disabled={s.replay && part!=="table"} onClick={()=>near?game.suspend("operate"):story.travel()}>{near?"E  "+stations[part].label:"G  Guide me there"}</Button>}
    {s.replay && <Pattern game={game}/>}
    {!s.replay && <div className="path-keys">
      <Button variant="ghost" onClick={()=>story.hint()}>H Hint</Button>
      <Button variant="ghost" onClick={()=>story.play()}>B Replay knock</Button>
      {s.restored && <small>Checkpoint restored</small>}
    </div>}
    {part==="table" && <small>The {chairFor(s.trail)==="L"?"left":"right"} chair is occupied.</small>}
  </div>;
}

function Duet({game}:Props) {
  const {story}=game;
  const {trail,pattern,turns,fault,replay,pulse,playback}=useStore(story.store);
  const side=chairFor(trail)!;
  const faults:Record<string,string>={crowded:"Something pushes back through your fingers.",missing:"Nobody answers. This was your turn.",material:"Your mark doesn’t match the rubbing."};
  const materials:Turn[]=["wood","brass","gap"];
  return <>
    <p className="label">II &nbsp; / &nbsp; The {side==="L"?"left":"right"} chair</p>
    <h2>The part you don’t play</h2>
    <p className="hand">“If you do both parts, darling, there’s no room for me.”</p>
    <div className="linen">
      {pattern.taps.map((material,i)=>{
        const lifted=raised(side,i);
        return <div className={"place"+(pulse===i?" lit":"")+(fault?.index===i?" wrong":"")} key={i}>
          <span className="label">0{i+1} / {material}</span>
          <div className={"ring"+(lifted?" lifted":"")}>{replay && pulse===i?material:turns[i]??"·"}</div>
          <small>{lifted?"Raised":"Still"}</small>
          {materials.map(t=><button key={t} disabled={replay} aria-pressed={turns[i]===t}
            aria-label={`Beat ${i+1} ${t}`} onClick={()=>story.setTurn(i,t)}>{t==="gap"?"Leave a gap":t}</button>)}
        </div>;
      })}
    </div>
    <p className="response" role="status">{replay?(playback==="echo"?"Both your hands are still. It plays all four.":playback==="together"?"Two hands. One knock.":"The foil remembers your knock."):
      fault?`Beat ${fault.index+1} · ${faults[fault.reason]}`:"The foil shows your knock. Choose who plays each beat."}</p>
    <div className="actions">
      <Button variant="ghost" disabled={replay} onClick={()=>story.play()}>Replay rubbing</Button>
      <Button disabled={replay || turns.includes(null)} onClick={()=>story.duet()}>Play together</Button>
    </div>
  </>;
}

function Album({game}:Props){
  const [index,select]=useState(0);
  const [back,flip]=useState(false);
  const years=["October 1993","October 2008","Tonight"];
  return <>
    <p className="label">III &nbsp; / &nbsp; The print drawer</p>
    <h2>Thirty years of goodbyes</h2>
    <div className="spread">
      {back?<article className="reverse">{["I mended your cuff today. Red was all I had.","You were away at school. Who waved back?","Stand on the street side if you want to go."][index]}<i>— Mum</i></article>:
        <Print guest={2} pose={1} date={years[index]} developed/>}
      <div>
        <div className="film">{years.map((year,i)=><button key={year} aria-pressed={index===i} onClick={()=>{select(i);flip(false);}}>{year}</button>)}</div>
        <p className="hand">The same red repair. Even in the print dated before I was born.</p>
        <p>Inside the drawer, a cable release. The cord runs through a crack behind the shelves.</p>
        <Button variant="ghost" onClick={()=>flip(v=>!v)}>{back?"See the front":"Turn print over"}</Button>
        <Button onClick={()=>game.story.takeRelease()}>Take the cable release</Button>
      </div>
    </div>
  </>;
}

const verdicts={
  hidden:"Half the print is blank. The guest is still behind a curtain.",
  overlap:"Two wrists in one sleeve. One side of the sill is empty.",
  leave:"You stand on Street. You leave. The guest stays to wave goodbye.",
  stay:"You stand on Home. The guest leaves in your coat. You stay.",
};
function Portrait({game}:Props){
  const {story}=game;
  const {trail,turns,beat,pose,proof,replay}=useStore(story.store);
  const guest=proof?.guest??guestAt(chairFor(trail)!,turns as Turn[],beat);
  const shown=proof?.pose??pose;
  return <>
    <p className="label">IV &nbsp; / &nbsp; Cable release</p>
    <h2>{proof?"The proof":"Who waves goodbye?"}</h2>
    <div className="spread">
      <div>
        <Print guest={guest} pose={shown} developed={!!proof} date={proof?"I’m still wearing that coat.":"Home stays   /   Street leaves"}/>
        <p className="positions" aria-live="polite">Guest · {marks[guest]} &nbsp; / &nbsp; You · {shown?marks[shown]:"Off the marks"}</p>
      </div>
      {proof?<div>
        <p className="hand" role="status">{verdicts[proof.result]}</p>
        <p>{printable(proof)?"Inserting this photograph fixes your places for the rest of this ending.":"Discard the proof to try a different beat or floor mark."}</p>
        <Button variant="ghost" onClick={()=>story.discard()}><RotateCcw size={15}/>Discard proof</Button>
        {printable(proof) && <Button onClick={()=>story.insert()}>Insert proof into the door</Button>}
      </div>:<div>
        <p>Wind the shutter to a beat. The guest steps across the sill each time you left a gap.</p>
        <div className="film">{exposures.map(b=><button key={b} aria-label={"Beat "+b} aria-pressed={beat===b}
          onClick={()=>story.setBeat(b)}>{b}<br/>{turns[b-1]}</button>)}</div>
        <p className="hand">“Stand on the street side if you want to go.”</p>
        <div className="film">{([1,2] as Pose[]).map(m=><button key={m} aria-pressed={pose===m} onClick={()=>story.stand(m)}>Stand on {marks[m]}</button>)}</div>
        <Button disabled={!pose || replay} onClick={()=>story.shoot()}><Camera size={17}/>Take proof</Button>
      </div>}
    </div>
  </>;
}

function Farewell({game}:Props){
  const {proof,replay}=useStore(game.story.store);
  return proof?.result==="leave"?<>
    <p className="label">V &nbsp; / &nbsp; Street</p><h2>After you.</h2>
    <p className="hand">The handle is warm. Through the glass, your own cuff lifts to wave.</p>
    <Button disabled={replay} onClick={()=>game.story.finish()}>Open the door</Button>
  </>:<>
    <p className="label">V &nbsp; / &nbsp; Home</p><h2>Someone goes down.</h2>
    <p className="hand">An empty sleeve feels for the rail. The handle flattens into the paper.</p>
    <p className="response">Tap once from inside.</p>
    <Pattern game={game}/>
    <div className="actions">
      <Button disabled={replay} onClick={()=>game.story.finish("wood")}>Tap wood</Button>
      <Button disabled={replay} onClick={()=>game.story.finish("brass")}>Tap brass</Button>
    </div>
  </>;
}

function Credits({game}:Props){
  const {proof,retaking,duration,splits,failures,hints}=useStore(game.story.store);
  const leave=proof?.result==="leave";
  return <>
    <p className="label">After You &nbsp; / &nbsp; {retaking?"Retake":"Chapter I"} &nbsp; / &nbsp; {leave?"Street":"Home"}</p>
    <h2>{leave?"One knock too many":"I’ll know it’s you."}</h2>
    <div className="spread">
      <Print guest={proof!.guest} pose={proof!.pose} date={leave?"On the landing":"Inside the flat"} developed/>
      <div>
        <p className="hand">{leave?"Four knocks from inside. The fifth comes from the brass rail under your hand.":"The rest of your knock comes from the landing. The words on the outside of the glass are in your handwriting."}</p>
        <p>{retaking?"Your original ending is preserved.":`Chapter complete · ${Math.floor(duration/3600)} min ${Math.floor(duration/60)%60} sec of active play`}</p>
        {!retaking && splits?.length===6 && <details className="timing">
          <summary>Review my play time</summary>
          {["Knock","Wet runner","Dining room","Archive","Portrait","Farewell"].map((name,i)=>{
            const seconds=Math.round((splits[i]-(splits[i-1]??0))/60);
            return <div key={name}><span>{name}</span><span>{Math.floor(seconds/60)}m {seconds%60}s</span></div>;
          })}
          <div>Hints · {hints} &nbsp; Unsuccessful attempts · {failures}</div>
        </details>}
        {!retaking && <><Feedback game={game}/><Consent game={game}/></>}
        <Button onClick={()=>game.story.retake()}>Retake the last photograph</Button>
        <Button variant="ghost" onClick={()=>{if(window.confirm("Erase your original ending and begin again?")) game.restart();}}>Restart chapter</Button>
        <Link href="/after-you" className="secondary">Title screen</Link>
      </div>
    </div>
  </>;
}

export function StationPanel({game}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const {part,hintTier,replay}=useStore(game.story.store);
  const complete=part==="complete";
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  const Page={table:Duet,archive:Album,camera:Portrait,farewell:Farewell,complete:Credits}[part];
  return <dialog className="station" aria-label={stations[part].label} ref={dialog}
    onCancel={e=>{e.preventDefault();if(!complete) resumeGame(game);}}
    onKeyDown={e=>{
      if(e.repeat || e.altKey || e.ctrlKey || e.metaKey || complete) return;
      if(e.code==="KeyH") game.story.hint();
      if(e.code==="KeyP") game.suspend("pause");
    }}>
    <section>
      {!complete && <div className="station-nav">
        <Button variant="ghost" onClick={()=>resumeGame(game)}><ArrowLeft size={15}/>Back to room</Button>
        <Button variant="ghost" onClick={()=>game.story.hint()}>H {hintTier===2?"Hide":"Hint"}</Button>
      </div>}
      <Page game={game}/>
      {hintTier>0 && <p className="clue" role="status">{clues[part][hintTier-1]}</p>}
      {replay && (part==="camera" || part==="archive") && <Pattern game={game}/>}
      <SaveWarning game={game}/>
    </section>
  </dialog>;
}
