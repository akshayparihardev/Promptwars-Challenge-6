import { z } from "zod";

const endpoint = "https://generativelanguage.googleapis.com/v1beta/models";

// Keep paid-only and specialty models outside the runtime fallback chain.
export const rankedModels = [
  "gemini-4-hydrogen", "gemini-3.8-flash", "gemini-3.6-flash",
  "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"
] as const;
type Model = (typeof rankedModels)[number];
type State = { until: number; models: Model[]; cooldown: Map<Model, number>; discovery?: Promise<Model[]> };
const states = new WeakMap<typeof fetch, State>();

const catalogSchema = z.object({
  models: z.array(z.object({ name: z.string(), supportedGenerationMethods: z.array(z.string()).optional() })).default([]),
  nextPageToken: z.string().optional()
});
async function discover(key: string, loader: typeof fetch, state: State) {
  const found = new Set<string>();
  let page: string | undefined;
  do {
    const query = new URLSearchParams({pageSize:"100"});
    if (page) query.set("pageToken",page);
    const response = await loader(endpoint + "?" + query, {
      headers:{"x-goog-api-key":key}, signal:AbortSignal.timeout(2500), cache:"no-store"
    });
    if (!response.ok) throw new Error("Model catalog unavailable");
    const data = catalogSchema.parse(await response.json());
    for (const model of data.models) {
      if (model.supportedGenerationMethods?.includes("generateContent")) found.add(model.name.replace(/^models\//,""));
    }
    page = data.nextPageToken;
  } while (page);
  state.until = Date.now() + 60 * 60000;
  return state.models = rankedModels.filter(model => found.has(model));
}
function retryDelay(header: string | null) {
  if (!header) return 0;
  const seconds = Number(header);
  return Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now();
}
function quotaDelay(header: string | null, details: unknown) {
  const parsed = z.object({error:z.object({details:z.array(z.object({
    retryDelay:z.string().optional(),
    violations:z.array(z.object({quotaId:z.string().optional()})).optional()
  })).optional()})}).safeParse(details);
  let delay = Math.max(60000, retryDelay(header) || 0);
  for (const item of parsed.data?.error.details ?? []) {
    if (item.retryDelay?.endsWith("s")) delay = Math.max(delay, Number.parseFloat(item.retryDelay) * 1000 || 0);
    if (item.violations?.some(v => /perday|daily/i.test(v.quotaId ?? ""))) delay = Math.max(delay, 30 * 60000);
  }
  return delay;
}
const responseShape = z.object({candidates:z.array(z.object({
  content:z.object({parts:z.array(z.object({text:z.string().optional(),thought:z.boolean().optional()}))})
})).min(1)});

export async function generateRanked<T>(key: string, payload: unknown, verify: (value: unknown) => T | null, loader: typeof fetch, retryInvalid = false) {
  let state = states.get(loader);
  if (!state) {
    state = {until:0, models:[...rankedModels], cooldown:new Map()};
    states.set(loader,state);
  }
  const current = state;
  if (Date.now() >= current.until) {
    current.discovery ??= discover(key,loader,current).catch(() => {
      current.until = Date.now() + 60000;
      return current.models;
    }).finally(() => { current.discovery = undefined; });
    await current.discovery;
  }
  const deadline = Date.now() + 24000;
  let canRetryInvalid = retryInvalid;
  for (const model of current.models) {
    if ((current.cooldown.get(model) ?? 0) > Date.now()) continue;
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    try {
      const options = {
        method:"POST", headers:{"Content-Type":"application/json","x-goog-api-key":key},
        body:JSON.stringify(payload)
      };
      const response = await loader(endpoint + "/" + model + ":generateContent", {
        ...options, signal:AbortSignal.timeout(Math.min(8000,remaining))
      });
      if (response.status === 401) break;
      if (!response.ok) {
        if (response.status !== 400) {
          const delay = response.status === 429 ?
            quotaDelay(response.headers.get("Retry-After"), await response.json().catch(() => null)) :
            [403,404].includes(response.status) ? 30 * 60000 : 30000;
          current.cooldown.set(model,Date.now()+delay);
        }
        continue;
      }
      async function select(candidate: Response) {
        const parsed = responseShape.safeParse(await candidate.json());
        if (!parsed.success) return null;
        const text = parsed.data.candidates[0].content.parts.filter(part => !part.thought).map(part => part.text ?? "").join("");
        try { return verify(JSON.parse(text)); } catch { return null; }
      }
      const selection = await select(response);
      if (selection) return {selection,model};
      const retryRemaining = deadline - Date.now();
      if (canRetryInvalid && retryRemaining > 1000) {
        canRetryInvalid = false;
        const retry = await loader(endpoint + "/" + model + ":generateContent", {
          ...options, signal:AbortSignal.timeout(Math.min(4500,retryRemaining))
        });
        if (retry.ok) {
          const corrected = await select(retry);
          if (corrected) return {selection:corrected,model};
        }
      }
    } catch {
      current.cooldown.set(model, Date.now() + 30000);
    }
  }
  return null;
}
