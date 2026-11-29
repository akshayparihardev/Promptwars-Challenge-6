"use client";
import {useMemo,useState} from "react";
import {commuteCarbon} from "../lib/impact";
import {cityKey,type Place} from "../lib/model";
import {roadsSchema,type Road} from "../lib/roads";
import {LocationPicker} from "./Controls";
import {RoadMap} from "./RoadMap";

export function Journey({place}:{place:Place}) {
  const [origin,setOrigin]=useState<Place|null>(null);
  const [destination,setDestination]=useState<Place|null>(null);
  const [picker,setPicker]=useState<"from"|"to"|null>(null);
  const [roads,setRoads]=useState<Road[]>([]);
  const [resultKey,setResultKey]=useState("");
  const [selection,setSelection]=useState<number|null>(null);
  const [status,setStatus]=useState("");
  const [busy,setBusy]=useState(false);
  const [people,setPeople]=useState(1);
  const [price,setPrice]=useState("");
  const [mileage,setMileage]=useState("");
  const [priority,setPriority]=useState("emissions");
  const from=origin ?? place;
  const key=cityKey(from)+"/"+(destination ? cityKey(destination) : "");
  const results=resultKey===key ? roads : [];
  const options=useMemo(()=>roads.map(road=>{
    const distance=road.distance/1000;
    const co2=commuteCarbon(people>1?"carpool":"car",distance,people,false);
    const cost=Number(price)>0 && Number(mileage)>0 ? distance*Number(price)/Number(mileage)/people : null;
    return {distance,co2:co2===null ? null : co2/2,cost,minutes:Math.ceil(road.duration/60)};
  }),[roads,people,price,mileage]);
  const labels=useMemo(()=>options.map((option,index)=>
    "Route "+(index+1)+" · "+option.minutes+" min · "+(option.co2?.toFixed(2) ?? "—")+" kg CO₂/person"),[options]);
  const recommended=options.reduce((best,current,index)=>index===0 ||
    (priority==="fastest" ? current.minutes<options[best].minutes : current.distance<options[best].distance) ? index : best,0);
  const active=selection ?? recommended;

  async function compare() {
    if (!destination) return;
    setBusy(true);
    setStatus("Finding road routes…");
    setResultKey("");
    try {
      const query=new URLSearchParams({from:cityKey(from),to:cityKey(destination)});
      const response=await fetch("/api/routes?"+query,{signal:AbortSignal.timeout(14000)});
      if (!response.ok) throw new Error();
      const options=roadsSchema.parse((await response.json()).routes);
      setRoads(options);
      setResultKey(key);
      setSelection(null);
      setStatus(options.length ? options.length+" road "+(options.length===1?"route":"routes")+" found." : "No road routes found.");
    } catch {
      setStatus("Road routes are unavailable. Try again or choose different locations.");
    } finally {setBusy(false);}
  }

  return <section className="panel journey" aria-labelledby="journey-title">
    <h2 id="journey-title">Compare a road trip</h2>
    <form onSubmit={event=>{event.preventDefault();void compare();}}>
      <div className="journey-controls">
        <button type="button" className="button light" disabled={busy} onClick={()=>setPicker("from")}>From · {from.name}</button>
        <button type="button" className="button light" disabled={busy} onClick={()=>setPicker("to")}>To · {destination?.name ?? "Choose a city"}</button>
        <button className="button primary" disabled={busy || !destination || cityKey(from)===cityKey(destination)}>Find road routes</button>
      </div>
    </form>
    <p role="status">{status}</p>
    {!!results.length && <>
      <div className="journey-controls">
        <label>Priority<select value={priority} onChange={e=>{setPriority(e.target.value);setSelection(null);}}>
          <option value="emissions">Lower fuel use and CO₂</option><option value="fastest">Shortest estimated time</option>
        </select></label>
        <label>Car occupants<select value={people} onChange={e=>setPeople(Number(e.target.value))}>{[1,2,3,4,5,6].map(n=><option key={n}>{n}</option>)}</select></label>
        <label>Fuel price (₹/L)<input type="number" min="0" value={price} onChange={e=>setPrice(e.target.value)} /></label>
        <label>Vehicle mileage (km/L)<input type="number" min="0" value={mileage} onChange={e=>setMileage(e.target.value)} /></label>
      </div>
      <RoadMap roads={results} recommended={recommended} selected={active} labels={labels} onSelect={setSelection}/>
      <div className="journey-controls" aria-label="Road alternatives">
        {results.map((_,index)=><button className="button light" aria-pressed={index===active} key={index}
          onClick={()=>setSelection(index)}>{labels[index]}{index===recommended && " · Recommended"}</button>)}
      </div>
      <p><strong>Route {active+1}</strong> · {options[active].distance.toFixed(1)} km · {options[active].minutes} min · {options[active].co2?.toFixed(2)} kg CO₂/person · {options[active].cost===null ? "Add fuel price and mileage for estimated cost" : "₹"+options[active].cost.toFixed(2)+" fuel/person"}</p>
      <small>One-way driving estimates from OSRM. No live traffic or tolls. CO₂ uses an India petrol-car factor. Street-level exposure is unavailable.</small>
    </>}
    {picker && <LocationPicker close={()=>setPicker(null)} select={point=>{
      if (picker==="from") setOrigin(point);
      else setDestination(point);
      setStatus("");setPicker(null);
    }}/>}
  </section>;
}
