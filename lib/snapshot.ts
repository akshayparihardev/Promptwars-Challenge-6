import { z } from "zod";
import { pollutants, type Snapshot } from "./model";

const quantity = z.number().nonnegative().nullable();
const instant = z.number().int().min(0).max(8.64e15);
const schema = z.object({
  fetchedAt: instant, stale: z.boolean(), modelTime: instant.nullable(),
  source: z.object({
    kind: z.enum(["observed", "modelled"]), name: z.string().min(1),
    provider: z.string(), at: instant, distance: quantity,
  }).nullable(),
  pm25: quantity, pm10: quantity,
  index: z.object({
    value: z.number().int().min(0).max(500), dominant: z.enum(pollutants),
    count: z.number().int().min(1).max(pollutants.length), partial: z.boolean(),
    band: z.enum(["Good", "Satisfactory", "Moderate", "Poor", "Very poor", "Severe"]),
  }).nullable(),
  hours: z.array(z.object({at:instant, pm25:quantity, pm10:quantity, no2:quantity, so2:quantity})),
  weather: z.object({
    at:instant, temperature:z.number().nullable(), humidity:z.number().min(0).max(100).nullable(),
    wind:quantity, rain:quantity, boundary:quantity,
  }).nullable(),
}) satisfies z.ZodType<Snapshot>;

export function usableSnapshot(value: unknown): value is Snapshot {
  return schema.safeParse(value).success;
}
