import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ApiError } from '../utils/ApiError.js';
import { errorResponse } from '../utils/response.js';

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  if (err instanceof ApiError) {
    return errorResponse(res, err.message, err.statusCode, err.errors);
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = (err.meta?.target as string[])?.join(', ') || 'field';
      return errorResponse(res, `${target} already exists`, 409);
    }
    if (err.code === 'P2025') {
      return errorResponse(res, 'Record not found', 404);
    }
    if (err.code === 'P2003') {
      return errorResponse(res, 'Foreign key constraint failed', 400);
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return errorResponse(res, 'Invalid data provided', 400);
  }

  console.error('Unhandled error:', err);
  return errorResponse(res, 'Internal server error', 500);
};