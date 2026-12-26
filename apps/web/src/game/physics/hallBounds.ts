import { FLOOR } from "./probe";

type Triple = [number, number, number];
type Block = { name: string; center: Triple; half: Triple };

// Conservative collision proxies for the solid architecture and projecting furniture.
export const obstacles: Block[] = [
  { name: "floor", center: [0, FLOOR - .1, 0], half: [1.6, .1, 4.5] },
  { name: "west", center: [-1.54, 1.6, 0], half: [.1, 1.6, 4.5] },
  { name: "east", center: [1.54, 1.6, 0], half: [.1, 1.6, 4.5] },
  { name: "front", center: [0, 1.6, -4.01], half: [1.6, 1.6, .1] },
  { name: "rear", center: [0, 1.6, 4.44], half: [1.6, 1.6, .1] },
  { name: "console", center: [-1.29, .43, .18], half: [.32, .43, .82] },
  { name: "sconce", center: [1.26, 1.78, -2.13], half: [.22, .2, .22] },
];

export const diningBounds: Block[] = [
  ...obstacles.filter(b=>b.name!=="front"),
  {name:"dining floor", center:[0,FLOOR-.1,-7.5],half:[2.8,.1,3.02]},
  {name:"west jamb", center:[-1.72,1.6,-4.42],half:[1.08,1.6,.19]},
  {name:"east jamb", center:[1.72,1.6,-4.42],half:[1.08,1.6,.19]},
  {name:"dining west", center:[-2.7,1.6,-7.5],half:[.1,1.6,3]},
  {name:"dining east", center:[2.7,1.6,-8.43],half:[.1,1.6,2.07]},
  {name:"table approach", center:[0,.64,-6.53],half:[2.8,.64,.1]},
];

export function flatBounds(archive:boolean,camera:boolean,open:boolean):Block[] {
  const walls:Block[]=[
    ...diningBounds,
    {name:"gallery floor",center:[4.42,FLOOR-.1,.7],half:[1.63,.1,7.2]},
    {name:"archive back",center:[4.4,1.6,-6.48],half:[1.7,1.6,.1]},
    {name:"gallery left",center:[2.8,1.6,1.7],half:[.1,1.6,6.22]},
    {name:"gallery right",center:[6,1.6,.7],half:[.1,1.6,7.2]},
    {name:"drawer",center:[5.74,.6,-5.43],half:[.32,.6,.88]},
    {name:"landing end",center:[4.4,1.6,7.78],half:[1.7,1.6,.1]},
    {name:"tripod",center:[5.57,.74,1.05],half:[.18,.74,.2]},
    ...[-1,1].map((sign):Block=>({name:"curtain"+sign,center:[4.4+sign*1.21,1.6,4.38],half:[.45,1.6,.14]}))
  ];
  if(!archive) walls.push({name:"drawer gate",center:[2.74,1.6,-5.44],half:[.1,1.6,.97]});
  if(!camera) walls.push({name:"shelves",center:[4.4,1.6,-3.5],half:[1.6,1.6,.1]});
  if(!open) walls.push({name:"photograph",center:[4.4,1.6,4.38],half:[.78,1.6,.12]});
  return walls;
}
