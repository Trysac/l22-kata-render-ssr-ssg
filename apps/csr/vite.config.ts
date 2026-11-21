import { join } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// CSR variant: one HTML shell, the app and the data come at run time (L22 §2).
export default defineConfig({
  base: process.env.BASE_PATH ?? '/csr/',
  plugins: [react()],
  build: {
    outDir: process.env.OUT_DIR ?? join(import.meta.dirname, '..', '..', 'dist', 'csr'),
    emptyOutDir: true,
    assetsInlineLimit: 0,
    cssCodeSplit: false,
  },
  server: { host: '127.0.0.1', port: 22220 },
});
