import type { AccessAuthInput, AccessAuthState } from './types';

/**
 * Safely normalizes an unknown array-like input into an immutable array of non-empty strings.
 *
 * @param value - Candidate array value. Non-arrays and non-string items are ignored.
 * @returns An immutable array of non-empty strings.
 */
export function toStringArray(value: unknown): readonly string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === 'string' && item.length > 0);
}

/**
 * Creates a default unauthenticated `AccessAuthState` with empty roles, groups, and permissions.
 *
 * @returns An unauthenticated `AccessAuthState` object.
 * @example
 * ```ts
 * const guestAuth = createUnauthenticatedState();
 * // { isAuthenticated: false, token: null, roles: [], groupRoles: [], permissions: [] }
 * ```
 */
export function createUnauthenticatedState(): AccessAuthState {
  return {
    isAuthenticated: false,
    token: null,
    roles: [],
    groupRoles: [],
    permissions: [],
  };
}

/**
 * Normalizes explicit `AccessAuthState` or legacy token/role properties into a strict `AccessAuthState`.
 *
 * @remarks
 * When `isAuthenticated` is omitted, authentication falls back to whether a non-empty `token` is present.
 * This helper inspects presence/boolean state only; it never validates JWT signatures or expiration.
 *
 * @param input - Explicit `AccessAuthState`, partial `AccessAuthInput`, or `null`/`undefined`.
 * @returns A normalized `AccessAuthState` with safe array defaults.
 * @example
 * ```ts
 * const state = normalizeAuthState({
 *   isAuthenticated: true,
 *   roles: ['editor'],
 *   groupRoles: ['content'],
 * });
 * ```
 */
export function normalizeAuthState(input?: AccessAuthInput | null): AccessAuthState {
  if (!input || typeof input !== 'object') {
    return createUnauthenticatedState();
  }

  const token = input.token ?? null;
  const isAuthenticated =
    input.isAuthenticated !== undefined
      ? Boolean(input.isAuthenticated)
      : typeof token === 'string'
        ? token.trim().length > 0
        : Boolean(token);

  const roles = toStringArray(input.roles ?? input.userRoles);
  const groupRoles = toStringArray(input.groupRoles ?? input.groupRole);
  const permissions = toStringArray(input.permissions);

  return {
    isAuthenticated,
    token,
    roles,
    groupRoles,
    permissions,
  };
}
