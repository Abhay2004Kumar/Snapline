import {expect,test} from "@playwright/test";
import {stages} from "../../src/snapline/run";

for(const touch of [false,true]){
 test.describe(touch?"Portrait":"Desktop",()=>{
   test.use({hasTouch:touch,viewport:touch?{width:390,height:844}:{width:1366,height:768}});
   test("each arena previews, starts and switches back to the skyline",async({page},info)=>{
     const errors:string[]=[];
     page.on("pageerror",e=>errors.push(e.message));
     page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
     await page.goto("/");
     const button=(name:string)=>page.getByRole("button",{name,exact:true});
     const canvas=page.locator("canvas");
     for(const [i,stage] of stages.entries()){
       await button("Level "+(i+1)+" "+stage.name).click();
       await expect(canvas).toHaveAttribute("aria-label",stage.name+" "+stage.setting+" arena");
       await button("Start run").click();
       await expect(page.locator(".shield")).toContainText(stage.name);
       if(touch)await expect(page.locator(".stick")).toBeVisible();
       await page.waitForTimeout(360);
       await page.screenshot({path:info.outputPath("arena-"+(i+1)+".png"),scale:"css"});
       await button("Pause").click();
       await button("Menu").click();
     }
     await button("Level 1 Skybreak").click();
     await expect(canvas).toHaveAttribute("aria-label","Skybreak sunset rooftop arena");
     await button("Start run").click();
     await expect(page.locator(".shield")).toContainText("Skybreak");
     expect(errors).toEqual([]);
   });
 });
}
