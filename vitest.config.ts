import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['apps/*/vitest.config.ts'],
    coverage: {
      reporter: ['text', 'json', 'html'],
    },
  },
});
