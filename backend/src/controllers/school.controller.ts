import type { Request, Response } from "express"
import { currentUser, param, parseQuery } from "../lib/request.js"
import * as admin from "../services/admin.service.js"
import * as schools from "../services/school.service.js"
import { paymentsQuery, publicStudentsQuery } from "../validators/school.js"

export async function listPublicSchools(_req: Request, res: Response) {
  res.json(await schools.listPublicSchools())
}

export async function listUnclaimedStudents(req: Request, res: Response) {
  const { schoolId } = parseQuery(publicStudentsQuery, req)
  res.json(await schools.listUnclaimedStudents(schoolId))
}

export async function listSchools(req: Request, res: Response) {
  res.json(await schools.listSchools(currentUser(req)))
}

export async function createSchool(req: Request, res: Response) {
  res.status(201).json(await schools.createSchool(req.body))
}

export async function getSchool(req: Request, res: Response) {
  res.json(await schools.getSchool(currentUser(req), param(req, "id")))
}

export async function updateSchool(req: Request, res: Response) {
  res.json(await schools.updateSchool(param(req, "id"), req.body))
}

export async function deleteSchool(req: Request, res: Response) {
  await schools.deleteSchool(param(req, "id"))
  res.json({ message: "School deleted" })
}

export async function getOwnSchool(req: Request, res: Response) {
  res.json(await schools.getOwnSchool(currentUser(req)))
}

export async function setCurrentTerm(req: Request, res: Response) {
  res.json(await schools.setCurrentTerm(currentUser(req), req.body.currentTerm))
}

export async function overview(_req: Request, res: Response) {
  res.json(await admin.overview())
}

export async function listPayments(req: Request, res: Response) {
  const { schoolId } = parseQuery(paymentsQuery, req)
  res.json(await admin.listPayments(schoolId))
}

export async function createPayment(req: Request, res: Response) {
  res.status(201).json(await admin.createPayment(currentUser(req).sub, req.body))
}
