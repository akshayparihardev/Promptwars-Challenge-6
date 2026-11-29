import { dailyPlan } from "../lib/planner";
import { expect, test as it } from "@playwright/test";
import { compareOutdoorTime, nextDeparture, schoolImpact, schoolSession } from "../lib/decisions";
import { emptySnapshot, HOUR,preset } from "../lib/model";

it("uses the next scheduled departure in IST", () => {
  expect(new Date(nextDeparture(Date.parse("2026-11-29T04:00:00Z"), 9)).toISOString())
    .toBe("2026-11-30T03:30:00.000Z");
});
it("compares both forecast windows and suppresses stale exposure", () => {
  const data = { ...emptySnapshot(0), hours: [
    {at:0,pm25:120,pm10:null,no2:null,so2:null},
    {at:HOUR,pm25:60,pm10:null,no2:null,so2:null}
  ] };
  expect(compareOutdoorTime(data,0,30,HOUR,30)).toEqual({usual:60,proposed:30,percent:50});
  expect(compareOutdoorTime({...data,stale:true},0,30,HOUR,30).percent).toBeNull();
  expect(schoolImpact(30,20,20)).toBe(12000);
});

it("keeps the school rule specific to children and separates current from future conditions", () => {
  const now = Date.parse("2026-11-29T03:30:00Z");
  const at = nextDeparture(now,10);
  const row = {at,pm25:40,pm10:null,no2:null,so2:null};
  const data = {...emptySnapshot(now),source:{kind:"modelled" as const,at:now,provider:"fixture",name:"fixture",distance:null},
    index:{value:150,band:"Moderate" as const,count:3,partial:false,dominant:"pm25" as const},
    hours:[row,{...row,at:at+24*HOUR}]};
  expect(schoolSession(data,now,10,30).reason).toBe("current");
  expect(schoolSession(data,at+1,10,30).reason).toBe("review");
  expect(schoolSession({...data,hours:[{...row,pm25:150}]},now,10,30).reason).toBe("forecast");
  for (const missing of [{stale:true},{source:null},{hours:[]}]) {
    expect(schoolSession({...data,...missing},now,10,30).reason).toBe("unavailable");
  }
  expect(schoolSession(data,now,10,90).reason).toBe("unavailable");
  expect(schoolSession(data,now,10,0).reason).toBe("unavailable");
});


it("uses the displayed planning day and offers evening slots that fit the activity duration", () => {
  const now = Date.parse("2026-11-29T16:00:00Z");
  const evening = Date.parse("2026-11-30T12:30:00Z");
  const data = {...emptySnapshot(now),pm25:60,source:{kind:"modelled" as const,name:"fixture",provider:"fixture",at:now,distance:null},
    hours:[{at:evening,pm25:40,pm10:null,no2:null,so2:null}]};
  const profile = {...preset("family"),outdoorMin:30};
  expect(dailyPlan(data,profile,now,18).window).toEqual({start:evening,end:evening+HOUR/2,mean:40});
  expect(dailyPlan(data,profile,now,19).window).toBeNull();
  expect(dailyPlan(data,{...profile,outdoorMin:90},now,18).window).toBeNull();
});
