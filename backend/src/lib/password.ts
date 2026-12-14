import * as argon2 from "argon2"

// Same algorithm as the Next.js app, so existing password hashes stay valid.
export function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain)
}

export function verifyPassword(hash: string, plain: string): Promise<boolean> {
  return argon2.verify(hash, plain)
}
