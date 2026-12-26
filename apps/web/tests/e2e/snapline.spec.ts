import {expect,test} from "@playwright/test";

declare global {
  interface Window {snapLevel:()=>{rms:number;peak:number}}
}
test("Skybreak runs, cuts a drone and pauses with working volume controls",async({page},info)=>{
  const errors:string[]=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.on("console",entry=>{if(entry.type()==="error")errors.push(entry.text());});
  await page.addInitScript(()=>{
    let analyser:AnalyserNode|undefined;
    AudioNode.prototype.connect=new Proxy(AudioNode.prototype.connect,{
      apply(target,node,args){
        if(args[0] instanceof AudioDestinationNode){
          analyser=node.context.createAnalyser();
          analyser!.fftSize=8192;
          Reflect.apply(target,node,[analyser]);
        }
        return Reflect.apply(target,node,args);
      }
    });
    window.snapLevel=()=>{
      if(!analyser)return {rms:-1,peak:-1};
      const data=new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(data);
      return {rms:Math.sqrt(data.reduce((v,x)=>v+x*x,0)/data.length),peak:data.reduce((v,x)=>Math.max(v,Math.abs(x)),0)};
    };
  });
  await page.goto("/");
  const mode=(name:string)=>expect(page.locator("main")).toHaveAttribute("data-mode",name);
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  const level=()=>page.evaluate(()=>window.snapLevel());
  await mode("menu");
  await page.screenshot({path:info.outputPath("skybreak.png")});
  expect((await level()).rms).toBe(-1);
  await button("Controls").click();await mode("help");
  await button("Start run").click();await mode("play");
  await expect.poll(async()=>(await level()).rms).toBeGreaterThan(.008);
  await page.waitForTimeout(550);
  const idle=await level();
  await page.keyboard.down("w");
  await page.keyboard.down("Space");
  await expect(page.locator(".play-tip")).toContainText("locked");
  const moving=await level();
  await page.screenshot({path:info.outputPath("cable.png")});
  await page.keyboard.up("Space");
  await page.keyboard.up("w");
  const stats=page.locator(".run-info strong");
  await expect(stats.first()).toHaveText(/^0[1-6] \/ 12$/);
  const count=parseInt(await stats.first().innerText(),10);
  // The rider keeps moving while the screenshot is captured and can chain a second drone.
  expect(Number(await stats.last().innerText())).toBe(count*100+25*count*(count-1)/2);
  console.log("Default volume", {idle,moving});
  expect(idle.rms).toBeGreaterThan(.01);
  expect(idle.rms).toBeLessThan(.022);
  expect(moving.rms).toBeLessThan(.05);
  expect(moving.peak).toBeLessThan(.8);
  await page.keyboard.press("Shift");
  await expect(page.locator(".drive")).not.toContainText("dash ready");
  await page.keyboard.press("p");await mode("pause");
  await expect.poll(async()=>(await level()).rms).toBeLessThan(.0001);
  await button("Resume").click();
  await expect.poll(async()=>(await level()).rms).toBeGreaterThan(.006);
  await button("Mute audio").click();
  await expect.poll(async()=>(await level()).rms).toBeLessThan(.0001);
  await button("Enable audio").click();
  await expect.poll(async()=>(await level()).rms).toBeGreaterThan(.006);
  const slider=page.getByRole("slider");
  await slider.fill("28");
  await page.keyboard.press("Escape");await mode("pause");
  await button("Restart run").click();
  await expect(page.locator(".timer")).toHaveText("01:15");
  await page.reload();await mode("menu");await expect(slider).toHaveValue("28");
  expect(errors).toEqual([]);
});

test("Zero Hour warns, fires, breaks shields and restarts at the chosen level",async({page},info)=>{
  const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
  await page.goto("/");
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  await button("Level 4 Zero Hour").click();
  await expect(page.locator(".intro p")).toContainText("22 drones");
  await page.reload();
  await expect(button("Level 4 Zero Hour")).toHaveAttribute("aria-pressed","true");
  await button("Start run").click();
  const shield=page.locator(".shield i.lit");
  await expect(shield).toHaveCount(3);
  await expect(page.locator(".incoming")).toContainText("Spread shot");
  await page.screenshot({path:info.outputPath("spread.png")});
  await expect(shield).toHaveCount(2);
  await expect(page.locator(".incoming")).toContainText("Shock ring");
  await page.waitForTimeout(1010);
  await page.screenshot({path:info.outputPath("pulse.png")});
  await expect(page.getByRole("heading",{name:"Shields down"})).toBeVisible();
  await button("Run again").click();
  await expect(shield).toHaveCount(3);
  await expect(page.locator(".timer")).toHaveText("01:00");
  await page.keyboard.press("Escape");
  await button("Menu").click();
  await button("Level 2 Ultraviolet").click();
  await button("Start run").click();
  await expect(page.locator(".timer")).toHaveText("01:10");
  expect(errors).toEqual([]);
});

test("skating into a drone costs a shield, dashing through it scores safely",async({page})=>{
  await page.goto("/");
  await page.getByRole("button",{name:"Start run"}).click();
  const shield=page.locator(".shield i.lit");
  await expect(shield).toHaveCount(4);
  await page.keyboard.down("w");
  await expect(page.locator(".shield")).toContainText("Collision",{timeout:2600});
  await page.keyboard.up("w");
  await expect(shield).toHaveCount(3);
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"Restart run"}).click();
  await page.keyboard.press("Shift");
  await expect(page.locator(".run-info strong").first()).toContainText("01");
  await expect(shield).toHaveCount(4);
});
