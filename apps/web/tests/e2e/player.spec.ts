import { test, expect, type Page } from "@playwright/test";
import { knock } from "./knock";

async function enter(page:Page) {
  await page.goto("/game");
  await expect(page.locator("main")).toHaveAttribute("data-phase","ready");
  await knock(page);
  await expect(page.locator(".gameplay")).toBeVisible();
}

async function walkToTable(page:Page) {
  await page.keyboard.down("w");
  try {
    await expect(page.getByText(/Focus object|Cycle objects/)).toBeVisible({timeout:5000});
  } finally { await page.keyboard.up("w"); }
  await page.keyboard.press("f");
  await expect(page.getByText("Read Mum’s letter")).toBeVisible({timeout:4000});
}

test("walking, focus, reading both sides and rereading", async ({page},info)=>{
  await enter(page);
  await page.keyboard.press("e");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await walkToTable(page);
  await page.screenshot({path:info.outputPath("focus.png")});
  await page.keyboard.press("e");
  await expect(page.getByRole("dialog",{name:"Mum’s letter"})).toBeVisible();
  await expect(page.getByText("Love, Mum")).toBeVisible();
  await page.screenshot({path:info.outputPath("letter.png")});
  await page.getByRole("button",{name:"Turn over"}).click();
  await expect(page.getByText("I took the batteries out in April.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Read Mum’s letter")).toBeVisible();
  await page.keyboard.press("i");
  await expect(page.getByText("Love, Mum")).toBeVisible();
  await page.getByRole("button",{name:"Back to hallway"}).click();
  await expect(page.locator("main")).toHaveAttribute("data-mode","explore");
});

test("walk to the door, inspect, look away and recover from a blur",async({page},info)=>{
  await enter(page);
  await page.keyboard.down("w");
  await expect(page.getByText("Try the front door")).toBeVisible({timeout:6000});
  await page.keyboard.press("e");
  await page.keyboard.up("w");
  await expect(page.getByRole("dialog",{name:"The front door"})).toBeVisible();
  await page.keyboard.press("e");
  await page.keyboard.down("ArrowLeft");
  await expect(page.getByText("Try the front door")).toHaveCount(0);
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.down("d");
  await page.evaluate(()=>window.dispatchEvent(new Event("blur")));
  await expect(page.getByRole("dialog",{name:"Paused"})).toBeVisible();
  await page.keyboard.up("d");
  await page.screenshot({path:info.outputPath("paused.png")});
  const slider=page.getByRole("slider");
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("1.1");
  await page.getByRole("button",{name:"Resume"}).click();
  await expect(page.locator("main")).toHaveAttribute("data-mode","explore");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog",{name:"Paused"})).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("main")).toHaveAttribute("data-mode","explore");
});

test("drag to look with capture unavailable, then focus the photograph",async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(HTMLCanvasElement.prototype,"requestPointerLock", {value:undefined});
  });
  await enter(page);
  await page.mouse.click(680,384);
  await expect(page.getByText("Drag or use arrows to look")).toBeVisible();
  await page.keyboard.down("w");
  await expect(page.getByText("Cycle objects")).toBeVisible({timeout:6000});
  await page.keyboard.up("w");
  await page.keyboard.press("f");
  await expect(page.getByText("Read Mum’s letter")).toBeVisible({timeout:4000});
  await page.mouse.move(600,380);
  await page.mouse.down();
  await page.mouse.move(940,380,{steps:6});
  await page.mouse.up();
  await expect(page.getByText("Read Mum’s letter")).toHaveCount(0);
  await page.keyboard.press("f");
  await expect(page.getByText("Read Mum’s letter")).toBeVisible({timeout:3000});
  await page.keyboard.press("f");
  await expect(page.getByText("Examine the painting")).toBeVisible({timeout:3000});
  await page.keyboard.press("e");
  await expect(page.getByRole("dialog",{name:"The old house"})).toBeVisible();
});

test("pointer capture and losing it",async({page})=>{
  await enter(page);
  await page.mouse.click(660,375);
  await expect(page.locator(".gameplay")).toHaveAttribute("data-locked","true",{timeout:4000});
  await walkToTable(page);
  await page.keyboard.press("e");
  await expect(page.getByRole("dialog",{name:"Mum’s letter"})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.pointerLockElement===null)).toBe(true);
  await page.getByRole("button",{name:"Back to hallway"}).click();
  await expect(page.locator(".gameplay")).toHaveAttribute("data-locked","true",{timeout:4000});
  await page.evaluate(()=>document.exitPointerLock());
  await expect(page.getByRole("dialog",{name:"Paused"})).toBeVisible({timeout:4000});
});
