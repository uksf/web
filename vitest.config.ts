import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  oxc: {
    decorator: { legacy: true },
  },
  resolve: {
    alias: {
      '@app': path.resolve(__dirname, 'src/app'),
      '@core': path.resolve(__dirname, 'src/app/core'),
      '@shared': path.resolve(__dirname, 'src/app/shared'),
      '@env': path.resolve(__dirname, 'src/environments'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts', 'src/**/*.test.ts', 'scripts/**/*.test.ts'],
    exclude: ['node_modules', 'dist', 'e2e', 'src/**/*.stories.spec.ts'],
    setupFiles: ['./vitest.setup.ts'],
    reporters: ['default', 'junit'],
    outputFile: {
      junit: 'test-results/junit.xml',
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/app/shared/**/*.ts', 'src/app/core/**/*.ts', 'src/app/features/**/*.ts'],
    },
  },
});
