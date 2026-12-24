import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { successResponse } from "../../utils/response.js";
import { ApiError } from "../../utils/ApiError.js";
import {
  createTurf,
  getTurfById,
  getTurfs,
  updateTurf,
  deleteTurf,
  deactivateTurf,
  getOwnerTurfs,
  getAvailableSlots,
} from "./service.js";

function getParam(params: Request["params"], key: string): string {
  const value = params[key];
  if (value === undefined) return "";
  if (Array.isArray(value)) return value[0] as string;
  return value as string;
}

function getQueryValue(req: Request, key: string): string | undefined {
  const value = req.query[key];
  if (value === undefined) return undefined;
  if (Array.isArray(value)) return value[0] as string;
  if (typeof value === "object") return undefined;
  return value as string;
}

export const createTurfController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const turf = await createTurf(userId, req.body);
  return successResponse(res, turf, "Turf created successfully", 201);
});

export const getTurfController = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req.params, "id");
  const turf = await getTurfById(id);
  return successResponse(res, turf);
});

export const listTurfsController = asyncHandler(async (req: Request, res: Response) => {
  const filters: {
    search?: string;
    sportType?: "FOOTBALL" | "BADMINTON" | "CRICKET";
    location?: string;
    minPrice?: number;
    maxPrice?: number;
    isActive?: boolean;
    sortBy?: "pricePerHour" | "createdAt" | "name";
    sortOrder?: "asc" | "desc";
    page?: number;
    limit?: number;
  } = {};

  const search = getQueryValue(req, "search");
  const sportType = getQueryValue(req, "sportType");
  const location = getQueryValue(req, "location");
  const minPrice = getQueryValue(req, "minPrice");
  const maxPrice = getQueryValue(req, "maxPrice");
  const isActive = getQueryValue(req, "isActive");
  const sortBy = getQueryValue(req, "sortBy");
  const sortOrder = getQueryValue(req, "sortOrder");
  const page = getQueryValue(req, "page");
  const limit = getQueryValue(req, "limit");

  if (search) filters.search = search;
  if (sportType) filters.sportType = sportType as "FOOTBALL" | "BADMINTON" | "CRICKET";
  if (location) filters.location = location;
  if (minPrice) {
    const value = Number(minPrice);
    if (!Number.isFinite(value) || value < 0) throw ApiError.badRequest("minPrice must be a non-negative number");
    filters.minPrice = value;
  }
  if (maxPrice) {
    const value = Number(maxPrice);
    if (!Number.isFinite(value) || value < 0) throw ApiError.badRequest("maxPrice must be a non-negative number");
    filters.maxPrice = value;
  }
  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
    throw ApiError.badRequest("minPrice cannot be greater than maxPrice");
  }
  if (isActive !== undefined) {
    // Public listing only exposes active turfs.
    filters.isActive = true;
  }
  if (sortBy) {
    if (!["pricePerHour", "createdAt", "name"].includes(sortBy)) {
      throw ApiError.badRequest("Invalid sortBy value");
    }
    filters.sortBy = sortBy as "pricePerHour" | "createdAt" | "name";
  }
  if (sortOrder) {
    if (!["asc", "desc"].includes(sortOrder)) {
      throw ApiError.badRequest("Invalid sortOrder value");
    }
    filters.sortOrder = sortOrder as "asc" | "desc";
  }
  if (page) {
    const value = Number(page);
    if (!Number.isInteger(value) || value < 1) throw ApiError.badRequest("page must be a positive integer");
    filters.page = value;
  }
  if (limit) {
    const value = Number(limit);
    if (!Number.isInteger(value) || value < 1 || value > 50) throw ApiError.badRequest("limit must be between 1 and 50");
    filters.limit = value;
  }

  const result = await getTurfs(filters);
  return successResponse(res, result);
});

export const updateTurfController = asyncHandler(async (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string; role: string } }).user;
  const id = getParam(req.params, "id");
  const turf = await updateTurf(id, user.id, req.body, user.role);
  return successResponse(res, turf, "Turf updated successfully");
});

export const deleteTurfController = asyncHandler(async (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string; role: string } }).user;
  const id = getParam(req.params, "id");
  await deleteTurf(id, user.id, user.role);
  return successResponse(res, null, "Turf deleted successfully");
});

export const deactivateTurfController = asyncHandler(async (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string; role: string } }).user;
  const id = getParam(req.params, "id");
  const turf = await deactivateTurf(id, user.id, user.role);
  return successResponse(res, turf, "Turf deactivated successfully");
});

export const getMyTurfsController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const turfs = await getOwnerTurfs(userId);
  return successResponse(res, turfs);
});

export const getAvailableSlotsController = asyncHandler(async (req: Request, res: Response) => {
  const turfId = getParam(req.params, "turfId");
  const date = getQueryValue(req, "date");
  if (!date) {
    throw ApiError.badRequest("Date parameter is required");
  }
  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime())) {
    throw ApiError.badRequest("Invalid date");
  }
  const result = await getAvailableSlots(turfId, parsedDate);
  return successResponse(res, result);
});