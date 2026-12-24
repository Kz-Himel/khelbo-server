import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { successResponse } from "../../utils/response.js";
import { ApiError } from "../../utils/ApiError.js";
import { createCheckoutSession, handleWebhook, refundPayment, getUserPayments } from "./service.js";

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
  const signature = req.headers["stripe-signature"];
  if (typeof signature !== "string" || !signature) {
    throw ApiError.badRequest("Missing stripe-signature header");
  }
  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
  if (!rawBody) {
    throw ApiError.badRequest("Missing raw request body for Stripe webhook verification");
  }
  const result = await handleWebhook(rawBody, signature);
  return successResponse(res, result);
});

export const getMyPaymentsController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const payments = await getUserPayments(userId);
  return successResponse(res, payments);
});

export const refundPaymentController = asyncHandler(async (req: Request, res: Response) => {
  const requester = (req as Request & { user: { id: string; role: string } }).user;
  const bookingId = getParam(req.params, "bookingId");
  await refundPayment(bookingId, requester);
  return successResponse(res, null, "Payment refunded successfully");
});