import {test,expect,type Page} from "@playwright/test";
import {knock} from "./knock";

const button=(p:Page,name:string)=>p.getByRole("button",{name,exact:true});
const shot=(p:Page,path:string)=>p.screenshot({path});
async function reach(p:Page,part:string){
  const hud=p.locator(".objective");
  await expect(hud).toHaveAttribute("data-part",part);
  if(await hud.getByText(/Guide me there/).count()) await p.keyboard.press("g");
  await expect(hud.getByRole("button",{name:/^E /})).toBeVisible();
  await p.keyboard.press("e");
  await expect(p.locator("dialog.station")).toBeVisible();
}
async function table(p:Page,right:boolean){
  await p.goto("/game");
  await knock(p);
  for(const key of right?"2211":"2222") await p.keyboard.press(key);
  await expect(p.locator(".trail")).toContainText("The door is open");
  await p.keyboard.down("w");
  await expect(p.locator(".trail")).toContainText("still standing");
  await p.keyboard.up("w");
  await reach(p,"table");
  await expect(button(p,"Replay rubbing")).toBeEnabled();
}
async function assign(p:Page,turns:string[]){
  for(const [i,t] of turns.entries()) await button(p,`Beat ${i+1} ${t}`).click();
  await button(p,"Play together").click();
}
async function proof(p:Page,beat:number,pose:string){
  await button(p,"Beat "+beat).click();
  await button(p,"Stand on "+pose).click();
  await button(p,"Take proof").click();
}
test("finish Street, retake Home and reload the original ending",async({page:p},info)=>{
  test.setTimeout(110000);
  const errors:string[]=[];
  p.on("pageerror",e=>errors.push(e.message));
  const started=Date.now();
  await table(p,true);
  await expect(button(p,"Play together")).toBeDisabled();
  await assign(p,["wood","brass","brass","wood"]);
  await expect(p.getByText(/pushes back/)).toBeVisible();
  await button(p,"Beat 2 gap").click();
  await button(p,"Beat 4 gap").click();
  await shot(p,info.outputPath("duet.png"));
  await button(p,"Play together").click();
  await expect(p.getByText("Both your hands are still. It plays all four.")).toBeVisible();
  await reach(p,"archive");
  await button(p,"Tonight").click();
  await button(p,"Turn print over").click();
  await expect(p.getByText(/Stand on the street side/)).toBeVisible();
  await shot(p,info.outputPath("drawer.png"));
  await button(p,"Take the cable release").click();
  await reach(p,"camera");
  await proof(p,1,"Street");
  await expect(p.getByText(/Half the print/)).toBeVisible();
  await expect(button(p,"Insert proof into the door")).toHaveCount(0);
  await button(p,"Discard proof").click();
  await proof(p,2,"Street");
  await expect(p.getByText(/Two wrists/)).toBeVisible();
  await button(p,"Discard proof").click();
  await button(p,"Beat 4").click();
  await shot(p,info.outputPath("camera.png"));
  await button(p,"Take proof").click();
  await expect(p.getByText(/You stand on Street/)).toBeVisible();
  await shot(p,info.outputPath("proof.png"));
  await button(p,"Insert proof into the door").click();
  await reach(p,"farewell");
  await button(p,"Open the door").click();
  await p.keyboard.down("w");
  await expect(p.locator(".beats span")).toHaveCount(5);
  await p.keyboard.up("w");
  await expect(p.locator(".last-scene")).toBeVisible();
  // Sample the raised sleeve after the wave begins.
  await p.waitForTimeout(2900);
  await shot(p,info.outputPath("wave.png"));
  await expect(p.getByRole("heading",{name:"One knock too many"})).toBeVisible();
  console.log("Automated Street route (ms)",Date.now()-started);
  await shot(p,info.outputPath("street.png"));
  await p.getByText("Review my play time").click();
  await expect(p.getByText(/Unsuccessful attempts/)).toBeVisible();
  const original=await p.evaluate(()=>localStorage.getItem("tim.after-you.save"));
  await button(p,"Retake the last photograph").click();
  await reach(p,"camera");
  await proof(p,2,"Home");
  await button(p,"Insert proof into the door").click();
  await reach(p,"farewell");
  await button(p,"Tap brass").click();
  await expect(p.getByRole("heading",{name:"I’ll know it’s you."})).toBeVisible();
  await expect(p.getByText("Your original ending is preserved.")).toBeVisible();
  expect(await p.evaluate(()=>localStorage.getItem("tim.after-you.save"))).toBe(original);
  await p.reload();
  await expect(p.getByRole("heading",{name:"One knock too many"})).toBeVisible();
  expect(errors).toEqual([]);
});

test("walk from the other chair to the archive, restore each checkpoint and finish Home",async({page:p},info)=>{
  test.setTimeout(100000);
  await table(p,false);
  await assign(p,["gap","brass","gap","wood"]);
  await expect(p.locator(".objective")).toHaveAttribute("data-part","archive");
  await p.keyboard.down("d");
  await expect(p.getByRole("button",{name:/Open the print drawer/})).toBeVisible({timeout:6500});
  await p.keyboard.up("d");
  await p.reload();
  await expect(p.getByRole("button",{name:/Open the print drawer/})).toBeVisible();
  await reach(p,"archive");
  await button(p,"Take the cable release").click();
  // The restored view faces the drawer (+X). Its right side leads down the gallery (+Z).
  await p.keyboard.down("d");
  await expect(p.getByRole("button",{name:/Use the camera/})).toBeVisible({timeout:6500});
  await p.keyboard.up("d");
  await p.reload();
  await expect(p.getByRole("button",{name:/Use the camera/})).toBeVisible();
  await shot(p,info.outputPath("sill.png"));
  await reach(p,"camera");
  await expect(button(p,"Take proof")).toBeDisabled();
  await proof(p,3,"Home");
  await button(p,"Insert proof into the door").click();
  await p.reload();
  await reach(p,"farewell");
  await button(p,"Tap wood").click();
  await expect(p.locator(".last-scene")).toBeVisible();
  await p.keyboard.press("p");
  await expect(p.getByRole("heading",{name:"Paused"})).toBeVisible();
  await button(p,"Resume").click();
  await p.waitForTimeout(3200);
  await shot(p,info.outputPath("stairs.png"));
  await expect(p.getByRole("heading",{name:"I’ll know it’s you."})).toBeVisible();
  await shot(p,info.outputPath("home.png"));
});
