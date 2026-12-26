import {test,expect} from "@playwright/test";
import {knock} from "./knock";

declare global {
  interface Window { energy:()=>number }
}
test("gesture audio, pause, contact book and persistent accessible settings",async({page},info)=>{
  const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{
    let meter:AnalyserNode|undefined;
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=new Proxy(connect,{
      apply(target,self,args){
        if(args[0] instanceof AudioDestinationNode){
          meter=self.context.createAnalyser();
          Reflect.apply(target,self,[meter]);
        }
        return Reflect.apply(target,self,args);
      }
    });
    window.energy=()=>{
      if(!meter) return -1;
      const block=new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(block);
      return Math.sqrt(block.reduce((sum,x)=>sum+x*x,0)/block.length);
    };
  });
  const level=()=>page.evaluate(()=>window.energy());
  await page.goto("/game");
  await expect(page.getByRole("heading",{name:"Our knock"})).toBeVisible();
  expect(await level()).toBe(-1);
  await page.getByRole("button",{name:/Wood/}).click();
  await expect.poll(level).toBeGreaterThan(.0001);
  await page.getByRole("button",{name:"Mute sound"}).click();
  await expect.poll(level).toBeLessThan(.00001);
  await page.getByRole("button",{name:"Enable sound"}).click();
  await expect.poll(level).toBeGreaterThan(.0001);
  await page.getByRole("button",{name:"Clear"}).click();
  await knock(page);
  await page.keyboard.press("p");
  await expect.poll(level).toBeLessThan(.00001);
  await page.getByRole("button",{name:"Contact book"}).click();
  await expect(page.getByText("wood · brass · brass · wood")).toBeVisible();
  await page.getByRole("button",{name:"Settings"}).click();
  await page.getByLabel("Picture quality").selectOption("low");
  for(const name of ["Larger text","High contrast","Reduce motion","Mute all sound"])
    await page.getByLabel(name).check();
  await page.screenshot({path:info.outputPath("settings.png")});
  await page.reload();
  const main=page.locator("main");
  await expect(main).toHaveAttribute("data-phase","ready");
  for(const name of ["large","contrast","reduced"]) await expect(main).toHaveAttribute("data-"+name,"true");
  await expect(main).toHaveAttribute("data-quality","low");
  await expect.poll(()=>page.locator("canvas").evaluate((c:HTMLCanvasElement)=>c.width*c.height)).toBeLessThanOrEqual(960*540);
  await page.keyboard.press("2");
  await expect(page.locator(".trail")).toHaveAttribute("data-rows","R");
  expect(await level()).toBe(-1);
  expect(errors).toEqual([]);
});

test("G09 complete a muted chapter by keyboard on Low with reduced motion",async({page})=>{
  test.setTimeout(90000);
  await page.setViewportSize({width:1280,height:720});
  await page.addInitScript(()=>localStorage.setItem("tim.after-you.options",JSON.stringify({
    muted:true, quality:"low", reduced:true, large:true, contrast:true
  })));
  await page.goto("/game");
  await expect(page.getByRole("heading",{name:"Our knock"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Enable sound"})).toBeVisible();
  await expect(page.locator("main")).toHaveAttribute("data-reduced","true");
  const press=(key:string)=>page.keyboard.press(key);
  async function choose(name:string) {
    const target=page.getByRole("button",{name,exact:true});
    await expect(target).toBeEnabled();
    // Traverse the real tab order, including the native dialog focus trap.
    for(let i=0;i<24;i++) {
      if(await target.evaluate(el=>el===document.activeElement)) break;
      await press("Tab");
    }
    await expect(target).toBeFocused({timeout:1000});
    await press("Enter");
  }
  async function reach(part:string){
    const objective=page.locator(".objective");
    await expect(objective).toHaveAttribute("data-part",part);
    if(await objective.getByText(/Guide me there/).count()) await press("g");
    await expect(objective.getByRole("button",{name:/^E /})).toBeEnabled();
    await press("e");
    await expect(page.locator("dialog.station")).toBeVisible();
  }
  for(const key of "1221") await press(key);
  await choose("Enter the hallway");
  await expect(page.locator(".gameplay")).toBeVisible();
  for(const key of "2211") await press(key);
  await expect(page.locator(".trail")).toContainText("The door is open");
  await page.keyboard.down("w");
  await expect(page.locator(".trail")).toContainText("still standing");
  await page.keyboard.up("w");
  await reach("table");
  for(const name of ["Beat 1 wood","Beat 2 gap","Beat 3 brass","Beat 4 gap","Play together"]) await choose(name);
  await reach("archive");
  await choose("Take the cable release");
  await reach("camera");
  for(const name of ["Beat 2","Stand on Home","Take proof","Insert proof into the door"]) await choose(name);
  await reach("farewell");
  await choose("Tap wood");
  await expect(page.locator(".last-scene")).toBeVisible();
  await choose("Skip to credits");
  await expect(page.getByRole("heading",{name:"I’ll know it’s you."})).toBeVisible();
});
