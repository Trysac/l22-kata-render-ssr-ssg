import { index, route, type RouteConfig } from '@react-router/dev/routes';

// The same public routes as every variant (packages/routes, docs/routes.md).
export default [
  index('routes/home.tsx'),
  route('jams/:slug/', 'routes/jam.tsx'),
  route('jams/:slug/entries/:n/', 'routes/entry.tsx'),
  route('jams/:slug/leaderboard/', 'routes/board.tsx'),
  route('search/', 'routes/search.tsx'),
  route('method/', 'routes/method.tsx'),
  route('sitemap.xml', 'routes/sitemap.ts'),
  route('robots.txt', 'routes/robots.ts'),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;
