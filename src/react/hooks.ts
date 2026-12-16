import { useContext } from 'react';
import type { AccessAuthState } from '../core';
import { AccessContext } from './context';
import type { AccessContextValue, AccessRoutingHookResult } from './types';

/**
 * Returns the full `AccessContextValue` from the nearest `AccessProvider`.
 *
 * @returns Active `AccessContextValue` containing `auth`, `allRoutes`, `allowedRoutes`, `loginUrl`, `homeUrl`, and `canAccess`.
 * @throws {Error} Throws when called outside an `AccessProvider`.
 * @example
 * ```tsx
 * const { allowedRoutes, loginUrl } = useAccessContext();
 * ```
 */
export function useAccessContext(): AccessContextValue {
  const context = useContext(AccessContext);
  if (!context) {
    throw new Error('useAccessContext must be used within an AccessProvider');
  }
  return context;
}

/**
 * Returns the current normalized `AccessAuthState`.
 *
 * @returns Active `AccessAuthState` (`isAuthenticated`, `roles`, `groupRoles`, `permissions`, `token`).
 * @throws {Error} Throws when called outside an `AccessProvider`.
 * @example
 * ```tsx
 * const { isAuthenticated, roles } = useAccessAuth();
 * ```
 */
export function useAccessAuth(): AccessAuthState {
  return useAccessContext().auth;
}

/**
 * Returns the filtered list of accessible routes and access helpers for UI rendering (such as navigation menus).
 *
 * @returns An `AccessRoutingHookResult` containing `allowedRoutes`, `auth`, `isAuthenticated`, `canAccess`, and deprecated `allowRouter`.
 * @throws {Error} Throws when called outside an `AccessProvider`.
 * @example
 * ```tsx
 * function Sidebar() {
 *   const { allowedRoutes } = useAccessRouting();
 *   return allowedRoutes.map((route) => <div key={route.path}>{route.pageTitle}</div>);
 * }
 * ```
 */
export function useAccessRouting(): AccessRoutingHookResult {
  const context = useAccessContext();
  return {
    allowedRoutes: context.allowedRoutes,
    allowRouter: context.allowedRoutes,
    auth: context.auth,
    isAuthenticated: context.auth.isAuthenticated,
    canAccess: context.canAccess,
  };
}
