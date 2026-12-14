import crypto from "node:crypto"
import { prisma } from "./prisma.js"

// Excludes look-alike characters (0/O, 1/I/L): admission codes are handed to parents on paper.
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"

function randomString(chars: string, length: number) {
  return Array.from({ length }, () => chars[crypto.randomInt(chars.length)]).join("")
}

export async function generateAdmissionCode(): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomString(CODE_CHARS, 8)
    const taken = await prisma.student.findUnique({ where: { admissionCode: code }, select: { id: true } })
    if (!taken) return code
  }
  throw new Error("Could not generate a unique admission code")
}

// Initial password for a school admin account created by a super admin.
export function generatePassword(length = 14) {
  return randomString("ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#!", length)
}
