import { z } from "zod";
import { airIndex } from "../lib/aqi";
import { cityKey, distanceKm, emptySnapshot, HOUR, places, type Hour, type Place, type Pollutant, type Snapshot, type Weather } from "../lib/model";

type Loader = typeof fetch;
const coordinateQuery = (p: Place) => ({ latitude: String(p.lat), longitude: String(p.lon), timeformat: "unixtime", timezone: "GMT" });
const series = z.array(z.number().nullable());
const grid = z.object({ time: z.array(z.number()), pm2_5: series, pm10: series, nitrogen_dioxide: series, sulphur_dioxide: series });
const weatherFields = ["temperature_2m", "relative_humidity_2m", "wind_speed_10m", "precipitation", "boundary_layer_height"] as const;
const reading = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
async function getJson(url: URL, loader: Loader, key?: string): Promise<unknown> {
  const response = await loader(url, { signal: AbortSignal.timeout(6500), headers: key ? { "X-API-Key": key } : {}, cache: "no-store" });
  if (!response.ok) throw new Error("Environmental provider unavailable");
  return response.json();
}
function endpoint(base: string, params: Record<string,string>) {
  const url = new URL(base);
  url.search = new URLSearchParams(params).toString();
  return url;
}
export async function regional(p: Place, now: number, loader: Loader = fetch) {
  const url = endpoint("https://air-quality-api.open-meteo.com/v1/air-quality", {
    ...coordinateQuery(p), hourly: "pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide", past_days: "2", forecast_days: "3", domains: "cams_global"
  });
  const raw = z.object({ hourly: grid }).parse(await getJson(url, loader)).hourly;
  const hours: Hour[] = raw.time.map((sec, i) => ({ at: sec * 1000, pm25: reading(raw.pm2_5[i]), pm10: reading(raw.pm10[i]), no2: reading(raw.nitrogen_dioxide[i]), so2: reading(raw.sulphur_dioxide[i]) }));
  const current = hours.find(h => h.at <= now && h.at + HOUR > now && (h.pm25 !== null || h.pm10 !== null));
  if (!current) return { hours, current: null, index: null };
  return { hours, current, index: airIndex(hours, current.at) };
}
export async function weather(p: Place, now: number, loader: Loader = fetch): Promise<Weather | null> {
  const target = endpoint("https://api.open-meteo.com/v1/forecast", { ...coordinateQuery(p), hourly: weatherFields.join(","), past_days: "1", forecast_days: "1" });
  const schema = z.object({ time: z.array(z.number()), temperature_2m: series, relative_humidity_2m: series, wind_speed_10m: series, precipitation: series, boundary_layer_height: series.optional() });
  const data = z.object({ hourly: schema }).parse(await getJson(target, loader)).hourly;
  const i = data.time.findIndex(t => t * 1000 <= now && (t + 3600) * 1000 > now);
  return i < 0 ? null : { at: data.time[i] * 1000, temperature: data.temperature_2m[i] ?? null, humidity: reading(data.relative_humidity_2m[i]), wind: reading(data.wind_speed_10m[i]), rain: reading(data.precipitation[i]), boundary: reading(data.boundary_layer_height?.[i]) };
}
const parameter = z.object({ name: z.string(), units: z.string() });
const locSchema = z.object({
  id: z.number(), name: z.string(), coordinates: z.object({ latitude: z.number(), longitude: z.number() }),
  country: z.object({ code: z.string() }), provider: z.object({ name: z.string() }).nullish(), isMobile: z.boolean().optional(),
  sensors: z.array(z.object({ id: z.number(), parameter }))
});
const wrap = <T extends z.ZodType>(item: T) => z.object({ results: z.array(item) });
const keys: Record<string, Pollutant> = { pm25: "pm25", pm10: "pm10", no2: "no2", so2: "so2" };
function microUnit(unit: string) { return ["µg/m³","μg/m³","ug/m3","µg/m3","μg/m3"].includes(unit.toLowerCase().trim()); }
const op = (path: string, params: Record<string,string> = {}) => endpoint("https://api.openaq.org/v3/" + path, params);
export async function observed(p: Place, key: string, now: number, loader: Loader = fetch) {
  const response = wrap(locSchema).parse(await getJson(op("locations", { coordinates: cityKey(p), radius: "25000", limit: "100", iso: "IN" }), loader, key));
  const candidates = response.results.filter(x => x.country.code === "IN" && !x.isMobile).map(loc => ({
    loc, km: distanceKm(p, { lat: loc.coordinates.latitude, lon: loc.coordinates.longitude })
  })).filter(x => x.km <= 25).sort((a,b) => a.km - b.km).slice(0, 4);
  const latestShape = wrap(z.object({ sensorsId: z.number(), value: z.number().nullable(), datetime: z.object({ utc: z.string() }) }));
  const checked = await Promise.all(candidates.map(async ({ loc, km }) => {
    const sensors = loc.sensors.filter(s => keys[s.parameter.name] && microUnit(s.parameter.units));
    if (!sensors.some(s => s.parameter.name.startsWith("pm"))) return null;
    try {
      const latest = latestShape.parse(await getJson(op("locations/" + loc.id + "/latest"), loader, key));
      const fresh = latest.results.flatMap(r => {
        const sensor = sensors.find(s => s.id === r.sensorsId);
        const at = Date.parse(r.datetime.utc);
        return sensor && reading(r.value) !== null && at <= now && at >= now - 3 * HOUR ? [{ p: keys[sensor.parameter.name], value: r.value as number, at, sensor: sensor.id }] : [];
      }).sort((a,b) => b.at - a.at);
      return fresh.some(r => r.p === "pm25" || r.p === "pm10") ? { loc, km, fresh } : null;
    } catch { return null; }
  }));
  const found = checked.find(x => x !== null);
  if (!found) return null;
  const { loc, km, fresh } = found;
  const head = fresh.find(r => r.p === "pm25") ?? fresh.find(r => r.p === "pm10")!;
  const byHour = new Map<number, Hour>();
  const measured = Array.from(new Set(fresh.map(r => r.p))).map(p => fresh.find(r => r.p === p)!);
  await Promise.allSettled(measured.map(async r => {
    const rows = wrap(z.object({ value: z.number().nullable(), period: z.object({ datetimeTo: z.object({ utc: z.string() }) }) })).parse(await getJson(op("sensors/" + r.sensor + "/hours", {
      datetime_from: new Date(head.at - 24 * HOUR).toISOString(), datetime_to: new Date(head.at).toISOString(), limit: "25"
    }), loader, key));
    for (const row of rows.results) {
      const at = Date.parse(row.period.datetimeTo.utc);
      if (!Number.isFinite(at)) continue;
      const h = byHour.get(at) ?? { at, pm25: null, pm10: null, no2: null, so2: null };
      h[r.p] = reading(row.value); byHour.set(at,h);
    }
  }));
  // One timestamp on the source chip refers to the primary particle reading.
  // Suppress secondary readings from another reporting hour.
  const sameHour = fresh.filter(r => Math.floor(r.at / HOUR) === Math.floor(head.at / HOUR));
  return { source: { kind: "observed" as const, name: loc.name, provider: loc.provider?.name || "OpenAQ", at: head.at, distance: km }, pm25: sameHour.find(r => r.p === "pm25")?.value ?? null,
    pm10: sameHour.find(r => r.p === "pm10")?.value ?? null, index: airIndex(Array.from(byHour.values()), head.at) };
}
export async function loadAir(p: Place, key?: string, now = Date.now(), loader: Loader = fetch): Promise<Snapshot> {
  const [model, localWeather, station] = await Promise.all([regional(p, now, loader).catch(() => null), weather(p, now, loader).catch(() => null), key ? observed(p, key, now, loader).catch(() => null) : null]);
  const current = model?.current;
  return { ...emptySnapshot(now), hours: model?.hours ?? [], weather: localWeather, modelTime: current?.at ?? null,
    ...(station ?? (current ? { source: { kind: "modelled", name: "CAMS Global", provider: "Open-Meteo", at: current.at, distance: null }, pm25: current.pm25, pm10: current.pm10, index: model?.index ?? null } : {})) };
}
const geo = z.object({ name: z.string(), country_code: z.string(), latitude: z.number(), longitude: z.number(), admin1: z.string().optional() });
export async function findCities(q: string, loader: Loader = fetch): Promise<Place[]> {
  const fallback = Object.values(places).filter(p => (p.name + " " + p.state).toLowerCase().includes(q.toLowerCase()));
  try {
    const data = z.object({ results: z.array(geo).optional() }).parse(await getJson(endpoint("https://geocoding-api.open-meteo.com/v1/search", { name: q, countryCode: "IN", language: "en", count: "8" }), loader));
    const cities = (data.results ?? []).filter(r => r.country_code === "IN").map(r => ({ name: r.name, state: r.admin1 ?? "India", lat: r.latitude, lon: r.longitude }));
    return cities.length ? cities : fallback;
  } catch { return fallback; }
}
