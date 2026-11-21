import { reactRouter } from '@react-router/dev/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/ssr/',
  plugins: [reactRouter()],
  build: { assetsInlineLimit: 0 },
  server: { host: '127.0.0.1', port: 22230 },
});
