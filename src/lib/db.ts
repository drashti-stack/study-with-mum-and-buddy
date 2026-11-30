import "server-only";
import { PrismaClient } from "@prisma/client";

if (!process.env.DATABASE_URL && process.env.STORAGE_POSTGRES_PRISMA_URL) {
  process.env.DATABASE_URL = process.env.STORAGE_POSTGRES_PRISMA_URL;
}
if (!process.env.DIRECT_URL && process.env.STORAGE_POSTGRES_URL_NON_POOLING) {
  process.env.DIRECT_URL = process.env.STORAGE_POSTGRES_URL_NON_POOLING;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

globalForPrisma.prisma = prisma;
