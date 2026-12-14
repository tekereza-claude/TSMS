import { Router } from "express"
import * as ctrl from "../controllers/school.controller.js"
import { authenticate, requireRole } from "../middleware/auth.js"
import { uuidParam } from "../middleware/params.js"
import { validateBody } from "../middleware/validate.js"
import { createPaymentSchema, createSchoolSchema, setTermSchema, updateSchoolSchema } from "../validators/school.js"

// /schools
export const schoolRouter = Router()
schoolRouter.param("id", uuidParam)

// Public: used by the parent sign-up page.
schoolRouter.get("/public", ctrl.listPublicSchools)

schoolRouter.use(authenticate)

// The caller's own school (name + current term); the admin moves the term on.
schoolRouter.get("/me",   requireRole("SCHOOL_ADMIN", "TEACHER", "PARENT"), ctrl.getOwnSchool)
schoolRouter.patch("/me", requireRole("SCHOOL_ADMIN"), validateBody(setTermSchema), ctrl.setCurrentTerm)

// Super admin: every school. School admin: their own school.
schoolRouter.get("/",       requireRole("SUPER_ADMIN", "SCHOOL_ADMIN"), ctrl.listSchools)
schoolRouter.post("/",      requireRole("SUPER_ADMIN"), validateBody(createSchoolSchema), ctrl.createSchool)
schoolRouter.get("/:id",    requireRole("SUPER_ADMIN", "SCHOOL_ADMIN"), ctrl.getSchool)
schoolRouter.patch("/:id",  requireRole("SUPER_ADMIN"), validateBody(updateSchoolSchema), ctrl.updateSchool)
schoolRouter.delete("/:id", requireRole("SUPER_ADMIN"), ctrl.deleteSchool)

// /admin
export const adminRouter = Router()
adminRouter.get("/overview", authenticate, requireRole("SUPER_ADMIN"), ctrl.overview)

// /payments
export const paymentRouter = Router()
paymentRouter.use(authenticate, requireRole("SUPER_ADMIN"))
paymentRouter.get("/",  ctrl.listPayments)
paymentRouter.post("/", validateBody(createPaymentSchema), ctrl.createPayment)
