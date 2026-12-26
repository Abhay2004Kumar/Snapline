import {createStore} from "zustand/vanilla";

export type Quality="low"|"balanced"|"high";
export type Options={
  quality:Quality; reduced:boolean; contrast:boolean; large:boolean;
  muted:boolean; cues:number; presence:number;
};
export const defaults:Options={quality:"balanced",reduced:false,contrast:false,large:false,muted:false,cues:.55,presence:.24};
export const OPTIONS_KEY="tim.after-you.options";
export function readOptions(raw:string|null,reduced:boolean):Options {
  const options={...defaults,reduced};
  try {
    const values=JSON.parse(raw??"{}");
    if(["low","balanced","high"].includes(values.quality)) options.quality=values.quality;
    for(const key of ["reduced","contrast","large","muted"] as const)
      if(typeof values[key]==="boolean") options[key]=values[key];
    for(const key of ["cues","presence"] as const)
      if(Number.isFinite(values[key]) && values[key]>=0 && values[key]<=1) options[key]=values[key];
  } catch { /* An invalid preference never blocks a chapter. */ }
  return options;
}
export function resolution(quality:Quality,width:number,height:number) {
  const pixels={low:960*540,balanced:1280*720,high:1920*1080}[quality];
  return Math.min(1,Math.sqrt(pixels/Math.max(1,width*height)));
}
export function preferences(){
  const store=createStore<Options>(()=>({...defaults}));
  function load() {
    let raw=null;
    try {raw=window.localStorage.getItem(OPTIONS_KEY);} catch {}
    store.setState(readOptions(raw,window.matchMedia("(prefers-reduced-motion: reduce)").matches));
  }
  function change(delta:Partial<Options>) {
    store.setState(delta);
    try {window.localStorage.setItem(OPTIONS_KEY,JSON.stringify(store.getState()));} catch {}
  }
  return {store,load,change};
}
