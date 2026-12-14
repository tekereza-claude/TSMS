import { Router } from "express"
import { authRouter } from "./auth.routes.js"
import { userRouter } from "./user.routes.js"

// Everything under /api/v1. New resource routers (schools, students, marks…)
// are mounted here as they are migrated from the Next.js app.
export const apiRouter = Router()

apiRouter.use("/auth",  authRouter)
apiRouter.use("/users", userRouter)
