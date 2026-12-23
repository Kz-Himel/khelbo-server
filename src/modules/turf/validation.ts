import { z } from "zod";

export const createTurfSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100),
    location: z.string().min(2).max(200),
    sportType: z.enum(["FOOTBALL", "BADMINTON", "CRICKET"]),
    pricePerHour: z.number().int().positive(),
    openHour: z.number().int().min(0).max(23),
    closeHour: z.number().int().min(0).max(23),
    imageUrls: z.array(z.string().url()).optional().default([]),
    description: z.string().max(2000).optional(),
  }),
});

export const updateTurfSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100).optional(),
    location: z.string().min(2).max(200).optional(),
    sportType: z.enum(["FOOTBALL", "BADMINTON", "CRICKET"]).optional(),
    pricePerHour: z.number().int().positive().optional(),
    openHour: z.number().int().min(0).max(23).optional(),
    closeHour: z.number().int().min(0).max(23).optional(),
    imageUrls: z.array(z.string().url()).optional(),
    description: z.string().max(2000).optional(),
    isActive: z.boolean().optional(),
  }),
  params: z.object({
    id: z.string().cuid(),
  }),
});

export const turfIdSchema = z.object({
  params: z.object({
    id: z.string().cuid(),
  }),
});

export type CreateTurfInput = z.infer<typeof createTurfSchema.shape.body>;
export type UpdateTurfInput = z.infer<typeof updateTurfSchema.shape.body>;