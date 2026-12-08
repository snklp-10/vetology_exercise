import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Server tests run in node. Web tests opt in to jsdom with `// @vitest-environment jsdom`.
export default defineConfig({
  plugins: [react()],
  test: { include: ['src/**/*.test.ts', 'web/**/*.test.{ts,tsx}'], globals: true },
});
