import { Response } from 'express';
export interface ApiResponse<T = unknown> {
    success: boolean;
    data?: T;
    message?: string;
    errors?: Record<string, string[]>;
}
export declare const successResponse: <T>(res: Response, data: T, message?: string, statusCode?: number) => Response<any, Record<string, any>>;
export declare const errorResponse: (res: Response, message: string, statusCode?: number, errors?: Record<string, string[]>) => Response<any, Record<string, any>>;
//# sourceMappingURL=response.d.ts.map