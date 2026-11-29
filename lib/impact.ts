import { TRANSPORT_FACTORS } from "./evidence";
import { type Mode, type Hour, HOUR } from "./model";

export function roomFiltration(area: number, height: number, cadr: number) {
  const volume = area * height;
  if (![area, height, cadr].every(Number.isFinite) || area <= 0 || height <= 0 || cadr < 0) return null;
  return { volume, changes: cadr / volume, target: 4.8, required: 4.8 * volume };
}
export function commuteCarbon(mode: Mode, oneWayKm: number, occupancy: number, delhi: boolean): number | null {
  if (!Number.isFinite(oneWayKm) || oneWayKm < 0 || !Number.isFinite(occupancy) || occupancy < 1) return null;
  if (mode === "walk" || mode === "cycle" || mode === "wfh") return 0;
  const factors = delhi ? TRANSPORT_FACTORS.delhi : TRANSPORT_FACTORS.india;
  const factor = mode === "metro" ? (delhi ? TRANSPORT_FACTORS.delhi.metro : null) :
    mode === "bus" ? factors.bus : factors.car;
  if (!factor) return null;
  return oneWayKm * 2 * factor.kgCO2PerKm / (mode === "carpool" ? occupancy : 1);
}
// Integrate only the reported outdoor segment; an uncovered hour makes the estimate unavailable.
export function outdoorExposure(hours: Hour[], start: number, minutes: number): number | null {
  if (!Number.isFinite(minutes) || minutes < 0 || !Number.isFinite(start)) return null;
  const end = start + minutes * 60000;
  let cursor = start, total = 0;
  while (cursor < end) {
    const hour = hours.find(h => h.at <= cursor && cursor < h.at + HOUR);
    if (!hour || hour.pm25 === null) return null;
    const next = Math.min(end, hour.at + HOUR);
    total += hour.pm25 * (next - cursor) / HOUR;
    cursor = next;
  }
  return total;
}
export function changePercent(base: number | null, alternative: number | null) {
  return base === null || alternative === null || base <= 0 ? null : 100 * (base - alternative) / base;
}
export function communityImpact(dailyKg: number | null, minutesSaved: number, homes: number, days: number) {
  const shifts = homes * days;
  return { kg: dailyKg === null ? null : dailyKg * shifts, minutes: minutesSaved * shifts };
}
