import { roadsSchema } from "../lib/roads";
import type { Place } from "../lib/model";

export async function loadRoads(from: Place, to: Place, loader = fetch) {
  const endpoints = [from,to].map(p => p.lon.toFixed(5)+","+p.lat.toFixed(5)).join(";");
  const url = "https://routing.openstreetmap.de/routed-car/route/v1/driving/"+endpoints+
    "?alternatives=3&overview=simplified&geometries=geojson";
  const response = await loader(url,{signal:AbortSignal.timeout(10000),headers:{"User-Agent":"Vaayu air quality planner (+https://github.com/akshayparihardev/Promptwars-Challenge-6)"}});
  if (!response.ok) return null;
  return roadsSchema.parse((await response.json()).routes);
}
