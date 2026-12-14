import { Router } from "express"
import { rateLimit } from "express-rate-limit"
import * as ctrl from "../controllers/auth.controller.js"
import { validateBody } from "../middleware/validate.js"
import {
  applyParentSchema,
  applySchoolSchema,
  forgotPasswordSchema,
  googleLoginSchema,
  loginSchema,
  refreshSchema,
  resetPasswordSchema,
} from "../validators/auth.js"

// Slows down password guessing and email flooding: 20 attempts per 15 minutes per IP.
const authLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  limit:           20,
  standardHeaders: "draft-8",
  legacyHeaders:   false,
  message:         { error: "Too many attempts, please try again later" },
})

export const authRouter = Router()

authRouter.post("/login",           authLimiter, validateBody(loginSchema),          ctrl.login)
authRouter.post("/google",          authLimiter, validateBody(googleLoginSchema),    ctrl.loginWithGoogle)
authRouter.post("/refresh",                      validateBody(refreshSchema),        ctrl.refresh)
authRouter.post("/logout",                       validateBody(refreshSchema),        ctrl.logout)
authRouter.post("/apply/school",    authLimiter, validateBody(applySchoolSchema),    ctrl.applySchool)
authRouter.post("/apply/parent",    authLimiter, validateBody(applyParentSchema),    ctrl.applyParent)
authRouter.post("/forgot-password", authLimiter, validateBody(forgotPasswordSchema), ctrl.forgotPassword)
authRouter.post("/reset-password",  authLimiter, validateBody(resetPasswordSchema),  ctrl.resetPassword)
