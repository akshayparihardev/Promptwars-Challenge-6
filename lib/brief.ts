import type { Profile, Snapshot } from "./model";
import { dailyPlan, type Risk } from "./planner";

export const facts = {
  fixed: { en: "Keep your essential trip at its usual time.", hi: "ज़रूरी यात्रा अपने तय समय पर रखें।" },
  indoor: { en: "Choose an indoor activity while outdoor exposure is a concern.", hi: "बाहर प्रदूषण की चिंता हो तो घर के अंदर की गतिविधि चुनें।" },
  forecast: { en: "Use the forecast window to schedule flexible outdoor time.", hi: "बाहर के लचीले काम के लिए पूर्वानुमान में दिखाया समय चुनें।" },
  waiting: { en: "Spend less time waiting next to busy traffic.", hi: "व्यस्त सड़क के पास इंतज़ार का समय घटाएँ।" },
  cooking: { en: "Reduce cooking smoke at its source.", hi: "खाना बनाते समय धुएँ को उसके स्रोत पर कम करें।" },
  combine: { en: "Combine errands on a journey you already need.", hi: "एक ही ज़रूरी यात्रा में आसपास के काम पूरे करें।" },
  check: { en: "Check a fresh local reading before changing outdoor plans.", hi: "बाहर की योजना बदलने से पहले ताज़ा स्थानीय रीडिंग देखें।" }
} as const;
export type Fact = keyof typeof facts;
export type Language = "en" | "hi";
export type BriefContext = { persona: Profile["persona"]; risk: Risk; window: boolean; lang: Language };
export function briefContext(p: Profile, s: Snapshot, now: number, lang: Language): BriefContext {
  const plan = dailyPlan(s,p,now);
  return { persona:p.persona, risk:plan.risk, window:!!plan.window, lang };
}
export function allowedFacts(c: BriefContext): Fact[] {
  if (c.risk === "unknown") return ["check","cooking","combine"];
  if (c.risk === "high") return ["indoor", c.persona === "commuter" ? "waiting" : "fixed", "cooking","combine"];
  return [c.window ? "forecast" : "fixed", "waiting", "cooking", "combine"];
}
export const openers = {
  family: { en: ["For your family", "For school-day plans"], hi: ["आपके परिवार के लिए", "स्कूल की दिनचर्या के लिए"] },
  commuter: { en: ["For your workday", "For your commute"], hi: ["आपके काम के दिन के लिए", "आपके सफ़र के लिए"] },
  seniors: { en: ["For your household", "For your daily outings"], hi: ["आपके घर के लिए", "आपकी रोज़ की यात्रा के लिए"] },
  student: { en: ["For your class day", "For your campus commute"], hi: ["आपकी कक्षा के दिन के लिए", "आपके कॉलेज सफ़र के लिए"] }
};
export function renderBrief(c: BriefContext, selection: Fact[], opener: number) {
  return openers[c.persona][c.lang][opener] + (c.lang === "hi" ? " — " : " — ") + selection.map(id => facts[id][c.lang]).join(" ");
}
export function verifySelection(value: unknown, c: BriefContext): { order: Fact[]; opener: number } | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string,unknown>, allowed = allowedFacts(c);
  if (Object.keys(v).some(k => k !== "order" && k !== "opener") || (v.opener !== 0 && v.opener !== 1) || !Array.isArray(v.order) || v.order.length < 2 || v.order.length > 3) return null;
  if (new Set(v.order).size !== v.order.length || !v.order.every(id => allowed.includes(id)) || v.order[0] !== allowed[0]) return null;
  return { order: v.order as Fact[], opener: v.opener };
}
