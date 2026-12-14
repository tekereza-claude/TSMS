import { Router } from "express"
import { classRouter, studentRouter, subjectRouter, teacherRouter } from "./academic.routes.js"
import { authRouter } from "./auth.routes.js"
import { contactRouter } from "./contact.routes.js"
import { chatRouter, conversationRouter } from "./messaging.routes.js"
import { careerRouter, notificationRouter } from "./notification.routes.js"
import { disciplineRouter, feeRouter, markRouter, parentRouter } from "./record.routes.js"
import { adminRouter, paymentRouter, schoolRouter } from "./school.routes.js"
import { userRouter } from "./user.routes.js"

// Everything under /api/v1. Paths match the old Next.js /api routes, so the
// frontend only needs the new base URL and a Bearer token.
export const apiRouter = Router()

apiRouter.use("/auth",          authRouter)
apiRouter.use("/users",         userRouter)
apiRouter.use("/schools",       schoolRouter)
apiRouter.use("/admin",         adminRouter)
apiRouter.use("/payments",      paymentRouter)
apiRouter.use("/teachers",      teacherRouter)
apiRouter.use("/classes",       classRouter)
apiRouter.use("/subjects",      subjectRouter)
apiRouter.use("/students",      studentRouter)
apiRouter.use("/parents",       parentRouter)
apiRouter.use("/marks",         markRouter)
apiRouter.use("/fees",          feeRouter)
apiRouter.use("/discipline",    disciplineRouter)
apiRouter.use("/conversations", conversationRouter)
apiRouter.use("/notifications", notificationRouter)
apiRouter.use("/careers",       careerRouter)
apiRouter.use("/chat",          chatRouter)
apiRouter.use("/contact",       contactRouter)
