import { z } from "zod";

export const routineConstraints = z.object({
  fixedHour: z.number().int().min(0).max(23).nullable(),
  earliestOutdoorHour: z.number().int().min(0).max(23).nullable(),
  outdoorMinutes: z.number().int().min(0).max(180).nullable(),
  sensitive: z.boolean().nullable(),
}).strict();

export type RoutineConstraints = z.infer<typeof routineConstraints>;
