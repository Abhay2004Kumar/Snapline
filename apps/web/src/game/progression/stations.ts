import type { Part } from "./checkpoints";
export const stations={
  table:{x:0,z:-5.3,yaw:0,label:"Inspect the table"},
  archive:{x:4.4,z:-5.22,yaw:-Math.PI/2,label:"Open the print drawer"},
  camera:{x:4.4,z:.68,yaw:Math.PI,label:"Use the camera"},
  farewell:{x:4.4,z:3.46,yaw:Math.PI,label:"Touch the door"},
  complete:{x:4.4,z:3.46,yaw:Math.PI,label:"Read the last print"},
};
export function nearStation(part:Part,x:number,z:number) {
  switch(part) {
    case "table":return z< -4.56 && Math.abs(x)<1.8;
    case "archive":return x>3.25 && z< -4;
    case "camera":return x>2.8 && z>.42;
    case "farewell":return x>3.37 && x<5.43 && z>2.3;
    case "complete":return false;
  }
}
