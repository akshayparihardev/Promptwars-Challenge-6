import { riskFor } from "./planner";
import { HOUR, localDay, type Snapshot } from "./model";
import { outdoorExposure, changePercent } from "./impact";

export function nextDeparture(now: number, hour: number) {
  const today = Date.parse(localDay(now) + "T00:00:00+05:30") + hour * HOUR;
  return today >= now ? today : today + 24 * HOUR;
}

export function compareOutdoorTime(data: Snapshot, usualAt: number, usualMinutes: number, proposedAt: number, proposedMinutes: number) {
  const hours = data.stale ? [] : data.hours;
  const usual = outdoorExposure(hours, usualAt, usualMinutes);
  const proposed = outdoorExposure(hours, proposedAt, proposedMinutes);
  return { usual, proposed, percent: changePercent(usual, proposed) };
}

export function schoolImpact(students: number, minutesPerDay: number, days: number) {
  return students * minutesPerDay * days;
}

export function schoolSession(data: Snapshot, now: number, hour: number, minutes: number) {
  const start = nextDeparture(now, hour);
  const exposure = data.stale || !data.source || minutes <= 0 ? null : outdoorExposure(data.hours, start, minutes);
  const mean = exposure === null ? null : exposure * 60 / minutes;
  if (mean === null) return {start, mean, reason: "unavailable" as const};
  if (mean > 120) return {start, mean, reason: "forecast" as const};
  if (localDay(start) === localDay(now) && riskFor(data, {sensitive:true}) === "high") {
    return {start, mean, reason: "current" as const};
  }
  return {start, mean, reason: "review" as const};
}
