import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { emptySnapshot, HOUR, planDay } from "../lib/model";
import { usableSnapshot } from "../lib/snapshot";

const now = Date.now();
const slot = Date.parse(planDay(now) + "T10:00:00+05:30");
const fixture = {
  ...emptySnapshot(now),
  source: {kind:"modelled", name:"Fixture station", provider:"Fixture", at:now, distance:null},
  pm25:160, pm10:190,
  hours: [slot,slot+HOUR].map(at=>({at,pm25:160,pm10:190,no2:null,so2:null})),
};

test("validates all displayed readings before a cached or network snapshot can reach the planner", () => {
  expect(usableSnapshot(fixture)).toBe(true);
  for (const corrupt of [{pm25:"160"}, {index:{value:"300"}}, {weather:{temperature:"cold"}}, {hours:[{at:slot,pm25:-1}]}]) {
    expect(usableSnapshot({...fixture,...corrupt})).toBe(false);
  }
});

test("a fresh forecast is keyboard-readable and a failed refresh withdraws its recommendation", async ({page}) => {
  await page.setViewportSize({width:360,height:800});
  let corrupt = false;
  await page.route("**/api/air?**", route=>route.fulfill({json:corrupt ? {...fixture,pm25:"invalid"} : fixture}));
  await page.route("**/api/brief", route=>route.fulfill({status:503,body:"Unavailable"}));
  await page.goto("/");
  await expect(page.getByRole("heading",{name:"Keep play indoors today."})).toBeVisible();
  const values = page.getByText("Hourly values",{exact:true});
  await values.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("table")).toBeVisible();
  expect((await new AxeBuilder({page}).include(".forecast").withTags(["wcag2a","wcag2aa"]).analyze()).violations.map(v=>v.id)).toEqual([]);
  corrupt = true;
  await page.evaluate(()=>window.dispatchEvent(new Event("online")));
  await expect(page.getByRole("heading",{name:"Check the air before heading out."})).toBeVisible();
  await expect(page.getByText(/Stale · modelled/)).toBeVisible();
  await expect(page.getByText("Hourly data is unavailable for this day.")).toBeVisible();
});

test("shows a labelled Hindi fallback and resolves a failed brief request", async ({page}) => {
  await page.route("**/api/air?**", route=>route.fulfill({json:fixture}));
  await page.route("**/api/brief", route=>route.request().postDataJSON().lang==="hi"
    ? route.fulfill({json:{engine:"Planner",text:"ज़रूरी यात्रा अपने तय समय पर रखें।"}})
    : route.fulfill({status:503,body:"Unavailable"}));
  await page.goto("/");
  await expect(page.getByText("The explanation is unavailable.",{exact:false})).toBeVisible();
  await page.getByRole("combobox",{name:"Briefing language"}).selectOption("hi");
  await expect(page.getByText("ज़रूरी यात्रा अपने तय समय पर रखें।")).toHaveAttribute("lang","hi");
  await expect(page.getByText("Rule-based planner")).toBeVisible();
});
test("unchanged decisions reuse a generated explanation across air refreshes", async ({page}) => {
  let readings = 0, briefs = 0;
  await page.route("**/api/air?**", route=>route.fulfill({json:{...fixture,fetchedAt:now + ++readings,pm10:190+readings}}));
  await page.route("**/api/brief", route=>{
    briefs++;
    return route.fulfill({json:{engine:"Gemini",model:"fixture",text:"Keep your essential trip at its usual time."}});
  });
  await page.goto("/");
  await expect(page.getByText("Gemini · fixture")).toBeVisible();
  for (let i=2;i<=4;i++) {
    await page.evaluate(()=>window.dispatchEvent(new Event("online")));
    await expect(page.getByText((190+i).toFixed(1),{exact:true})).toBeVisible();
  }
  expect(briefs).toBe(1);
});
