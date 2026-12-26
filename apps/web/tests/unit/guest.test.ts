import { describe,expect,it } from "vitest";
import { beats,emptyKnock,isSignature,tap } from "../../src/game/guest/signature";
import { chairFor,crossing,initialTrail,stamp,undo,validRoute,type Side } from "../../src/game/puzzles/runner";
import { checkpointSlot,decode,type Checkpoint } from "../../src/game/progression/checkpoints";

const patterns=Array.from({length:16},(_,n)=>Array.from({length:4},(_,i):Side=>(n>>i)&1?"R":"L"));
const signature=patterns[7].reduce((s,x)=>tap(s,x==="L"?"wood":"brass",30),emptyKnock());
const save:Checkpoint={version:1,chapter:"flat",run:"a",signature,route:null,read:false,hints:0,failures:0};

describe("G01 · the knock",()=>{
  it("retains all 16 orders including repeated taps",()=>{
    for (const path of patterns) {
      const order=path.map(s=>s==="L"?"wood":"brass");
      const s=order.reduce((p,key)=>tap(p,key,18),emptyKnock());
      expect(s.taps).toEqual(order);
      expect(isSignature(s)).toBe(true);
      expect(tap(s,"wood",27)).toBe(s);
    }
  });
  it("clamps intervals and supports paced playback",()=>{
    const s=[0,4,30,300].reduce((p,gap)=>tap(p,"wood",gap),emptyKnock());
    expect(beats(s).map(b=>b.tick)).toEqual([0,15,45,117]);
    expect(beats(s,true).map(b=>b.tick)).toEqual([0,36,72,108]);
  });
});

describe("G02 · negative space",()=>{
  it("allows exactly two wet routes with opposite chairs",()=>{
    expect(patterns.filter(validRoute).map(r=>[r.join(""),chairFor(r.reduce(stamp,initialTrail()))]))
      .toEqual([["RRLL","R"],["RRRR","L"]]);
  });
  it("halts on a blocked step, accepts undo, and locks a finished route",()=>{
    const right=stamp(initialTrail(),"R");
    const fail=stamp(right,"L");
    expect(fail.blocked).toBe(true);
    expect(stamp(fail,"R")).toBe(fail);
    expect(undo(fail)).toEqual(right);
    const done=patterns[15].reduce(stamp,initialTrail());
    expect(undo(done)).toBe(done);
  });
  it("respects carpet edges, center, row order and reverse hysteresis",()=>{
    const start=initialTrail();
    for(const x of [0,.01,1,-1]) expect(crossing(start,x,2.5,2.75)).toBe(start);
    expect(crossing(start,.3,.6,.7)).toBe(start);
    const row=crossing(start,.3,2.5,2.72);
    expect(row.wet).toEqual(["R"]);
    expect(crossing(row,.3,2.76,2.7)).toBe(row);
    expect(crossing(row,.3,2.86,2.76)).toEqual(start);
  });
});

describe("local checkpoint",()=>{
  it("round trips milestones and rejects incompatible saves",()=>{
    expect(decode(JSON.stringify(save))).toEqual(save);
    expect(decode(JSON.stringify({...save,route:patterns[3]}))?.route).toEqual(patterns[3]);
    for(const bad of [{version:2},{progress:{part:"complete"}},{signature:{}},{route:patterns[0]},{hints:-1}])
      expect(decode(JSON.stringify({...save,...bad}))).toBeNull();
    expect(decode("x")).toBeNull();
  });
  it("protects incompatible saves and detects concurrent changes",()=>{
    let raw:string|null="future";
    const slot=checkpointSlot(()=>({getItem:()=>raw,setItem:(_,v)=>{raw=v},removeItem:()=>{raw=null}}));
    expect(slot.load().status).toBe("protected");
    expect(slot.write(save)).toBe("protected");
    expect(raw).toBe("future");
    expect(slot.write(save,true)).toBe("ok");
    raw="another run";
    expect(slot.write(save)).toBe("changed");
    expect(raw).toBe("another run");
  });
  it("continues when storage is denied",()=>{
    const slot=checkpointSlot(()=>{throw Error()});
    expect(slot.load().status).toBe("unavailable");
    expect(slot.write(save)).toBe("unavailable");
  });
});
