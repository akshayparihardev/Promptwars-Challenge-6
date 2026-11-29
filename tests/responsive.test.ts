import { expect, test } from "@playwright/test";
import { emptySnapshot } from "../lib/model";

const sizes = [[320,568],[390,844],[568,320],[768,1024],[1024,768],[1440,900],[1920,1080],[2560,1440]];

for (const [width,height] of sizes) {
  test(`planner controls fit and remain reachable at ${width}×${height}`, async ({page}) => {
    await page.setViewportSize({width,height});
    await page.route("**/api/air?**", route=>route.fulfill({json:emptySnapshot()}));
    await page.route("**/api/brief", route=>route.fulfill({status:503,body:"Unavailable"}));
    await page.goto("/");

    async function checkLayout() {
      const overflow = await page.evaluate(() => {
        const dialog = document.querySelector("dialog[open]");
        const root = dialog || document.body;
        return Array.from(root.querySelectorAll("button,select,input,h1,h2,summary")).filter(el => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && (r.right > document.documentElement.clientWidth + 1 || r.left < -1) && !el.classList.contains("skip");
        }).map(el => el.getAttribute("aria-label") || el.textContent?.slice(0,40));
      });
      expect(overflow).toEqual([]);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    for (const name of ["Daily brief","Indoor lab","Swaps & impact"]) {
      await page.getByRole("navigation").getByRole("button",{name}).click();
      await checkLayout();
    }
    await page.locator("select").filter({has:page.locator('option[value="school"]')}).selectOption("school");
    await checkLayout();
    for (const name of ["New Delhi","Family with kids"]) {
      await page.getByRole("button",{name,exact:true}).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await checkLayout();
      await dialog.locator("button,input,select").last().scrollIntoViewIfNeeded();
      await expect(dialog.locator("button,input,select").last()).toBeInViewport();
      await page.keyboard.press("Escape");
    }
  });
}

