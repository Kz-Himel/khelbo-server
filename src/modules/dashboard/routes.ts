import { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { errorResponse, successResponse } from "../../utils/response.js";
import { verifyTokenMiddleware, verifyAdmin, verifyOwner } from "../../middlewares/auth.js";
import {
  getPlayerDashboardController,
  getOwnerDashboardController,
  getOwnerEarningsChartController,
  getAdminDashboardController,
  getAdminUsersController,
  getAdminPaymentsController,
} from "./controller.js";
import { adminUsersQuerySchema, adminPaymentsQuerySchema } from "./validation.js";

export const dashboardRouter = Router();

const validate = (schema: z.ZodSchema<{ query?: unknown }>) => asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const parsed = schema.parse({ query: req.query });
    if (parsed.query) req.query = parsed.query as Request["query"];
    next();
  } catch (err) {
    if (err instanceof z.ZodError) {
      const errors: Record<string, string[]> = {};
      for (const e of err.issues) {
        const path = e.path.join(".");
        errors[path] = [...(errors[path] || []), e.message];
      }
      return errorResponse(_res, "Validation failed", 400, errors);
    }
    next(err);
  }
});

dashboardRouter.use(verifyTokenMiddleware);

dashboardRouter.get("/player", getPlayerDashboardController);
dashboardRouter.get("/owner", verifyOwner, getOwnerDashboardController);
dashboardRouter.get("/owner/earnings-chart", verifyOwner, getOwnerEarningsChartController);
dashboardRouter.get("/admin", verifyAdmin, getAdminDashboardController);
dashboardRouter.get("/admin/users", verifyAdmin, validate(adminUsersQuerySchema), getAdminUsersController);
dashboardRouter.get("/admin/payments", verifyAdmin, validate(adminPaymentsQuerySchema), getAdminPaymentsController);

dashboardRouter.patch("/admin/users/:id/role", verifyAdmin, asyncHandler(async (req: Request, res: Response) => {
  const bodySchema = z.object({ role: z.enum(["PLAYER", "OWNER", "ADMIN"]) });
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    const errors: Record<string, string[]> = {};
    for (const e of parsed.error.issues) {
      const path = e.path.join(".");
      errors[path] = [...(errors[path] || []), e.message];
    }
    return errorResponse(res, "Validation failed", 400, errors);
  }
  const adminId = (req as Request & { userId: string }).userId;
  const userId = z.string().cuid().parse(req.params.id);
  const { updateUserRole } = await import("./service.js");
  const user = await updateUserRole(adminId, userId, parsed.data.role);
  return successResponse(res, user, "User role updated successfully");
}));

dashboardRouter.patch("/admin/users/:id/block", verifyAdmin, asyncHandler(async (req: Request, res: Response) => {
  const bodySchema = z.object({ isBlocked: z.boolean() });
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    const errors: Record<string, string[]> = {};
    for (const e of parsed.error.issues) {
      const path = e.path.join(".");
      errors[path] = [...(errors[path] || []), e.message];
    }
    return errorResponse(res, "Validation failed", 400, errors);
  }
  const adminId = (req as Request & { userId: string }).userId;
  const userId = z.string().cuid().parse(req.params.id);
  const { toggleUserBlock } = await import("./service.js");
  const user = await toggleUserBlock(adminId, userId, parsed.data.isBlocked);
  return successResponse(res, user, parsed.data.isBlocked ? "User blocked successfully" : "User unblocked successfully");
}));

export default dashboardRouter;