import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as typeof globalThis & { popHopPrisma?: PrismaClient }
export const prisma = globalForPrisma.popHopPrisma ?? new PrismaClient()
if (process.env.NODE_ENV !== 'production') globalForPrisma.popHopPrisma = prisma
