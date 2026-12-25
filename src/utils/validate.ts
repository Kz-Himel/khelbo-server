import type { Request, Response, NextFunction, RequestHandler } from "express";
import { z } from "zod";
import { asyncHandler } from "./asyncHandler.js";
import { errorResponse } from "./response.js";

export const validate = (schema: z.ZodTypeAny): RequestHandler =>
  asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = schema.parse({ body: req.body, params: req.params, query: req.query }) as {
        body?: unknown;
        params?: unknown;
        query?: unknown;
      };
      if (parsed.body !== undefined) req.body = parsed.body;
      if (parsed.params !== undefined) req.params = parsed.params as Request["params"];
      if (parsed.query !== undefined) req.query = parsed.query as Request["query"];
      next();
    } catch (err) {
      if (err instanceof z.ZodError) {
        const errors: Record<string, string[]> = {};
        for (const e of err.issues) {
          const path = e.path.join(".");
          errors[path] = [...(errors[path] || []), e.message];
        }
        return errorResponse(res, "Validation failed", 400, errors);
      }
      next(err);
    }
  });
