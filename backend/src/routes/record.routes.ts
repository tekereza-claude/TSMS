import { Router } from "express"
import * as ctrl from "../controllers/record.controller.js"
import { authenticate, requireRole } from "../middleware/auth.js"
import { uuidParam } from "../middleware/params.js"
import { validateBody } from "../middleware/validate.js"
import {
  approveMarksSchema, createDisciplineSchema, createParentSchema,
  parentStatusSchema, uploadMarksSchema, upsertFeeSchema,
} from "../validators/records.js"

// /parents
export const parentRouter = Router()
parentRouter.param("id", uuidParam)
parentRouter.use(authenticate)
parentRouter.get("/me",      requireRole("PARENT"), ctrl.getOwnFamily)
parentRouter.get("/",        requireRole("SCHOOL_ADMIN"), ctrl.listParents)
parentRouter.post("/",       requireRole("SCHOOL_ADMIN"), validateBody(createParentSchema), ctrl.createParent)
parentRouter.patch("/:id",   requireRole("SCHOOL_ADMIN"), validateBody(parentStatusSchema), ctrl.setParentStatus)
parentRouter.delete("/:id",  requireRole("SCHOOL_ADMIN"), ctrl.deleteParent)

// /marks
export const markRouter = Router()
markRouter.use(authenticate)
markRouter.get("/",         requireRole("TEACHER", "SCHOOL_ADMIN", "PARENT", "SUPER_ADMIN"), ctrl.listMarks)
markRouter.post("/",        requireRole("TEACHER"), validateBody(uploadMarksSchema), ctrl.uploadMarks)
markRouter.get("/pending",  requireRole("SCHOOL_ADMIN"), ctrl.listPendingBatches)
markRouter.post("/approve", requireRole("SCHOOL_ADMIN"), validateBody(approveMarksSchema), ctrl.approveBatch)

// /fees
export const feeRouter = Router()
feeRouter.use(authenticate)
feeRouter.get("/",  requireRole("SCHOOL_ADMIN", "PARENT", "SUPER_ADMIN"), ctrl.getFees)
feeRouter.post("/", requireRole("SCHOOL_ADMIN"), validateBody(upsertFeeSchema), ctrl.upsertFee)

// /discipline
export const disciplineRouter = Router()
disciplineRouter.use(authenticate)
disciplineRouter.get("/",  requireRole("TEACHER", "SCHOOL_ADMIN", "PARENT", "SUPER_ADMIN"), ctrl.listDiscipline)
disciplineRouter.post("/", requireRole("TEACHER"), validateBody(createDisciplineSchema), ctrl.createDiscipline)
