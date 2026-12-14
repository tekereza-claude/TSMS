// Creates the first SUPER_ADMIN account so someone can sign in and approve
// schools. Safe to run more than once: an existing account is left unchanged.
//
//   SEED_SUPER_ADMIN_EMAIL=admin@example.com SEED_SUPER_ADMIN_PASSWORD=... npm run db:seed

import "dotenv/config"
import { PrismaPg } from "@prisma/adapter-pg"
import * as argon2 from "argon2"
import { PrismaClient } from "../src/generated/prisma/client.js"

const email    = process.env.SEED_SUPER_ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.SEED_SUPER_ADMIN_PASSWORD
const name     = process.env.SEED_SUPER_ADMIN_NAME ?? "Super Admin"

if (!email || !password) {
  console.error("Set SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD to seed the super admin.")
  process.exit(1)
}
if (password.length < 8) {
  console.error("SEED_SUPER_ADMIN_PASSWORD must be at least 8 characters.")
  process.exit(1)
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
})

async function main() {
  const existing = await prisma.user.findUnique({ where: { email: email! } })
  if (existing) {
    console.info(`User ${email} already exists (role ${existing.role}); nothing to do.`)
    return
  }

  await prisma.user.create({
    data: { name, email: email!, password: await argon2.hash(password!), role: "SUPER_ADMIN" },
  })
  console.info(`Created SUPER_ADMIN ${email}`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
