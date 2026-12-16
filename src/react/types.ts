import type { ComponentType, LazyExoticComponent, ReactElement, ReactNode } from 'react';
import type {
  AccessAuthInput,
  AccessAuthState,
  AccessEvaluationResult,
  AccessRule,
} from '../core';

/**
 * Supported React page component type (eager or `React.lazy` component).
 */
export type RouteComponentType =
  | LazyExoticComponent<ComponentType>
  | ComponentType;

/**
 * Route configuration entry combining React Router v7 matching attributes,
 * access control rules, and optional navigation menu metadata.
 *
 * @example
 * ```tsx
 * const route: RouteItemType = {
 *   path: '/users/:id',
 *   pageComponents: UserProfilePage,
 *   pageTitle: 'User Profile',
 *   isPublic: false,
 *   roles: ['admin', 'user'],
 *   groupRoles: ['staff'],
 * };
 * ```
 */
export interface RouteItemType extends AccessRule {
  /** URL path pattern (for example `'/'`, `'/users/:id'`, `'*'`, or a relative child path). */
  readonly path: string;
  /** Component rendered when the route matches and access is granted. */
  readonly pageComponents: RouteComponentType;
  /** Document title applied when the route renders. */
  readonly pageTitle?: string;
  /** Optional tooltip text for navigation menu rendering. */
  readonly toolTipPage?: string | null;
  /** Optional icon element for navigation menu rendering. */
  readonly icon?: ReactNode | null;
  /** Whether route path matching should be case-sensitive. */
  readonly caseSensitive?: boolean;
  /** Marks a nested route as an index route. */
  readonly index?: boolean;
  /** Optional nested child routes rendered inside the parent route's `<Outlet />`. */
  readonly children?: readonly RouteItemType[];
}

/**
 * Legacy `config` object shape accepted by `AccessProvider` and `AccessRoutingProvider`
 * for backward compatibility with v3.x consumers.
 *
 * @deprecated Pass top-level `routes`, `auth`, `loginUrl`, `homeUrl`, and `Loader` props to `AccessProvider`.
 */
export interface AccessLegacyConfig {
  /** Complete list of configured routes. */
  readonly allRoutes?: readonly RouteItemType[];
  /** Legacy alias for `auth.roles`. */
  readonly userRoles?: readonly string[];
  /** Legacy singular alias for `auth.groupRoles`. */
  readonly groupRole?: readonly string[];
  /** Group roles assigned to the current user. */
  readonly groupRoles?: readonly string[];
  /** Permissions assigned to the current user. */
  readonly permissions?: readonly string[];
  /** Raw session token. */
  readonly token?: string | null;
  /** Explicit authentication flag. */
  readonly isAuthenticated?: boolean;
  /** Default `Suspense` fallback element. */
  readonly Loader?: ReactElement;
  /** Login route path for unauthenticated redirects. */
  readonly loginUrl?: string;
  /** Destination route path after login. */
  readonly homeUrl?: string;
}

/**
 * Props accepted by `AccessProvider`.
 */
export interface AccessProviderProps {
  /** Application subtree (typically containing `RootRouter` and navigation components). */
  readonly children: ReactNode;
  /** Route definitions managed by `access-routing`. */
  readonly routes?: readonly RouteItemType[];
  /** Explicit reactive authentication and authorization state. */
  readonly auth?: AccessAuthInput;
  /** Login route path for unauthenticated redirects. Defaults to `'/login'`. */
  readonly loginUrl?: string;
  /** Safe destination for authenticated users redirected from the login route. Defaults to `'/'`. */
  readonly homeUrl?: string;
  /** Default `Suspense` fallback shown while lazy route components load. */
  readonly Loader?: ReactElement;
  /**
   * Legacy configuration object preserved for migration compatibility.
   * @deprecated Prefer top-level `routes`, `auth`, `loginUrl`, `homeUrl`, and `Loader` props.
   */
  readonly config?: AccessLegacyConfig;
}

/**
 * Context value exposed by `AccessProvider` and returned by `useAccessContext`.
 */
export interface AccessContextValue {
  /** Current normalized authentication and authorization state. */
  readonly auth: AccessAuthState;
  /** Unfiltered route configuration array. */
  readonly allRoutes: readonly RouteItemType[];
  /** Route tree filtered to entries accessible by `auth`. */
  readonly allowedRoutes: readonly RouteItemType[];
  /** Sanitized login route path. */
  readonly loginUrl: string;
  /** Sanitized post-login destination path. */
  readonly homeUrl: string;
  /** Optional default `Suspense` fallback element. */
  readonly Loader?: ReactElement;
  /** Evaluates an arbitrary `AccessRule` against the active authentication state. */
  readonly canAccess: (rule: AccessRule) => AccessEvaluationResult;
}

/**
 * Return value of `useAccessRouting`.
 */
export interface AccessRoutingHookResult {
  /** Routes accessible to the current authenticated or guest user. */
  readonly allowedRoutes: readonly RouteItemType[];
  /**
   * @deprecated Use `allowedRoutes` instead. Preserved for v3.x backward compatibility.
   */
  readonly allowRouter: readonly RouteItemType[];
  /** Current normalized authentication state. */
  readonly auth: AccessAuthState;
  /** Convenience boolean equal to `auth.isAuthenticated`. */
  readonly isAuthenticated: boolean;
  /** Evaluates an arbitrary `AccessRule` against the active authentication state. */
  readonly canAccess: (rule: AccessRule) => AccessEvaluationResult;
}
