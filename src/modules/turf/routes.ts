import { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { errorResponse } from "../../utils/response.js";
import { verifyTokenMiddleware, verifyOwner } from "../../middlewares/auth.js";
import {
  createTurfController,
  getTurfController,
  listTurfsController,
  updateTurfController,
  deleteTurfController,
  deactivateTurfController,
  getMyTurfsController,
  getAvailableSlotsController,
} from "./controller.js";
import { createTurfSchema, updateTurfSchema, turfIdSchema } from "./validation.js";

export const turfRouter = Router();

const validate = (schema: z.ZodSchema<{ body?: unknown; params?: unknown; query?: unknown }>) => asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const parsed = schema.parse({ body: req.body, params: req.params, query: req.query });
    if (parsed.body) req.body = parsed.body;
    if (parsed.params) req.params = parsed.params as Request["params"];
    if (parsed.query) req.query = parsed.query as Request["query"];
    next();
  } catch (err) {
    if (err instanceof z.ZodError) {
      const errors: Record<string, string[]> = {};
      for (const e of err.issues) {
        const path = e.path.join(".");
        errors[path] = [...(errors[path] || []), e.message];
      }
      return errorResponse(_res, "Validation failed", 400, errors);
    }
    next(err);
  }
});

turfRouter.get("/", listTurfsController);
turfRouter.get("/my-turfs", verifyTokenMiddleware, verifyOwner, getMyTurfsController);
turfRouter.get("/:id", validate(turfIdSchema), getTurfController);
turfRouter.get("/:turfId/slots", validate(z.object({ params: z.object({ turfId: z.string().cuid() }), query: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }) })), getAvailableSlotsController);

turfRouter.post("/", verifyTokenMiddleware, verifyOwner, validate(createTurfSchema), createTurfController);
turfRouter.patch("/:id", verifyTokenMiddleware, verifyOwner, validate(updateTurfSchema), updateTurfController);
turfRouter.delete("/:id", verifyTokenMiddleware, verifyOwner, validate(turfIdSchema), deleteTurfController);
turfRouter.patch("/:id/deactivate", verifyTokenMiddleware, verifyOwner, validate(turfIdSchema), deactivateTurfController);

export default turfRouter;