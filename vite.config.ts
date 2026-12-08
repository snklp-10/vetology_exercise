import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev proxy: the page calls /cases and Vite forwards it to the API (default :3000).
export default defineConfig({
  root: 'web',
  plugins: [react()],
  server: { port: 5173, proxy: { '/cases': process.env.API_URL ?? 'http://localhost:3000' } },
  build: { outDir: '../dist-web', emptyOutDir: true },
});
