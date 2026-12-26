import {expect,it} from "vitest";
import {defaults,readOptions,resolution} from "../../src/game/settings";
import {bearing} from "../../src/game/audio/presence";
import {createStory} from "../../src/game/progression/story";

it("honours reduced motion and ignores malformed or out-of-range preferences",()=>{
  expect(readOptions("bad",true)).toEqual({...defaults,reduced:true});
  expect(readOptions('{"quality":"tiny","muted":true,"cues":-1,"presence":2,"large":"yes"}',false))
    .toEqual({...defaults,muted:true});
  expect(readOptions('{"quality":"low","cues":0,"reduced":false}',true))
    .toEqual({...defaults,quality:"low",cues:0});
});
it("keeps the rendering pixel budget independent of monitor size",()=>{
  expect(resolution("low",1280,720)).toBe(.75);
  expect(resolution("balanced",3840,2160)).toBeCloseTo(1/3);
  expect(resolution("high",1280,720)).toBe(1);
});
it("moves the audio cue with the dry lane and the guest in the portrait",()=>{
  const snapshot=createStory().store.getState();
  expect(bearing(snapshot)).toBe(0);
  expect(bearing({...snapshot,trail:{wet:["R"],blocked:false}})).toBeLessThan(0);
  const right={...snapshot,trail:{wet:["R","R","L","L"] as ("L"|"R")[],blocked:false}};
  expect(bearing(right)).toBeGreaterThan(0);
  const frame={...right,part:"camera" as const,turns:["wood","gap","wood","gap"] as typeof snapshot.turns};
  expect(bearing({...frame,beat:1})).toBeGreaterThan(bearing({...frame,beat:2}));
  expect(bearing({...frame,beat:4})).toBeLessThan(0);
});
