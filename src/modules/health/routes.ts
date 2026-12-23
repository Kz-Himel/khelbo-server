import { Router } from 'express';
import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { successResponse } from '../../utils/response.js';
import prisma from '../../lib/prisma.js';

export const healthRouter = Router();

healthRouter.get('/', asyncHandler(async (_req: Request, res: Response) => {
  await prisma.$queryRaw`SELECT 1`;
  return successResponse(res, { status: 'ok', database: 'connected' });
}));