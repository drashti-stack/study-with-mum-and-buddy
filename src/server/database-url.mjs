export function resolveDatabaseEnv(env = process.env) {
  const pooled =
    env.STORAGE_POSTGRES_PRISMA_URL ||
    env.POSTGRES_PRISMA_URL ||
    env.DATABASE_URL ||
    "";
  const direct =
    env.STORAGE_POSTGRES_URL_NON_POOLING ||
    env.POSTGRES_URL_NON_POOLING ||
    env.DIRECT_URL ||
    pooled;
  const source = env.STORAGE_POSTGRES_PRISMA_URL
    ? "STORAGE_POSTGRES_PRISMA_URL"
    : env.POSTGRES_PRISMA_URL
      ? "POSTGRES_PRISMA_URL"
      : "DATABASE_URL";
  return { pooled, direct, source };
}
