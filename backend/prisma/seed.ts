// Seeds reference data, and optionally the first SUPER_ADMIN. Safe to run any
// number of times, including against a live database:
//   - career clusters are inserted or updated by their clusterId
//   - the super admin is created only if SEED_SUPER_ADMIN_EMAIL/PASSWORD are
//     set and no account with that email exists yet
//
//   SEED_SUPER_ADMIN_EMAIL=admin@example.com SEED_SUPER_ADMIN_PASSWORD=... npm run db:seed

import "dotenv/config"
import { PrismaPg } from "@prisma/adapter-pg"
import * as argon2 from "argon2"
import { PrismaClient } from "../src/generated/prisma/client.js"
import { careerClustersData } from "./data/career-clusters.js"

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
})

async function seedCareerClusters() {
  for (const { clusterId, ...data } of careerClustersData) {
    await prisma.careerCluster.upsert({ where: { clusterId }, create: { clusterId, ...data }, update: data })
  }
  console.info(`Career clusters: ${careerClustersData.length} upserted`)
}

async function seedSuperAdmin() {
  const email    = process.env.SEED_SUPER_ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.SEED_SUPER_ADMIN_PASSWORD
  const name     = process.env.SEED_SUPER_ADMIN_NAME || "Super Admin"

  if (!email || !password) {
    console.info("Super admin: skipped (set SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD to create one)")
    return
  }
  if (password.length < 8) throw new Error("SEED_SUPER_ADMIN_PASSWORD must be at least 8 characters")

  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    console.info(`Super admin: ${email} already exists (role ${existing.role}), left unchanged`)
    return
  }
  await prisma.user.create({ data: { name, email, password: await argon2.hash(password), role: "SUPER_ADMIN" } })
  console.info(`Super admin: created ${email}`)
}

seedCareerClusters()
  .then(seedSuperAdmin)
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
