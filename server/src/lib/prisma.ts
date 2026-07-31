import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../generated/prisma/client';
import { env } from '../env';

// tsx watch reloads this module on every save; without the global cache each
// reload would open a fresh connection pool and exhaust Postgres in minutes.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  // Prisma 7 takes the connection through a driver adapter rather than a `url`
  // in schema.prisma.
  const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

  return new PrismaClient({
    adapter,
    log: env.isDev ? ['warn', 'error'] : ['error'],
  });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (env.isDev) {
  globalForPrisma.prisma = prisma;
}
