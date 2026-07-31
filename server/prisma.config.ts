import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

// Prisma 7 reads CLI configuration (schema location, migrations, connection
// string) from here instead of from a `url` field inside schema.prisma.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
