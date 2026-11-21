import type { ReactNode } from 'react';
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteError,
  useRouteLoaderData,
  type LoaderFunctionArgs,
} from 'react-router';
import galleryCss from '@gallery/ui/gallery.css?url';
import { NotFoundView } from '@gallery/ui';
import { nonceContext } from './context';
import { Shell } from './lib';

export const links = () => [{ rel: 'stylesheet', href: galleryCss }];

export function loader({ context }: LoaderFunctionArgs) {
  return { nonce: context.get(nonceContext), renderedAt: new Date().toISOString() };
}

export function Layout({ children }: { children: ReactNode }) {
  const nonce = useRouteLoaderData<typeof loader>('root')?.nonce ?? '';
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration nonce={nonce} />
        <Scripts nonce={nonce} />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary() {
  const error = useRouteError();
  return (
    <Shell>
      {isRouteErrorResponse(error) && error.status === 404 ? (
        <NotFoundView />
      ) : (
        <p role="alert">The gallery could not load this page.</p>
      )}
    </Shell>
  );
}
