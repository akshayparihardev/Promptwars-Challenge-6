import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const width of [360, 1280]) {
  test(`household decisions remain accessible at ${width}px during a provider outage`, async ({ page }) => {
    await page.setViewportSize({width, height: 800});
    await page.route("**/api/air?**", route => route.fulfill({status:503, body:"Unavailable"}));
    await page.route("**/api/brief", route => route.fulfill({status:503, body:"Unavailable"}));
    await page.goto("/");
    for (const section of ["Daily brief", "Indoor lab", "Swaps & impact"]) {
      await page.getByRole("navigation").getByRole("button", { name: section }).click();
      await expect(page.locator("h1")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const {violations} = await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
      expect(violations.map(v => ({id:v.id, nodes:v.nodes.map(n=>n.target)}))).toEqual([]);
    }
  });
}
test("mobile keyboard users can search outside presets and return from both dialogs", async ({page}) => {
  await page.setViewportSize({width:360,height:800});
  await page.route("**/api/air?**", route=>route.fulfill({status:503,body:"Unavailable"}));
  await page.route("**/api/brief", route=>route.fulfill({status:503,body:"Unavailable"}));
  await page.route("**/api/cities?**", route=>route.fulfill({json:{cities:[{name:"Guwahati",state:"Assam",lat:26.14,lon:91.73}]}}));
  await page.goto("/");
  const city = page.getByRole("button",{name:"New Delhi",exact:true});
  await city.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("textbox",{name:"Search Indian cities"}).fill("Guwahati");
  const result = page.getByRole("button",{name:/Guwahati/});
  await expect(result).toBeVisible();
  expect((await new AxeBuilder({page}).include("dialog").analyze()).violations.map(v=>v.id)).toEqual([]);
  await result.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button",{name:"Guwahati",exact:true})).toBeVisible();
  const household = page.getByRole("button",{name:"Family with kids",exact:true});
  await household.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  expect((await new AxeBuilder({page}).include("dialog").analyze()).violations.map(v=>v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(household).toBeFocused();
});
