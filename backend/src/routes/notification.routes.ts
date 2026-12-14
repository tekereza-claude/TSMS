import { Router, type Request, type Response } from "express"
import { currentUser, param } from "../lib/request.js"
import { authenticate } from "../middleware/auth.js"
import { uuidParam } from "../middleware/params.js"
import * as notifications from "../services/notification.service.js"

// /notifications: any signed-in user, always their own.
export const notificationRouter = Router()
notificationRouter.param("id", uuidParam)
notificationRouter.use(authenticate)

notificationRouter.get("/", async (req: Request, res: Response) => {
  res.json(await notifications.listNotifications(currentUser(req).sub))
})

notificationRouter.patch("/mark-all-read", async (req: Request, res: Response) => {
  res.json(await notifications.markAllRead(currentUser(req).sub))
})

notificationRouter.patch("/:id", async (req: Request, res: Response) => {
  res.json(await notifications.markRead(currentUser(req).sub, param(req, "id")))
})

// /careers: reference data for career insights, any signed-in user.
export const careerRouter = Router()
careerRouter.get("/", authenticate, async (_req: Request, res: Response) => {
  res.json(await notifications.listCareerClusters())
})
