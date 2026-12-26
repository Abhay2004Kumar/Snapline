import { expect, type Page } from "@playwright/test";

export async function knock(page:Page) {
  await expect(page.getByRole("heading",{name:"Our knock"})).toBeVisible();
  for(const key of "1221") await page.keyboard.press(key);
  await page.getByRole("button",{name:"Enter the hallway"}).click();
  await expect(page.locator(".gameplay")).toBeVisible();
}
