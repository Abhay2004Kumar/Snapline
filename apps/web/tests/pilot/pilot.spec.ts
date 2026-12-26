import {test,expect,type Page} from "@playwright/test";
import {knock} from "../e2e/knock";

const key="isolated-local-test-operator-token-only";
const button=(page:Page,name:string)=>page.getByRole("button",{name,exact:true});
const summary=async(page:Page)=>{
  const res=await page.request.get("/api/reports/summary",{headers:{Authorization:"Bearer "+key}});
  expect(res.status()).toBe(200);
  return res.json();
};
async function station(page:Page,part:string){
  const hud=page.locator(".objective");
  await expect(hud).toHaveAttribute("data-part",part);
  if(await hud.getByText(/Guide me there/).count()) await page.keyboard.press("g");
  await expect(hud.getByRole("button",{name:/^E /})).toBeEnabled();
  await page.keyboard.press("e");
  await expect(page.locator("dialog.station")).toBeVisible();
}
async function finish(page:Page){
  await knock(page);
  for(const key of "2211") await page.keyboard.press(key);
  await page.keyboard.down("w");
  await expect(page.locator(".trail")).toContainText("still standing");
  await page.keyboard.up("w");
  await station(page,"table");
  for(const name of ["Beat 1 wood","Beat 2 gap","Beat 3 brass","Beat 4 gap","Play together"]) await button(page,name).click();
  await station(page,"archive");
  await button(page,"Take the cable release").click();
  await station(page,"camera");
  for(const name of ["Beat 2","Stand on Home","Take proof","Insert proof into the door"]) await button(page,name).click();
  await station(page,"farewell");
  await button(page,"Tap wood").click();
  await button(page,"Skip to credits").click();
  await expect(page.getByText("Leave feedback")).toBeVisible();
}
async function fill(page:Page){
  await page.getByText("Leave feedback").click();
  for(const [name,value] of Object.entries({enjoyment:"5",difficulty:"3",performance:"smooth",another:"yes",favorite:"duet"}))
    await page.locator('select[name="'+name+'"]').selectOption(value);
  await page.getByRole("textbox").fill("The empty seat.");
}
test("declined play stays local, standalone feedback survives an outage",async({page},info)=>{
  const paths:string[]=[];
  page.on("request",r=>{if(r.url().includes("/api/")) paths.push(r.url());});
  await page.goto("/game");
  await finish(page);
  expect(paths).toEqual([]);
  await fill(page);
  await page.screenshot({path:info.outputPath("feedback.png")});
  await expect(page.getByText("Include my play session")).toHaveCount(0);
  await page.route("**/api/feedback",route=>route.fulfill({status:503}),{times:1});
  await button(page,"Send feedback").click();
  await expect(page.locator(".feedback").getByRole("alert")).toContainText("draft");
  await expect(page.getByRole("textbox")).toHaveValue("The empty seat.");
  await button(page,"Send feedback").click();
  await expect(page.getByText(/feedback was received/)).toBeVisible();
  expect((await summary(page)).standalone.count).toBeGreaterThan(0);
});
test("consent, all three puzzles, linked feedback and operator access through Next",async({page},info)=>{
  const before=await summary(page);
  const events:string[]=[];
  page.on("request",r=>{if(r.url().endsWith("/api/analytics")) events.push(r.postData()!);});
  await page.route("**/api/analytics",route=>route.fulfill({status:503}),{times:1});
  await page.goto("/game");
  await page.getByLabel("Share play statistics").check();
  await finish(page);
  await fill(page);
  await page.getByLabel("Include my play session").check();
  await button(page,"Send feedback").click();
  await expect(page.getByText(/feedback was received/)).toBeVisible();
  const result=await summary(page);
  expect(result.starts).toBe(before.starts+1);
  expect(result.completed).toBe(before.completed+1);
  expect(result.linked.count).toBe(before.linked.count+1);
  expect(JSON.parse(events[1]).events[0].eventId).toBe(JSON.parse(events[0]).events[0].eventId);
  for(const [i,p] of result.puzzles.entries()){
    expect(p.completed).toBe(before.puzzles[i].completed+1);
    expect(p.attempts).toBe(before.puzzles[i].attempts+1);
  }
  expect(events.join("")).not.toMatch(/wood|brass|pattern|Home|Street|knock|signature|pose|photo|qualityTier|gaps|The empty seat/i);
  await page.reload();
  await expect(page.getByText("Leave feedback")).toBeVisible();
  await expect(page.getByLabel("Share play statistics")).toBeChecked();
  expect((await page.request.get("/api/reports/summary")).status()).toBe(401);
  await page.goto("/dashboard");
  await page.getByLabel("Operator token").fill("wrong");
  await button(page,"View report").click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("denied");
  await page.getByLabel("Operator token").fill(key);
  await button(page,"View report").click();
  await expect(page.getByText("Browser profiles")).toBeVisible();
  await expect(page.getByText("The empty seat.")).toHaveCount(0);
  await page.screenshot({path:info.outputPath("dashboard.png"),fullPage:true});
  await button(page,"Lock").click();
  await expect(page.getByText("Browser profiles")).toHaveCount(0);
});
test("reload resumes one session and opt-out revokes its cookie",async({page})=>{
  const before=await summary(page);
  await page.goto("/game");
  await expect(page.getByLabel("Share play statistics")).not.toBeChecked();
  await page.getByLabel("Share play statistics").check();
  await knock(page);
  await expect.poll(async()=> (await summary(page)).starts).toBe(before.starts+1);
  const registration=page.waitForResponse(r=>r.url().endsWith("/api/sessions"),{timeout:12000});
  await page.reload();
  expect((await registration).status()).toBe(200);
  await expect(page.locator(".gameplay")).toBeVisible();
  await page.keyboard.press("p");
  await button(page,"Settings").click();
  const revoked=page.waitForResponse(r=>r.request().method()==="DELETE",{timeout:12000});
  await page.getByLabel("Share play statistics").click();
  expect((await revoked).status()).toBe(204);
  await expect(page.getByText("Play statistics are off for this run.")).toBeVisible();
  expect((await page.context().cookies()).some(c=>c.name==="ay_local")).toBe(false);
  expect((await summary(page)).starts).toBe(before.starts+1);
});
