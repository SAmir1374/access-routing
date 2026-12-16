# `access-routing`

Declarative route configuration, role/group/permission access control, and protected navigation for **React** and **React Router v7**.

[![npm version](https://img.shields.io/npm/v/access-routing.svg)](https://www.npmjs.com/package/access-routing)
[![npm downloads](https://img.shields.io/npm/dm/access-routing.svg)](https://www.npmjs.com/package/access-routing)
[![license](https://img.shields.io/npm/l/access-routing.svg)](./LICENSE)
[![build status](https://img.shields.io/github/actions/workflow/status/SAmir1374/access-routing/ci.yml?branch=main)](https://github.com/SAmir1374/access-routing)
[![TypeScript](https://img.shields.io/npm/types/access-routing.svg)](https://www.npmjs.com/package/access-routing)

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Installation](#installation)
- [Requirements and Compatibility](#requirements-and-compatibility)
- [Quick Start](#quick-start)
- [Core Concepts](#core-concepts)
- [Architecture Overview](#architecture-overview)
- [Route Configuration](#route-configuration)
- [React Router v7 Integration](#react-router-v7-integration)
- [Authentication](#authentication)
- [Authorization and Access Control](#authorization-and-access-control)
- [Public and Protected Routes](#public-and-protected-routes)
- [Role-Based Access Control (RBAC)](#role-based-access-control-rbac)
- [Group-Based Access Control](#group-based-access-control)
- [Nested Routes and Layouts](#nested-routes-and-layouts)
- [Redirect Handling](#redirect-handling)
- [Dynamic Route Parameters](#dynamic-route-parameters)
- [Navigation and Menu Configuration](#navigation-and-menu-configuration)
- [React Hooks API](#react-hooks-api)
- [Components API](#components-api)
- [TypeScript Support](#typescript-support)
- [IntelliSense and Editor Support](#intellisense-and-editor-support)
- [Error Handling](#error-handling)
- [Security Considerations](#security-considerations)
- [Complete Examples](#complete-examples)
- [API Reference](#api-reference)
- [Migration Guide](#migration-guide)
- [Troubleshooting / FAQ](#troubleshooting--faq)
- [Contributing](#contributing)
- [License](#license)
- [Author](#author)

---

## Overview

In React applications with authentication and multiple user roles, routing logic and menu visibility often drift out of sync: route guards are duplicated across JSX trees, sidebar links are filtered separately from `<Routes>`, and unauthenticated or unauthorized redirects become fragile when dynamic parameters (`/users/:id`) or nested layouts are introduced.

`access-routing` solves this by letting you define your routes, access rules (`isPublic`, `roles`, `groupRoles`, `permissions`), and navigation menu metadata (`pageTitle`, `icon`, `toolTipPage`) in a single typed array. From that single source of truth, `access-routing` evaluates access deterministically, filters accessible routes for your navigation UI, manages redirects and `403`/`404` states, and delegates path matching and rendering directly to **React Router v7**.

---

## Key Features

- **Single source of truth for routes and menus:** Keep route rendering and navigation items synchronized using `RouteItemType` and `useAccessRouting()`.
- **Three-layer modular architecture:** Pure access evaluation core (`core`), reactive React context (`react`), and React Router v7 integration (`router`).
- **Reactive authentication model:** Changes to `isAuthenticated`, `token`, `roles`, `groupRoles`, or `permissions` take effect immediately on login, logout, and role updates.
- **Consumer-owned router:** `AccessProvider` never creates an internal router—use `BrowserRouter`, `MemoryRouter`, `HashRouter`, or `createBrowserRouter` + `RouterProvider`.
- **React Router v7 matching:** Powered by `matchRoutes` and `matchPath` from `react-router` for static, dynamic (`/users/:id`), nested (`children`), wildcard (`*`), trailing-slash, and `caseSensitive` routes.
- **Clear `401` vs `403` vs `404` handling:** Unauthenticated visitors redirect to login; authenticated users lacking permissions see `ForbiddenPage` (`403`), not `NotFoundPage` (`404`).
- **Loop-safe, sanitized redirects:** Preserves return destinations (`location.state.from`) while blocking open redirects and infinite login loops.
- **First-class TypeScript & JSDoc:** Strict `.d.ts` declarations, generic helpers, and complete JSDoc comments for VS Code and WebStorm IntelliSense.
- **Zero runtime dependencies:** `react`, `react-dom`, and `react-router` are declared as external `peerDependencies`.

---

## Installation

Install `access-routing` alongside its required peer dependencies (`react`, `react-dom`, and `react-router` v7):

```bash
npm install access-routing react react-dom react-router
```

With Yarn or pnpm:

```bash
yarn add access-routing react react-dom react-router
pnpm add access-routing react react-dom react-router
```

---

## Requirements and Compatibility

| Dependency / Runtime | Supported Version | Notes |
|---|---|---|
| `react` | `^18.0.0 \|\| ^19.0.0` | Required peer dependency |
| `react-dom` | `^18.0.0 \|\| ^19.0.0` | Required peer dependency |
| `react-router` | `^7.0.0` | Required peer dependency (v7 exports web APIs directly) |
| Node.js | `>= 20.0.0` | Matches React Router v7 engine requirement |
| TypeScript | `5.x` (recommended) | Tested with `strict: true` and `bundler` / `node` module resolution |
| Module formats | ESM & CommonJS | Ships `access-routing.es.js`, `access-routing.cjs`, and `.d.ts` |

> **Why `react-router` instead of `react-router-dom`?**
> In React Router v7, `BrowserRouter`, `RouterProvider`, `Routes`, `Route`, `Link`, `Outlet`, `useNavigate`, and `useParams` are exported directly from `react-router`. `access-routing` does not depend on `react-router-dom` to avoid redundant packages.

---

## Quick Start

Create a typed route array, wrap your app in your own router (`BrowserRouter`) and `AccessProvider`, and render `RootRouter`.

**`src/App.tsx`**

```tsx
import { lazy, useState } from 'react';
import { BrowserRouter } from 'react-router';
import {
  AccessProvider,
  RootRouter,
  type AccessAuthState,
  type RouteItemType,
} from 'access-routing';

const HomePage = lazy(() => import('./pages/HomePage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));

const routes: readonly RouteItemType[] = [
  { path: '/', pageComponents: HomePage, pageTitle: 'Home', isPublic: true },
  { path: '/login', pageComponents: LoginPage, pageTitle: 'Sign In', isPublic: true },
  {
    path: '/dashboard',
    pageComponents: DashboardPage,
    pageTitle: 'Dashboard',
    isPublic: false,
    roles: ['user', 'admin'],
  },
];

export function App() {
  const [auth, setAuth] = useState<AccessAuthState>({
    isAuthenticated: false,
    token: null,
    roles: [],
    groupRoles: [],
    permissions: [],
  });

  return (
    <BrowserRouter>
      <AccessProvider
        routes={routes}
        auth={auth}
        loginUrl="/login"
        homeUrl="/dashboard"
        Loader={<div>Loading...</div>}
      >
        <RootRouter
          ForbiddenPage={() => <h1>403 - Access Denied</h1>}
          NotFoundPage={() => <h1>404 - Page Not Found</h1>}
          notFoundIsPublic={true}
        />
      </AccessProvider>
    </BrowserRouter>
  );
}
```

---

## Core Concepts

1. **Route Configuration (`RouteItemType`):** Each route is a plain object describing URL matching (`path`, `index`, `caseSensitive`, `children`), UI rendering (`pageComponents`, `pageTitle`, `icon`, `toolTipPage`), and access rules (`isPublic`, `roles`, `groupRoles`, `permissions`).
2. **Authentication State (`AccessAuthState`):** A normalized snapshot representing who the current user is (`isAuthenticated`, optional `token`, `roles`, `groupRoles`, `permissions`).
3. **Deterministic Access Evaluation (`evaluateRouteAccess`):** Pure logic that returns `{ allowed: boolean, reason: AccessEvaluationReason }` so your app can distinguish unauthenticated requests (`401` redirect) from insufficient permissions (`403`).
4. **Consumer-Owned Router:** Your application creates and owns `BrowserRouter`, `MemoryRouter`, `HashRouter`, or `RouterProvider`. `AccessProvider` and `RootRouter` plug cleanly inside it.

---

## Architecture Overview

`access-routing` separates concerns into three layers:

```text
+-------------------------------------------------------------------+
|                   React Router v7 Integration                     |
|  RootRouter, matchRoutes/matchPath, resolveNavigationDecision,    |
|  useAccessNavigate, useAccessParams, AccessRoutingProvider (depr) |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                        React Integration                          |
|  AccessProvider, AccessContext, useAccessRouting, useAccessAuth,  |
|  useAccessContext, PageTitleWrapper                               |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                        Core Access Engine                         |
|  evaluateRouteAccess, filterAccessibleRoutes, normalizeAuthState, |
|  validateRouteConfig, sanitizeRedirectPath (zero React imports)   |
+-------------------------------------------------------------------+
```

### Division of Responsibilities

- **`access-routing` handles:**
  - Normalizing `AccessAuthState` and route rule defaults.
  - Filtering accessible routes (including nested route trees) for menus and routing.
  - Matching URLs with React Router v7 `matchRoutes` and `matchPath`.
  - Resolving render, login redirect, post-login redirect, `403`, and `404` states synchronously without flicker.
  - Updating `document.title` via `PageTitleWrapper`.
- **Your application handles:**
  - Performing login/logout API calls and managing session storage or token refresh.
  - Passing current `auth` state (`isAuthenticated`, `roles`, `groupRoles`, `permissions`) into `AccessProvider`.
  - Rendering your layout/navigation chrome using `useAccessRouting()`.
  - Enforcing real security and authorization on your backend APIs.

---

## Route Configuration

Define routes as `readonly RouteItemType[]`. Using a dedicated file such as `src/routes.tsx` keeps route definitions easy to validate and share across tests and components.

**`src/routes.tsx`**

```tsx
import { lazy } from 'react';
import type { RouteItemType } from 'access-routing';

const HomePage = lazy(() => import('./pages/HomePage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const UserDetailPage = lazy(() => import('./pages/UserDetailPage'));

export const appRoutes: readonly RouteItemType[] = [
  {
    path: '/',
    pageComponents: HomePage,
    pageTitle: 'Home',
    isPublic: true,
  },
  {
    path: '/login',
    pageComponents: LoginPage,
    pageTitle: 'Sign In',
    isPublic: true,
  },
  {
    path: '/dashboard',
    pageComponents: DashboardPage,
    pageTitle: 'Dashboard',
    toolTipPage: 'Overview dashboard',
    isPublic: false,
    roles: ['user', 'admin'],
  },
  {
    path: '/users/:id',
    pageComponents: UserDetailPage,
    pageTitle: 'User Details',
    isPublic: false,
    roles: ['admin'],
    groupRoles: ['staff'],
  },
];
```

You can also validate route structures in unit tests or development checks using `validateRouteConfig`:

```ts
import { validateRouteConfig } from 'access-routing';
import { appRoutes } from './routes';

const validation = validateRouteConfig(appRoutes);
if (!validation.valid) {
  console.error('Invalid route configuration:', validation.issues);
}
```

---

## React Router v7 Integration

`access-routing` imports all routing APIs (`Routes`, `Route`, `Navigate`, `matchRoutes`, `matchPath`, `useLocation`, `useNavigate`, `useParams`, `BrowserRouter`, `useInRouterContext`) directly from `'react-router'`.

Because `RootRouter` uses React Router v7's `matchRoutes` internally for access decisions:
- **Route ranking is identical to `<Routes>`:** static paths (`/users/new`) win over dynamic paths (`/users/:id`), which win over splats (`*`).
- **Trailing slashes** (such as `/dashboard/`) match `/dashboard`.
- **`caseSensitive: true`** is honored during both authorization checks and rendering.
- **Data Router compatible:** Works inside `createBrowserRouter` / `createMemoryRouter` + `RouterProvider` as well as declarative `<BrowserRouter>`, `<HashRouter>`, and `<MemoryRouter>`.

### Using `createBrowserRouter` and `RouterProvider`

**`src/App.tsx`**

```tsx
import { createBrowserRouter, RouterProvider } from 'react-router';
import { AccessProvider, RootRouter, type AccessAuthState, type RouteItemType } from 'access-routing';

const LandingPage = () => <h1>Landing</h1>;
const SettingsPage = () => <h1>Settings</h1>;

const routes: readonly RouteItemType[] = [
  { path: '/', pageComponents: LandingPage, pageTitle: 'Home', isPublic: true },
  { path: '/settings', pageComponents: SettingsPage, pageTitle: 'Settings', roles: ['member'] },
];

const auth: AccessAuthState = {
  isAuthenticated: true,
  roles: ['member'],
  groupRoles: [],
  permissions: [],
};

const router = createBrowserRouter([
  {
    path: '*',
    element: (
      <AccessProvider routes={routes} auth={auth} loginUrl="/login" homeUrl="/">
        <RootRouter />
      </AccessProvider>
    ),
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
```

---

## Authentication

Pass your authentication state to `AccessProvider` via the `auth` prop (`AccessAuthInput`):

```ts
interface AccessAuthState {
  readonly isAuthenticated: boolean;
  readonly token?: string | null;
  readonly roles: readonly string[];
  readonly groupRoles: readonly string[];
  readonly permissions?: readonly string[];
}
```

### Why explicit `isAuthenticated` is preferred

When `isAuthenticated` is provided explicitly, it is the single source of truth—even if a stale `token` string remains in memory, setting `isAuthenticated: false` immediately revokes access to protected routes.

If `isAuthenticated` is omitted and `token` is supplied, `normalizeAuthState` falls back to `typeof token === 'string' ? token.trim().length > 0 : Boolean(token)`.

### Updating Authentication on Login and Logout

`AccessProvider` computes `auth` and `allowedRoutes` reactively with `useMemo`—it never caches initial state in `useState`. Updating your app's auth state immediately updates `RootRouter` and `useAccessRouting()`.

**`src/App.tsx`**

```tsx
import { useState } from 'react';
import { BrowserRouter } from 'react-router';
import { AccessProvider, RootRouter, type AccessAuthState } from 'access-routing';
import { appRoutes } from './routes';

export function App() {
  const [auth, setAuth] = useState<AccessAuthState>({
    isAuthenticated: false,
    token: null,
    roles: [],
    groupRoles: [],
    permissions: [],
  });

  function handleLoginSuccess(session: { token: string; roles: string[]; groups: string[] }) {
    setAuth({
      isAuthenticated: true,
      token: session.token,
      roles: session.roles,
      groupRoles: session.groups,
      permissions: ['reports:view'],
    });
  }

  function handleLogout() {
    setAuth({
      isAuthenticated: false,
      token: null,
      roles: [],
      groupRoles: [],
      permissions: [],
    });
  }

  return (
    <BrowserRouter>
      <AccessProvider routes={appRoutes} auth={auth} loginUrl="/login" homeUrl="/dashboard">
        <header>
          <button
            onClick={() =>
              handleLoginSuccess({ token: 'session-id', roles: ['admin'], groups: ['staff'] })
            }
          >
            Login
          </button>
          <button onClick={handleLogout}>Logout</button>
        </header>
        <RootRouter />
      </AccessProvider>
    </BrowserRouter>
  );
}
```

---

## Authorization and Access Control

`evaluateRouteAccess(rule, authState)` evaluates rules in the following deterministic order:

1. **`isPublic === true`** → `{ allowed: true, reason: 'public' }`.
2. **`authState.isAuthenticated === false`** → `{ allowed: false, reason: 'unauthenticated' }`.
3. **Non-empty `rule.groupRoles`** → requires at least one matching entry in `authState.groupRoles` (**OR** match). If none match → `{ allowed: false, reason: 'missing_group_role' }`.
4. **Non-empty `rule.roles`** → requires at least one matching entry in `authState.roles` (**OR** match). If none match → `{ allowed: false, reason: 'missing_role' }`.
5. **Non-empty `rule.permissions`** → requires every listed permission to exist in `authState.permissions` (**AND** match). If any is missing → `{ allowed: false, reason: 'missing_permission' }`.
6. **All checks pass** → `{ allowed: true, reason: 'authorized' }`.

For UI elements inside a page (such as action buttons), use `canAccess` from `useAccessRouting()`:

```tsx
import { useAccessRouting } from 'access-routing';

export function UserActions() {
  const { canAccess } = useAccessRouting();
  const deleteCheck = canAccess({ roles: ['admin'], permissions: ['users:delete'] });

  if (!deleteCheck.allowed) {
    return null;
  }

  return <button type="button">Delete User</button>;
}
```

---

## Public and Protected Routes

- **Public routes (`isPublic: true`):** Accessible to both guests and authenticated users. Supports static paths (`/`, `/about`), dynamic paths (`/posts/:id`), and nested public routes.
- **Protected routes (`isPublic: false` or omitted):**
  - Unauthenticated users are redirected to `loginUrl`.
  - Authenticated users with empty `roles`, `groupRoles`, and `permissions` can access the route.
  - Authenticated users must satisfy all non-empty `groupRoles`, `roles`, and `permissions` requirements.

```tsx
const routes: readonly RouteItemType[] = [
  // Accessible without login
  { path: '/posts/:slug', pageComponents: PostDetailPage, isPublic: true },

  // Requires authentication only (any role)
  { path: '/account', pageComponents: AccountPage, isPublic: false },

  // Requires authentication + 'editor' or 'admin' role
  { path: '/studio', pageComponents: StudioPage, roles: ['editor', 'admin'] },
];
```

---

## Role-Based Access Control (RBAC)

Use `roles` when access depends on one or more user roles. A route with `roles: ['admin', 'manager']` allows any authenticated user whose `auth.roles` contains `'admin'` **or** `'manager'`.

```tsx
const rbacRoutes: readonly RouteItemType[] = [
  {
    path: '/billing',
    pageComponents: BillingPage,
    pageTitle: 'Billing',
    roles: ['admin', 'finance'],
  },
];
```

If an authenticated user with `roles: ['viewer']` navigates to `/billing`, `RootRouter` evaluates `evaluateRouteAccess` → `missing_role` → and renders `ForbiddenPage` (`403`) rather than `NotFoundPage` (`404`).

---

## Group-Based Access Control

Use `groupRoles` when access is partitioned by organizational groups, teams, or departments (such as `'engineering'`, `'staff'`, or `'tenant-ops'`).

When both `groupRoles` and `roles` are specified on a route, **both** constraints must pass:
- At least one value in `route.groupRoles` must exist in `auth.groupRoles`.
- At least one value in `route.roles` must exist in `auth.roles`.

```tsx
const groupRoute: RouteItemType = {
  path: '/internal/deployments',
  pageComponents: DeploymentsPage,
  pageTitle: 'Deployments',
  groupRoles: ['platform', 'sre'],
  roles: ['engineer', 'lead'],
};
```

---

## Nested Routes and Layouts

Define nested routes using the `children` property on `RouteItemType` and render React Router's `<Outlet />` inside the parent layout component.

- Child paths are relative to the parent `path` (for example, `'audit'` under `'/admin'` matches `/admin/audit`).
- Set `index: true` on a child route to make it the parent's default index route.
- During route matching, **every** route in the matched branch from parent to leaf must pass `evaluateRouteAccess`.
- In `useAccessRouting().allowedRoutes`, denied parent routes and denied child routes are recursively excluded.

**`src/routes.tsx`**

```tsx
import { Outlet } from 'react-router';
import type { RouteItemType } from 'access-routing';

function AdminLayout() {
  return (
    <section>
      <h2>Admin Console</h2>
      <Outlet />
    </section>
  );
}

const AdminOverview = () => <p>Admin Overview</p>;
const AdminAudit = () => <p>Audit Logs</p>;

export const adminRoutes: readonly RouteItemType[] = [
  {
    path: '/admin',
    pageComponents: AdminLayout,
    isPublic: false,
    roles: ['admin'],
    groupRoles: ['staff'],
    children: [
      {
        path: '',
        index: true,
        pageComponents: AdminOverview,
        pageTitle: 'Admin Overview',
      },
      {
        path: 'audit',
        pageComponents: AdminAudit,
        pageTitle: 'Audit Logs',
        permissions: ['audit:read'],
      },
    ],
  },
];
```

---

## Redirect Handling

`RootRouter` determines redirects synchronously during render using `resolveNavigationDecision`:

1. **Unauthenticated user on protected route:**
   Redirects (`<Navigate replace />`) to `loginUrl` (default `'/login'`) with `location.state = { from: pathname + search }`.
2. **Unauthenticated user on `loginUrl`:**
   Never redirects back to `loginUrl`—preventing redirect loops even if the login route is accidentally marked `isPublic: false` or omitted.
3. **Authenticated user visiting `loginUrl`:**
   Redirects to:
   - `location.state.from` if present, sanitized by `sanitizeRedirectPath`, and not equal to `loginUrl`, OR
   - `homeUrl` (default `'/'`), OR
   - `'/'` (or renders in place) if `homeUrl` was misconfigured to equal `loginUrl`.
4. **Unmatched routes (`404`):**
   - If authenticated, renders `NotFoundPage`.
   - If unauthenticated and `notFoundIsPublic={true}`, renders `NotFoundPage`.
   - If unauthenticated and `notFoundIsPublic={false}` (default), redirects to `loginUrl`.

### Open Redirect Protection

All redirect paths pass through `sanitizeRedirectPath(target, fallback)`, which rejects external URLs (`https://evil.com`), protocol-relative URLs (`//evil.com`), and backslash bypasses (`/\evil.com`), falling back safely to `homeUrl` or `'/'`.

---

## Dynamic Route Parameters

Dynamic route segments such as `/users/:id` or `/orgs/:orgId/projects/:projectId` work seamlessly with both public and protected routes. Inside the target component, use `useAccessParams<T>()` to read typed route parameters:

**`src/pages/UserDetailPage.tsx`**

```tsx
import { useAccessNavigate, useAccessParams } from 'access-routing';

export function UserDetailPage() {
  const { id } = useAccessParams<{ id: string }>();
  const { go } = useAccessNavigate();

  return (
    <div>
      <h1>User ID: {id}</h1>
      <button type="button" onClick={() => go('/dashboard')}>
        Back to Dashboard
      </button>
      <button type="button" onClick={() => go(-1)}>
        Go Back
      </button>
    </div>
  );
}
```

---

## Navigation and Menu Configuration

Use `pageTitle`, `icon`, and `toolTipPage` on `RouteItemType` together with `useAccessRouting()` to render navigation menus that automatically reflect the current user's permissions.

**`src/components/Sidebar.tsx`**

```tsx
import { Link } from 'react-router';
import { useAccessRouting } from 'access-routing';

export function Sidebar() {
  const { allowedRoutes, isAuthenticated } = useAccessRouting();

  return (
    <aside>
      <p>{isAuthenticated ? 'Authenticated' : 'Guest'}</p>
      <nav>
        {allowedRoutes.map((route) => (
          <Link key={route.path} to={route.path} title={route.toolTipPage ?? undefined}>
            {route.icon}
            <span>{route.pageTitle ?? route.path}</span>
          </Link>
        ))}
      </nav>
    </aside>
  );
}
```

> **Tip:** Prefer React Router's `<Link>` or `useAccessNavigate().go()` instead of `<a href="...">` so navigation stays client-side without full page reloads.

---

## React Hooks API

| Hook | Purpose | Throws outside `AccessProvider`? |
|---|---|---|
| `useAccessRouting()` | Returns `{ allowedRoutes, auth, isAuthenticated, canAccess, allowRouter }` for menus and conditional UI. | Yes |
| `useAccessAuth()` | Returns the normalized `AccessAuthState`. | Yes |
| `useAccessContext()` | Returns the full `AccessContextValue` (`auth`, `allRoutes`, `allowedRoutes`, `loginUrl`, `homeUrl`, `Loader`, `canAccess`). | Yes |
| `useAccessNavigate()` | Returns `{ go }` wrapping React Router's `useNavigate` (accepts `To` + `NavigateOptions` or numeric history delta). | Yes (outside Router) |
| `useAccessParams<T>()` | Typed wrapper around React Router's `useParams`. | Yes (outside Router) |

---

## Components API

| Component | Purpose | Router Ownership |
|---|---|---|
| `AccessProvider` | Reactive context provider for `routes`, `auth`, `loginUrl`, `homeUrl`, and `Loader`. | None (render inside your own router) |
| `RootRouter` | Synchronous route guard + `<Suspense>` + `<Routes>` renderer with `403` & `404` support. | Consumes parent React Router context |
| `PageTitleWrapper` | Updates `document.title` when `pageTitle` is non-empty in browser environments. | None |
| `AccessRoutingProvider` | **Deprecated** v3 compatibility wrapper using `useInRouterContext()`. | Creates `BrowserRouter` only if no parent router exists |

---

## TypeScript Support

`access-routing` is written with TypeScript `strict: true` and exports clean `.d.ts` declarations with zero internal path aliases.

- **Exported interfaces & types:** `RouteItemType`, `RouteComponentType`, `AccessAuthState`, `AccessAuthInput`, `AccessRule`, `NormalizedAccessRule`, `AccessEvaluationResult`, `AccessEvaluationReason`, `NavigationDecisionStatus`, `AccessProviderProps`, `AccessContextValue`, `AccessRoutingHookResult`, `AccessLegacyConfig`, `RootRouterProps`, `AccessNavigateResult`, `NavigationDecision`, `ResolveNavigationInput`, `RouteValidationResult`, `RouteValidationIssue`, `PageTitleWrapperProps`.
- **Generic inference:** `filterAccessibleRoutes<T>` and `findMatchedRouteBranch<T>` preserve your custom route properties (such as `navOrder` or `section`), and `useAccessParams<T>` types your dynamic URL params.
- **Immutability:** Configuration arrays and auth fields use `readonly` types so literal configs (`as const`) work without type casts.

```ts
import { filterAccessibleRoutes, type AccessAuthState } from 'access-routing';

const menuRoutes = [
  { path: '/', isPublic: true, navOrder: 1 },
  { path: '/admin', isPublic: false, roles: ['admin'], navOrder: 2 },
] as const;

const auth: AccessAuthState = { isAuthenticated: true, roles: ['admin'], groupRoles: [] };
const visible = filterAccessibleRoutes(menuRoutes, auth);
// Type of `visible[0]?.navOrder` is inferred as `1 | 2 | undefined`
```

---

## IntelliSense and Editor Support

All public functions, hooks, components, interfaces, and fields carry JSDoc comments (`@param`, `@returns`, `@example`, `@throws`, `@deprecated`, `@remarks`) preserved in the emitted `.d.ts` files.

In **Visual Studio Code** and **WebStorm / IntelliJ IDEA** (via TypeScript Language Service):
- **Auto Completion:** Typing inside `RouteItemType` or `AccessAuthState` suggests `isPublic`, `roles`, `groupRoles`, `permissions`, `pageTitle`, `caseSensitive`, and `children`.
- **Hover Documentation:** Hovering over `AccessProvider`, `RootRouter`, `useAccessRouting`, or `evaluateRouteAccess` displays usage notes and `@example` blocks.
- **Signature Help:** Calling `evaluateRouteAccess(...)` or `resolveNavigationDecision(...)` shows parameter names, types, and descriptions.
- **Invalid Property Detection:** Unknown fields on `RouteItemType` or `AccessProvider` trigger compile-time TypeScript errors.
- **Deprecated API Warnings:** Using `AccessRoutingProvider`, `allowRouter`, `AccessLegacyConfig`, or `RootRouterProps.token` surfaces editor strikethroughs and `@deprecated` diagnostics (`TS6385`).

---

## Error Handling

- **Missing provider context:** Calling `useAccessContext()`, `useAccessAuth()`, or `useAccessRouting()` outside `AccessProvider` throws `Error('useAccessContext must be used within an AccessProvider')`.
- **Route configuration diagnostics:** `validateRouteConfig(routes)` inspects arrays without throwing and reports `INVALID_ROUTE_ITEM`, `MISSING_PATH`, `DUPLICATE_PATH`, and `INVALID_RULE_FIELD`.
- **Invalid redirect targets:** `sanitizeRedirectPath` safely falls back to `homeUrl` or `'/'` instead of throwing or allowing external redirects.
- **Lazy component loading errors:** `RootRouter` handles loading states with `<Suspense>`. Wrap `<RootRouter />` in a React `ErrorBoundary` in your app to recover from failed network chunk loads.

---

## Security Considerations

> **Important Security Warning:** `access-routing` runs entirely on the client side. Frontend route protection and menu filtering are **UX conveniences**, not security boundaries.

- **Hiding menu items is not route protection:** Even if a link is omitted from `useAccessRouting().allowedRoutes`, a user can still navigate directly to the URL—`RootRouter` blocks rendering in the UI, and your backend must still block unauthorized API requests.
- **No cryptographic verification:** `access-routing` does **not** verify JWT signatures, decode token claims, or check token expiration. Passing a non-empty `token` without `isAuthenticated: false` only checks token presence.
- **Backend authorization is mandatory:** Always authenticate requests and enforce RBAC/group/permission rules on every server endpoint and data loader.

---

## Complete Examples

Type-checked standalone examples live in [`examples/`](./examples):
- [`examples/basic-app.tsx`](./examples/basic-app.tsx) — Full setup with lazy loading, login state transition, `SidebarMenu`, dynamic `/users/:id`, nested `/admin/audit`, `403` `ForbiddenPage`, and `404` `NotFoundPage`.
- [`examples/data-router.tsx`](./examples/data-router.tsx) — Setup using React Router v7 `createBrowserRouter` and `RouterProvider`.

---

## API Reference

### Core Engine Functions

#### `evaluateRouteAccess(rule, authState)`
- **Purpose:** Deterministically evaluates whether `authState` satisfies `rule`.
- **Parameters:** `rule: AccessRule`, `authState: AccessAuthState`.
- **Returns:** `AccessEvaluationResult` (`{ allowed: boolean; reason: AccessEvaluationReason }`).
- **Default behavior:** Treats omitted `isPublic` as `false`; empty `roles`/`groupRoles`/`permissions` allow any authenticated user.
- **Example:** `const res = evaluateRouteAccess({ roles: ['admin'] }, auth);`
- **Limitations:** Synchronous and client-side only; does not validate JWTs.

#### `filterAccessibleRoutes(routes, authState)`
- **Purpose:** Filters an array of rules/routes to those permitted for `authState`.
- **Parameters:** `routes: readonly T[]` (`T extends AccessRule`), `authState: AccessAuthState`.
- **Returns:** `T[]` (returns `[]` if `routes` is not an array; skips null/non-object entries).
- **Example:** `const visible = filterAccessibleRoutes(routes, auth);`
- **Limitations:** Shallow filter; for nested `RouteItemType.children` trees, use `AccessProvider` / `useAccessRouting()`.

#### `normalizeAuthState(input?)`
- **Purpose:** Normalizes explicit `AccessAuthInput` or legacy v3 fields (`userRoles`, `groupRole`, `token`) into `AccessAuthState`.
- **Parameters:** `input?: AccessAuthInput | null`.
- **Returns:** `AccessAuthState`.
- **Default behavior:** Returns unauthenticated defaults when `input` is missing/non-object; uses `Boolean(token?.trim())` if `isAuthenticated` is omitted.
- **Example:** `const auth = normalizeAuthState({ isAuthenticated: true, roles: ['user'] });`
- **Limitations:** Never verifies token validity or expiration.

#### `createUnauthenticatedState()`
- **Purpose:** Creates a clean guest `AccessAuthState`.
- **Parameters:** None.
- **Returns:** `AccessAuthState` (`isAuthenticated: false, token: null, roles: [], groupRoles: [], permissions: []`).
- **Example:** `const [auth, setAuth] = useState(createUnauthenticatedState);`

#### `normalizeRouteRule(route)`
- **Purpose:** Fills default `isPublic: false`, `roles: []`, `groupRoles: []`, and `permissions: []` on a rule/route.
- **Parameters:** `route: T` (`T extends AccessRule`).
- **Returns:** `T & NormalizedAccessRule`.
- **Example:** `const rule = normalizeRouteRule({ path: '/home' });`

#### `validateRouteConfig(routes)`
- **Purpose:** Validates route configuration structure without throwing.
- **Parameters:** `routes: unknown`.
- **Returns:** `RouteValidationResult` (`{ valid: boolean; issues: readonly RouteValidationIssue[] }`).
- **Example:** `const { valid, issues } = validateRouteConfig(routes);`
- **Limitations:** Checks top-level array entries (`INVALID_ROUTE_ITEM`, `MISSING_PATH`, `DUPLICATE_PATH`, `INVALID_RULE_FIELD`).

#### `sanitizeRedirectPath(target, fallback?)`
- **Purpose:** Validates redirect targets as safe single-leading-slash in-app paths.
- **Parameters:** `target: string | null | undefined`, `fallback = '/'`.
- **Returns:** `string`.
- **Default behavior:** Rejects external URLs, `//...`, `/\...`, and empty strings, falling back to `fallback` (or `'/'` if `fallback` is unsafe).
- **Example:** `sanitizeRedirectPath('https://evil.test', '/dashboard'); // '/dashboard'`

---

### React Components & Hooks

#### `AccessProvider`
- **Purpose:** Provides reactive `AccessContextValue` to descendants without owning a React Router instance.
- **Parameters (`AccessProviderProps`):** `children: ReactNode`, `routes?: readonly RouteItemType[]`, `auth?: AccessAuthInput`, `loginUrl?: string` (default `'/login'`), `homeUrl?: string` (default `'/'`), `Loader?: ReactElement`, `config?: AccessLegacyConfig` (`@deprecated`).
- **Returns:** `JSX.Element`.
- **Example:** `<AccessProvider routes={routes} auth={auth}><RootRouter /></AccessProvider>`
- **Limitations:** Must be rendered inside a React Router provider if `RootRouter` or router hooks are used inside it.

#### `RootRouter`
- **Purpose:** Evaluates route access synchronously and renders `<Routes>`, `<Navigate>` redirects, `ForbiddenPage`, or `NotFoundPage`.
- **Parameters (`RootRouterProps`):** `Loader?: ReactElement`, `loginUrl?: string`, `homeUrl?: string`, `NotFoundPage?: ComponentType`, `ForbiddenPage?: ComponentType`, `notFoundIsPublic?: boolean` (default `false`), `token?: string` (`@deprecated`).
- **Returns:** `JSX.Element`.
- **Default behavior:** Falls back to context `loginUrl`, `homeUrl`, `Loader`, and minimal built-in `403`/`404` elements when custom pages are omitted.
- **Limitations:** Throws if rendered outside `AccessProvider` or a React Router context.

#### `PageTitleWrapper`
- **Purpose:** Updates `document.title` when `pageTitle` is a non-empty string in browser environments.
- **Parameters (`PageTitleWrapperProps`):** `children: ReactNode`, `pageTitle?: string`.
- **Returns:** `JSX.Element`.
- **Limitations:** Does not restore the previous document title on unmount.

#### `AccessRoutingProvider` *(Deprecated)*
- **Purpose:** Backward-compatible v3 provider. Wraps in `<BrowserRouter>` only when `useInRouterContext()` is `false`.
- **Parameters:** `AccessProviderProps`.
- **Migration:** Replace with `<BrowserRouter><AccessProvider ... /></BrowserRouter>`.

#### `useAccessRouting()`
- **Purpose:** Provides filtered routes and access evaluation helpers for navigation menus and UI.
- **Parameters:** None.
- **Returns:** `AccessRoutingHookResult` (`{ allowedRoutes, allowRouter, auth, isAuthenticated, canAccess }`).
- **Limitations:** Throws outside `AccessProvider`; `allowRouter` is `@deprecated`.

#### `useAccessAuth()`
- **Purpose:** Reads current normalized `AccessAuthState`.
- **Parameters:** None.
- **Returns:** `AccessAuthState`.
- **Limitations:** Throws outside `AccessProvider`.

#### `useAccessContext()`
- **Purpose:** Reads full `AccessContextValue`.
- **Parameters:** None.
- **Returns:** `AccessContextValue`.
- **Limitations:** Throws outside `AccessProvider`.

#### `useAccessNavigate()`
- **Purpose:** Convenience wrapper around React Router's `useNavigate`.
- **Parameters:** None.
- **Returns:** `AccessNavigateResult` (`{ go: (to: To | number, options?: NavigateOptions) => void }`).
- **Limitations:** Throws outside a React Router context.

#### `useAccessParams<T>()`
- **Purpose:** Typed wrapper around React Router's `useParams`.
- **Parameters:** None (type parameter `T extends Record<string, string | undefined>`).
- **Returns:** `T`.
- **Limitations:** Performs a TypeScript cast; runtime param presence still depends on the active route pattern.

---

### React Router v7 Helpers

#### `findMatchedRouteBranch(routes, pathname)`
- **Purpose:** Matches `pathname` against `routes` (including nested `children`) using React Router v7 `matchRoutes`.
- **Parameters:** `routes: readonly T[]` (`T extends RouteItemType`), `pathname: string`.
- **Returns:** `readonly T[] | null` (ordered from root to matched leaf).
- **Limitations:** Returns `null` when `routes` is empty or no pattern matches.

#### `isPathMatching(pattern, pathname, caseSensitive?)`
- **Purpose:** Checks if a single path pattern matches `pathname` using React Router v7 `matchPath` (`end: true`).
- **Parameters:** `pattern: string`, `pathname: string`, `caseSensitive = false`.
- **Returns:** `boolean`.

#### `resolveNavigationDecision(input)`
- **Purpose:** Computes the deterministic navigation status (`render`, `redirectToLogin`, `redirectAfterLogin`, `forbidden`, or `notFound`) for a URL and auth state.
- **Parameters:** `input: ResolveNavigationInput`.
- **Returns:** `NavigationDecision` (`{ status, redirectTo?, redirectState?, matchedBranch? }`).
- **Default behavior:** `loginUrl = '/login'`, `homeUrl = '/'`, `notFoundIsPublic = false`, `search = ''`.

---

### Exported Types and Interfaces

- **Core:** `AccessAuthState`, `AccessAuthInput`, `AccessRule`, `NormalizedAccessRule`, `AccessEvaluationReason`, `AccessEvaluationResult`, `NavigationDecisionStatus`, `RouteValidationIssue`, `RouteValidationResult`.
- **React:** `RouteItemType`, `RouteComponentType`, `AccessProviderProps`, `AccessContextValue`, `AccessRoutingHookResult`, `PageTitleWrapperProps`, `AccessLegacyConfig` (`@deprecated`).
- **Router:** `RootRouterProps`, `AccessNavigateResult`, `ResolveNavigationInput`, `NavigationDecision`.

---

## Migration Guide

### Migrating from `v3.0.0`

In `v3.0.0`, `AccessRoutingProvider` owned an internal `BrowserRouter`, stored initial data once in `useState`, and required passing `token` to both the provider and `RootRouter`.

1. **Ensure React `>= 18` and `react-router` `^7.0.0` are installed** (`react-router-dom` is no longer needed by `access-routing`).
2. **Wrap your app in your own router** and switch from `AccessRoutingProvider` to `AccessProvider`:

```tsx
// Before (v3.0.0)
<AccessRoutingProvider
  config={{ allRoutes: routes, userRoles, groupRole, token, loginUrl: '/login' }}
>
  <RootRouter token={token} Loader={<Spinner />} NotFoundPage={NotFound} />
</AccessRoutingProvider>

// After
<BrowserRouter>
  <AccessProvider
    routes={routes}
    auth={{ isAuthenticated: Boolean(token), token, roles: userRoles, groupRoles: groupRole }}
    loginUrl="/login"
    homeUrl="/dashboard"
    Loader={<Spinner />}
  >
    <RootRouter NotFoundPage={NotFound} ForbiddenPage={Forbidden} />
  </AccessProvider>
</BrowserRouter>
```

3. **Replace `allowRouter` with `allowedRoutes`** when destructuring `useAccessRouting()`.

> **Compatibility:** Deprecated `AccessRoutingProvider`, `AccessProviderProps.config`, `RootRouterProps.token`, and `useAccessRouting().allowRouter` remain available and reactive in the current codebase to ease incremental migration.

---

## Troubleshooting / FAQ

- **Why do I get `useAccessContext must be used within an AccessProvider`?**
  Ensure `RootRouter`, `useAccessRouting()`, `useAccessAuth()`, and `useAccessContext()` are rendered inside `<AccessProvider>`.
- **Why am I getting `useLocation() may be used only in the context of a <Router> component`?**
  `AccessProvider` intentionally does not create a router. Render it inside `<BrowserRouter>`, `<MemoryRouter>`, `<HashRouter>`, or `<RouterProvider>`.
- **Why does an authenticated user see `403 - Forbidden` instead of `404`?**
  The URL matched a configured route in `routes`, so the route exists—the user simply lacks the required `roles`, `groupRoles`, or `permissions`. Pass a custom `ForbiddenPage` prop to `RootRouter` to customize this screen.
- **How do I redirect users back to the page they tried to visit before login?**
  `RootRouter` automatically passes `state={{ from: pathname + search }}` when redirecting to `loginUrl`. Once `auth.isAuthenticated` becomes `true` while still on `loginUrl`, `RootRouter` redirects back to `location.state.from` (or `homeUrl` if absent).

---

## Contributing

Contributions are welcome. Before opening a pull request:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run verify:examples
npm run verify:package
```

Please keep core access logic framework-agnostic inside `src/core/`, add unit or React Testing Library coverage under `tests/`, and update JSDoc and `README.md` for any public API change.

---

## License

MIT — see [LICENSE](./LICENSE).

---

## Author

**Amirmuhammad**

Created and maintained by **Amirmuhammad**.
