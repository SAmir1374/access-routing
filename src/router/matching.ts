import { matchPath, matchRoutes } from 'react-router';
import { evaluateRouteAccess, sanitizeRedirectPath, type AccessAuthState } from '../core';
import type { NavigationDecisionStatus } from '../core';
import type { RouteItemType } from '../react';

interface MatchableIndexRoute<T extends RouteItemType> {
  index: true;
  caseSensitive?: boolean;
  meta: T;
}

interface MatchableNonIndexRoute<T extends RouteItemType> {
  path: string;
  index?: false;
  caseSensitive?: boolean;
  meta: T;
  children?: MatchableRoute<T>[];
}

type MatchableRoute<T extends RouteItemType> = MatchableIndexRoute<T> | MatchableNonIndexRoute<T>;

function toMatchableRoutes<T extends RouteItemType>(routes: readonly T[]): MatchableRoute<T>[] {
  const result: MatchableRoute<T>[] = [];

  for (const route of routes) {
    if (!route || typeof route !== 'object') {
      continue;
    }

    if (route.index) {
      result.push({
        index: true,
        caseSensitive: route.caseSensitive,
        meta: route,
      });
      continue;
    }

    const children =
      Array.isArray(route.children) && route.children.length > 0
        ? toMatchableRoutes(route.children as readonly T[])
        : undefined;

    result.push({
      path: route.path,
      caseSensitive: route.caseSensitive,
      meta: route,
      ...(children ? { children } : {}),
    });
  }

  return result;
}

/**
 * Checks whether a single React Router v7 path pattern matches `pathname`.
 *
 * @param pattern - Route path pattern (for example `'/users/:id'` or `'/login'`).
 * @param pathname - Current URL pathname to test.
 * @param caseSensitive - Whether matching should be case-sensitive. Defaults to `false`.
 * @returns `true` if `pattern` matches `pathname`; otherwise `false`.
 * @example
 * ```ts
 * isPathMatching('/users/:id', '/users/42'); // true
 * ```
 */
export function isPathMatching(
  pattern: string,
  pathname: string,
  caseSensitive = false
): boolean {
  if (!pattern) {
    return false;
  }
  return matchPath({ path: pattern, end: true, caseSensitive }, pathname) !== null;
}

/**
 * Finds the matched route branch (from parent to leaf) for `pathname` using React Router v7 `matchRoutes`.
 *
 * @typeParam T - Route entry subtype extending `RouteItemType`.
 * @param routes - Route definitions to match against.
 * @param pathname - Target URL pathname.
 * @returns Matched route branch ordered from root to leaf, or `null` if no route matched.
 * @example
 * ```ts
 * const branch = findMatchedRouteBranch(routes, '/admin/users');
 * ```
 */
export function findMatchedRouteBranch<T extends RouteItemType>(
  routes: readonly T[],
  pathname: string
): readonly T[] | null {
  if (!Array.isArray(routes) || routes.length === 0) {
    return null;
  }

  const matchable = toMatchableRoutes(routes);
  const matches = matchRoutes(matchable, pathname);

  if (!matches || matches.length === 0) {
    return null;
  }

  return matches.map((entry) => entry.route.meta);
}

/**
 * Input parameters for computing a navigation decision with `resolveNavigationDecision`.
 */
export interface ResolveNavigationInput {
  /** Active URL pathname (for example `location.pathname`). */
  readonly pathname: string;
  /** Optional URL query string (for example `location.search`). */
  readonly search?: string;
  /** Optional return URL saved in `location.state.from` before login. */
  readonly redirectFrom?: string | null;
  /** Active normalized authentication state. */
  readonly auth: AccessAuthState;
  /** Full configured route array. */
  readonly allRoutes: readonly RouteItemType[];
  /** Login route path. Defaults to `'/login'`. */
  readonly loginUrl?: string;
  /** Post-login home route path. Defaults to `'/'`. */
  readonly homeUrl?: string;
  /** Whether unmatched routes render 404 when unauthenticated instead of redirecting to login. */
  readonly notFoundIsPublic?: boolean;
}

