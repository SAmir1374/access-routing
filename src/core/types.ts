/**
 * Explicit authentication and authorization state consumed by the access engine.
 *
 * @remarks
 * Client-side route access control improves UX and navigation flow only.
 * It does not verify JWT signatures, decode token claims, or replace server-side authorization.
 *
 * @example
 * ```ts
 * const auth: AccessAuthState = {
 *   isAuthenticated: true,
 *   token: 'eyJhbGciOi...',
 *   roles: ['admin'],
 *   groupRoles: ['staff'],
 *   permissions: ['users:read'],
 * };
 * ```
 */
export interface AccessAuthState {
  /** Whether the current user has an active authenticated session. */
  readonly isAuthenticated: boolean;
  /** Optional raw authentication token (never cryptographically verified by this library). */
  readonly token?: string | null;
  /** Roles assigned to the user (matched with OR semantics against `AccessRule.roles`). */
  readonly roles: readonly string[];
  /** Group roles assigned to the user (matched with OR semantics against `AccessRule.groupRoles`). */
  readonly groupRoles: readonly string[];
  /** Fine-grained permissions assigned to the user (matched with AND semantics against `AccessRule.permissions`). */
  readonly permissions?: readonly string[];
}

/**
 * Input shape accepted when normalizing authentication state from either
 * the explicit `AccessAuthState` contract or legacy v3.x configuration properties.
 */
export interface AccessAuthInput {
  /** Explicit authentication flag; when omitted, falls back to non-empty `token` presence. */
  readonly isAuthenticated?: boolean;
  /** Optional session token used as a presence fallback when `isAuthenticated` is omitted. */
  readonly token?: string | null;
  /** User roles list (preferred over `userRoles`). */
  readonly roles?: readonly string[];
  /**
   * Legacy alias for `roles`.
   * @deprecated Prefer `roles`.
   */
  readonly userRoles?: readonly string[];
  /** Group roles list (preferred over `groupRole`). */
  readonly groupRoles?: readonly string[];
  /**
   * Legacy singular alias for `groupRoles`.
   * @deprecated Prefer `groupRoles`.
   */
  readonly groupRole?: readonly string[];
  /** Optional permissions granted to the current user. */
  readonly permissions?: readonly string[];
}

/**
 * Pure access control rule associated with a route or UI resource.
 */
export interface AccessRule {
  /** When `true`, the route is accessible without authentication or role checks. Defaults to `false`. */
  readonly isPublic?: boolean;
  /** Required roles (at least one must match `auth.roles` when non-empty). */
  readonly roles?: readonly string[];
  /** Required group roles (at least one must match `auth.groupRoles` when non-empty). */
  readonly groupRoles?: readonly string[];
  /** Required permissions (every listed permission must exist in `auth.permissions` when non-empty). */
  readonly permissions?: readonly string[];
}

/**
 * Normalized access rule with guaranteed boolean and array fields.
 */
export interface NormalizedAccessRule {
  /** Whether the route is publicly accessible. */
  readonly isPublic: boolean;
  /** Normalized required roles array. */
  readonly roles: readonly string[];
  /** Normalized required group roles array. */
  readonly groupRoles: readonly string[];
  /** Normalized required permissions array. */
  readonly permissions: readonly string[];
}

/**
 * Deterministic reason describing why route access was granted or denied.
 */
export type AccessEvaluationReason =
  | 'public'
  | 'authorized'
  | 'unauthenticated'
  | 'missing_role'
  | 'missing_group_role'
  | 'missing_permission';

/**
 * Result returned by `evaluateRouteAccess`.
 */
export interface AccessEvaluationResult {
  /** `true` if access is granted; otherwise `false`. */
  readonly allowed: boolean;
  /** Machine-readable reason explaining the access decision. */
  readonly reason: AccessEvaluationReason;
}

/**
 * Navigation outcome resolved for a given URL path and authentication state.
 */
export type NavigationDecisionStatus =
  | 'render'
  | 'redirectToLogin'
  | 'redirectAfterLogin'
  | 'forbidden'
  | 'notFound';

/**
 * Validation issue reported when inspecting a route configuration array.
 */
export interface RouteValidationIssue {
  /** Zero-based index of the offending route entry, or `-1` when the top-level input is not an array. */
  readonly index: number;
  /** Route path associated with the issue, if available. */
  readonly path?: string;
  /** Machine-readable validation error code. */
  readonly code: 'INVALID_ROUTE_ITEM' | 'MISSING_PATH' | 'DUPLICATE_PATH' | 'INVALID_RULE_FIELD';
  /** Human-readable explanation of the validation failure. */
  readonly message: string;
}

/**
 * Result of validating a route configuration array with `validateRouteConfig`.
 */
export interface RouteValidationResult {
  /** `true` when zero structural issues were detected. */
  readonly valid: boolean;
  /** List of structural issues discovered in the route configuration. */
  readonly issues: readonly RouteValidationIssue[];
}
