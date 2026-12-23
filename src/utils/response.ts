import type { Response } from 'express';

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: Record<string, string[]>;
}

export const successResponse = <T>(
  res: Response,
  data: T,
  message = '',
  statusCode = 200
) => {
  return res.status(statusCode).json({ success: true, data, message } satisfies ApiResponse<T>);
};

export const errorResponse = (
  res: Response,
  message: string,
  statusCode = 500,
  errors: Record<string, string[]> = {}
) => {
  return res.status(statusCode).json({ success: false, message, errors } satisfies ApiResponse);
};