export type Side = "L" | "R";
export type Trail = { wet: Side[]; blocked: boolean };
export const initialTrail = ():Trail => ({wet:[], blocked:false});
export const opposite = (side:Side):Side => side==="L" ? "R" : "L";
export const chairFor = ({wet,blocked}: Trail) =>
  !blocked && wet.length === 4 ? opposite(wet[3]) : null;

// A wet panel leaves the other one to the guest. The brass crossing separates
// two independent pairs. Only the first pair must leave the left side dry.
export function stamp(trail: Trail, side: Side): Trail {
  const {wet,blocked} = trail;
  if (blocked || wet.length===4) return trail;
  const required = wet.length===0 ? "R" : wet.length%2===1 ? wet[wet.length-1] : null;
  return {wet:[...wet,side],blocked:required!==null && side!==required};
}
export function undo(trail:Trail): Trail {
  if (!trail.wet.length || chairFor(trail)) return trail;
  return {wet:trail.wet.slice(0,-1),blocked:false};
}
export function validRoute(route:unknown):route is Side[] {
  return Array.isArray(route) && route.length===4 && route.every(s=>s==="L"||s==="R")
    && !!chairFor(route.reduce(stamp,initialTrail()));
}

export const seamZ = (row:number) => 2.72 - row*1.62;
export const panelZ = (row:number) => 2.15 - row*1.62;
export function sideAt(x:number): Side | null {
  return Math.abs(x)<.085 || Math.abs(x)>.89 ? null : x<0 ? "L" : "R";
}

// Resolve actual capsule movement in world space. Crossing on the center
// thread does not mark a panel. The player may choose a side within that row.
export function crossing(trail:Trail, x:number, z:number, previousZ:number): Trail {
  const row = trail.wet.length;
  if (chairFor(trail)) return trail;
  if (row && z>previousZ && z>seamZ(row-1)+.12) return undo(trail);
  const side=sideAt(x);
  if (!side || z>seamZ(row) || z<=seamZ(row+1) || z>previousZ+.001) return trail;
  return stamp(trail,side);
}
