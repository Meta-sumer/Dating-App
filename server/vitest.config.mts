import { defineConfig } from 'vitest/config';

/**
 * `.mts` on purpose: the package is CommonJS, and a `.ts` config using ESM
 * syntax makes Vite warn that it cannot load it natively.
 */
export default defineConfig({
  test: {
    // Node, not jsdom — everything under test here is server code.
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Unit tests only. Anything needing Postgres would have to bring a database
    // up first, which belongs in a separate integration project.
    passWithNoTests: false,
  },
});
