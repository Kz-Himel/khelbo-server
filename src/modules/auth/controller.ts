import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { successResponse } from "../../utils/response.js";
import { registerUser, loginUser, getUserById, generateToken } from "./service.js";
import { ApiError } from "../../utils/ApiError.js";
import prisma from "../../lib/prisma.js";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function setTokenCookie(res: Response, token: string) {
  res.cookie("token", token, COOKIE_OPTIONS);
}

function clearTokenCookie(res: Response) {
  res.clearCookie("token", { ...COOKIE_OPTIONS, maxAge: 0 });
}

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, password, role } = req.body;
  const { user, token } = await registerUser({ name, email, password, role });
  setTokenCookie(res, token);
  return successResponse(res, { user }, "Registered successfully", 201);
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const { user, token } = await loginUser(email, password);
  setTokenCookie(res, token);
  return successResponse(res, { user }, "Logged in successfully");
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  clearTokenCookie(res);
  return successResponse(res, null, "Logged out successfully");
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const userId = (req as Request & { userId: string }).userId;
  const user = await getUserById(userId);
  return successResponse(res, { user });
});

export const googleLogin = asyncHandler(async (req: Request, res: Response) => {
  const { credential } = req.body;
  const { OAuth2Client } = await import("google-auth-library");
  const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  
  const ticket = await client.verifyIdToken({
    idToken: credential,
    audience: process.env.GOOGLE_CLIENT_ID as string,
  });
  
  const payload = ticket.getPayload();
  if (!payload?.email_verified || !payload.email) {
    throw ApiError.unauthorized("Google email not verified");
  }

  let user = await prisma.user.findUnique({ where: { email: payload.email } });
  
  if (user) {
    if (user.isBlocked) {
      throw ApiError.forbidden("Account is blocked");
    }
    if (!user.googleId) {
      await prisma.user.update({
        where: { id: user.id },
        data: { googleId: payload.sub },
      });
    }
  } else {
    user = await prisma.user.create({
      data: {
        name: payload.name || "User",
        email: payload.email,
        googleId: payload.sub,
        role: "PLAYER",
      },
    });
  }

  const token = generateToken(user.id);
  setTokenCookie(res, token);
  
  const { passwordHash: _passwordHash, ...userWithoutHash } = user;
  return successResponse(res, { user: userWithoutHash }, "Logged in with Google");
});