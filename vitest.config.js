import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/test/**/*.test.js', 'test/plugin/**/*.test.js'],
    environment: 'node',
  },
});
