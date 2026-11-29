import { type AirIndex, type Band, HOUR, type Hour, type Pollutant, pollutants } from "./model";

const status: Band[] = ["Good", "Satisfactory", "Moderate", "Poor", "Very poor", "Severe"];
const bounds = [50, 100, 200, 300, 400, 500];
const limits: Record<Pollutant, number[]> = {
  pm25: [30, 60, 90, 120, 250, 380], pm10: [50, 100, 250, 350, 430, 510],
  no2: [40, 80, 180, 280, 400, 520], so2: [40, 80, 380, 800, 1600, 2400]
};
export function bandFor(value: number): Band {
  return status[bounds.findIndex(limit => value <= limit)] ?? "Severe";
}
export function subIndex(p: Pollutant, mean: number): number {
  const c = Math.max(0, Math.round(mean));
  const thresholds = limits[p];
  const i = thresholds.findIndex(n => c <= n);
  if (i < 0) return 500;
  const lower = i ? thresholds[i - 1] + 1 : 0;
  const base = i ? bounds[i - 1] + 1 : 0;
  return Math.round(base + (c - lower) * (bounds[i] - base) / (thresholds[i] - lower));
}
// Only measurements from one station or one model grid are passed together.
export function airIndex(hours: Hour[], end: number): AirIndex | null {
  const latestHour = Math.floor(end / HOUR);
  const values = new Map<number, Hour>();
  for (const row of hours) {
    const bucket = Math.floor(row.at / HOUR);
    if (row.at <= end && bucket <= latestHour && bucket > latestHour - 24) values.set(bucket, row);
  }
  const scores = pollutants.flatMap(p => {
    const samples = Array.from(values.values(), h => h[p]).filter((v): v is number => v !== null && Number.isFinite(v) && v >= 0);
    if (samples.length < 16) return [];
    return [{ p, value: subIndex(p, samples.reduce((s, n) => s + n, 0) / samples.length) }];
  });
  if (!scores.length) return null;
  scores.sort((a, b) => b.value - a.value);
  const { value, p } = scores[0];
  const hasPM = scores.some(s => s.p === "pm25" || s.p === "pm10");
  return { value, band: bandFor(value), dominant: p, count: scores.length, partial: scores.length < 3 || !hasPM };
}
