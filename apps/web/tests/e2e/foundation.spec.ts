import { test, expect, type Page } from "@playwright/test";
import { knock } from "./knock";

async function checkLanding(page:Page) {
  await expect(page.getByRole("heading",{name:"After You"})).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  const bytes = await page.evaluate(()=>performance.getEntriesByType("resource").map(e=>e.name));
  expect(bytes.some(name=>name.includes("materials.webp") || name.endsWith(".wasm"))).toBe(false);
}

async function checkRest(page:Page,drop=0) {
  await expect(page.locator("main")).toHaveAttribute("data-phase","ready");
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(page.locator("canvas")).toBeVisible();
  const status=page.getByRole("status");
  await expect(status).toHaveAttribute("data-drop",String(drop));
  await expect(status).toHaveText("Block settled");
  expect(Number(await status.getAttribute("data-height"))).toBeCloseTo(.145,2);
}

test("title, reload, return and re-entry",async({page},info)=>{
  const errors:string[]=[];
  page.on("pageerror",error=>{errors.push(error.message);console.error(error.message)});
  page.on("console",msg=>{if(msg.type()==="error")console.error(msg.text())});
  await page.goto("/after-you");
  await checkLanding(page);
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:info.outputPath("title.png")});
  await page.getByRole("link",{name:"Begin the story"}).click();
  await knock(page);
  await checkExplore(page);
  await page.screenshot({path:info.outputPath("hall.png")});
  await page.reload();
  await checkExplore(page);
  await page.getByRole("button",{name:"Pause"}).click();
  // Next navigation retains the document and the previous route's resource log.
  // Only inspect new requests made after returning to the title.
  await page.evaluate(()=>performance.clearResourceTimings());
  await page.getByRole("link",{name:"Title screen"}).click();
  await checkLanding(page);
  await page.getByRole("link",{name:"Begin the story"}).click();
  await checkExplore(page);
  expect(errors).toEqual([]);
});

async function checkExplore(page:Page) {
  await expect(page.locator("main")).toHaveAttribute("data-phase","ready");
  await expect(page.locator("main")).toHaveAttribute("data-mode","explore");
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(page.getByText("Find the letter on the table")).toBeVisible();
}

test("isolated physics probe settles and replays",async({page})=>{
  await page.goto("/probe");
  await checkRest(page);
  await page.getByRole("button",{name:"Drop again"}).click();
  await expect(page.getByRole("status")).toHaveText("Block falling");
  await checkRest(page,1);
});

test("unsupported WebGL has an accessible retry and recovers",async({page})=>{
  await page.addInitScript(()=>{
    if (sessionStorage.getItem("tried")) return;
    sessionStorage.setItem("tried","true");
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(original,{
      apply(target,self,args) {
        return args[0]==="webgl2"?null:Reflect.apply(target,self,args);
      }
    });
  });
  await page.goto("/game");
  await expect(page.getByText("WebGL 2 is unavailable")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.getByRole("button",{name:"Try again"}).click();
  await knock(page);
  await checkExplore(page);
});

test("graphics context loss presents recovery instructions",async({page})=>{
  await page.goto("/game");
  await knock(page);
  await checkExplore(page);
  await page.locator("canvas").evaluate(canvas=>canvas.dispatchEvent(new Event("webglcontextlost",{cancelable:true})));
  await expect(page.getByText("Graphics connection lost")).toBeVisible();
  await expect(page.getByRole("button",{name:"Try again"})).toBeVisible();
});
