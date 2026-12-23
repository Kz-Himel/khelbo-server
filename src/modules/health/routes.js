"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.healthRouter = void 0;
const express_1 = require("express");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const prisma_1 = __importDefault(require("../../lib/prisma"));
exports.healthRouter = (0, express_1.Router)();
exports.healthRouter.get('/', (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    await prisma_1.default.$queryRaw `SELECT 1`;
    return (0, response_1.successResponse)(res, { status: 'ok', database: 'connected' });
}));
//# sourceMappingURL=routes.js.map