import {test as it,expect} from "@playwright/test";
import {airIndex,subIndex} from "../lib/aqi";
import {HOUR} from "../lib/model";
import {roomFiltration,communityImpact,changePercent,commuteCarbon} from "../lib/impact";
it("requires sufficient CPCB hourly coverage",()=>{const rows=Array.from({length:16},(_,i)=>({at:i*HOUR,pm25:60,pm10:80,no2:40,so2:null}));expect(airIndex(rows.slice(1),15*HOUR)).toBeNull();expect(airIndex(rows,15*HOUR)?.partial).toBe(false);expect(subIndex("pm25",31)).toBe(51);});
it("preserves unknowns and increases",()=>{expect(changePercent(0,3)).toBeNull();expect(changePercent(10,15)).toBe(-50);expect(commuteCarbon("metro",10,2,false)).toBeNull();});
it("scales room and society estimates",()=>{expect(roomFiltration(20,3,240)?.changes).toBe(4);expect(communityImpact(1,10,20,20)).toEqual({kg:400,minutes:4000});});
