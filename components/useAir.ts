import { usableSnapshot } from "../lib/snapshot";
import { useEffect, useState } from "react";
import { cityKey, emptySnapshot, HOUR, type Place, type Snapshot } from "../lib/model";

const refreshInterval = 60000;
export function useAir(place: Place, ready: boolean) {
  const id = cityKey(place);
  const [result,setResult] = useState<{id:string;data:Snapshot;busy:boolean}>({id:"",data:emptySnapshot(0),busy:true});
  useEffect(()=>{
    if (!ready) return;
    let active = true;
    let request: AbortController | undefined;
    let lastAttempt = 0;
    let lastGood: Snapshot | null = null;
    const storageKey = "vaayu:v1:air:" + id;
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (usableSnapshot(stored) && stored.source) lastGood = stored;
    } catch { /* Storage is optional. */ }
    function staleCopy(): Snapshot | null {
      const now = Date.now();
      if (!lastGood?.source || lastGood.source.at > now || now - lastGood.source.at > 24 * HOUR) return null;
      return {...lastGood,stale:true,hours:[],weather:null,modelTime:null};
    }
    async function update() {
      if (!active || request || document.hidden) return;
      lastAttempt = Date.now();
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(()=>controller.abort(),23000);
      try {
        const [lat,lon] = id.split(",");
        const response = await fetch("/api/air?lat="+lat+"&lon="+lon,{signal:controller.signal,cache:"no-store"});
        if(!response.ok) throw new Error("Air data unavailable");
        const data: unknown = await response.json();
        if(!usableSnapshot(data)) throw new Error("Invalid air data");
        if (!active) return;
        if (data.source && !data.stale) {
          lastGood = data;
          try { localStorage.setItem(storageKey,JSON.stringify(data)); } catch { /* Storage is optional. */ }
        }
        const prior = staleCopy();
        setResult({id,data:data.source || !prior ? data : {...prior,weather:data.weather},busy:false});
      } catch {
        if (active) setResult({id,data:staleCopy() ?? emptySnapshot(),busy:false});
      } finally {
        clearTimeout(timeout);
        request = undefined;
      }
    }
    function onVisible() {
      if (Date.now() - lastAttempt >= 10000) void update();
    }
    function onOnline() { void update(); }
    void update();
    const timer = setInterval(update,refreshInterval);
    document.addEventListener("visibilitychange",onVisible);
    window.addEventListener("focus",onVisible);
    window.addEventListener("online",onOnline);
    return ()=>{
      active = false;
      request?.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange",onVisible);
      window.removeEventListener("focus",onVisible);
      window.removeEventListener("online",onOnline);
    };
  },[id,ready]);
  return result.id===id ? {data:result.data,busy:result.busy} : {data:emptySnapshot(0),busy:true};
}

