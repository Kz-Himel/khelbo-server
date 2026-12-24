import { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { errorResponse } from "../../utils/response.js";
import { verifyTokenMiddleware } from "../../middlewares/auth.js";
import { register, login, logout, me, googleLogin } from "./controller.js";
import { registerSchema, loginSchema, googleLoginSchema } from "./validation.js";

export const authRouter = Router();

const validate = (schema: z.ZodSchema<{ body: unknown }>) => asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const parsed = schema.parse({ body: req.body });
    req.body = parsed.body;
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

authRouter.post("/register", validate(registerSchema), register);
authRouter.post("/login", validate(loginSchema), login);
authRouter.post("/google", validate(googleLoginSchema), googleLogin);
authRouter.post("/logout", logout);
authRouter.get("/me", verifyTokenMiddleware, me);

export default authRouter;