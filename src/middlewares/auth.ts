import type { Request, Response, NextFunction } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { verifyToken } from "../modules/auth/service.js";
import { ApiError } from "../utils/ApiError.js";
import prisma from "../lib/prisma.js";

export interface AuthRequest extends Request {
  userId?: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: "PLAYER" | "OWNER" | "ADMIN";
    isBlocked: boolean;
  };
}

export const verifyTokenMiddleware = asyncHandler(async (req: AuthRequest, _res: Response, next: NextFunction) => {
  const token = req.cookies?.token;
  if (!token) {
    throw ApiError.unauthorized("Authentication required");
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    throw ApiError.unauthorized("Invalid or expired token");
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.userId },
    select: { id: true, name: true, email: true, role: true, isBlocked: true },
  });

  if (!user) {
    throw ApiError.unauthorized("User not found");
  }

  if (user.isBlocked) {
    throw ApiError.forbidden("Account is blocked");
  }

  req.userId = user.id;
  req.user = user;
  next();
});

export const verifyRole = (...roles: ("PLAYER" | "OWNER" | "ADMIN")[]) => {
  return asyncHandler(async (req: AuthRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      throw ApiError.unauthorized("Authentication required");
    }
    if (!roles.includes(req.user.role)) {
      throw ApiError.forbidden("Insufficient permissions");
    }
    next();
  });
};

export const verifyAdmin = verifyRole("ADMIN");
export const verifyOwner = verifyRole("OWNER", "ADMIN");
export const verifyPlayer = verifyRole("PLAYER");