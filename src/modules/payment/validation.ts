import { z } from "zod";

export const createCheckoutSessionSchema = z.object({
  body: z.object({
    bookingId: z.string().cuid(),
  }),
});

export type CreateCheckoutSessionInput = z.infer<typeof createCheckoutSessionSchema.shape.body>;