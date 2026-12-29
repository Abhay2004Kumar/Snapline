import {expect,test,type Page} from "@playwright/test";

const button=(page:Page,name:string)=>page.getByRole("button",{name,exact:true});

test("two players share a fight, finish, rematch and leave",async({page:host,browser},info)=>{
  test.setTimeout(100000);
  const guest=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}});
  const errors:string[]=[];
  try{
    for(const player of [host,guest]){
      player.on("pageerror",err=>errors.push(err.message));
      await player.goto("/");
      await button(player,"Multiplayer").click();
    }
    await expect(button(host,"Create room")).toBeDisabled();
    await host.getByLabel("Call sign").pressSequentially("Pulse");
    await button(host,"Create room").click();
    const room=host.getByTestId("room-code");
    await expect(room).toHaveText(/^[A-Z2-9]{6}$/);
    await expect(button(host,"Start match")).toBeDisabled();
    const code=await room.innerText();
    const entry=guest.getByLabel("Room code");
    await entry.fill(code.slice(0,5));
    await expect(button(guest,"Join room")).toBeDisabled();
    await entry.fill(" "+code.toLowerCase()+" ");
    await expect(entry).toHaveValue(code);
    await expect(button(guest,"Join room")).toBeEnabled();
    await button(guest,"Join room").tap();
    await expect(guest.locator(".crew>div")).toHaveCount(2);
    await expect(guest.locator(".crew")).toContainText(/Guest-\d{6} \(you\)/);
    await guest.screenshot({path:info.outputPath("mobile-room.png")});
    await button(host,"Start match").click();
    for(const player of [host,guest]){
      await expect(player.locator(".role-tag")).toBeVisible();
      await expect(player.locator(".ready")).toHaveCount(0);
    }
    const [drone,rider]=await host.locator(".role-tag").getAttribute("data-role")==="drone"?[host,guest]:[guest,host];
    await expect(rider.locator(".role-tag")).toHaveAttribute("data-role","skater");
    await expect(drone.locator(".role-tag")).toHaveAttribute("data-role","drone");
    await expect(button(guest,guest===drone?"Fire":"Cable")).toBeVisible();
    await drone.screenshot({path:info.outputPath("drone.png")});
    await drone.keyboard.down("Space");
    for(const player of [rider,drone])await expect(player.locator(".shield .lit")).toHaveCount(3);
    for(const player of [host,guest])await expect(player.getByRole("heading",{name:"Drones win"})).toBeVisible();
    await drone.keyboard.up("Space");
    await button(host,"Rematch").click();
    await expect(guest.locator(".role-tag")).toBeVisible();
    await button(host,"Pause").click();
    await button(host,"Leave").click();
    await expect(guest.locator(".crew>div")).toHaveCount(1);
    await expect(button(guest,"Start match")).toBeDisabled();
    await button(guest,"Leave room").tap();
    await expect(button(guest,"Start run")).toBeVisible();
    expect(errors).toEqual([]);
  }finally{await guest.close();}
});
