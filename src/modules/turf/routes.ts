import { Router } from "express";
import { z } from "zod";
import { validate } from "../../utils/validate.js";
import { verifyTokenMiddleware, verifyOwner } from "../../middlewares/auth.js";
import {
  createTurfController,
  getTurfController,
  listTurfsController,
  updateTurfController,
  deleteTurfController,
  deactivateTurfController,
  getMyTurfsController,
  getAvailableSlotsController,
} from "./controller.js";
import { createTurfSchema, updateTurfSchema, turfIdSchema } from "./validation.js";

export const turfRouter = Router();

turfRouter.get("/", listTurfsController);
turfRouter.get("/my-turfs", verifyTokenMiddleware, verifyOwner, getMyTurfsController);
turfRouter.get("/:id", validate(turfIdSchema), getTurfController);
turfRouter.get(
  "/:turfId/slots",
  validate(z.object({ params: z.object({ turfId: z.string().cuid() }), query: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }) })),
  getAvailableSlotsController,
);

turfRouter.post("/", verifyTokenMiddleware, verifyOwner, validate(createTurfSchema), createTurfController);
turfRouter.patch("/:id", verifyTokenMiddleware, verifyOwner, validate(updateTurfSchema), updateTurfController);
turfRouter.delete("/:id", verifyTokenMiddleware, verifyOwner, validate(turfIdSchema), deleteTurfController);
turfRouter.patch("/:id/deactivate", verifyTokenMiddleware, verifyOwner, validate(turfIdSchema), deactivateTurfController);

export default turfRouter;
