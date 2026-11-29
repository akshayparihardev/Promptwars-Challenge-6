import { useEffect, useState } from "react";
import { places, placeSchema, type Place } from "../lib/model";

export function usePlannerLocation() {
 const [place,setPlace]=useState(places.family);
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
 function choosePlace(value:Place) {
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
 return {place,displayPlace,choosePlace};
}
