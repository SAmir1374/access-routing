import { useCallback, useMemo } from 'react';
import {
  evaluateRouteAccess,
  normalizeAuthState,
  sanitizeRedirectPath,
  type AccessRule,
} from '../core';
import { AccessContext } from './context';
import type { AccessContextValue, AccessProviderProps, RouteItemType } from './types';

function filterRouteTree(
  routes: readonly RouteItemType[],
  authState: ReturnType<typeof normalizeAuthState>
): RouteItemType[] {
  const result: RouteItemType[] = [];

  for (const route of routes) {
    if (!route || typeof route !== 'object') {
      continue;
    }

    if (!evaluateRouteAccess(route, authState).allowed) {
      continue;
    }

    if (Array.isArray(route.children) && route.children.length > 0) {
      result.push({
        ...route,
        children: filterRouteTree(route.children, authState),
      });
    } else {
      result.push(route);
    }
  }

  return result;
}

/**
 * Reactive React Context provider for access control state and route definitions.
 *
 * @remarks
 * `AccessProvider` does not create or own a React Router instance; render it inside
 * your application's `BrowserRouter`, `MemoryRouter`, `HashRouter`, or `RouterProvider`.
 * Updates to `auth`, `routes`, `loginUrl`, `homeUrl`, or `Loader` take effect immediately.
 *
 * @param props - `AccessProviderProps` defining `routes`, `auth`, and redirect options.
 * @returns Context provider wrapping `children`.
 * @example
 * ```tsx
 * <BrowserRouter>
 *   <AccessProvider
 *     routes={routes}
 *     auth={{ isAuthenticated: true, roles: ['user'], groupRoles: [] }}
 *     loginUrl="/login"
 *     homeUrl="/dashboard"
 *   >
 *     <RootRouter />
 *   </AccessProvider>
 * </BrowserRouter>
 * ```
 */
export function AccessProvider({
  children,
  routes,
  auth,
  loginUrl,
  homeUrl,
  Loader,
  config,
}: AccessProviderProps) {
  const resolvedRoutes = useMemo<readonly RouteItemType[]>(
    () => (Array.isArray(routes) ? routes : Array.isArray(config?.allRoutes) ? config.allRoutes : []),
    [routes, config?.allRoutes]
  );

  const authIsAuthenticated = auth?.isAuthenticated ?? config?.isAuthenticated;
  const authToken = auth?.token !== undefined ? auth.token : config?.token;
  const authRoles = auth?.roles ?? auth?.userRoles ?? config?.userRoles;
  const authGroupRoles =
    auth?.groupRoles ?? auth?.groupRole ?? config?.groupRoles ?? config?.groupRole;
  const authPermissions = auth?.permissions ?? config?.permissions;

  const authState = useMemo(
    () =>
      normalizeAuthState({
        isAuthenticated: authIsAuthenticated,
        token: authToken,
        roles: authRoles,
        groupRoles: authGroupRoles,
        permissions: authPermissions,
      }),
    [authIsAuthenticated, authToken, authRoles, authGroupRoles, authPermissions]
  );

  const allowedRoutes = useMemo(
    () => filterRouteTree(resolvedRoutes, authState),
    [resolvedRoutes, authState]
  );

  const resolvedLoginUrl = sanitizeRedirectPath(loginUrl ?? config?.loginUrl, '/login');
  const resolvedHomeUrl = sanitizeRedirectPath(homeUrl ?? config?.homeUrl, '/');
  const resolvedLoader = Loader ?? config?.Loader;

  const canAccess = useCallback(
    (rule: AccessRule) => evaluateRouteAccess(rule, authState),
    [authState]
  );

  const value = useMemo<AccessContextValue>(
    () => ({
      auth: authState,
      allRoutes: resolvedRoutes,
      allowedRoutes,
      loginUrl: resolvedLoginUrl,
      homeUrl: resolvedHomeUrl,
      Loader: resolvedLoader,
      canAccess,
    }),
    [authState, resolvedRoutes, allowedRoutes, resolvedLoginUrl, resolvedHomeUrl, resolvedLoader, canAccess]
  );

  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}
