import { Fragment, Suspense, useMemo, type ComponentType, type ReactElement } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { normalizeAuthState } from '../core';
import { PageTitleWrapper, useAccessContext, type RouteItemType } from '../react';
import { resolveNavigationDecision } from './matching';

/**
 * Props accepted by `RootRouter`.
 */
export interface RootRouterProps {
  /**
   * @deprecated Pass `auth` or `token` to `AccessProvider` instead.
   * Preserved for v3.x compatibility when `token` is passed directly to `RootRouter`.
   */
  readonly token?: string;
  /** Fallback element shown while lazy route components load. */
  readonly Loader?: ReactElement;
  /** Login route path override. Defaults to context `loginUrl` (`'/login'`). */
  readonly loginUrl?: string;
  /** Post-login home route path override. Defaults to context `homeUrl` (`'/'`). */
  readonly homeUrl?: string;
  /** Component rendered when no route matches the current URL (404). */
  readonly NotFoundPage?: ComponentType;
  /** Component rendered when an authenticated user lacks required roles/groups/permissions (403). */
  readonly ForbiddenPage?: ComponentType;
  /** When `true`, unmatched routes render `NotFoundPage` even if unauthenticated. Defaults to `false`. */
  readonly notFoundIsPublic?: boolean;
}

const DEFAULT_LOADER = <div />;

function DefaultNotFoundPage() {
  return <div role="status">404 - Page Not Found</div>;
}

function DefaultForbiddenPage() {
  return <div role="alert">403 - Forbidden</div>;
}

function renderRouteElements(routes: readonly RouteItemType[]): ReactElement[] {
  return routes.map((route, index) => {
    const Page = route.pageComponents;
    const key = route.index ? `index-${index}` : `${route.path}-${index}`;
    const element = (
      <PageTitleWrapper pageTitle={route.pageTitle}>
        <Page />
      </PageTitleWrapper>
    );

    if (route.index) {
      return (
        <Route
          key={key}
          index
          caseSensitive={route.caseSensitive}
          element={element}
        />
      );
    }

    const childElements =
      Array.isArray(route.children) && route.children.length > 0
        ? renderRouteElements(route.children)
        : null;

    return (
      <Route
        key={key}
        path={route.path}
        caseSensitive={route.caseSensitive}
        element={element}
      >
        {childElements ? <Fragment>{childElements}</Fragment> : null}
      </Route>
    );
  });
}

/**
 * React Router v7 route renderer and access guard.
 *
 * @remarks
 * Must be rendered inside both a React Router router (`BrowserRouter`, `MemoryRouter`, or `RouterProvider`)
 * and an `AccessProvider`. Evaluates route access synchronously during render to prevent initial blank
 * flashes, stale protected renders on logout, and login redirect loops.
 *
 * @param props - `RootRouterProps` configuring optional fallback pages, loader, and redirect overrides.
 * @returns `<Navigate>` redirect, `403`/`404` view, or `<Suspense>`-wrapped `<Routes>`.
 * @throws {Error} Throws when rendered outside `AccessProvider` or a React Router context.
 * @example
 * ```tsx
 * <RootRouter
 *   Loader={<div>Loading...</div>}
 *   ForbiddenPage={() => <h1>403 Forbidden</h1>}
 *   NotFoundPage={() => <h1>404 Not Found</h1>}
 *   notFoundIsPublic={true}
 * />
 * ```
 */
export function RootRouter({
  token,
  Loader,
  loginUrl,
  homeUrl,
  NotFoundPage,
  ForbiddenPage,
  notFoundIsPublic = false,
}: RootRouterProps) {
  const context = useAccessContext();
  const location = useLocation();

  // Support legacy `token` prop on `RootRouter` if explicitly supplied.
  const effectiveAuth = useMemo(() => {
    if (token === undefined) {
      return context.auth;
    }
    return normalizeAuthState({
      isAuthenticated: context.auth.isAuthenticated || Boolean(token && token.trim().length > 0),
      token,
      roles: context.auth.roles,
      groupRoles: context.auth.groupRoles,
      permissions: context.auth.permissions,
    });
  }, [token, context.auth]);

  const effectiveLoginUrl = loginUrl ?? context.loginUrl;
  const effectiveHomeUrl = homeUrl ?? context.homeUrl;
  const effectiveLoader = Loader ?? context.Loader ?? DEFAULT_LOADER;

  const locationState = location.state as { from?: string } | null | undefined;
  const redirectFrom = typeof locationState?.from === 'string' ? locationState.from : null;

  const decision = useMemo(
    () =>
      resolveNavigationDecision({
        pathname: location.pathname,
        search: location.search,
        redirectFrom,
        auth: effectiveAuth,
        allRoutes: context.allRoutes,
        loginUrl: effectiveLoginUrl,
        homeUrl: effectiveHomeUrl,
        notFoundIsPublic,
      }),
    [
      location.pathname,
      location.search,
      redirectFrom,
      effectiveAuth,
      context.allRoutes,
      effectiveLoginUrl,
      effectiveHomeUrl,
      notFoundIsPublic,
    ]
  );

  if (decision.status === 'redirectToLogin' && decision.redirectTo) {
    return (
      <Navigate
        to={decision.redirectTo}
        replace
        state={decision.redirectState}
      />
    );
  }

  if (decision.status === 'redirectAfterLogin' && decision.redirectTo) {
    return (
      <Navigate
        to={decision.redirectTo}
        replace
      />
    );
  }

  if (decision.status === 'forbidden') {
    const Forbidden = ForbiddenPage ?? DefaultForbiddenPage;
    return (
      <PageTitleWrapper pageTitle="Access Denied">
        <Forbidden />
      </PageTitleWrapper>
    );
  }

  if (decision.status === 'notFound') {
    const NotFound = NotFoundPage ?? DefaultNotFoundPage;
    return (
      <PageTitleWrapper pageTitle="Page Not Found">
        <NotFound />
      </PageTitleWrapper>
    );
  }

  const ActiveNotFound = NotFoundPage ?? DefaultNotFoundPage;

  return (
    <Suspense fallback={effectiveLoader}>
      <Routes>
        {renderRouteElements(context.allowedRoutes)}
        <Route
          path="*"
          element={
            <PageTitleWrapper pageTitle="Page Not Found">
              <ActiveNotFound />
            </PageTitleWrapper>
          }
        />
      </Routes>
    </Suspense>
  );
}
