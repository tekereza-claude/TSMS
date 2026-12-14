import type { Request, Response } from "express"
import { currentUser, param, parseQuery } from "../lib/request.js"
import * as marks from "../services/mark.service.js"
import * as parents from "../services/parent.service.js"
import * as records from "../services/record.service.js"
import { disciplineQuery, feesQuery, marksQuery } from "../validators/records.js"

const user = currentUser
const id   = (req: Request) => param(req, "id")

// Parents
export const listParents   = async (req: Request, res: Response) => { res.json(await parents.listParents(user(req))) }
export const createParent  = async (req: Request, res: Response) => { res.status(201).json(await parents.createParent(user(req), req.body)) }
export const getOwnFamily  = async (req: Request, res: Response) => { res.json(await parents.getOwnFamily(user(req).sub)) }
export const setParentStatus = async (req: Request, res: Response) => {
  res.json(await parents.setParentStatus(user(req), id(req), req.body.status))
}
export const deleteParent = async (req: Request, res: Response) => {
  await parents.deleteParent(user(req), id(req))
  res.json({ message: "Parent removed" })
}

// Marks
export const listMarks          = async (req: Request, res: Response) => { res.json(await marks.listMarks(user(req), parseQuery(marksQuery, req))) }
export const uploadMarks        = async (req: Request, res: Response) => { res.status(201).json(await marks.uploadMarks(user(req), req.body)) }
export const listPendingBatches = async (req: Request, res: Response) => { res.json(await marks.listPendingBatches(user(req))) }
export const approveBatch       = async (req: Request, res: Response) => { res.json(await marks.approveBatch(user(req), req.body)) }

// Fees
export const getFees   = async (req: Request, res: Response) => { res.json(await records.getFees(user(req), parseQuery(feesQuery, req).studentId)) }
export const upsertFee = async (req: Request, res: Response) => { res.status(201).json(await records.upsertFee(user(req), req.body)) }

// Discipline
export const listDiscipline   = async (req: Request, res: Response) => { res.json(await records.listDiscipline(user(req), parseQuery(disciplineQuery, req).studentId)) }
export const createDiscipline = async (req: Request, res: Response) => { res.status(201).json(await records.createDiscipline(user(req), req.body)) }
