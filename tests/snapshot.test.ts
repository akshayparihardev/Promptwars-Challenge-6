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

test("offers a retry after a failed brief and renders a generated Hindi response", async ({page}) => {
  await page.route("**/api/air?**", route=>route.fulfill({json:fixture}));
  await page.route("**/api/brief", route=>route.request().postDataJSON().lang==="hi"
    ? route.fulfill({json:{engine:"Gemini",model:"fixture",text:"ज़रूरी यात्रा अपने तय समय पर रखें।"}})
    : route.fulfill({status:503,body:"Unavailable"}));
  await page.goto("/");
  await expect(page.getByRole("button",{name:"Retry explanation"})).toBeVisible();
  await page.getByRole("combobox",{name:"Briefing language"}).selectOption("hi");
  await expect(page.getByText("ज़रूरी यात्रा अपने तय समय पर रखें।")).toHaveAttribute("lang","hi");
  await expect(page.getByText("Gemini · fixture")).toBeVisible();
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
test("Gemini routine changes require review and update the visible schedule", async ({page}) => {
  await page.setViewportSize({width:320,height:680});
  await page.route("**/api/air?**", route=>route.fulfill({json:fixture}));
  await page.route("**/api/brief", route=>route.fulfill({status:503}));
  await page.route("**/api/adapt", route=>route.fulfill({json:{constraints:{
    fixedHour:16, earliestOutdoorHour:17, outdoorMinutes:30, sensitive:null,
  }}}));
  await page.goto("/");
  await page.getByRole("button",{name:"Adapt my day"}).click();
  const dialog=page.getByRole("dialog",{name:"Adapt my day"});
  await dialog.getByRole("textbox").fill("Pickup 4 PM fixed hai. Walk 5 PM ke baad, 30 minutes.");
  await dialog.getByRole("button",{name:"Extract with Gemini"}).click();
  await expect(dialog.getByLabel("Essential trip (IST)")).toHaveValue("16");
  await expect(page.getByText("Outdoor availability starts at 17:00 IST.")).toHaveCount(0);
  await dialog.getByRole("button",{name:"Apply to today’s plan"}).click();
  await expect(page.getByText("Outdoor availability starts at 17:00 IST.")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("GPS outside the presets fetches air for the actual coordinates", async ({page,context}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({latitude:26.1445,longitude:91.7362});
  await page.route("https://api.bigdatacloud.net/**", route=>route.fulfill({json:{locality:"Guwahati",countryCode:"IN"}}));
  await page.route("**/api/air?**", route=>route.fulfill({json:fixture}));
  await page.route("**/api/brief", route=>route.fulfill({status:503}));
  const requested=page.waitForRequest(req=>req.url().includes("/api/air?lat=26.145&lon=91.736"));
  await page.goto("/");
  await requested;
  await expect(page.getByRole("button",{name:"Guwahati",exact:true})).toBeVisible();
});
test("road comparison shows real provider shapes and keyboard-selectable cost details", async ({page}) => {
  await page.setViewportSize({width:360,height:800});
  await page.route("**/api/air?**", route=>route.fulfill({json:fixture}));
  await page.route("**/api/brief", route=>route.fulfill({status:503}));
  await page.route("https://tile.openstreetmap.org/**", route=>route.abort());
  await page.route("**/api/routes?**", route=>route.fulfill({json:{routes:[
    {distance:8000,duration:1600,geometry:{type:"LineString",coordinates:[[77.209,28.614],[77.24,28.62]]}},
    {distance:12000,duration:1200,geometry:{type:"LineString",coordinates:[[77.209,28.614],[77.22,28.65],[77.24,28.62]]}},
  ]}}));
  await page.goto("/");
  await page.getByRole("button",{name:/To · Choose a city/}).click();
  await page.getByRole("dialog").getByRole("button",{name:/Mumbai/}).click();
  await page.getByRole("button",{name:"Find road routes"}).click();
  await expect(page.getByRole("button",{name:/Route 1.*Recommended/})).toBeVisible();
  await page.getByLabel("Fuel price").fill("100");
  await page.getByLabel("Vehicle mileage").fill("20");
  await page.getByRole("button",{name:/Route 2/}).press("Enter");
  await expect(page.getByText(/₹60.00 fuel\/person/)).toBeVisible();
  await expect(page.locator(".road-map .vaayu-route")).toHaveCount(2);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
test("swaps and society calculations require the user's actual inputs", async ({page}) => {
  await page.route("**/api/air?**", route=>route.fulfill({json:fixture}));
  await page.route("**/api/brief", route=>route.fulfill({status:503}));
  await page.goto("/");
  await page.getByRole("button",{name:"Swaps & impact"}).click();
  await expect(page.getByText("Travel CO₂ per round trip",{exact:false})).toHaveCount(0);
  await expect(page.getByLabel("Participating households")).toHaveValue("");
  await page.getByLabel("Usual mode").selectOption("car");
  await page.getByRole("combobox",{name:/^Alternative/}).filter({has:page.locator('option[value="bus"]')}).selectOption("bus");
  await page.getByLabel("Usual one-way distance (km)").fill("10");
  await page.getByLabel("Alternative one-way distance (km)").fill("10");
  await expect(page.getByText(/2.88 → 0.59 kg/)).toBeVisible();
  await page.getByLabel("Participating households").fill("10");
  await page.getByLabel("Switch days per month").fill("8");
  await expect(page.getByText("183.1 kg CO₂ avoided per month.")).toBeVisible();
  await page.getByRole("button",{name:"Daily brief"}).click();
  await expect(page.getByRole("heading",{name:"Estimate a society switch"})).toBeHidden();
  await page.getByRole("button",{name:"Swaps & impact"}).click();
  await expect(page.getByLabel("Participating households")).toHaveValue("10");
  await expect(page.getByText("183.1 kg CO₂ avoided per month.")).toBeVisible();

});
