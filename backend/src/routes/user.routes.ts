import { Router } from "express"
import * as ctrl from "../controllers/user.controller.js"
import { authenticate } from "../middleware/auth.js"
import { validateBody } from "../middleware/validate.js"
import { updateMeSchema } from "../validators/auth.js"

export const userRouter = Router()

// Any signed-in user, whatever their role.
userRouter.get("/me",   authenticate, ctrl.getMe)
userRouter.patch("/me", authenticate, validateBody(updateMeSchema), ctrl.updateMe)
