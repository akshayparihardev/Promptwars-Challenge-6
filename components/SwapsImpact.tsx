import { useState } from "react";
import { clockTime, modeNames, modes, zone, type Mode, type Place, type Snapshot } from "../lib/model";
import { compareOutdoorTime, nextDeparture, schoolImpact, schoolSession } from "../lib/decisions";
import { TRANSPORT_FACTORS } from "../lib/evidence";
import { commuteCarbon } from "../lib/impact";
import { Slider } from "./Controls";

const dateFormatter = new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",timeZone:zone});
export function formatTime(at:number) {
  return dateFormatter.format(at)+" · "+clockTime(at)+" IST";
}

function validCount(value:number|null,min:number,max:number) {
  return value!==null && Number.isInteger(value) && value>=min && value<=max;
}
function validDistance(value:number|null) {
  return value!==null && value>=0 && value<=200;
}

export function SwapsImpact({data,now,place,active}:{
  data:Snapshot; now:number; place:Place; active:boolean;
}) {
 const [wait,setWait]=useState<number|null>(null);
 const [seats,setSeats]=useState<number|null>(null);
 const [alternativeKm,setAlternativeKm]=useState<number|null>(null);
 const [mode,setMode]=useState<Mode|"">("");
 const [usualMode,setUsualMode]=useState<Mode|"">("");
 const [usualKm,setUsualKm]=useState<number|null>(null);
 const [usualHour,setUsualHour]=useState<number|null>(null);
 const [usualSeats,setUsualSeats]=useState<number|null>(null);
 const [usualMinutes,setUsualMinutes]=useState<number|null>(null);
 const [alternativeHour,setAlternativeHour]=useState<number|null>(null);
 const delhi = place.state === "Delhi" || /^(?:new )?delhi$/i.test(place.name);
 const baselineOutdoorMinutes = usualMode === "wfh" ? 0 : validCount(usualMinutes,0,180) ? usualMinutes : null;
 const minutes = mode === "wfh" ? 0 : validCount(wait,0,180) ? wait : null;
 const base = usualMode && (usualMode==="wfh" || validDistance(usualKm)) && (usualMode!=="carpool" || validCount(usualSeats,2,6))
   ? commuteCarbon(usualMode,usualKm ?? 0,usualSeats ?? 1,delhi) : null;
 const alt = mode && (mode==="wfh" || validDistance(alternativeKm)) && (mode!=="carpool" || validCount(seats,2,6))
   ? commuteCarbon(mode,alternativeKm ?? 0,seats ?? 1,delhi) : null;

 const compareAt = usualHour===null ? null : nextDeparture(now,usualHour);
 const proposedAt = usualHour===null ? null : nextDeparture(now,alternativeHour ?? usualHour);
 const {usual,proposed,percent} = usualMode && mode && compareAt!==null && proposedAt!==null && baselineOutdoorMinutes!==null && minutes!==null
   ? compareOutdoorTime(data,compareAt,baselineOutdoorMinutes,proposedAt,minutes)
   : {usual:null,proposed:null,percent:null};
 const factorSet = delhi ? TRANSPORT_FACTORS.delhi : TRANSPORT_FACTORS.india;
 const dailyCarbon = base===null || alt===null ? null : base-alt;
 const dailyMinutes = baselineOutdoorMinutes===null || minutes===null || !usualMode || !mode ? null : baselineOutdoorMinutes-minutes;
 return <div className="cards two" hidden={!active}><section className="panel"><div className="eyebrow">Commute comparison</div><h2>Change your journey</h2><div className="form-grid swap-fields">
 <label>Usual mode<select value={usualMode} onChange={e=>setUsualMode(e.target.value as Mode|"")}><option value="">Choose a mode</option>{modes.map(value=><option key={value} value={value}>{modeNames[value]}</option>)}</select></label>
 <label>Alternative<select value={mode} onChange={e=>setMode(e.target.value as Mode|"")}><option value="">Choose a mode</option>{modes.map(value=><option key={value} value={value}>{modeNames[value]}</option>)}</select></label>
 {usualMode && usualMode!=="wfh" && <NumberField label="Usual one-way distance (km)" value={usualKm} set={setUsualKm} min={0} max={200} step={0.1}/>}
 {mode && mode!=="wfh" && <NumberField label="Alternative one-way distance (km)" value={alternativeKm} set={setAlternativeKm} min={0} max={200} step={0.1}/>}
 {usualMode==="carpool" && <NumberField label="Usual car occupants" value={usualSeats} set={setUsualSeats} min={2} max={6}/>}
 {mode==="carpool" && <NumberField label="Alternative car occupants" value={seats} set={setSeats} min={2} max={6}/>}
 <label>Usual departure (IST)<select value={usualHour ?? ""} onChange={e=>setUsualHour(e.target.value===""?null:Number(e.target.value))}><option value="">Choose a time</option><HourOptions/></select></label>
 <label>Alternative departure (IST)<select value={alternativeHour ?? ""} onChange={e=>setAlternativeHour(e.target.value===""?null:Number(e.target.value))}><option value="">Same as usual</option><HourOptions/></select></label>
 {usualMode && usualMode!=="wfh" && <NumberField label="Usual outdoor travel time (min)" value={usualMinutes} set={setUsualMinutes} min={0} max={180}/>}
 {mode && mode!=="wfh" && <NumberField label="Alternative outdoor time (min)" value={wait} set={setWait} min={0} max={180}/>}
 </div>
 {base!==null && alt!==null ? <p className="decision-result">Travel CO₂ per round trip · {base.toFixed(2)} → {alt.toFixed(2)} kg</p> : <p>Choose both modes and enter the trip distances to estimate CO₂.{(usualMode==="metro" || mode==="metro") && !delhi && " A city-specific metro factor is unavailable here."}</p>}
 {percent!==null && <p>Estimated outdoor exposure · {percent===0?"no change":Math.abs(percent).toFixed(0)+"% "+(percent>0?"lower":"higher")}.</p>}
 {compareAt!==null && proposedAt!==null && now>0 && <p>Usual {formatTime(compareAt)} · Alternative {formatTime(proposedAt)}{percent===null && ". Exposure comparison requires outdoor minutes and forecast coverage for both trips."}</p>}
 <details><summary>How this was calculated</summary><p>Outdoor PM2.5 × time across each forecast hour. Usual {usual?.toFixed(1) ?? "—"} · alternative {proposed?.toFixed(1) ?? "—"} µg·h/m³. Carbon uses round-trip distance × the applicable factor, with carpool occupancy applied once.</p><p><a href={factorSet.car.source}>Transport factors · {factorSet.car.year}</a></p></details></section><CommunityImpact data={data} now={now} dailyCarbon={dailyCarbon} dailyMinutes={dailyMinutes}/></div>;
}

