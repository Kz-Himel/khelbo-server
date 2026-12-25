import { Router } from "express";
import { validate } from "../../utils/validate.js";
import { verifyTokenMiddleware } from "../../middlewares/auth.js";
import { register, login, logout, me, googleLogin } from "./controller.js";
import { registerSchema, loginSchema, googleLoginSchema } from "./validation.js";

export const authRouter = Router();

authRouter.post("/register", validate(registerSchema), register);
authRouter.post("/login", validate(loginSchema), login);
authRouter.post("/google", validate(googleLoginSchema), googleLogin);
authRouter.post("/logout", logout);
authRouter.get("/me", verifyTokenMiddleware, me);

export default authRouter;
