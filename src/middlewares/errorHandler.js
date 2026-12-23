"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = void 0;
const express_1 = require("express");
const client_1 = require("@prisma/client");
const ApiError_1 = require("../utils/ApiError");
const response_1 = require("../utils/response");
const errorHandler = (err, _req, res, _next) => {
    if (err instanceof ApiError_1.ApiError) {
        return (0, response_1.errorResponse)(res, err.message, err.statusCode, err.errors);
    }
    if (err instanceof client_1.Prisma.PrismaClientKnownRequestError) {
        if (err.code === 'P2002') {
            const target = err.meta?.target?.join(', ') || 'field';
            return (0, response_1.errorResponse)(res, `${target} already exists`, 409);
        }
        if (err.code === 'P2025') {
            return (0, response_1.errorResponse)(res, 'Record not found', 404);
        }
        if (err.code === 'P2003') {
            return (0, response_1.errorResponse)(res, 'Foreign key constraint failed', 400);
        }
    }
    if (err instanceof client_1.Prisma.PrismaClientValidationError) {
        return (0, response_1.errorResponse)(res, 'Invalid data provided', 400);
    }
    console.error('Unhandled error:', err);
    return (0, response_1.errorResponse)(res, 'Internal server error', 500);
};
exports.errorHandler = errorHandler;
//# sourceMappingURL=errorHandler.js.map