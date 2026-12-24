import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { successResponse } from "../../utils/response.js";
import {
  getPlayerDashboardStats,
  getOwnerDashboardStats,
  getOwnerEarningsChart,
  getAdminDashboardStats,
  getAdminUsers,
  getAdminPayments,
  updateUserRole,
  toggleUserBlock,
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

function getQueryNumber(req: Request, key: string, defaultValue: number): number {
  const value = getQueryValue(req, key);
  if (value === undefined) return defaultValue;
  return Number(value);
}

export const getPlayerDashboardController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const stats = await getPlayerDashboardStats(userId);
  return successResponse(res, stats);
});

export const getOwnerDashboardController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const stats = await getOwnerDashboardStats(userId);
  return successResponse(res, stats);
});

export const getOwnerEarningsChartController = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const chart = await getOwnerEarningsChart(userId);
  return successResponse(res, chart);
});

export const getAdminDashboardController = asyncHandler(async (req: Request, res: Response) => {
  const stats = await getAdminDashboardStats();
  return successResponse(res, stats);
});

export const getAdminUsersController = asyncHandler(async (req: Request, res: Response) => {
  const filters: {
    search?: string;
    role?: "PLAYER" | "OWNER" | "ADMIN";
    isBlocked?: boolean;
    page: number;
    limit: number;
    sortBy: "createdAt" | "name" | "email" | "role";
    sortOrder: "asc" | "desc";
  } = {
    page: getQueryNumber(req, "page", 1),
    limit: getQueryNumber(req, "limit", 20),
    sortBy: getQueryValue(req, "sortBy") as "createdAt" | "name" | "email" | "role" ?? "createdAt",
    sortOrder: getQueryValue(req, "sortOrder") as "asc" | "desc" ?? "desc",
  };

  const search = getQueryValue(req, "search");
  const role = getQueryValue(req, "role");
  const isBlocked = getQueryValue(req, "isBlocked");

  if (search) filters.search = search;
  if (role) filters.role = role as "PLAYER" | "OWNER" | "ADMIN";
  if (isBlocked === "true") filters.isBlocked = true;
  else if (isBlocked === "false") filters.isBlocked = false;

  const result = await getAdminUsers(filters);
  return successResponse(res, result);
});

export const getAdminPaymentsController = asyncHandler(async (req: Request, res: Response) => {
  const filters: {
    status?: "PENDING" | "SUCCEEDED" | "FAILED" | "REFUNDED";
    userId?: string;
    page: number;
    limit: number;
    sortBy: "createdAt" | "amount" | "status";
    sortOrder: "asc" | "desc";
  } = {
    page: getQueryNumber(req, "page", 1),
    limit: getQueryNumber(req, "limit", 20),
    sortBy: getQueryValue(req, "sortBy") as "createdAt" | "amount" | "status" ?? "createdAt",
    sortOrder: getQueryValue(req, "sortOrder") as "asc" | "desc" ?? "desc",
  };

  const status = getQueryValue(req, "status");
  const userId = getQueryValue(req, "userId");

  if (status) filters.status = status as "PENDING" | "SUCCEEDED" | "FAILED" | "REFUNDED";
  if (userId) filters.userId = userId;

  const result = await getAdminPayments(filters);
  return successResponse(res, result);
});

export const updateUserRoleController = asyncHandler(async (req: Request, res: Response) => {
  const adminId = (req as Request & { userId: string }).userId;
  const userId = getParam(req.params, "id");
  const { role } = req.body;
  const user = await updateUserRole(adminId, userId, role);
  return successResponse(res, user, "User role updated successfully");
});

export const toggleUserBlockController = asyncHandler(async (req: Request, res: Response) => {
  const adminId = (req as Request & { userId: string }).userId;
  const userId = getParam(req.params, "id");
  const { isBlocked } = req.body;
  const user = await toggleUserBlock(adminId, userId, isBlocked);
  return successResponse(res, user, isBlocked ? "User blocked successfully" : "User unblocked successfully");
});