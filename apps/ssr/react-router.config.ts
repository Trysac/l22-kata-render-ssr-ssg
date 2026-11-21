import type { Config } from '@react-router/dev/config';

// SSR variant: every request renders on the Node server and streams the HTML (L22 §2).
export default {
  appDirectory: 'app',
  buildDirectory: 'build',
  ssr: true,
  basename: '/ssr/',
} satisfies Config;
