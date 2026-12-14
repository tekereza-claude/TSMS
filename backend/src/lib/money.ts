// Money is stored as exact DECIMAL in PostgreSQL; Prisma returns it as a
// Decimal object. The API sends plain numbers, which every client understands.
export function toNumber(value: { toString(): string } | null | undefined): number {
  return value == null ? 0 : Number(value.toString())
}
