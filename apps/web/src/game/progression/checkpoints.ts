import { isSignature, type Signature } from "../guest/signature";
import {expose,exposures,printable,type Proof} from "../puzzles/portrait";
import {mismatch,type Turn} from "../puzzles/duet";
import { validRoute,opposite, type Side } from "../puzzles/runner";

export const KEY = "tim.after-you.save";
export type Part="table"|"archive"|"camera"|"farewell"|"complete";
type Progress={part:Part;turns:Turn[];proof:Proof|null;activeTicks:number;splits?:number[]};
export type Checkpoint = ({version:1;progress?:never}|{version:2;progress:Progress}) & {
  chapter:"flat"; run:string; signature:Signature;
  route:Side[]|null; read:boolean; failures:number; hints:number;
};

type StoragePort = Pick<Storage,"getItem"|"setItem"|"removeItem">;
function consistent(data:Checkpoint) {
  if(data.version===1) return !("progress" in data);
  const p=data.progress;
  if(!p || !Array.isArray(p.turns) || !Number.isSafeInteger(p.activeTicks) || p.activeTicks<0) return false;
  if(p.splits!==undefined){
    const count=({table:data.route?2:1,archive:3,camera:4,farewell:5,complete:6})[p.part];
    const ticks=p.splits;
    if(!Array.isArray(ticks) || ticks.length!==count ||
      ticks.some((t,i)=>!Number.isSafeInteger(t) || t<(ticks[i-1]??0) || t>p.activeTicks)) return false;
  }
  if(p.part==="table") return !p.turns.length && p.proof===null;
  if(!data.route) return false;
  const side=opposite(data.route[3]);
  if(mismatch(data.signature,side,p.turns)) return false;
  if(p.part==="archive" || p.part==="camera") return p.proof===null;
  if(p.part!=="farewell" && p.part!=="complete") return false;
  const f=p.proof;
  if(!f || !exposures.includes(f.beat) || (f.pose!==1 && f.pose!==2)) return false;
  const expected=expose(side,p.turns,f.beat,f.pose);
  return printable(expected) && expected.result===f.result && expected.guest===f.guest;
}
export function decode(raw:string):Checkpoint|null {
  try {
    if(raw.length>4096) return null;
    const data=JSON.parse(raw);
    if ((data?.version!==1 && data?.version!==2) || data.chapter!=="flat" || typeof data.run!=="string" ||
      !data.run || data.run.length>64 || !isSignature(data.signature) ||
      (data.route!==null && !validRoute(data.route)) || typeof data.read!=="boolean" ||
      ![data.failures,data.hints].every(n=>Number.isSafeInteger(n) && n>=0)) return null;
    return consistent(data)?data:null;
  } catch { return null; }
}

export type SaveStatus = "ok" | "unavailable" | "protected" | "changed";
export function checkpointSlot(storage:()=>StoragePort = ()=>window.localStorage) {
  let seen:string|null = null;
  let status:SaveStatus="ok";
  function load():{data:Checkpoint|null;status:SaveStatus} {
    try {
      seen = storage().getItem(KEY);
      const data=seen===null ? null : decode(seen);
      status=seen!==null && !data ? "protected" : "ok";
      return {data,status};
    } catch { status="unavailable";return {data:null,status}; }
  }
  function write(data:Checkpoint|null,replace=false):SaveStatus {
    if (!replace && status!=="ok") return status;
    try {
      const local=storage();
      if (!replace && local.getItem(KEY)!==seen) return status="changed";
      if (data) {
        const next=JSON.stringify(data);
        local.setItem(KEY,next);
        seen=next;
      } else {
        local.removeItem(KEY);
        seen=null;
      }
      return status="ok";
    } catch { return status="unavailable"; }
  }
  return {load,write};
}
