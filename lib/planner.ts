import { outdoorExposure } from "./impact";
import { clockTime, localDay, localHour, planDay, type Profile, type Snapshot, type Hour } from "./model";
export type Risk = "unknown" | "lower" | "caution" | "high";
export type Action = { title: string; why: string; impact: string; greener: string };
export type Slot = { start: number; end: number; mean: number };
export function riskFor(s: Snapshot, p: Pick<Profile, "sensitive">): Risk {
  if (!s.source || s.stale) return "unknown";
  const aqi = s.index?.value;
  if ((aqi ?? 0) > 200 || (p.sensitive && (aqi ?? 0) > 100)) return "high";
  // A sharp current particle spike warrants caution even before a rolling index catches up.
  if ((s.pm25 ?? 0) > 120 || (s.pm10 ?? 0) > 350) return "high";
  if (aqi == null || s.index?.partial || aqi > 100 || (p.sensitive && aqi > 50)) return "caution";
  return "lower";
}
export function lowerWindow(rows: Hour[], now: number, day = planDay(now), minutes = 120, earliestHour = 7): Slot | null {
  if (minutes <= 0) return null;
  let best: Slot | null = null;
  for (const row of rows) {
    const end = row.at + minutes * 60000;
    if (row.at < now || localDay(row.at) !== day || localDay(end - 1) !== day || localHour(row.at) < earliestHour) continue;
    const exposure = outdoorExposure(rows,row.at,minutes);
    if (exposure === null) continue;
    const mean = exposure * 60 / minutes;
    if (!best || mean < best.mean) best = {start:row.at,end,mean};
  }
  return best;
}
const tasks = {
  family: { fixed: "school pickup", activity: "park play", indoor: "an indoor game" },
  commuter: { fixed: "work commute", activity: "after-work exercise", indoor: "an indoor stretch break" },
  seniors: { fixed: "essential outing", activity: "a long walk", indoor: "a gentle indoor activity" },
  student: { fixed: "class commute", activity: "a training ride", indoor: "an indoor study or activity break" }
};
export function dailyPlan(s: Snapshot, p: Profile, now: number, earliestOutdoorHour = 0) {
  const risk = riskFor(s, p);
  const task = tasks[p.persona];
  const candidate = s.stale || !s.source ? null : lowerWindow(s.hours, now, planDay(now), p.outdoorMin, Math.max(7, earliestOutdoorHour));
  const window = risk === "high" || risk === "unknown" || (candidate && (candidate.mean > 120 || p.outdoorMin * 60000 > candidate.end - candidate.start)) ? null : candidate;
  const fixedTime = String(p.fixedHour % 12 || 12) + (p.fixedHour < 12 ? " am" : " pm");
  const title = risk === "unknown" ? "Check the air before heading out." :
    risk === "high" ? ({ family: "Keep play indoors today.", seniors: "Bring your walk indoors.", commuter: "Keep outdoor waits short.", student: "Move training indoors today." }[p.persona]) :
    risk === "caution" ? "Keep outdoor plans flexible." : "Plan around the clearer hours.";
  const summary = risk === "unknown" ? "Current local conditions need an update. Keep essential plans, and recheck before moving outdoor activity." :
    risk === "high" ? "Keep your " + task.fixed + " at " + fixedTime + ". Choose " + task.indoor + " in place of " + task.activity + "." :
    "Keep your " + task.fixed + " at " + fixedTime + ". " + (window ? "The lowest forecast PM2.5 for your activity is around " + clockTime(window.start) + " IST " + (localDay(window.start) === localDay(now) ? "today." : "tomorrow.") : "No forecast slot fits your activity and the planner’s pollution limit.");
  const routine: Action = { title: risk === "high" ? "Move " + task.activity + " indoors" : "Plan around your " + task.fixed,
    why: summary, impact: risk === "high" ? "Your " + p.outdoorMin + " planned outdoor minutes can be moved indoors." : (window ? "Lower forecast PM2.5 from " + clockTime(window.start) + " to " + clockTime(window.end) + " IST." : "The fixed trip stays at " + fixedTime + "."),
    greener: "Combine an errand with a trip you already need." };
  const indoor: Action = { title: p.exhaust ? "Vent cooking smoke outside" : "Reduce smoke at its source",
    why: p.exhaust ? "A hood vented outdoors removes cooking emissions near the pan." : "Incense, smoking and smoky cooking add particles indoors.",
    impact: "Fewer particles are released into the occupied room. Indoor concentration needs a sensor.",
    greener: "Use a lid and gentler heat where practical." };
  const swap: Action = { title: p.wfh ? "Compare a work-from-home day" : p.mode === "cycle" ? "Compare cycling with a city bus" : "Share a trip you already make",
    why: p.wfh ? "A day at home can replace the usual return commute." : "Distance, outdoor waiting and vehicle occupancy change the trade-off.",
    impact: "Compare your " + p.km + " km one-way journey in Swaps & impact.",
    greener: p.metro ? "Compare available rail and bus options." : "Consider a shared ride or a city bus." };
  return { risk, window, title, summary, routine, indoor, swap, task, fixedTime };
}
