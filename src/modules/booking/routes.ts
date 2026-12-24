import { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { errorResponse } from "../../utils/response.js";
import { verifyTokenMiddleware, verifyOwner } from "../../middlewares/auth.js";
import {
  createBookingController,
  getMyBookingsController,
  getBookingController,
  updateBookingController,
  cancelBookingController,
  deleteBookingController,
  approveBookingController,
  declineBookingController,
  completeBookingController,
} from "./controller.js";
import { createBookingSchema, updateBookingSchema, bookingIdSchema } from "./validation.js";

export const bookingRouter = Router();

const validate = (schema: z.ZodSchema<{ body?: unknown; params?: unknown }>) => asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const parsed = schema.parse({ body: req.body, params: req.params });
    if (parsed.body) req.body = parsed.body;
    if (parsed.params) req.params = parsed.params as Request["params"];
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

bookingRouter.use(verifyTokenMiddleware);

bookingRouter.post("/", validate(createBookingSchema), createBookingController);
bookingRouter.get("/", getMyBookingsController);
bookingRouter.get("/:id", validate(bookingIdSchema), getBookingController);
bookingRouter.patch("/:id", validate(updateBookingSchema), updateBookingController);
bookingRouter.post("/:id/cancel", validate(bookingIdSchema), cancelBookingController);
bookingRouter.delete("/:id", validate(bookingIdSchema), deleteBookingController);

bookingRouter.post("/:id/approve", verifyOwner, validate(bookingIdSchema), approveBookingController);
bookingRouter.post("/:id/decline", verifyOwner, validate(bookingIdSchema), declineBookingController);
bookingRouter.post("/:id/complete", verifyOwner, validate(bookingIdSchema), completeBookingController);

export default bookingRouter;