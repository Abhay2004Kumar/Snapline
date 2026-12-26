import type { Signature, Surface } from "../guest/signature";
import type { Side } from "./runner";

export type Turn = Surface | "gap";
export function raised(side:Side, index:number) {
  return index%2===(side==="L"?0:1);
}
export function score(pattern:Signature,side:Side) {
  return pattern.taps.map((material,i):Turn=>raised(side,i)?"gap":material);
}
export function mismatch(pattern:Signature,side:Side,turns:(Turn|null)[]) {
  const expected=score(pattern,side);
  if(turns.length!==4 || turns.includes(null)) return {index:-1,reason:"incomplete"};
  const index=expected.findIndex((value,i)=>value!==turns[i]);
  if(index<0) return null;
  const reason=expected[index]==="gap"?"crowded":turns[index]==="gap"?"missing":"material";
  return {index,reason};
}
