import {useRef,useState,type FormEvent} from "react";
import {useStore} from "zustand";
import type {Submission,Station} from "@after-you/contracts";
import {feedback} from "@/lib/api";
import type {Session} from "@/store/gameView";
import {Button} from "@/components/ui/button";

type Props={game:Session};
export function Consent({game}:{game:Session}){
  const {enabled,revoking}=useStore(game.pilot.state);
  const door=useStore(game.story.store,s=>s.stage==="door");
  if(revoking) return <p className="privacy" role="status">Sharing stopped. Clearing the browser ID when online.</p>;
  if(!door && !enabled) return <p className="privacy">Play statistics are off for this run.</p>;
  return <div className="privacy">
    <label><input type="checkbox" checked={enabled} onChange={e=>game.pilot.choose(e.target.checked)}/>
      Share play statistics for this run</label>
    <div>Optional. A browser ID, progress, timing and hints help tune the puzzles. Kept for up to 30 days. Your knock stays here. Turn off in Settings.</div>
  </div>;
}
export function Feedback({game}:Props){
  const enabled=useStore(game.pilot.state,s=>s.enabled);
  const [status,setStatus]=useState<"draft"|"sending"|"sent"|"error">("draft");
  const previous=useRef<Submission|null>(null);
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(status==="sending") return;
    const data=new FormData(e.currentTarget);
    setStatus("sending");
    try{
      const linked=data.has("linked");
      const sessionId=linked?await game.pilot.sessionId():undefined;
      if(linked && !sessionId) throw Error("Unavailable");
      const favoritePuzzle=data.get("favorite") as Station|"";
      const payload:Submission={
        version:1,submissionId:previous.current?.submissionId??crypto.randomUUID(),
        enjoyment:Number(data.get("enjoyment")),difficulty:Number(data.get("difficulty")),
        performance:data.get("performance") as Submission["performance"],
        wantsAnother:data.get("another")==="yes",comments:String(data.get("comments")).trim(),
        ...(favoritePuzzle?{favoritePuzzle}:{}),...(sessionId?{sessionId}:{})
      };
      if(previous.current && JSON.stringify(previous.current)!==JSON.stringify(payload)) payload.submissionId=crypto.randomUUID();
      previous.current=payload;
      await feedback(payload);
      setStatus("sent");
    }catch{setStatus("error");}
  }
  if(status==="sent") return <p role="status" className="hand">Thank you. Your feedback was received.</p>;
  return <details className="timing feedback">
    <summary>Leave feedback</summary>
    <form onSubmit={submit}>
      <fieldset disabled={status==="sending"}>
        {(["enjoyment","difficulty"] as const).map(field=><label key={field}>
          {field==="enjoyment"?"Enjoyment":"Difficulty"}
          <select required name={field} defaultValue="">
            <option disabled value="">Choose</option>
            {[1,2,3,4,5].map(i=><option key={i}>{i}</option>)}
          </select></label>)}
        <small>1 is lowest. 5 is highest.</small>
        <label>Favorite puzzle<select name="favorite"><option value="">No preference</option>
          <option value="runner">Wet runner</option><option value="duet">Duet</option><option value="portrait">Portrait</option></select></label>
        <label>Performance<select required name="performance" defaultValue="">
          <option disabled value="">Choose</option><option value="smooth">Smooth</option>
          <option value="occasional">Occasional pauses</option><option value="frequent">Frequent pauses</option>
        </select></label>
        <label>Play another chapter?<select required name="another" defaultValue="">
          <option value="" disabled>Choose</option><option value="yes">Yes</option><option value="no">No</option>
        </select></label>
        <label>Comments<textarea name="comments" rows={3} maxLength={500} placeholder="Optional. Omit personal details."/></label>
        {enabled && <label><input type="checkbox" name="linked"/>Include my play session</label>}
        <small>Optional feedback helps plan the next chapter. Stored for 30 days.</small>
        <Button type="submit">{status==="sending"?"Sending…":"Send feedback"}</Button>
      </fieldset>
      {status==="error" && <span role="alert">No receipt yet. Your draft is here. Try again when connected.</span>}
    </form>
  </details>;
}
