import { toStringArray } from './auth';
import type {
  AccessAuthState,
  AccessEvaluationResult,
  AccessRule,
  NormalizedAccessRule,
  RouteValidationIssue,
  RouteValidationResult,
} from './types';

/**
 * Normalizes an `AccessRule` by filling safe defaults for omitted or invalid optional fields.
 *
 * @typeParam T - Concrete route or rule subtype preserved on the returned object.
 * @param route - Route or access rule object to normalize.
 * @returns A shallow copy of `route` with guaranteed `isPublic`, `roles`, `groupRoles`, and `permissions` fields.
 * @example
 * ```ts
 * const normalized = normalizeRouteRule({ path: '/dashboard' });
 * ```
 */
export function normalizeRouteRule<T extends AccessRule>(route: T): T & NormalizedAccessRule {
  return {
    ...route,
    isPublic: Boolean(route.isPublic),
    roles: toStringArray(route.roles),
    groupRoles: toStringArray(route.groupRoles),
    permissions: toStringArray(route.permissions),
  };
}

/**
 * Evaluates whether a given `AccessAuthState` satisfies an `AccessRule`.
 *
 * @remarks
 * Evaluation order:
 * 1. `rule.isPublic === true` -> `{ allowed: true, reason: 'public' }`.
 * 2. `!authState.isAuthenticated` -> `{ allowed: false, reason: 'unauthenticated' }`.
 * 3. Non-empty `rule.groupRoles` -> requires at least one matching entry in `authState.groupRoles`.
 * 4. Non-empty `rule.roles` -> requires at least one matching entry in `authState.roles`.
 * 5. Non-empty `rule.permissions` -> requires every entry to exist in `authState.permissions`.
 *
 * @param rule - Access rule specifying `isPublic`, `roles`, `groupRoles`, and/or `permissions`.
 * @param authState - Current normalized authentication and authorization state.
 * @returns An `AccessEvaluationResult` containing `allowed` and `reason`.
 * @example
 * ```ts
 * const result = evaluateRouteAccess(
 *   { isPublic: false, roles: ['admin'] },
 *   { isAuthenticated: true, roles: ['user'], groupRoles: [] }
 * );
 * // { allowed: false, reason: 'missing_role' }
 * ```
 */
export function evaluateRouteAccess(
  rule: AccessRule,
  authState: AccessAuthState
): AccessEvaluationResult {
  if (rule.isPublic) {
    return { allowed: true, reason: 'public' };
  }

  if (!authState.isAuthenticated) {
    return { allowed: false, reason: 'unauthenticated' };
  }

  const requiredGroups = toStringArray(rule.groupRoles);
  if (
    requiredGroups.length > 0 &&
    !requiredGroups.some((group) => authState.groupRoles.includes(group))
  ) {
    return { allowed: false, reason: 'missing_group_role' };
  }

  const requiredRoles = toStringArray(rule.roles);
  if (requiredRoles.length > 0 && !requiredRoles.some((role) => authState.roles.includes(role))) {
    return { allowed: false, reason: 'missing_role' };
  }

  const requiredPermissions = toStringArray(rule.permissions);
  if (requiredPermissions.length > 0) {
    const userPermissions = toStringArray(authState.permissions);
    const hasAllPermissions = requiredPermissions.every((permission) =>
      userPermissions.includes(permission)
    );
    if (!hasAllPermissions) {
      return { allowed: false, reason: 'missing_permission' };
    }
  }

  return { allowed: true, reason: 'authorized' };
}

/**
 * Filters a list of route configurations down to routes accessible by `authState`.
 *
 * @typeParam T - Concrete route or rule subtype preserved in the returned array.
 * @param routes - Array of route or rule objects.
 * @param authState - Active normalized authentication state.
 * @returns A new array containing only accessible entries (preserving input item type `T`).
 * @example
 * ```ts
 * const allowed = filterAccessibleRoutes(
 *   [{ path: '/', isPublic: true }, { path: '/admin', roles: ['admin'] }],
 *   { isAuthenticated: true, roles: ['user'], groupRoles: [] }
 * );
 * ```
 */
export function filterAccessibleRoutes<T extends AccessRule>(
  routes: readonly T[],
  authState: AccessAuthState
): T[] {
  if (!Array.isArray(routes)) {
    return [];
  }

  return routes.filter((route) => {
    if (!route || typeof route !== 'object') {
      return false;
    }
    return evaluateRouteAccess(route, authState).allowed;
  });
}

/**
 * Validates an array of route definitions without throwing, reporting structural issues.
 *
 * @param routes - Candidate route configuration array.
 * @returns A `RouteValidationResult` containing `valid` and detailed `issues`.
 * @example
 * ```ts
 * const validation = validateRouteConfig([{ path: '/home' }, { path: '/home' }]);
 * // validation.valid === false (DUPLICATE_PATH)
 * ```
 */
export function validateRouteConfig(routes: unknown): RouteValidationResult {
  if (!Array.isArray(routes)) {
    return {
      valid: false,
      issues: [
        {
          index: -1,
          code: 'INVALID_ROUTE_ITEM',
          message: 'Route configuration must be an array.',
        },
      ],
    };
  }

  const issues: RouteValidationIssue[] = [];
  const seenPaths = new Set<string>();

  routes.forEach((route, index) => {
    if (!route || typeof route !== 'object') {
      issues.push({
        index,
        code: 'INVALID_ROUTE_ITEM',
        message: `Route at index ${index} must be an object.`,
      });
      return;
    }

    const candidate = route as Record<string, unknown>;
    const path = typeof candidate.path === 'string' ? candidate.path : undefined;

    if (!path || path.trim().length === 0) {
      issues.push({
        index,
        path,
        code: 'MISSING_PATH',
        message: `Route at index ${index} is missing a non-empty string path.`,
      });
    } else if (seenPaths.has(path)) {
      issues.push({
        index,
        path,
        code: 'DUPLICATE_PATH',
        message: `Duplicate route path "${path}" found at index ${index}.`,
      });
    } else {
      seenPaths.add(path);
    }

    for (const field of ['roles', 'groupRoles', 'permissions'] as const) {
      const value = candidate[field];
      if (value !== undefined && !Array.isArray(value)) {
        issues.push({
          index,
          path,
          code: 'INVALID_RULE_FIELD',
          message: `Route "${path ?? index}" has non-array "${field}" field.`,
        });
      }
    }
  });

  return {
    valid: issues.length === 0,
    issues,
  };
}

function isSafeInternalPath(path: unknown): path is string {
  if (typeof path !== 'string') {
    return false;
  }
  const trimmed = path.trim();
  if (!trimmed.startsWith('/')) {
    return false;
  }
  // Reject protocol-relative URLs (//evil.com) and backslash bypasses (/\evil.com).
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return false;
  }
  return true;
}

/**
 * Ensures redirect destinations are safe relative in-app paths, preventing open redirects
 * and falling back safely when missing or invalid.
 *
 * @param target - Candidate redirect path.
 * @param fallback - Fallback path used when `target` is missing or unsafe. Defaults to `'/'`.
 * @returns A validated internal path starting with a single `'/'`.
 * @example
 * ```ts
 * sanitizeRedirectPath('https://evil.example', '/dashboard'); // '/dashboard'
 * sanitizeRedirectPath('/users/42?tab=profile'); // '/users/42?tab=profile'
 * ```
 */
export function sanitizeRedirectPath(
  target: string | null | undefined,
  fallback = '/'
): string {
  const safeFallback = isSafeInternalPath(fallback) ? fallback.trim() : '/';
  if (!isSafeInternalPath(target)) {
    return safeFallback;
  }
  return target.trim();
}
