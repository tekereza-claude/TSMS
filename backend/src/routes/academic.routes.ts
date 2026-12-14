import { Router } from "express"
import * as ctrl from "../controllers/academic.controller.js"
import { listUnclaimedStudents } from "../controllers/school.controller.js"
import { authenticate, requireRole } from "../middleware/auth.js"
import { uuidParam } from "../middleware/params.js"
import { validateBody } from "../middleware/validate.js"
import {
  createClassSchema, createStudentSchema, createSubjectSchema, createTeacherSchema,
  updateClassSchema, updateStudentSchema, updateSubjectSchema, updateTeacherSchema,
} from "../validators/academic.js"

const ADMIN = requireRole("SCHOOL_ADMIN")

// /teachers
export const teacherRouter = Router()
teacherRouter.param("id", uuidParam)
teacherRouter.use(authenticate)
teacherRouter.get("/",       requireRole("SCHOOL_ADMIN", "SUPER_ADMIN"), ctrl.listTeachers)
teacherRouter.post("/",      ADMIN, validateBody(createTeacherSchema), ctrl.createTeacher)
teacherRouter.get("/:id",    requireRole("SCHOOL_ADMIN", "SUPER_ADMIN"), ctrl.getTeacher)
teacherRouter.patch("/:id",  ADMIN, validateBody(updateTeacherSchema), ctrl.updateTeacher)
teacherRouter.delete("/:id", ADMIN, ctrl.deleteTeacher)

// /classes
export const classRouter = Router()
classRouter.param("id", uuidParam)
classRouter.use(authenticate)
classRouter.get("/",       requireRole("SCHOOL_ADMIN", "TEACHER", "SUPER_ADMIN"), ctrl.listClasses)
classRouter.post("/",      ADMIN, validateBody(createClassSchema), ctrl.createClass)
classRouter.get("/:id",    requireRole("SCHOOL_ADMIN", "TEACHER"), ctrl.getClass)
classRouter.patch("/:id",  ADMIN, validateBody(updateClassSchema), ctrl.updateClass)
classRouter.delete("/:id", ADMIN, ctrl.deleteClass)

// /subjects
export const subjectRouter = Router()
subjectRouter.param("id", uuidParam)
subjectRouter.use(authenticate)
subjectRouter.get("/",       requireRole("SCHOOL_ADMIN", "TEACHER", "SUPER_ADMIN"), ctrl.listSubjects)
subjectRouter.post("/",      ADMIN, validateBody(createSubjectSchema), ctrl.createSubject)
subjectRouter.patch("/:id",  ADMIN, validateBody(updateSubjectSchema), ctrl.updateSubject)
subjectRouter.delete("/:id", ADMIN, ctrl.deleteSubject)

// /students
export const studentRouter = Router()
studentRouter.param("id", uuidParam)
// Public: unclaimed students of a school, for the parent sign-up page.
studentRouter.get("/public", listUnclaimedStudents)
studentRouter.use(authenticate)
studentRouter.get("/",       requireRole("SCHOOL_ADMIN", "TEACHER", "SUPER_ADMIN"), ctrl.listStudents)
studentRouter.post("/",      ADMIN, validateBody(createStudentSchema), ctrl.createStudent)
studentRouter.get("/:id",    requireRole("SCHOOL_ADMIN", "TEACHER", "PARENT"), ctrl.getStudent)
studentRouter.patch("/:id",  ADMIN, validateBody(updateStudentSchema), ctrl.updateStudent)
studentRouter.delete("/:id", ADMIN, ctrl.deleteStudent)
