import { describe, expect, it } from 'vitest';
import { createUnauthenticatedState, normalizeAuthState } from '../src/core';
import type { RouteItemType } from '../src/react';
import { findMatchedRouteBranch, isPathMatching, resolveNavigationDecision } from '../src/router';

const DummyPage = () => null;

const routes: RouteItemType[] = [
  { path: '/', pageComponents: DummyPage, isPublic: true },
  { path: '/login', pageComponents: DummyPage, isPublic: true },
  { path: '/posts/:id', pageComponents: DummyPage, isPublic: true },
  { path: '/dashboard', pageComponents: DummyPage, isPublic: false, roles: ['user', 'admin'] },
  {
    path: '/admin',
    pageComponents: DummyPage,
    isPublic: false,
    roles: ['admin'],
    children: [
      { path: 'users', pageComponents: DummyPage, roles: ['admin'] },
      { path: 'audit', pageComponents: DummyPage, permissions: ['audit:view'] },
    ],
  },
  { path: '/CaseSensitive', pageComponents: DummyPage, isPublic: true, caseSensitive: true },
  { path: '/files/*', pageComponents: DummyPage, isPublic: false },
];

describe('router/matching', () => {
  it('matches static, dynamic, trailing slash, wildcard, nested, and case-sensitive routes', () => {
    expect(findMatchedRouteBranch(routes, '/dashboard')?.[0]?.path).toBe('/dashboard');
    expect(findMatchedRouteBranch(routes, '/dashboard/')?.[0]?.path).toBe('/dashboard');
    expect(findMatchedRouteBranch(routes, '/posts/42')?.[0]?.path).toBe('/posts/:id');
    expect(findMatchedRouteBranch(routes, '/files/a/b/c.png')?.[0]?.path).toBe('/files/*');

    const nested = findMatchedRouteBranch(routes, '/admin/users');
    expect(nested?.map((r) => r.path)).toEqual(['/admin', 'users']);

    expect(findMatchedRouteBranch(routes, '/CaseSensitive')?.[0]?.path).toBe('/CaseSensitive');
    expect(findMatchedRouteBranch(routes, '/casesensitive')).toBeNull();
    expect(findMatchedRouteBranch(routes, '/non-existent')).toBeNull();
    expect(isPathMatching('/users/:id', '/users/99')).toBe(true);
  });

  it('redirects unauthenticated users from protected routes to login with return destination', () => {
    const decision = resolveNavigationDecision({
      pathname: '/dashboard',
      search: '?filter=active',
      auth: createUnauthenticatedState(),
      allRoutes: routes,
      loginUrl: '/login',
    });

    expect(decision).toEqual({
      status: 'redirectToLogin',
      redirectTo: '/login',
      redirectState: { from: '/dashboard?filter=active' },
      matchedBranch: [routes[3]],
    });
  });

  it('renders dynamic public routes when unauthenticated', () => {
    const decision = resolveNavigationDecision({
      pathname: '/posts/123',
      auth: createUnauthenticatedState(),
      allRoutes: routes,
    });

    expect(decision.status).toBe('render');
  });

  it('prevents redirect loop on login route even if login route is marked private or omitted', () => {
    const privateLoginRoutes: RouteItemType[] = [
      { path: '/login', pageComponents: DummyPage, isPublic: false },
    ];

    const decision = resolveNavigationDecision({
      pathname: '/login',
      auth: createUnauthenticatedState(),
      allRoutes: privateLoginRoutes,
      loginUrl: '/login',
    });

    expect(decision.status).toBe('render');

    const omittedLoginDecision = resolveNavigationDecision({
      pathname: '/login',
      auth: createUnauthenticatedState(),
      allRoutes: [],
      loginUrl: '/login',
    });

    expect(omittedLoginDecision.status).toBe('notFound');
  });

  it('redirects authenticated user away from login to redirectFrom or configurable homeUrl', () => {
    const auth = normalizeAuthState({ isAuthenticated: true, roles: ['user'] });

    expect(
      resolveNavigationDecision({
        pathname: '/login',
        redirectFrom: '/dashboard?tab=2',
        auth,
        allRoutes: routes,
        loginUrl: '/login',
        homeUrl: '/app',
      })
    ).toEqual({
      status: 'redirectAfterLogin',
      redirectTo: '/dashboard?tab=2',
    });

    expect(
      resolveNavigationDecision({
        pathname: '/login',
        auth,
        allRoutes: routes,
        loginUrl: '/login',
        homeUrl: '/app',
      })
    ).toEqual({
      status: 'redirectAfterLogin',
      redirectTo: '/app',
    });
  });

  it('prevents redirect loop when authenticated user visits login and homeUrl equals loginUrl', () => {
    const auth = normalizeAuthState({ isAuthenticated: true });
    const decision = resolveNavigationDecision({
      pathname: '/login',
      auth,
      allRoutes: routes,
      loginUrl: '/login',
      homeUrl: '/login',
    });

    expect(decision).toEqual({
      status: 'redirectAfterLogin',
      redirectTo: '/',
    });
  });

  it('returns forbidden (403) instead of notFound (404) for unauthorized authenticated users', () => {
    const auth = normalizeAuthState({ isAuthenticated: true, roles: ['user'] });

    const decision = resolveNavigationDecision({
      pathname: '/admin/users',
      auth,
      allRoutes: routes,
    });

    expect(decision.status).toBe('forbidden');
  });

  it('distinguishes unknown routes for unauthenticated users based on notFoundIsPublic', () => {
    const auth = createUnauthenticatedState();

    expect(
      resolveNavigationDecision({
        pathname: '/does-not-exist',
        auth,
        allRoutes: routes,
        notFoundIsPublic: false,
      }).status
    ).toBe('redirectToLogin');

    expect(
      resolveNavigationDecision({
        pathname: '/does-not-exist',
        auth,
        allRoutes: routes,
        notFoundIsPublic: true,
      }).status
    ).toBe('notFound');
  });
});
