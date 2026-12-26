import { describe, expect, it } from "vitest";
import { createStory, type Story } from "../../src/game/progression/story";
import { checkpointSlot } from "../../src/game/progression/checkpoints";

function start(story:Story) {
  story.load();
  for(const key of ["wood","brass","brass","wood"] as const) story.knock(key);
  story.enter();
}
describe("progression through the hallway",()=>{
  it("emits exactly once, remembers both milestones, and never fires on hydration",()=>{
    let raw:string|null=null;
    const make=()=>createStory(checkpointSlot(()=>({
      getItem:()=>raw,setItem:(_,v)=>{raw=v},removeItem:()=>{raw=null},
    })));
    const first=make();
    start(first);
    first.guide("L");
    first.guide("R");
    expect(first.events).toEqual(["signature_sealed","puzzle_failed"]);
    const second=make();
    second.load();
    expect(second.store.getState().trail.wet).toEqual([]);
    second.guide("L"); second.rewind();
    for(const step of ["R","R","L","L","L"] as const) second.guide(step);
    second.position(0,-5); second.position(0,-5.2);
    for(let tick=1;tick<180;tick++) second.tick();
    expect(second.store.getState()).toMatchObject({arrived:true,settled:false,replay:false});
    second.tick();
    expect(second.store.getState()).toMatchObject({settled:true,replay:true});
    expect(second.events).toEqual(["puzzle_failed","puzzle_completed","guest_seated"]);
    const third=make();
    third.load();
    expect(third.chairSeconds()).toBe(3);
    expect(third.store.getState()).toMatchObject({settled:true,replay:false});
    expect(third.store.getState().trail.wet).toEqual(["R","R","L","L"]);
    third.position(0,-5);
    expect(third.events).toEqual([]);
    third.restart();
    expect(raw).toBeNull();
  });
  it("captures fixed-tick spacing and plays back without duplicating input",()=>{
    const game=createStory();
    game.knock("wood");
    for(let i=0;i<32;i++) game.tick();
    game.knock("brass");
    game.play();
    game.knock("brass");
    game.tick();
    expect(game.store.getState().pulse).toBe(0);
    for(let i=0;i<16;i++) game.tick();
    expect(game.store.getState()).toMatchObject({pulse:-1,replay:true});
    game.play();
    for(let i=0;i<16;i++) game.tick();
    expect(game.store.getState().pulse).toBe(1);
    expect(game.store.getState().pattern.taps).toEqual(["wood","brass"]);
    for(let i=0;i<12;i++) game.tick();
    expect(game.store.getState().replay).toBe(false);
  });
});
