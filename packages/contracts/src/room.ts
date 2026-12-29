import type {Control,Effect,Point,Run} from "./run";

export type Phase="lobby"|"countdown"|"match"|"finished";
export type Player={id:number;name:string};
export type Room={
  code:string;level:number;host:number;players:Player[];
  rider:number|null;phase:Phase;winner:"skater"|"drones"|null;
};
export type Cue={type:Effect;point:Point};
export type ServerMessage=
  | {type:"room";room:Room;self:number}
  | {type:"frame";run:Run;countdown:number;events:Cue[]}
  | {type:"error";message:string};
export type ClientMessage=
  | {type:"create";name:string;level:number}
  | {type:"join";name:string;code:string}
  | {type:"start"}
  | {type:"input";input:Control};

export const roomSize=7;
