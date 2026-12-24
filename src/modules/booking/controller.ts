import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { successResponse } from "../../utils/response.js";
import {
  createBooking,
  getUserBookings,
  getBookingById,
  updateBooking,
  cancelBooking,
  deleteBooking,
  approveBooking,
  declineBooking,
  completeBooking,
} from "./service.js";

function getParam(params: Request["params"], key: string): string {
  const value = params[key];
  if (value === undefined) return "";
  if (Array.isArray(value)) return value[0] as string;
  return value as string;
}

export const createBookingController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const booking = await createBooking(userId, req.body);
  return successResponse(res, booking, "Booking created successfully", 201);
});

export const getMyBookingsController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const user = (req as Request & { user: { role: string } }).user;
  const bookings = await getUserBookings(userId, user.role);
  return successResponse(res, bookings);
});

export const getBookingController = asyncHandler(async (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string; role: string } }).user;
  const id = getParam(req.params, "id");
  const booking = await getBookingById(id, user.id, user.role);
  return successResponse(res, booking);
});

export const updateBookingController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const user = (req as Request & { user: { role: string } }).user;
  const id = getParam(req.params, "id");
  const booking = await updateBooking(id, userId, user.role, req.body);
  return successResponse(res, booking, "Booking updated successfully");
});

export const cancelBookingController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const user = (req as Request & { user: { role: string } }).user;
  const id = getParam(req.params, "id");
  const booking = await cancelBooking(id, userId, user.role);
  return successResponse(res, booking, "Booking cancelled successfully");
});

export const deleteBookingController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const user = (req as Request & { user: { role: string } }).user;
  const id = getParam(req.params, "id");
  await deleteBooking(id, userId, user.role);
  return successResponse(res, null, "Booking deleted successfully");
});

export const approveBookingController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const id = getParam(req.params, "id");
  const booking = await approveBooking(id, userId);
  return successResponse(res, booking, "Booking approved successfully");
});

export const declineBookingController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const id = getParam(req.params, "id");
  const booking = await declineBooking(id, userId);
  return successResponse(res, booking, "Booking declined successfully");
});

export const completeBookingController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const id = getParam(req.params, "id");
  const booking = await completeBooking(id, userId);
  return successResponse(res, booking, "Booking marked as completed");
});