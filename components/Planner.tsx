"use client";
import {useEffect,useState} from "react";
import {Wind,MapPin,UsersRound,Leaf} from "lucide-react";
import {places,placeSchema,preset,personaNames,modeNames,modes,clockTime,zone,localDay,planDay,HOUR,type Profile,type Mode} from "../lib/model";
import {dailyPlan} from "../lib/planner";
import {roomFiltration,commuteCarbon} from "../lib/impact";
import {GUIDANCE_SOURCES,TRANSPORT_FACTORS} from "../lib/evidence";
import {nextDeparture,compareOutdoorTime,schoolImpact,schoolSession} from "../lib/decisions";
import {AdaptDay} from "./AdaptDay";
import {useAir} from "./useAir";
import Forecast from "./Forecast";
import {Journey} from "./Journey";
import {LocationPicker,ProfilePicker,Slider} from "./Controls";
export default function Planner(){
 const [place,setPlace]=useState(places.family),[profile,setProfile]=useState<Profile>(preset("family")),[tab,setTab]=useState("Daily brief"),[dialog,setDialog]=useState(""),[now,setNow]=useState(0);
 const [area,setArea]=useState(20),[height,setHeight]=useState(3),[cadr,setCadr]=useState(0),[homes,setHomes]=useState<number|null>(null),[days,setDays]=useState<number|null>(null),[wait,setWait]=useState<number|null>(null),[seats,setSeats]=useState<number|null>(null),[alternativeKm,setAlternativeKm]=useState<number|null>(null),[mode,setMode]=useState<Mode|"">("");
 const [usualMode,setUsualMode]=useState<Mode|"">("");
 const [usualKm,setUsualKm]=useState<number|null>(null);
 const [usualHour,setUsualHour]=useState<number|null>(null);
 const [usualSeats,setUsualSeats]=useState<number|null>(null);
 const [group,setGroup]=useState<"rwa"|"school">("rwa"),[students,setStudents]=useState(30),[schoolMinutes,setSchoolMinutes]=useState(20),[schoolDays,setSchoolDays]=useState(20),[schoolHour,setSchoolHour]=useState(10),[schoolActivity,setSchoolActivity]=useState("Outdoor PE"),[activityHour,setActivityHour]=useState(17),[usualMinutes,setUsualMinutes]=useState<number|null>(null),[alternativeHour,setAlternativeHour]=useState<number|null>(null);
 const [lang,setLang]=useState<"en"|"hi">("en"),[brief,setBrief]=useState({text:"",engine:"",key:""});
 useEffect(()=>{const a=setTimeout(()=>setNow(Date.now()),0);const b=setInterval(()=>{setNow(Date.now());},60000);return()=>{clearTimeout(a);clearInterval(b);};},[]);
 const [earliestOutdoorHour,setEarliestOutdoorHour]=useState<number|null>(null);
 useEffect(() => {
   let active = true;
   const timer = setTimeout(() => {
     try {
       const saved = placeSchema.safeParse(JSON.parse(localStorage.getItem("vaayu:city") ?? "null"));
       if (saved.success) { setPlace(saved.data); return; }
     } catch { /* Location storage is optional. */ }
     void navigator.permissions?.query({name:"geolocation"}).then(permission => {
       if (!active || permission.state !== "granted") return;
       navigator.geolocation.getCurrentPosition(position => {
         const current = placeSchema.safeParse({name:"Current location",state:"",lat:position.coords.latitude,lon:position.coords.longitude});
         if (active && current.success) setPlace(previous=>previous===places.family ? current.data : previous);
       }, () => {}, {timeout:8000,maximumAge:300000});
     }).catch(() => {});
   },0);
   return () => { active=false; clearTimeout(timer); };
 }, []);
 function choosePlace(value:typeof place) {
   setPlace({...value});
   try { localStorage.setItem("vaayu:city",JSON.stringify(value)); } catch { /* Optional storage */ }
 }
 const [gpsLabel,setGpsLabel]=useState<{lat:number;lon:number;name:string}|null>(null);
 useEffect(() => {
   if (place.name !== "Current location") return;
   const controller=new AbortController();
   const params=new URLSearchParams({latitude:place.lat.toFixed(3),longitude:place.lon.toFixed(3),localityLanguage:"en"});
   void fetch("https://api.bigdatacloud.net/data/reverse-geocode-client?"+params,{signal:controller.signal})
     .then(async response => {
       if (!response.ok) return;
       const result=await response.json();
       const name=result.locality || result.city;
       if (!controller.signal.aborted && result.countryCode==="IN" && typeof name==="string" && name.trim())
         setGpsLabel({lat:place.lat,lon:place.lon,name:name.trim().slice(0,90)});
     }).catch(()=>{});
   return () => controller.abort();
 },[place]);
 const displayPlace=place.name==="Current location" && gpsLabel?.lat===place.lat && gpsLabel.lon===place.lon ? {...place,name:gpsLabel.name} : place;
 const {data,busy}=useAir(place,!!now),plan=dailyPlan(data,profile,now,earliestOutdoorHour ?? 0);
 const validCount = (value:number|null, min:number, max:number) => value!==null && Number.isInteger(value) && value>=min && value<=max;
 const validDistance = (value:number|null) => value!==null && value>=0 && value<=200;
 const baselineOutdoorMinutes = usualMode === "wfh" ? 0 : validCount(usualMinutes,0,180) ? usualMinutes : null;
 const minutes = mode === "wfh" ? 0 : validCount(wait,0,180) ? wait : null;
 const delhi = displayPlace.state === "Delhi" || /^(?:new )?delhi$/i.test(displayPlace.name);
 const room = roomFiltration(area,height,cadr)!;
 const base = usualMode && (usualMode==="wfh" || validDistance(usualKm)) && (usualMode!=="carpool" || validCount(usualSeats,2,6))
   ? commuteCarbon(usualMode,usualKm ?? 0,usualSeats ?? 1,delhi) : null;
 const alt = mode && (mode==="wfh" || validDistance(alternativeKm)) && (mode!=="carpool" || validCount(seats,2,6))
   ? commuteCarbon(mode,alternativeKm ?? 0,seats ?? 1,delhi) : null;
 const community = homes===null || days===null || !validCount(homes,1,10000) || !validCount(days,1,31) ? null : {
   kg:base===null || alt===null ? null : (base-alt)*homes*days,
   minutes:baselineOutdoorMinutes===null || minutes===null || !usualMode || !mode ? null : (baselineOutdoorMinutes-minutes)*homes*days,
 };
 const usualAt = nextDeparture(now,profile.fixedHour);
 const compareAt = usualHour===null ? null : nextDeparture(now,usualHour);
 const proposedAt = usualHour===null ? null : nextDeparture(now,alternativeHour ?? usualHour);
 const {usual,proposed,percent} = usualMode && mode && compareAt!==null && proposedAt!==null && baselineOutdoorMinutes!==null && minutes!==null
   ? compareOutdoorTime(data,compareAt,baselineOutdoorMinutes,proposedAt,minutes)
   : {usual:null,proposed:null,percent:null};
 const activityAt = Date.parse((plan.risk==="high" ? localDay(now) : planDay(now))+"T00:00:00+05:30") + activityHour*HOUR;
 const activityMinutes = plan.risk === "high" ? 0 : profile.outdoorMin;
 const activityComparison = compareOutdoorTime(data,activityAt,profile.outdoorMin,plan.window?.start ?? activityAt,activityMinutes);
 const {start:schoolAt, mean:schoolMean, reason:schoolReason} = schoolSession(data, now, schoolHour, schoolMinutes);
 const moveSchoolInside = schoolReason === "forecast" || schoolReason === "current";
 const briefFacts = {persona:profile.persona, risk:plan.risk, window:!!plan.window, lang};
 const context = JSON.stringify({
   ...briefFacts,
   evidence:{
     source:data.stale?"unavailable":data.source?.kind ?? "unavailable",
     sensitive:profile.sensitive,
     usual:activityComparison.usual === null ? null : Math.round(activityComparison.usual),
     proposed:activityComparison.proposed === null ? null : Math.round(activityComparison.proposed),
     activity:plan.risk==="high"?"indoor":plan.window?"shift":"review"
   }
 });
 const [briefRetry,setBriefRetry] = useState(0);
 const checkedAt = data.fetchedAt;
 const hasExplanation = brief.key === context && brief.engine.startsWith("Gemini");
 useEffect(() => {
   if (busy || tab !== "Daily brief" || hasExplanation) return;
   const abort = new AbortController();
   async function loadBrief() {
     try {
       const response = await fetch("/api/brief", {method:"POST", headers:{"Content-Type":"application/json"}, body:context, signal:abort.signal});
       if (!response.ok) throw new Error("Brief unavailable");
       const result = await response.json();
       if (typeof result.text !== "string" || !result.text.trim() || result.engine !== "Gemini") throw new Error("Invalid brief");
       if (!abort.signal.aborted) setBrief({text:result.text, engine:result.model ? "Gemini · "+result.model : "Gemini", key:context});
     } catch {
       if (!abort.signal.aborted) setBrief({text:"", engine:"Unavailable", key:context});
     }
   }
   void loadBrief();
   return () => abort.abort();
 }, [context,busy,checkedAt,tab,hasExplanation,briefRetry]);
 const currentBrief = brief.key === context ? brief : null;
 const factorSet = delhi ? TRANSPORT_FACTORS.delhi : TRANSPORT_FACTORS.india;
 const formatTime = (at:number) => new Date(at).toLocaleDateString("en-IN",{day:"numeric",month:"short",timeZone:zone})+" · "+clockTime(at)+" IST";
 return <><a className="skip" href="#main">Skip to planner</a><header><div className="brand"><Wind/>Vaayu</div><nav aria-label="Sections">{["Daily brief","Indoor lab","Swaps & impact"].map(t=><button key={t} aria-current={t===tab?"page":undefined} onClick={()=>setTab(t)}>{t}</button>)}</nav><button className="pill" onClick={()=>setDialog("city")}><MapPin size={16}/>{displayPlace.name}</button></header><main id="main"><div className="title-row"><div><div className="eyebrow">{now?new Intl.DateTimeFormat("en-IN",{weekday:"long",day:"numeric",month:"long",timeZone:zone}).format(now):"Daily planner"} · {displayPlace.name}</div><h1>{tab==="Daily brief"?"Your air brief.":tab+"."}</h1></div><button className="pill" onClick={()=>setDialog("profile")}><UsersRound size={17}/>{personaNames[profile.persona]}</button></div>
 {tab==="Daily brief"?<><div className="hero-grid"><article className={delhi?"hero":"hero regional"} data-air-risk={plan.risk}><div className="eyebrow"><Leaf size={15}/> Today’s call</div><h2>{busy?"Reading your local air…":plan.title}</h2><p>{busy?"Looking up conditions for "+displayPlace.name+".":plan.summary}</p><a className="button primary" href="#routine">View daily routine</a> <button className="button light" onClick={()=>setDialog("adapt")}>Adapt my day</button></article><article className="aq"><div className="eyebrow">{data.index?.partial?"Pollutant sub-index":"India AQI estimate"}</div><strong className="score">{data.index?.value??"—"}</strong> <b>{data.index?.band??(busy?"Updating":"Unavailable")}</b><p>PM2.5 <b>{data.pm25?.toFixed(1)??"—"}</b>　PM10 <b>{data.pm10?.toFixed(1)??"—"}</b> µg/m³</p><small>{data.source?(data.stale?"Stale · ":"")+data.source.kind+" · "+data.source.name+" · "+new Date(data.source.at).toLocaleDateString("en-IN",{timeZone:zone})+" "+clockTime(data.source.at)+" IST"+(data.source.distance!==null?" · "+data.source.distance.toFixed(1)+" km":""):busy?"Loading local data…":"Air readings temporarily unavailable"}</small></article></div>
<div className="air-bento"><Forecast s={data} now={now} slot={plan.window} loading={busy}/>
 <section className="panel weather-bento" aria-label="Local weather"><h2>Local weather</h2><div className="weather-tiles">{[["Temperature",data.weather?.temperature," °C"],["Humidity",data.weather?.humidity,"%"],["Wind",data.weather?.wind," km/h"],["Rain",data.weather?.rain," mm"]].map(([name,value,unit])=><div key={name}><small>{name}</small><strong>{value==null?"—":String(value)+unit}</strong></div>)}</div></section>
 </div><Journey place={displayPlace}/>
<section id="routine"><h2>Your daily routine</h2><article className="panel"><h3>Fixed trip and flexible activity</h3><label>Usual flexible activity time (IST)<select value={activityHour} onChange={e=>setActivityHour(Number(e.target.value))}>{Array.from({length:24},(_,hour)=><option key={hour} value={hour}>{String(hour).padStart(2,"0")}:00</option>)}</select></label><p>Next {plan.task.fixed} · {now ? formatTime(usualAt) : "Loading schedule"}.</p>
 {now>0 && <p aria-live="polite"><strong>Usual activity · {formatTime(activityAt)}</strong> · {profile.outdoorMin} min. {activityComparison.usual===null ? "Forecast exposure unavailable for this time." : activityComparison.usual.toFixed(1)+" µg·h/m³ estimated outdoor PM2.5 exposure."}</p>}
 {earliestOutdoorHour!==null && <p>Outdoor availability starts at {String(earliestOutdoorHour).padStart(2,"0")}:00 IST.</p>}
 {now>0 && <p>{plan.risk==="high" ? "Move flexible activity indoors today. This shifts "+profile.outdoorMin+" minutes away from outdoor air." :
   plan.window ? "Forecast option · "+formatTime(plan.window.start)+" · "+activityComparison.proposed?.toFixed(1)+" µg·h/m³ estimated outdoor exposure." :
   plan.risk==="unknown" ? "A current local reading is needed to recommend a change." : "No forecast slot fits your activity and the planner’s pollution limit."}</p>}
 {activityComparison.usual!==null && <small>Exposure estimate = forecast PM2.5 × outdoor time.</small>}</article><div className="related-actions">
  <button className="button light" onClick={()=>setTab("Indoor lab")}>Check room filtration</button>
  <button className="button light" onClick={()=>setTab("Swaps & impact")}>Compare a lower-emission trip</button>
</div></section><section className="panel"><div className="section-top"><h2>Why this plan?</h2><select aria-label="Briefing language" value={lang} onChange={e=>setLang(e.target.value as typeof lang)}><option value="en">English</option><option value="hi">हिन्दी</option></select></div><p role="status" lang={currentBrief?.text && !busy ? lang : "en"}>{busy ? "Waiting for local air data." : currentBrief?.text || (currentBrief ? "Gemini couldn’t generate an explanation right now." : "Gemini is preparing your explanation…")}</p>{!busy && currentBrief?.text && <small>{currentBrief.engine}</small>}{!busy && currentBrief && !currentBrief.text && <button className="button light" onClick={()=>{setBrief({text:"",engine:"",key:""});setBriefRetry(attempt=>attempt+1);}}>Retry explanation</button>}</section></>:
 tab==="Indoor lab"?<div className="cards two"><section className="panel"><div className="eyebrow">Room settings</div><h2>Size your filtration</h2><Slider label="Room area" value={area} set={setArea} min={5} max={100} unit=" m²"/><Slider label="Ceiling height" value={height} set={setHeight} min={2} max={5} step={0.1} unit=" m"/><Slider label="Smoke CADR" value={cadr} set={setCadr} min={0} max={800} unit=" m³/h"/></section><section className="panel"><div className="eyebrow">Equivalent clean-air changes</div><h2>{cadr>0 ? room.changes.toFixed(1)+" per hour" : "Enter smoke CADR to compare"}</h2><p>{room.volume.toFixed(1)} m³ room volume. The AHAM sizing reference corresponds to {Math.ceil(room.required)} m³/h CADR.</p>{cadr>0 && <p className="decision-result">{cadr>=room.required ? "This purifier meets the sizing reference for this room." : "This room needs about "+Math.ceil(room.required-cadr)+" m³/h more smoke CADR to meet the reference."}</p>}<p>{profile.purifier ? plan.indoor.title : "Start with a cleaner room. Avoid indoor smoke, and use an outdoor-vented kitchen exhaust if available"}. Wet-mop dusty surfaces and avoid burning incense indoors.</p><p>{plan.risk==="high"?"Limit opening outdoor-facing windows during heavy smog. Keep combustion appliances properly vented.":"Time ventilation around outdoor conditions and indoor smoke sources."}</p><a href={GUIDANCE_SOURCES.purifierSizing}>AHAM sizing method</a></section></div>:
 <div className="cards two"><section className="panel"><div className="eyebrow">Commute comparison</div><h2>Change your journey</h2><div className="form-grid swap-fields">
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
 <details><summary>How this was calculated</summary><p>Outdoor PM2.5 × time across each forecast hour. Usual {usual?.toFixed(1) ?? "—"} · alternative {proposed?.toFixed(1) ?? "—"} µg·h/m³. Carbon uses round-trip distance × the applicable factor, with carpool occupancy applied once.</p><p><a href={factorSet.car.source}>Transport factors · {factorSet.car.year}</a></p></details></section><section className="panel"><div className="eyebrow">Community impact</div><label>Community<select value={group} onChange={e=>setGroup(e.target.value as typeof group)}><option value="rwa">Housing society / RWA</option><option value="school">School</option></select></label>{group==="school"?<><h2>Plan an outdoor school session</h2>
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
 <small>One round trip per household per switch day. Travel emissions exclude home energy.</small></>}</section></div>}
 <footer><span>Vaayu · Air quality planner</span><span><a href="https://open-meteo.com/">Open-Meteo</a> · <a href="https://atmosphere.copernicus.eu/">CAMS</a> · <a href="https://openaq.org/">OpenAQ</a> · <a href={GUIDANCE_SOURCES.ncdcAdvisory}>Health guidance</a></span></footer></main>
 {dialog==="adapt"&&<AdaptDay close={()=>setDialog("")} initial={{fixedHour:profile.fixedHour,earliestOutdoorHour,outdoorMinutes:profile.outdoorMin,sensitive:profile.sensitive}} apply={value=>{setProfile({...profile,fixedHour:value.fixedHour ?? profile.fixedHour,outdoorMin:value.outdoorMinutes ?? profile.outdoorMin,sensitive:value.sensitive ?? profile.sensitive});setEarliestOutdoorHour(value.earliestOutdoorHour);setDialog("");}}/>}{dialog==="city"&&<LocationPicker close={()=>setDialog("")} select={p=>{choosePlace(p);setDialog("");}}/>}{dialog==="profile"&&<ProfilePicker profile={profile} close={()=>setDialog("")} onPreset={p=>{choosePlace(places[p]);setEarliestOutdoorHour(null);setProfile(preset(p));setCadr(0);setDialog("");}} onApply={p=>{setProfile(p);if(p.purifier!==profile.purifier)setCadr(0);setDialog("");}}/>}</>;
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
