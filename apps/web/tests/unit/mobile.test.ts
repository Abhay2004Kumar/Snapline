import {expect,it} from "vitest";
import {mobileBudget,mobileQuality,stickAxes} from "../../src/snapline/mobile";

it("separates steering, idle, braking and diagonal acceleration",()=>{
  const read=(x:number,y:number)=>stickAxes(x,y,40);
  expect(read(1,-1)).toMatchObject({drive:0,turn:0});
  expect(read(0,-30)).toMatchObject({drive:1,turn:0});
  expect(read(0,80)).toMatchObject({drive:-1,turn:0});
  expect(read(-50,0)).toMatchObject({drive:0,turn:-1});
  expect(read(20,-26).turn).toBeGreaterThan(0);
  expect(read(20,-26).turn).toBeLessThan(1);
  expect(read(20,-26).drive).toBe(1);
  const far=read(600,-540);
  expect(Math.hypot(far.x,far.y)).toBeCloseTo(1);
});

it("caps mobile drawing pixels and preserves the budget through rotation",()=>{
  const a=mobileBudget(1024,1366,3,1),b=mobileBudget(1366,1024,3,1);
  expect(a).toEqual(b);
  expect(1024*1366*a.ratio**2).toBeCloseTo(820000);
  expect(mobileBudget(390,844,3,1).ratio).toBe(1.5);
  expect(mobileBudget(390,844,3,.7).reflection).toBeLessThan(a.reflection);
});

it("only reduces resolution on sustained slow frames and recovers gradually",()=>{
  const sample=mobileQuality();
  expect(sample(.1)).toBe(1);
  for(let i=0;i<140;i++)sample(.05);
  expect(sample(.05)).toBeCloseTo(.7);
  for(let i=0;i<250;i++)sample(1/60);
  expect(sample(1/60)).toBeCloseTo(.7);
  for(let i=0;i<960;i++)sample(1/60);
  expect(sample(1/60)).toBeCloseTo(1);
});
