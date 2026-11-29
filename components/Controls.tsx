"use client";
import { useEffect, useRef, useState } from "react";
import { MapPin, Navigation, Search, X, Check, UsersRound, BriefcaseBusiness, Bike, Heart, SlidersHorizontal } from "lucide-react";
import { distanceKm, modeNames, modes, personaNames, personas, places, preset, type Place, type Profile, type Persona } from "../lib/model";
export const personaIcons = {family:UsersRound,commuter:BriefcaseBusiness,seniors:Heart,student:Bike};
export function Sheet({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  return <dialog ref={ref} className="sheet" aria-label={title} onCancel={close} onClick={e=>{if(e.target===ref.current)close();}}>
    <div className="sheet-inner"><div className="sheet-heading"><h2>{title}</h2><button className="icon-button" onClick={close} aria-label="Close dialog"><X size={20}/></button></div>{children}</div>
  </dialog>;
}
export function LocationPicker({select,close}:{select:(p:Place)=>void;close:()=>void}){
  const [query,setQuery]=useState(""),[found,setFound]=useState<Place[]>([]),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  useEffect(()=>{
    const q=query.trim(), controller=new AbortController();
    if(q.length<2) return;
    const t=setTimeout(async()=>{
      setBusy(true);setMessage("");
      try{
        const res=await fetch("/api/cities?q="+encodeURIComponent(q),{signal:controller.signal});
        if(!res.ok) throw new Error();
        const data=await res.json() as {cities:Place[]}; if(controller.signal.aborted)return;
        setFound(data.cities);setMessage(data.cities.length?"":"No matching Indian city. Try a nearby city or district.");
      }catch{if(!controller.signal.aborted)setMessage("City search is unavailable. You can still select a preset city.");}
      finally{if(!controller.signal.aborted)setBusy(false);}
    },220);
    return ()=>{clearTimeout(t);controller.abort();};
  },[query]);
  const gps=()=>{
    if(!navigator.geolocation){setMessage("Location is unavailable. Search for your city.");return;}
    setMessage("Finding a nearby supported city…");
    navigator.geolocation.getCurrentPosition(pos=>{
      const p={lat:pos.coords.latitude,lon:pos.coords.longitude};
      const nearest=Object.values(places).map(city=>({city,km:distanceKm(p,city)})).sort((a,b)=>a.km-b.km)[0];
      if(nearest.km<=35){select(nearest.city);return;}
      setMessage("Choose your Indian city by name so we can confirm the correct area.");
    },()=>setMessage("Location access is unavailable. You can search for your city."),{timeout:8000,maximumAge:300000});
  };
  return <Sheet title="Choose your city" close={close}><label className="searchbox"><Search size={18}/><input autoFocus value={query} placeholder="Search cities across India" aria-label="Search Indian cities" maxLength={80} onChange={e=>{setQuery(e.target.value);setFound([]);setMessage("");setBusy(false);}}/></label>
    <button className="button light gps" onClick={gps}><Navigation size={16}/>Use my location</button>
    <p role="status" className="helper">{busy?"Searching…":message}</p>
    <div className="city-list">{(query.trim().length>=2 ? found : Object.values(places)).map(p=><button key={p.lat+","+p.lon} onClick={()=>select(p)}><MapPin size={17}/><span><strong>{p.name}</strong><small>{p.state}, India</small></span></button>)}</div>
  </Sheet>;
}
export function ProfilePicker({profile,onPreset,onApply,close}:{profile:Profile;onPreset:(p:Persona)=>void;onApply:(p:Profile)=>void;close:()=>void}){
  const [p,setP]=useState(profile);
  const change=<K extends keyof Profile>(k:K,v:Profile[K])=>setP(s=>({...s,[k]:v}));
  return <Sheet title="Your household profile" close={close}>
    <h3 className="form-title">Try a city and lifestyle</h3><div className="presets">{personas.map(type=>{const Icon=personaIcons[type];return <button key={type} onClick={()=>onPreset(type)}><Icon size={18}/><span><strong>{places[type].name}</strong><small>{personaNames[type]}</small></span></button>;})}</div>
    <h3 className="form-title separated"><SlidersHorizontal size={16}/> Edit this household</h3>
    <div className="form-grid"><label>Household<select value={p.persona} onChange={e=>{const next=e.target.value as Persona;setP({...preset(next),metro:p.metro});}}>{personas.map(k=><option key={k} value={k}>{personaNames[k]}</option>)}</select></label>
    <label>Usual travel<select value={p.mode} onChange={e=>change("mode",e.target.value as Profile["mode"])}>{modes.filter(k=>k!=="wfh" || p.wfh).map(k=><option key={k} value={k}>{modeNames[k]}</option>)}</select></label>
    <label>Fixed departure (IST)<select value={p.fixedHour} onChange={e=>change("fixedHour",+e.target.value)}>{Array.from({length:24},(_,i)=><option value={i} key={i}>{String(i).padStart(2,"0")}:00</option>)}</select></label>
    <label>One-way travel (km)<input type="number" min="0" max="200" value={p.km} onChange={e=>change("km",Math.min(200,Math.max(0,Number(e.target.value))))}/></label></div>
    <Slider label="Outdoor activity" unit=" min" value={p.outdoorMin} min={0} max={180} set={n=>change("outdoorMin",n)}/>
    <div className="checks">{([["sensitive","Pollution-sensitive household member"],["metro","Metro is an option"],["wfh","Can work from home"],["exhaust","Kitchen exhaust vents outdoors"],["purifier","Have a room air purifier"]] as const).map(([k,label])=><label key={k}><input type="checkbox" checked={p[k]} onChange={e=>setP(v=>({...v,[k]:e.target.checked,mode:!e.target.checked && ((k==="wfh" && v.mode==="wfh") || (k==="metro" && v.mode==="metro")) ? "bus" : v.mode}))}/>{label}</label>)}</div>
    <button className="button primary wide" onClick={()=>onApply(p)}><Check size={17}/>Apply profile</button>
  </Sheet>;
}
export function Slider({label,unit,value,min,max,step=1,set}:{label:string;unit?:string;value:number;min:number;max:number;step?:number;set:(v:number)=>void}){
  return <label className="slider-label"><span>{label}<output>{value}{unit}</output></span><input type="range" min={min} max={max} step={step} value={value} onChange={e=>set(+e.target.value)} aria-label={label} aria-valuetext={String(value)+(unit??"")}/></label>;
}

