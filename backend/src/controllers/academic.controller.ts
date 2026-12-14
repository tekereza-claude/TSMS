import type { Request, Response } from "express"
import { currentUser, param } from "../lib/request.js"
import * as svc from "../services/academic.service.js"

const user = currentUser
const id   = (req: Request) => param(req, "id")

// Teachers
export const listTeachers  = async (req: Request, res: Response) => { res.json(await svc.listTeachers(user(req))) }
export const getTeacher    = async (req: Request, res: Response) => { res.json(await svc.getTeacherById(user(req), id(req))) }
export const createTeacher = async (req: Request, res: Response) => { res.status(201).json(await svc.createTeacher(user(req), req.body)) }
export const updateTeacher = async (req: Request, res: Response) => { res.json(await svc.updateTeacher(user(req), id(req), req.body)) }
export const deleteTeacher = async (req: Request, res: Response) => {
  await svc.deleteTeacher(user(req), id(req))
  res.json({ message: "Teacher removed" })
}

// Classes
export const listClasses = async (req: Request, res: Response) => { res.json(await svc.listClasses(user(req))) }
export const getClass    = async (req: Request, res: Response) => { res.json(await svc.getClass(user(req), id(req))) }
export const createClass = async (req: Request, res: Response) => { res.status(201).json(await svc.createClass(user(req), req.body)) }
export const updateClass = async (req: Request, res: Response) => { res.json(await svc.updateClass(user(req), id(req), req.body)) }
export const deleteClass = async (req: Request, res: Response) => {
  await svc.deleteClass(user(req), id(req))
  res.json({ message: "Class deleted" })
}

// Subjects
export const listSubjects  = async (req: Request, res: Response) => { res.json(await svc.listSubjects(user(req))) }
export const createSubject = async (req: Request, res: Response) => { res.status(201).json(await svc.createSubject(user(req), req.body)) }
export const updateSubject = async (req: Request, res: Response) => { res.json(await svc.updateSubject(user(req), id(req), req.body)) }
export const deleteSubject = async (req: Request, res: Response) => {
  await svc.deleteSubject(user(req), id(req))
  res.json({ message: "Subject deleted" })
}

// Students
export const listStudents  = async (req: Request, res: Response) => { res.json(await svc.listStudents(user(req))) }
export const getStudent    = async (req: Request, res: Response) => { res.json(await svc.getStudent(user(req), id(req))) }
export const createStudent = async (req: Request, res: Response) => { res.status(201).json(await svc.createStudent(user(req), req.body)) }
export const updateStudent = async (req: Request, res: Response) => { res.json(await svc.updateStudent(user(req), id(req), req.body)) }
export const deleteStudent = async (req: Request, res: Response) => {
  await svc.deleteStudent(user(req), id(req))
  res.json({ message: "Student removed" })
}
