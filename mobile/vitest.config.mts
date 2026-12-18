import { defineConfig } from 'vitest/config';

/**
 * Unit tests for the plain-TypeScript parts of the app — URL rewriting, date
 * parsing and the like. Component rendering is deliberately out of scope: it
 * needs the React Native preset and a lot of native mocking for very little
 * over what the device pass already covers.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
