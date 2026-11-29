import { z } from "zod";

export const personas = ["family", "commuter", "seniors", "student"] as const;
export type Persona = typeof personas[number];
export const modes = ["car", "bus", "metro", "carpool", "cycle", "walk", "wfh"] as const;
export type Mode = typeof modes[number];
export const personaNames: Record<Persona, string> = { family: "Family with kids", commuter: "Office commuter", seniors: "Senior couple", student: "Student cyclist" };
export const modeNames: Record<Mode, string> = { car: "Private car", bus: "City bus", metro: "Metro", carpool: "Carpool", cycle: "Cycle", walk: "Walk", wfh: "Work from home" };

export const placeSchema = z.object({
  name: z.string().trim().min(1).max(90), state: z.string().max(90),
  lat: z.number().min(6).max(38), lon: z.number().min(67).max(98.5)
});
export type Place = z.infer<typeof placeSchema>;
export const profileSchema = z.object({
  persona: z.enum(personas), sensitive: z.boolean(), fixedHour: z.number().int().min(0).max(23),
  outdoorMin: z.number().int().min(0).max(180), km: z.number().min(0).max(200),
  mode: z.enum(modes), metro: z.boolean(), wfh: z.boolean(), exhaust: z.boolean(), purifier: z.boolean()
});
export type Profile = z.infer<typeof profileSchema>;
export const places: Record<Persona, Place> = {
  family: { name: "New Delhi", state: "Delhi", lat: 28.6139, lon: 77.209 },
  commuter: { name: "Mumbai", state: "Maharashtra", lat: 19.076, lon: 72.8777 },
  seniors: { name: "Kolkata", state: "West Bengal", lat: 22.5726, lon: 88.3639 },
  student: { name: "Pune", state: "Maharashtra", lat: 18.5204, lon: 73.8567 }
};
export function preset(persona: Persona): Profile {
  const details = {
    family: { fixedHour: 15, outdoorMin: 35, km: 8, mode: "car", wfh: false, purifier: true },
    commuter: { fixedHour: 9, outdoorMin: 30, km: 18, mode: "car", wfh: true, purifier: false },
    seniors: { fixedHour: 11, outdoorMin: 25, km: 5, mode: "car", wfh: false, purifier: false },
    student: { fixedHour: 8, outdoorMin: 40, km: 7, mode: "cycle", wfh: false, purifier: false }
  } as const;
  return { persona, sensitive: persona === "seniors" || persona === "family", metro: true, exhaust: true, ...details[persona] };
}
export const pollutants = ["pm25", "pm10", "no2", "so2"] as const;
export type Pollutant = typeof pollutants[number];
export const pollutantNames: Record<Pollutant,string> = { pm25: "PM2.5", pm10: "PM10", no2: "NO₂", so2: "SO₂" };
export type Hour = { at: number } & Record<Pollutant, number | null>;
export type Band = "Good" | "Satisfactory" | "Moderate" | "Poor" | "Very poor" | "Severe";
export type AirIndex = { value: number; band: Band; dominant: Pollutant; count: number; partial: boolean };
export type Source = { kind: "observed" | "modelled"; name: string; provider: string; at: number; distance: number | null };
export type Weather = { at: number; temperature: number | null; humidity: number | null; wind: number | null; rain: number | null; boundary: number | null };
export type Snapshot = {
  fetchedAt: number; source: Source | null; stale: boolean; pm25: number | null; pm10: number | null;
  index: AirIndex | null; hours: Hour[]; weather: Weather | null; modelTime: number | null
};
export const emptySnapshot = (now = Date.now()): Snapshot => ({
  fetchedAt: now, source: null, stale: false, pm25: null, pm10: null, index: null, hours: [], weather: null, modelTime: null
});
export const HOUR = 3600000;
export const zone = "Asia/Kolkata";
export const cityKey = (p: Pick<Place,"lat"|"lon">) => p.lat.toFixed(3) + "," + p.lon.toFixed(3);
const clockFormatter = new Intl.DateTimeFormat("en-IN", { timeZone: zone, hour: "numeric", minute: "2-digit", hour12: true });
export const clockTime = (at: number) => clockFormatter.format(at);
export const localDay = (at: number) => new Date(at + 5.5 * HOUR).toISOString().slice(0, 10);
export const localHour = (at: number) => new Date(at + 5.5 * HOUR).getUTCHours();
export const planDay = (now: number) => localDay(now + (localHour(now) >= 20 ? 24 * HOUR : 0));
export function distanceKm(a: Pick<Place,"lat"|"lon">, b: Pick<Place,"lat"|"lon">) {
  const radians = Math.PI / 180;
  const h = Math.sin((a.lat - b.lat) * radians / 2) ** 2 + Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin((a.lon - b.lon) * radians / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