/**
 * Result returned by `resolveNavigationDecision`.
 */
export interface NavigationDecision {
  /** Navigation action to perform (`'render'`, `'redirectToLogin'`, `'redirectAfterLogin'`, `'forbidden'`, or `'notFound'`). */
  readonly status: NavigationDecisionStatus;
  /** Target internal redirect path when `status` is `'redirectToLogin'` or `'redirectAfterLogin'`. */
  readonly redirectTo?: string;
  /** Location state preserved when redirecting unauthenticated users to login. */
  readonly redirectState?: { readonly from: string };
  /** Matched route branch from parent to leaf, when a route pattern matched. */
  readonly matchedBranch?: readonly RouteItemType[];
}

/**
 * Resolves the deterministic navigation decision (`render`, `redirectToLogin`, `redirectAfterLogin`,
 * `forbidden`, or `notFound`) for the active URL path and authentication state.
 *
 * @param input - Navigation context including URL, auth state, and route configuration.
 * @returns Deterministic `NavigationDecision` preventing login redirect loops and distinguishing 403 from 404.
 * @example
 * ```ts
 * const decision = resolveNavigationDecision({
 *   pathname: '/admin',
 *   auth: { isAuthenticated: true, roles: ['user'], groupRoles: [] },
 *   allRoutes: routes,
 * });
 * // decision.status === 'forbidden'
 * ```
 */
export function resolveNavigationDecision({
  pathname,
  search = '',
  redirectFrom,
  auth,
  allRoutes,
  loginUrl = '/login',
  homeUrl = '/',
  notFoundIsPublic = false,
}: ResolveNavigationInput): NavigationDecision {
  const safeLoginUrl = sanitizeRedirectPath(loginUrl, '/login');
  const safeHomeUrl = sanitizeRedirectPath(homeUrl, '/');
  const isLoginRoute = isPathMatching(safeLoginUrl, pathname);
  const fullCurrentPath = `${pathname}${search}`;

  if (auth.isAuthenticated && isLoginRoute) {
    const candidateTarget =
      redirectFrom && !isPathMatching(safeLoginUrl, sanitizeRedirectPath(redirectFrom, safeHomeUrl))
        ? sanitizeRedirectPath(redirectFrom, safeHomeUrl)
        : safeHomeUrl;

    if (!isPathMatching(safeLoginUrl, candidateTarget)) {
      return {
        status: 'redirectAfterLogin',
        redirectTo: candidateTarget,
      };
    }

    // Prevent redirect loop when both homeUrl and loginUrl resolve to the same path.
    if (!isPathMatching(safeLoginUrl, '/')) {
      return {
        status: 'redirectAfterLogin',
        redirectTo: '/',
      };
    }

    return { status: 'render' };
  }

  const matchedBranch = findMatchedRouteBranch(allRoutes, pathname);

  if (!matchedBranch) {
    if (!auth.isAuthenticated && !notFoundIsPublic && !isLoginRoute) {
      return {
        status: 'redirectToLogin',
        redirectTo: safeLoginUrl,
        redirectState: { from: fullCurrentPath },
      };
    }
    return { status: 'notFound' };
  }

  for (const route of matchedBranch) {
    const evaluation = evaluateRouteAccess(route, auth);
    if (!evaluation.allowed) {
      if (evaluation.reason === 'unauthenticated') {
        if (isLoginRoute) {
          return { status: 'render', matchedBranch };
        }
        return {
          status: 'redirectToLogin',
          redirectTo: safeLoginUrl,
          redirectState: { from: fullCurrentPath },
          matchedBranch,
        };
      }

      return {
        status: 'forbidden',
        matchedBranch,
      };
    }
  }

  return {
    status: 'render',
    matchedBranch,
  };
}
