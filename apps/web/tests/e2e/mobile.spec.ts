import {expect,test,type Locator} from "@playwright/test";

// CDP provides independent fingers so releasing the cable needn't stop steering.
test.use({hasTouch:true,deviceScaleFactor:3,viewport:{width:390,height:844}});

async function center(locator:Locator,id:number){
  const box=await locator.boundingBox();
  if(!box)throw new Error("Touch target is not visible");
  return {id,x:box.x+box.width/2,y:box.y+box.height/2};
}

test("two thumbs can skate and cut, rotate safely, then dash and jump",async({page,browserName},info)=>{
  test.skip(browserName!=="chromium","Independent touch contacts use Chromium's input protocol");
  const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  const session=await page.context().newCDPSession(page);
  const send=(type:"touchStart"|"touchMove"|"touchEnd"|"touchCancel",...touchPoints:{id:number;x:number;y:number}[])=>
    session.send("Input.dispatchTouchEvent",{type,touchPoints});
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  await page.goto("/");
  await button("Controls").tap();
  await expect(page.getByText("Skate / brake and reverse",{exact:false})).toBeVisible();
  await button("Start run").tap();
  const stick=page.locator(".stick");
  await expect(stick).toBeVisible();
  await expect(page.locator(".play-tip")).toContainText("Slide");
  await page.screenshot({path:info.outputPath("portrait.png"),scale:"css"});
  const left=await center(stick,1),right=await center(button("Cable"),2);
  await send("touchStart",left);
  left.y-=37;
  await send("touchMove",left);
  await send("touchStart",left,right);
  await expect(page.locator(".play-tip")).toContainText("locked");
  await send("touchEnd",right);
  await expect(button("Cable")).not.toHaveAttribute("data-held","",{timeout:1500});
  await expect(page.locator(".run-info strong").first()).not.toHaveText(/^00/,{timeout:2000});
  await expect(page.locator(".drive b")).not.toHaveText("0");
  await page.setViewportSize({width:844,height:390});
  await expect(page.locator("main")).toHaveAttribute("data-mode","pause");
  await send("touchCancel");
  await button("Resume").tap();
  await expect(page.locator(".drive b")).toHaveText("0",{timeout:8000});
  await page.screenshot({path:info.outputPath("landscape.png"),scale:"css"});
  await button("Jump").tap();
  await button("Dash").tap();
  await expect(button("Dash")).toHaveAttribute("data-cooling","true");
  await expect(page.locator("[data-held]")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("touch menus, HUD and buttons fit small screens and tablets",async({page})=>{
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  await page.goto("/");
  for(const [width,height] of [[320,568],[568,320],[768,1024]]){
    await page.setViewportSize({width,height});
    await expect(button("Start run")).toBeInViewport({ratio:.99});
    await button("Start run").tap();
    await expect(page.locator(".stick")).toBeVisible();
    for(const name of ["Jump","Cable","Dash","Pause"]){
      await expect(button(name)).toBeInViewport({ratio:.99});
    }
    const pixels=await page.locator("canvas").evaluate((c:HTMLCanvasElement)=>c.width*c.height);
    expect(pixels).toBeLessThanOrEqual(820000);
    const overflow=await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight||document.documentElement.scrollWidth>innerWidth);
    expect(overflow).toBe(false);
    await button("Pause").tap();
    await button("Menu").tap();
  }
});
