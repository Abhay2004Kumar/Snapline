import {expect,it} from "vitest";
import {checkpointSlot,decode} from "../../src/game/progression/checkpoints";
import {createStory,type Story} from "../../src/game/progression/story";

function run(story:Story,n=600) {
  for(let i=0;i<n;i++) story.tick();
}
function move(story:Story) {
  const {x,z}=story.takePosition()!;
  story.position(x,z);
}
it("guards each station, restores milestones and protects the first ending",()=>{
  let raw:string|null=null;
  const load=()=>{
    const game=createStory(checkpointSlot(()=>({getItem:()=>raw,setItem:(_,s)=>{raw=s},removeItem:()=>{raw=null}})));
    game.load();
    return game;
  };
  const a=load();
  for(const key of ["wood","brass","brass","wood"] as const) a.knock(key);
  a.enter();
  for(const step of ["R","R","L","L"] as const) a.guide(step);
  move(a);
  a.position(0,-5);
  run(a);
  a.takeRelease();
  a.setTurn(0,"wood");a.setTurn(1,"brass");a.setTurn(2,"brass");a.setTurn(3,"gap");
  a.duet();
  expect(a.store.getState().fault?.reason).toBe("crowded");
  a.setTurn(1,"gap");a.duet();a.duet();
  run(a,10);
  expect(a.store.getState().part).toBe("table");
  run(a);
  expect(a.events.filter(e=>e==="reached_archive")).toHaveLength(1);
  const b=load();
  expect(b.store.getState().part).toBe("archive");
  b.takeRelease();
  expect(b.store.getState().part).toBe("archive");
  move(b);b.takeRelease();
  const c=load();
  move(c);
  c.shoot();
  expect(c.store.getState().proof).toBeNull();
  c.setBeat(1);c.stand(2);move(c);c.shoot();c.insert();
  expect(c.store.getState().proof?.result).toBe("hidden");
  c.discard();c.setBeat(2);c.shoot();c.insert();
  expect(c.store.getState().proof?.result).toBe("overlap");
  c.discard();c.setBeat(4);c.shoot();c.setBeat(2);c.insert();c.insert();
  expect(c.store.getState().part).toBe("farewell");
  const corrupt=JSON.parse(raw!);
  corrupt.progress.proof.result="stay";
  expect(decode(JSON.stringify(corrupt))).toBeNull();
  corrupt.progress.turns[0]="gap";
  expect(decode(JSON.stringify(corrupt))).toBeNull();
  const d=load();
  move(d);
  d.finish("wood");
  expect(d.store.getState().opened).toBe(false);
  d.finish();
  d.position(4.4,5.22);
  run(d);
  expect(d.store.getState().part).toBe("complete");
  expect(d.store.getState().splits).toHaveLength(6);
  const invalidTime=JSON.parse(raw!);
  invalidTime.progress.splits[1]=-3;
  expect(decode(JSON.stringify(invalidTime))).toBeNull();
  const original=raw;
  const e=load();
  expect(e.store.getState().proof?.result).toBe("leave");
  e.retake();move(e);e.setBeat(2);e.stand(1);move(e);e.shoot();e.insert();
  e.position(4.4,3);e.finish("brass");run(e);
  expect(e.store.getState()).toMatchObject({part:"complete",proof:{result:"stay"}});
  expect(e.events).toEqual([]);
  expect(raw).toBe(original);
});

// A Phase 4 checkpoint at the last door, before per-stage timing existed.
function farewellSave(splits?:number[]) {
  return JSON.stringify({
    version:2, chapter:"flat", run:"old-save", read:true, failures:1, hints:2,
    signature:{taps:["wood","brass","brass","wood"], spacing:[15,36,72]},
    route:["R","R","L","L"],
    progress:{
      part:"farewell", turns:["wood","gap","brass","gap"], activeTicks:900, splits,
      proof:{beat:2,pose:1,guest:2,result:"stay"}
    }
  });
}

it("allows legacy saves but rejects partial, out-of-order, fractional and future times",()=>{
  expect(decode(farewellSave())).not.toBeNull();
  expect(decode(farewellSave([30,200,400,400,900]))).not.toBeNull();
  for(const times of [[30,200],[30,200,199,400,900],[30.5,200,300,400,900],[30,200,300,400,901]]) {
    expect(decode(farewellSave(times))).toBeNull();
  }
});

it("skips an ending once, clears the delayed reply and preserves missing historical times",()=>{
  let raw=farewellSave();
  const story=createStory(checkpointSlot(()=>({
    getItem:()=>raw, setItem:(_,s)=>{raw=s;}, removeItem:()=>{raw="";}
  })));
  story.load();
  move(story);
  story.completeEnding();
  expect(story.store.getState().part).toBe("farewell");
  story.finish("wood");
  run(story,30);
  expect(story.store.getState().epilogue).toBe(true);
  story.completeEnding();
  story.completeEnding();
  run(story);
  expect(story.events.filter(e=>e==="chapter_completed")).toHaveLength(1);
  expect(story.store.getState()).toMatchObject({part:"complete",replay:false,pulse:-1});
  const restored=decode(raw);
  expect(restored?.progress).toMatchObject({part:"complete",activeTicks:930});
  expect(restored?.progress?.splits).toBeUndefined();
});
