import { BrowserRouter, useInRouterContext } from 'react-router';
import { AccessProvider, type AccessProviderProps } from '../react';

/**
 * Legacy compatibility provider preserved from v3.x.
 *
 * When rendered outside an existing React Router, it wraps children in a `BrowserRouter`.
 * When rendered inside an existing router (`MemoryRouter`, `BrowserRouter`, `RouterProvider`),
 * it avoids creating a nested router.
 *
 * @deprecated Prefer rendering `AccessProvider` directly inside your application's own router.
 */
export function AccessRoutingProvider(props: AccessProviderProps) {
  const inRouterContext = useInRouterContext();

  if (inRouterContext) {
    return <AccessProvider {...props} />;
  }

  return (
    <BrowserRouter>
      <AccessProvider {...props} />
    </BrowserRouter>
  );
}

export default AccessRoutingProvider;
