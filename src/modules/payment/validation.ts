import { z } from "zod";

export const createCheckoutSessionSchema = z.object({
  body: z.object({
    bookingId: z.string().cuid(),
  }),
});

export const webhookSchema = z.object({
  body: z.object({
    id: z.string(),
    type: z.string(),
    data: z.object({
      object: z.object({
        id: z.string(),
        amount_total: z.number(),
        currency: z.string(),
        status: z.string(),
        payment_status: z.string(),
        metadata: z.record(z.string()),
      }),
    }),
  }),
});

export type CreateCheckoutSessionInput = z.infer<typeof createCheckoutSessionSchema.shape.body>;