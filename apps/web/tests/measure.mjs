import { chromium, firefox } from "@playwright/test";
import { totalmem, cpus } from "node:os";

const base = process.env.BENCH_URL ?? "http://127.0.0.1:3000";
const full=process.argv.includes("--chapter");
const low=process.argv.includes("--low");
const route=full?"chapter":process.env.BENCH_ROUTE??"runner";
const durationMs=full?60000:10000;
const runs=process.argv.includes("--repeat")?3:1;

async function finishRoute(page) {
  const click=name=>page.getByRole("button",{name,exact:true}).click();
  const openStation=async part=>{
    await page.locator(`[data-part="${part}"]`).waitFor();
    await page.keyboard.press("g");
    await page.getByRole("button",{name:/^E /}).click();
  };
  async function lookAround(){
    for(const key of ["ArrowLeft","ArrowRight"]){
      await page.keyboard.down(key);
      await page.waitForTimeout(2800);
      await page.keyboard.up(key);
    }
  }
  await lookAround();
  await openStation("table");
  for(const name of ["Beat 1 wood","Beat 2 gap","Beat 3 brass","Beat 4 gap","Play together"]) await click(name);
  await openStation("archive");
  await click("Tonight");
  await click("Turn print over");
  await click("Take the cable release");
  await page.getByRole("button",{name:/Guide me there/}).click();
  await lookAround();
  await openStation("camera");
  for(const name of ["Stand on Street","Take proof","Insert proof into the door"]) await click(name);
  await openStation("farewell");
  await click("Open the door");
  await page.keyboard.down("w");
  await page.locator(".last-scene").waitFor();
  await page.keyboard.up("w");
  await click("Retake the last photograph");
  await openStation("camera");
  for(const name of ["Beat 2","Stand on Home","Take proof","Insert proof into the door"]) await click(name);
  await openStation("farewell");
  await click("Tap wood");
  await page.getByRole("heading",{name:"I’ll know it’s you."}).waitFor();
  await click("Retake the last photograph");
  await lookAround();
  await lookAround();
}
async function walkRoute(page) {
  // The durations define the benchmark workload, not readiness assertions.
  if (route === "runner" || full) {
    for (const key of "2211") {
      await page.keyboard.press(key);
      await page.waitForTimeout(850);
    }
    await page.keyboard.down("w");
    try {
      await page.getByText("You’re still standing.").waitFor({timeout:5000});
    } finally { await page.keyboard.up("w"); }
    await page.getByText("The right chair is occupied.").waitFor({timeout:7000});
    if(full) await finishRoute(page);
    return;
  }
  for (const [key,duration] of [["w",2000],["s",2200],["w",950],["ArrowLeft",2050],["ArrowRight",2050]]) {
    await page.keyboard.down(key);
    await page.waitForTimeout(duration);
    await page.keyboard.up(key);
  }
}

for(const [engine,options] of [[chromium,{channel:"chrome"}],[firefox,{}]]){
  const browser=await engine.launch(options);
  try {
    for(let run=1;run<=runs;run++){
      const page=await browser.newPage({viewport:{width:1280,height:720}});
      if(low) await page.addInitScript(()=>{
        localStorage.setItem("tim.after-you.options",JSON.stringify({quality:"low"}));
      });
      await page.goto(base+"/game");
      await page.waitForSelector('main[data-phase="ready"]');
      if(low) await page.waitForFunction(()=>{
        const canvas=document.querySelector("canvas");
        return canvas && canvas.width*canvas.height===960*540;
      });
      for (const key of "1221") await page.keyboard.press(key);
      await page.getByRole("button",{name:"Enter the hallway"}).click();
      await page.waitForSelector(".gameplay");
      await page.waitForTimeout(full?10000:2000);
      const [result]=await Promise.all([page.evaluate(async duration=>{
        const stalls=[];
        let step="entrance";
        const observer=new MutationObserver(()=>{
          const trail=document.querySelector(".trail");
          if (trail) step=trail.dataset.part || trail.dataset.rows || "entrance";
          else if(document.querySelector(".last-scene")) step="stairs";
          else if(document.querySelector(".station")) step=document.querySelector(".station").ariaLabel || "dialog";
        });
        observer.observe(document.querySelector("main"),{subtree:true,childList:true,attributes:true,attributeFilter:["data-rows","data-part"]});
        const canvas=document.querySelector("canvas");
        const gl=canvas.getContext("webgl2");
        const ext=gl.getExtension("WEBGL_debug_renderer_info");
        const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
        const times=[];
        await new Promise(resolve=>{
          const start=performance.now();
          let last=start;
          function tick(t) {
            if (last!==start) times.push(t-last);
            if(t-last>100) stalls.push({step,atMs:Math.round(t-start),ms:Math.round(t-last)});
            last=t;
            if (t-start<duration) requestAnimationFrame(tick);
            else resolve();
          }
          requestAnimationFrame(tick);
        });
        observer.disconnect();
        times.sort((a,b)=>a-b);
        const percentile=p=>Number(times[Math.floor(times.length*p)].toFixed(2));
        const entries=[...performance.getEntriesByType("resource"),...performance.getEntriesByType("navigation")];
        return {gpu,stalls,buffer:[canvas.width,canvas.height],readyMs:Math.round(performance.getEntriesByName("hall-ready")[0].startTime),
          transferBytes:entries.reduce((acc,e)=>acc+e.transferSize,0),
          frames:times.length,medianMs:percentile(.5),p95Ms:percentile(.95),over100:times.filter(t=>t>100).length};
      },durationMs),walkRoute(page)]);
      console.log({run,route,engine:engine.name(),version:browser.version(),cpu:cpus()[0].model,
        memoryGiB:Math.round(totalmem()/2**30),...result});
      await page.close();
    }
  } finally { await browser.close(); }
}
