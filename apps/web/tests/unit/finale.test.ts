import {describe,it,expect} from "vitest";
import {mismatch,score,type Turn} from "../../src/game/puzzles/duet";
import {expose,exposures,poseAt,markX} from "../../src/game/puzzles/portrait";
import type {Signature} from "../../src/game/guest/signature";

describe("the duet and the shutter",()=>{
  it("G03 and G04 enumerate 2592 arrangements and 256 proofs",()=>{
    const counts={hidden:0,overlap:0,stay:0,leave:0};
    for(let n=0;n<16;n++) for(const side of ["L","R"] as const){
      const pattern:Signature={taps:[0,1,2,3].map(i=>n&(1<<i)?"brass":"wood"),spacing:[30,31,32]};
      const answers=Array.from({length:81},(_,k)=>[0,1,2,3].map(i=>
        (["wood","brass","gap"] as Turn[])[Math.floor(k/3**i)%3]))
        .filter(t=>!mismatch(pattern,side,t));
      expect(answers).toEqual([score(pattern,side)]);
      const outcomes=new Set<string>();
      for(const beat of exposures) for(const pose of [1,2] as const) {
        const proof=expose(side,answers[0],beat,pose);
        counts[proof.result]++;
        outcomes.add(proof.result);
      }
      expect(outcomes.has("leave") && outcomes.has("stay")).toBe(true);
    }
    expect(counts).toEqual({hidden:32,overlap:112,leave:48,stay:64});
  });
  it("distinguishes blanks, unwanted taps, skipped taps and the wrong material",()=>{
    const p:Signature={taps:["wood","wood","wood","wood"],spacing:[20,20,20]};
    for(const [i,value,reason] of [[0,null,"incomplete"],[0,"wood","crowded"],[1,"gap","missing"],[1,"brass","material"]] as const){
      const turns:(Turn|null)[]=score(p,"L");
      turns[i]=value;
      expect(mismatch(p,"L",turns)?.reason).toBe(reason);
    }
  });
  it("requires contact with a single inner floor mark",()=>{
    expect(poseAt(4.4,2.86)).toBeNull();
    expect(poseAt(markX(2),2)).toBeNull();
    expect(poseAt(markX(1),2.86)).toBe(1);
    expect(poseAt(markX(2),2.86)).toBe(2);
  });
});
