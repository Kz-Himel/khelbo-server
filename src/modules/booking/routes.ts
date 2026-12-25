import { Router } from "express";
import { verifyTokenMiddleware, verifyOwner } from "../../middlewares/auth.js";
import { validate } from "../../utils/validate.js";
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
