import { z } from "zod";
export const roadsSchema = z.array(z.object({
  distance: z.number().nonnegative(),
  duration: z.number().nonnegative(),
  geometry: z.object({
    type: z.literal("LineString"),
    coordinates: z.array(z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)])).min(2).max(20000),
  }),
})).max(5);
export type Road = z.infer<typeof roadsSchema>[number];
