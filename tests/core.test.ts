import { describe, expect, it } from 'vitest';
import {
  createUnauthenticatedState,
  evaluateRouteAccess,
  filterAccessibleRoutes,
  normalizeAuthState,
  normalizeRouteRule,
  sanitizeRedirectPath,
  validateRouteConfig,
} from '../src/core';

describe('core/auth', () => {
  it('creates an unauthenticated default state', () => {
    expect(createUnauthenticatedState()).toEqual({
      isAuthenticated: false,
      token: null,
      roles: [],
      groupRoles: [],
      permissions: [],
    });
  });

  it('normalizes explicit auth state and prioritizes isAuthenticated over token presence', () => {
    const state = normalizeAuthState({
      isAuthenticated: false,
      token: 'stale-token',
      roles: ['admin'],
      groupRoles: ['ops'],
      permissions: ['users:read'],
    });

    expect(state.isAuthenticated).toBe(false);
    expect(state.roles).toEqual(['admin']);
    expect(state.groupRoles).toEqual(['ops']);
    expect(state.permissions).toEqual(['users:read']);
  });

  it('falls back to token presence when isAuthenticated is omitted and supports legacy field names', () => {
    const authenticated = normalizeAuthState({
      token: 'jwt-123',
      userRoles: ['editor'],
      groupRole: ['content'],
    });
    expect(authenticated.isAuthenticated).toBe(true);
    expect(authenticated.roles).toEqual(['editor']);
    expect(authenticated.groupRoles).toEqual(['content']);

    const blankToken = normalizeAuthState({ token: '   ' });
    expect(blankToken.isAuthenticated).toBe(false);
  });
});

describe('core/evaluator', () => {
  it('allows public routes even when unauthenticated', () => {
    const auth = createUnauthenticatedState();
    expect(evaluateRouteAccess({ isPublic: true, roles: ['admin'] }, auth)).toEqual({
      allowed: true,
      reason: 'public',
    });
  });

  it('denies protected routes when unauthenticated', () => {
    const auth = createUnauthenticatedState();
    expect(evaluateRouteAccess({ isPublic: false }, auth)).toEqual({
      allowed: false,
      reason: 'unauthenticated',
    });
  });

  it('allows authenticated user when role and group requirements are empty', () => {
    const auth = normalizeAuthState({ isAuthenticated: true });
    expect(evaluateRouteAccess({ isPublic: false, roles: [], groupRoles: [] }, auth)).toEqual({
      allowed: true,
      reason: 'authorized',
    });
  });

  it('evaluates matching and non-matching roles', () => {
    const auth = normalizeAuthState({ isAuthenticated: true, roles: ['user'] });

    expect(evaluateRouteAccess({ roles: ['admin', 'user'] }, auth)).toEqual({
      allowed: true,
      reason: 'authorized',
    });

    expect(evaluateRouteAccess({ roles: ['admin'] }, auth)).toEqual({
      allowed: false,
      reason: 'missing_role',
    });
  });

  it('evaluates matching and non-matching group roles', () => {
    const auth = normalizeAuthState({ isAuthenticated: true, groupRoles: ['engineering'] });

    expect(evaluateRouteAccess({ groupRoles: ['engineering', 'product'] }, auth)).toEqual({
      allowed: true,
      reason: 'authorized',
    });

    expect(evaluateRouteAccess({ groupRoles: ['finance'] }, auth)).toEqual({
      allowed: false,
      reason: 'missing_group_role',
    });
  });

  it('evaluates combined role, groupRole, and permission requirements', () => {
    const auth = normalizeAuthState({
      isAuthenticated: true,
      roles: ['admin'],
      groupRoles: ['staff'],
      permissions: ['users:read', 'users:write'],
    });

    expect(
      evaluateRouteAccess(
        {
          roles: ['admin'],
          groupRoles: ['staff'],
          permissions: ['users:read', 'users:write'],
        },
        auth
      )
    ).toEqual({ allowed: true, reason: 'authorized' });

    expect(
      evaluateRouteAccess(
        {
          roles: ['admin'],
          groupRoles: ['staff'],
          permissions: ['users:read', 'users:delete'],
        },
        auth
      )
    ).toEqual({ allowed: false, reason: 'missing_permission' });
  });

  it('filters accessible routes deterministically', () => {
    const routes = [
      { path: '/', isPublic: true },
      { path: '/dashboard', isPublic: false, roles: ['user'] },
      { path: '/admin', isPublic: false, roles: ['admin'] },
    ];
    const auth = normalizeAuthState({ isAuthenticated: true, roles: ['user'] });

    expect(filterAccessibleRoutes(routes, auth).map((r) => r.path)).toEqual(['/', '/dashboard']);
  });

  it('normalizes rule defaults safely', () => {
    expect(normalizeRouteRule({})).toEqual({
      isPublic: false,
      roles: [],
      groupRoles: [],
      permissions: [],
    });
  });

  it('validates invalid route configurations without throwing', () => {
    expect(validateRouteConfig(null).valid).toBe(false);

    const result = validateRouteConfig([
      { path: '/home', roles: [] },
      { path: '/home', roles: 'invalid' },
      { path: '   ' },
      null,
    ]);

    expect(result.valid).toBe(false);
    expect(result.issues.map((i) => i.code)).toEqual([
      'DUPLICATE_PATH',
      'INVALID_RULE_FIELD',
      'MISSING_PATH',
      'INVALID_ROUTE_ITEM',
    ]);
  });

  it('sanitizes redirect paths to prevent open redirects', () => {
    expect(sanitizeRedirectPath('/dashboard?tab=1')).toBe('/dashboard?tab=1');
    expect(sanitizeRedirectPath('https://evil.example')).toBe('/');
    expect(sanitizeRedirectPath('//evil.example/path')).toBe('/');
    expect(sanitizeRedirectPath('/\\evil.example')).toBe('/');
    expect(sanitizeRedirectPath(undefined, '/home')).toBe('/home');
    expect(sanitizeRedirectPath('invalid', 'https://bad.fallback')).toBe('/');
  });
});