function CommunityImpact({data,now,dailyCarbon,dailyMinutes}:{
  data:Snapshot; now:number; dailyCarbon:number|null; dailyMinutes:number|null;
}) {
 const [group,setGroup]=useState<"rwa"|"school">("rwa");
 const [homes,setHomes]=useState<number|null>(null);
 const [days,setDays]=useState<number|null>(null);
 const [students,setStudents]=useState(30);
 const [schoolMinutes,setSchoolMinutes]=useState(20);
 const [schoolDays,setSchoolDays]=useState(20);
 const [schoolHour,setSchoolHour]=useState(10);
 const [schoolActivity,setSchoolActivity]=useState("Outdoor PE");
 const community = homes===null || days===null || !validCount(homes,1,10000) || !validCount(days,1,31) ? null : {
   kg:dailyCarbon===null ? null : dailyCarbon*homes*days,
   minutes:dailyMinutes===null ? null : dailyMinutes*homes*days,
 };
 const {start:schoolAt, mean:schoolMean, reason:schoolReason} = schoolSession(data, now, schoolHour, schoolMinutes);
 const moveSchoolInside = schoolReason === "forecast" || schoolReason === "current";
 return <section className="panel"><div className="eyebrow">Community impact</div><label>Community<select value={group} onChange={e=>setGroup(e.target.value as typeof group)}><option value="rwa">Housing society / RWA</option><option value="school">School</option></select></label>{group==="school"?<><h2>Plan an outdoor school session</h2>
<label>Activity<select value={schoolActivity} onChange={e=>setSchoolActivity(e.target.value)}>
 <option>Outdoor PE</option><option>Morning assembly</option><option>Sports practice</option>
</select></label>
<label>Scheduled time (IST)<select value={schoolHour} onChange={e=>setSchoolHour(Number(e.target.value))}>
 {Array.from({length:24},(_,hour)=><option value={hour} key={hour}>{String(hour).padStart(2,"0")}:00</option>)}
</select></label>
<p className="decision-result" aria-live="polite">{moveSchoolInside ? "Move "+schoolActivity+" indoors. "+(schoolReason==="forecast" ? "The session average exceeds the planning threshold of 120 µg/m³." : "Current local conditions trigger the elevated-risk rule for children today.") :
 schoolMean === null ? "Enter the activity duration and check forecast coverage before changing the session." :
 "Check school guidance before the session. This forecast has not triggered an indoor move."}</p>
{now>0 && <p>Scheduled · {formatTime(schoolAt)}. {schoolMean!==null && "Forecast PM2.5 averages "+schoolMean.toFixed(1)+" µg/m³ during the session."}</p>}
<p>Ask pickup drivers to switch engines off while parked.</p><Slider label="Participating students" value={students} set={setStudents} min={0} max={2000}/><Slider label="Scheduled outdoor minutes per student" value={schoolMinutes} set={setSchoolMinutes} min={0} max={180} unit=" min"/><Slider label="Days per month" value={schoolDays} set={setSchoolDays} min={1} max={31}/>{moveSchoolInside && <p>{schoolImpact(students,schoolMinutes,schoolDays).toLocaleString()} outdoor person-minutes could move indoors over {schoolDays} comparable days. Recheck the forecast each day.</p>}</>:<><h2>Estimate a society switch</h2><div className="form-grid swap-fields"><NumberField label="Participating households" value={homes} set={setHomes} min={1} max={10000}/><NumberField label="Switch days per month" value={days} set={setDays} min={1} max={31}/></div>
 {community?.kg!=null && <p className="decision-result">{Math.abs(community.kg).toFixed(1)} kg CO₂ {community.kg>=0?"avoided":"added"} per month.</p>}
 {community?.minutes!=null && <p>{Math.abs(community.minutes).toLocaleString()} {community.minutes>=0?"fewer":"additional"} outdoor person-minutes/month.</p>}
 {community?.kg==null && community?.minutes==null && <p>Enter the commute comparison and how many households would switch.</p>}
 <small>One round trip per household per switch day. Travel emissions exclude home energy.</small></>}</section>;
}

function HourOptions() {
 return Array.from({length:24},(_,hour)=><option key={hour} value={hour}>{String(hour).padStart(2,"0")}:00</option>);
}

function NumberField({label,value,set,min,max,step=1}:{
 label:string; value:number|null; set:(value:number|null)=>void; min:number; max:number; step?:number;
}) {
 return <label>{label}<input type="number" min={min} max={max} step={step} value={value ?? ""}
   onChange={event=>{const input=event.target; set(input.value==="" || !Number.isFinite(input.valueAsNumber) ? null : input.valueAsNumber);}}
   onBlur={()=>{if (value!==null) set(Math.min(max,Math.max(min,step===1?Math.round(value):value)));}} /></label>;
}
