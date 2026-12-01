import "server-only";
import { PrismaClient } from "@prisma/client";
import { resolveDatabaseEnv } from "./database-url.mjs";

const database = resolveDatabaseEnv();
if (database.pooled) process.env.DATABASE_URL = database.pooled;
if (database.direct) process.env.DIRECT_URL = database.direct;

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

globalForPrisma.prisma = prisma;
