import { Router } from "express";
import { z } from "zod";
import { validate } from "../../utils/validate.js";
import { verifyTokenMiddleware, verifyOwner } from "../../middlewares/auth.js";
import {
  createCheckoutSessionController,
  webhookController,
  refundPaymentController,
  getMyPaymentsController,
} from "./controller.js";
import { createCheckoutSessionSchema } from "./validation.js";

export const paymentRouter = Router();

paymentRouter.get("/my-payments", verifyTokenMiddleware, getMyPaymentsController);
paymentRouter.post("/checkout", verifyTokenMiddleware, validate(createCheckoutSessionSchema), createCheckoutSessionController);
paymentRouter.post("/webhook", webhookController);
paymentRouter.post(
  "/:bookingId/refund",
  verifyTokenMiddleware,
  verifyOwner,
  validate(z.object({ params: z.object({ bookingId: z.string().cuid() }) })),
  refundPaymentController,
);

export default paymentRouter;
