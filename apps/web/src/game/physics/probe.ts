export const HALF = 0.135;
export const FLOOR = 0.01;
export const DROP_HEIGHT = 1.82;
export const STEP = 1 / 60;

export function restingOnFloor(height:number, speed:number) {
  return Math.abs(height - (FLOOR + HALF)) < 0.008 && Math.abs(speed) < 0.025;
}
