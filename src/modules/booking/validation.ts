import { z } from "zod";

export const createBookingSchema = z.object({
  body: z.object({
    turfId: z.string().cuid(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startHour: z.number().int().min(0).max(23),
    contactPhone: z.string().optional(),
    note: z.string().max(500).optional(),
  }),
});

export const updateBookingSchema = z.object({
  body: z.object({
    contactPhone: z.string().optional(),
    note: z.string().max(500).optional(),
  }),
  params: z.object({
    id: z.string().cuid(),
  }),
});

export const bookingIdSchema = z.object({
  params: z.object({
    id: z.string().cuid(),
  }),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema.shape.body>;
export type UpdateBookingInput = z.infer<typeof updateBookingSchema.shape.body>;