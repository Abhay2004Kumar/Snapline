import { createStore } from "zustand/vanilla";
import type { Target } from "../game/interactions/resolve";
import {createStory} from "../game/progression/story";
import {preferences} from "../game/settings";
import {reporting} from "../lib/api";
import type { Side } from "../game/puzzles/runner";

export type Mode = "explore" | "inspect" | "pause" | "operate";
type View = {
  mode: Mode;
  target: Target | null;
  nearby: number;
  inspecting: Target | null;
  locked: boolean;
  fallback: boolean;
  sensitivity: number;
  read: boolean;
};

// Every canvas owns its inputs and HUD. Continuous motion never enters React.
export function createSession() {
  const story=createStory();
  const options=preferences();
  const pilot=reporting(story,options);
  const view = createStore<View>(() => ({
    mode: "explore", target: null, nearby: 0, inspecting: null,
    locked: false, fallback: false, sensitivity: 1, read: false,
  }));
  const input = {
    keys: new Set<string>(), yaw: 0, pitch: -.34,
    focus: false, use: false, relock: false,
  };
  function clear() {
    input.keys.clear();
    input.focus = input.use = false;
  }
  function suspend(mode:"pause"|"inspect"|"operate", item:Target|null=null,reason:"menu"|"blur"|"hidden"|"lockLost"="menu") {
    const previous = view.getState();
    if (previous.mode === "pause" || (mode === "inspect" && !item)) return;
    if(mode==="pause") pilot.pause(reason);
    if (previous.mode === "explore") input.relock = previous.locked;
    clear();
    if(item==="letter") story.markRead();
    view.setState({
      mode, inspecting: item, target: null, nearby: 0, locked: false,
      read: previous.read || item === "letter",
    });
  }
  function resume() {
    clear();
    view.setState({ mode: story.store.getState().epilogue?"operate":"explore", inspecting: null });
  }
  function restart() {
    pilot.restart();
    clear();
    story.restart();
    input.yaw=0; input.pitch=-.34; input.relock=false;
    view.setState({mode:"explore",read:false,inspecting:null,target:null,nearby:0});
  }
  function guide(side:Side) {
    const {stage,trail}=story.store.getState();
    if(stage!=="runner" || trail.blocked) return;
    story.guide(side);
    // Frame both impressions during guided play, then face the open doorway.
    input.yaw=0;
    input.pitch=story.store.getState().stage==="seated"?-.24:-1.39;
  }
  function glance() {
    input.pitch=input.pitch< -1 ? -.34 : -1.39;
  }
  function face(yaw:number,pitch:number) {
    input.yaw=yaw;
    input.pitch=pitch;
  }
  story.store.subscribe((s,old)=>{
    if(s.epilogue && !old.epilogue) suspend("operate");
    if(s.part!==old.part || s.opened!==old.opened) {
      if(s.part==="complete") suspend("operate");
      else if(view.getState().mode==="operate") resume();
    }
  });
  return { view, input, clear, suspend, resume, story, restart, guide, glance, face, options, pilot };
}
export type Session = ReturnType<typeof createSession>;
