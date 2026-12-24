import { z } from "zod";

export const adminUsersQuerySchema = z.object({
  query: z.object({
    search: z.string().optional(),
    role: z.enum(["PLAYER", "OWNER", "ADMIN"]).optional(),
    isBlocked: z.enum(["true", "false"]).optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(50).default(20),
    sortBy: z.enum(["createdAt", "name", "email", "role"]).default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  }),
});

export const adminPaymentsQuerySchema = z.object({
  query: z.object({
    status: z.enum(["PENDING", "SUCCEEDED", "FAILED", "REFUNDED"]).optional(),
    userId: z.string().optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(50).default(20),
    sortBy: z.enum(["createdAt", "amount", "status"]).default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  }),
});

export type AdminUsersQueryInput = z.infer<typeof adminUsersQuerySchema.shape.query>;
export type AdminPaymentsQueryInput = z.infer<typeof adminPaymentsQuerySchema.shape.query>;