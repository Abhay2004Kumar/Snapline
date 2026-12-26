import type { Side } from "./runner";
import type { Turn } from "./duet";
export type Pose = 1 | 2;
export type Exposure = 1 | 2 | 3 | 4;
export const exposures:Exposure[]=[1,2,3,4];
export type Ending = "leave" | "stay";
export type Proof = {beat:Exposure;pose:Pose;guest:number;result:Ending|"hidden"|"overlap"};
export const marks=["Left curtain","Home","Street","Right curtain"];
export function guestAt(side:Side,turns:Turn[],beat:Exposure) {
  const steps=turns.slice(0,beat).filter(t=>t==="gap").length;
  return side==="L"?steps:3-steps;
}
export function expose(side:Side,turns:Turn[],beat:Exposure,pose:Pose):Proof {
  const guest=guestAt(side,turns,beat);
  const result=guest===0||guest===3?"hidden":guest===pose?"overlap":pose===1?"stay":"leave";
  return {beat,pose,guest,result};
}
export function printable(proof:Proof|null) {
  return proof?.result==="leave" || proof?.result==="stay";
}
// Viewed toward positive Z, camera-left is positive world X.
export const markX=(mark:number)=>4.4+(1.5-mark)*.82;
export function poseAt(x:number,z:number):Pose|null {
  if(Math.abs(z-2.86)>.42) return null;
  if(Math.abs(x-markX(1))<.31) return 1;
  return Math.abs(x-markX(2))<.31?2:null;
}
