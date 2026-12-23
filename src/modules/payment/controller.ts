import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { successResponse } from "../../utils/response.js";
import { createCheckoutSession, handleWebhook, refundPayment } from "./service.js";

function getParam(params: Request["params"], key: string): string {
  const value = params[key];
  if (value === undefined) return "";
  if (Array.isArray(value)) return value[0] as string;
  return value as string;
}

export const createCheckoutSessionController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const { bookingId } = req.body;
  const result = await createCheckoutSession(userId, bookingId);
  return successResponse(res, result);
});

export const webhookController = asyncHandler(async (req: Request, res: Response) => {
  const signature = req.headers["stripe-signature"] as string;
  if (!signature) {
    throw new Error("Missing stripe-signature header");
  }
  const payload = req.body as Buffer;
  const result = await handleWebhook(payload, signature);
  return successResponse(res, result);
});

export const refundPaymentController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const bookingId = getParam(req.params, "bookingId");
  await refundPayment(bookingId);
  return successResponse(res, null, "Payment refunded successfully");
});