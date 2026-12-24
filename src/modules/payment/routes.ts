import { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { errorResponse } from "../../utils/response.js";
import { verifyTokenMiddleware, verifyOwner } from "../../middlewares/auth.js";
import {
  createCheckoutSessionController,
  webhookController,
  refundPaymentController,
  getMyPaymentsController,
} from "./controller.js";
import { createCheckoutSessionSchema } from "./validation.js";

export const paymentRouter = Router();

const validate = (schema: z.ZodSchema<{ body?: unknown; params?: unknown }>) => asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const parsed = schema.parse({ body: req.body, params: req.params });
    if (parsed.body) req.body = parsed.body;
    if (parsed.params) req.params = parsed.params as Request["params"];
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

paymentRouter.get("/my-payments", verifyTokenMiddleware, getMyPaymentsController);

paymentRouter.post("/checkout", verifyTokenMiddleware, validate(createCheckoutSessionSchema), createCheckoutSessionController);

paymentRouter.post("/webhook", webhookController);

paymentRouter.post("/:bookingId/refund", verifyTokenMiddleware, verifyOwner, validate(z.object({ params: z.object({ bookingId: z.string().cuid() }) })), refundPaymentController);

export default paymentRouter;