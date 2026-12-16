# `access-routing`

Declarative route configuration, role/group/permission access control, and protected navigation for **React** and **React Router v7**.

---

## 1. Introduction and Project Purpose

`access-routing` provides a single, strictly typed configuration model for defining application routes alongside their access rules (`isPublic`, `roles`, `groupRoles`, `permissions`) and UI menu metadata (`pageTitle`, `icon`, `toolTipPage`). Instead of scattering route guard wrappers across JSX and duplicating filtering logic in navigation menus, `access-routing` evaluates access deterministically and keeps both rendered routes and navigation menus synchronized in real time.

The library is structured into three independent layers:

1. **Core Access Engine** (`evaluateRouteAccess`, `filterAccessibleRoutes`, `normalizeAuthState`, `validateRouteConfig`, `sanitizeRedirectPath`) — pure TypeScript functions with zero React or React Router dependencies.
2. **React Integration** (`AccessProvider`, `useAccessRouting`, `useAccessAuth`, `useAccessContext`, `PageTitleWrapper`) — reactive Context layer that immediately updates when authentication or roles change.
3. **React Router v7 Integration** (`RootRouter`, `useAccessNavigate`, `useAccessParams`, `resolveNavigationDecision`, `findMatchedRouteBranch`, `isPathMatching`, `AccessRoutingProvider`) — route matching powered by React Router v7 (`matchRoutes` / `matchPath`), redirect loop prevention, and separate `403` vs `404` rendering.

---

## 2. Feature Overview

- **Centralized declarative routes** with TypeScript autocomplete and validation (`validateRouteConfig`).
- **Reactive authentication model** (`AccessAuthState`) that responds immediately to login, logout, role, group, and permission updates.
- **Consumer-owned router architecture** compatible with `BrowserRouter`, `MemoryRouter`, `HashRouter`, and `createBrowserRouter` + `RouterProvider`.
- **React Router v7 matching** supporting static routes, dynamic parameters (`/users/:id`), nested child routes (`<Outlet />`), wildcard splats (`*`), trailing slashes, and `caseSensitive` routes.
- **Safe redirect handling** preserving the original destination (`location.state.from`), sanitizing internal paths, and preventing login redirect loops.
- **Explicit `403 Forbidden` vs `404 Not Found`** separation for authenticated users.
- **Automatic `document.title` management** and `Suspense` lazy-loading fallback support.
- **Zero runtime dependencies** (React, React DOM, and React Router v7 are peer dependencies and remain external in bundles).

---

## 3. Installation Instructions

```bash
npm install access-routing react react-dom react-router
```

Or with Yarn / pnpm:

```bash
yarn add access-routing react react-dom react-router
pnpm add access-routing react react-dom react-router
```

---

## 4. Supported React and React Router Versions

- **React:** `18.x` and `19.x`
- **React DOM:** `18.x` and `19.x`
- **React Router:** `7.x` (`react-router`)
- **Node.js:** `>= 20.0.0` (matching React Router v7 requirements)
- **TypeScript:** `5.x` recommended (strict mode compatible)

---

## 5. Peer Dependency Requirements

`access-routing` declares the following `peerDependencies` and does **not** bundle them:

| Package | Version Range | Purpose |
|---|---|---|
| `react` | `^18.0.0 \|\| ^19.0.0` | Hooks, Context, Suspense, and JSX runtime |
| `react-dom` | `^18.0.0 \|\| ^19.0.0` | DOM React renderer required by host app |
| `react-router` | `^7.0.0` | `Routes`, `Route`, `Navigate`, `matchRoutes`, `matchPath`, hooks |

> **Note:** In React Router v7, all web routing primitives (`BrowserRouter`, `RouterProvider`, `Link`, `Outlet`, `useNavigate`, `useParams`, etc.) are exported directly from `react-router`. You do not need `react-router-dom` to use `access-routing`.

---

## 6. Quick Start

Render `AccessProvider` inside your own router and place `RootRouter` where routes should render:

```tsx
import { BrowserRouter } from 'react-router';
import { AccessProvider, RootRouter, type RouteItemType } from 'access-routing';

const HomePage = () => <h1>Home</h1>;
const LoginPage = () => <h1>Login</h1>;
const DashboardPage = () => <h1>Dashboard</h1>;

const routes: readonly RouteItemType[] = [
  { path: '/', pageComponents: HomePage, pageTitle: 'Home', isPublic: true },
  { path: '/login', pageComponents: LoginPage, pageTitle: 'Login', isPublic: true },
  { path: '/dashboard', pageComponents: DashboardPage, pageTitle: 'Dashboard', roles: ['user'] },
];

export function App() {
  return (
    <BrowserRouter>
      <AccessProvider
        routes={routes}
        auth={{ isAuthenticated: true, roles: ['user'], groupRoles: [] }}
        loginUrl="/login"
        homeUrl="/dashboard"
      >
        <RootRouter />
      </AccessProvider>
    </BrowserRouter>
  );
}
```

---

## 7. Complete Working Setup Example

A runnable, type-checked example is maintained in [examples/basic-app.tsx](./examples/basic-app.tsx):

```tsx
import { lazy, useState } from 'react';
import { BrowserRouter, Link, Outlet } from 'react-router';
import {
  AccessProvider,
  RootRouter,
  useAccessAuth,
  useAccessNavigate,
  useAccessParams,
  useAccessRouting,
  type AccessAuthState,
  type RouteItemType,
} from 'access-routing';

const HomePage = lazy(() => Promise.resolve({ default: () => <h1>Home</h1> }));
const LoginPage = lazy(() => Promise.resolve({ default: () => <h1>Login</h1> }));

function DashboardPage() {
  const { go } = useAccessNavigate();
  return (
    <div>
      <h1>Dashboard</h1>
      <button onClick={() => go('/users/42')}>View User 42</button>
    </div>
  );
}

function UserProfilePage() {
  const { id } = useAccessParams<{ id: string }>();
  return <h1>User: {id}</h1>;
}

function AdminLayout() {
  return (
    <div>
      <h2>Admin Area</h2>
      <Outlet />
    </div>
  );
}

function AdminAuditPage() {
  return <h3>Audit Log</h3>;
}

const ForbiddenPage = () => <h1>403 - Forbidden</h1>;
const NotFoundPage = () => <h1>404 - Page Not Found</h1>;

const appRoutes: readonly RouteItemType[] = [
  { path: '/', pageComponents: HomePage, pageTitle: 'Home', isPublic: true },
  { path: '/login', pageComponents: LoginPage, pageTitle: 'Sign In', isPublic: true },
  {
    path: '/dashboard',
    pageComponents: DashboardPage,
    pageTitle: 'Dashboard',
    isPublic: false,
    roles: ['user', 'admin'],
  },
  {
    path: '/users/:id',
    pageComponents: UserProfilePage,
    pageTitle: 'User Profile',
    isPublic: false,
    roles: ['user', 'admin'],
  },
  {
    path: '/admin',
    pageComponents: AdminLayout,
    isPublic: false,
    roles: ['admin'],
    groupRoles: ['staff'],
    children: [
      {
        path: 'audit',
        pageComponents: AdminAuditPage,
        pageTitle: 'Audit Log',
        permissions: ['audit:read'],
      },
    ],
  },
];

function SidebarMenu() {
  const { allowedRoutes, canAccess } = useAccessRouting();
  const { isAuthenticated } = useAccessAuth();

  return (
    <aside>
      <span>{isAuthenticated ? 'Signed in' : 'Guest'}</span>
      <nav>
        {allowedRoutes.map((route) => (
          <Link key={route.path} to={route.path} title={route.toolTipPage ?? undefined}>
            {route.icon}
            {route.pageTitle ?? route.path}
          </Link>
        ))}
      </nav>
      {canAccess({ roles: ['admin'] }).allowed && <button>Admin Action</button>}
    </aside>
  );
}

export function BasicExampleApp() {
  const [auth, setAuth] = useState<AccessAuthState>({
    isAuthenticated: false,
    token: null,
    roles: [],
    groupRoles: [],
    permissions: [],
  });

  const handleLogin = () => {
    setAuth({
      isAuthenticated: true,
      token: 'session-token-from-backend',
      roles: ['user'],
      groupRoles: ['staff'],
      permissions: [],
    });
  };

  return (
    <BrowserRouter>
      <AccessProvider
        routes={appRoutes}
        auth={auth}
        loginUrl="/login"
        homeUrl="/dashboard"
        Loader={<div>Loading page...</div>}
      >
        <button onClick={handleLogin}>Simulate Login</button>
        <SidebarMenu />
        <RootRouter
          ForbiddenPage={ForbiddenPage}
          NotFoundPage={NotFoundPage}
          notFoundIsPublic={true}
        />
      </AccessProvider>
    </BrowserRouter>
  );
}
```

---

## 8. Route Configuration Reference

Each entry in `routes` conforms to `RouteItemType`:

| Property | Type | Required | Default | Description |
|---|---|---|---|---|
| `path` | `string` | Yes | — | React Router path pattern (`/`, `/users/:id`, `*`, or child relative path). |
| `pageComponents` | `ComponentType \| LazyExoticComponent<ComponentType>` | Yes | — | Page component or parent layout containing `<Outlet />`. |
| `isPublic` | `boolean` | No | `false` | When `true`, route is accessible without authentication or role checks. |
| `roles` | `readonly string[]` | No | `[]` | Required roles (OR match against `auth.roles` when non-empty). |
| `groupRoles` | `readonly string[]` | No | `[]` | Required group roles (OR match against `auth.groupRoles` when non-empty). |
| `permissions` | `readonly string[]` | No | `[]` | Required permissions (AND match against `auth.permissions` when non-empty). |
| `pageTitle` | `string` | No | `undefined` | Sets `document.title` when the route renders in the browser. |
| `toolTipPage` | `string \| null` | No | `undefined` | Optional UI metadata for navigation menu tooltips. |
| `icon` | `ReactNode \| null` | No | `undefined` | Optional UI metadata for navigation menu icons. |
| `caseSensitive` | `boolean` | No | `false` | Passed to React Router route matching. |
| `index` | `boolean` | No | `false` | Marks a nested child route as an index route. |
| `children` | `readonly RouteItemType[]` | No | `undefined` | Nested child routes rendered under the parent's `<Outlet />`. |

---

## 9. Authentication Model

`AccessProvider` accepts an `AccessAuthInput` object via `auth`:

```ts
export interface AccessAuthState {
  readonly isAuthenticated: boolean;
  readonly token?: string | null;
  readonly roles: readonly string[];
  readonly groupRoles: readonly string[];
  readonly permissions?: readonly string[];
}
```

- **Explicit `isAuthenticated` (recommended):** Controls session state directly. Even if a stale `token` string remains in memory, setting `isAuthenticated: false` immediately revokes protected routes.
- **Token presence fallback:** If `isAuthenticated` is omitted, authentication falls back to `typeof token === 'string' ? token.trim().length > 0 : Boolean(token)`.
- **Reactive updates:** `AccessProvider` derives `authState` and `allowedRoutes` with `useMemo`, so changes to `auth` or `routes` take effect immediately on the same render cycle without stale state.

---

## 10. Authorization Model

Access evaluation is handled by `evaluateRouteAccess(rule, authState)` in the core layer:

1. If `rule.isPublic === true` -> `{ allowed: true, reason: 'public' }`.
2. If `authState.isAuthenticated === false` -> `{ allowed: false, reason: 'unauthenticated' }`.
3. If `rule.groupRoles` is non-empty -> requires **at least one** matching group in `authState.groupRoles`; otherwise `{ allowed: false, reason: 'missing_group_role' }`.
4. If `rule.roles` is non-empty -> requires **at least one** matching role in `authState.roles`; otherwise `{ allowed: false, reason: 'missing_role' }`.
5. If `rule.permissions` is non-empty -> requires **all** listed permissions in `authState.permissions`; otherwise `{ allowed: false, reason: 'missing_permission' }`.
6. Otherwise -> `{ allowed: true, reason: 'authorized' }`.

For nested routes (`children`), every route along the matched branch from parent to leaf must pass `evaluateRouteAccess`.

---

## 11. Public and Protected Routes

- **Public routes (`isPublic: true`):** Always render whether the user is signed in or signed out, and always appear in `useAccessRouting().allowedRoutes`. Dynamic public routes such as `/posts/:id` are supported.
- **Protected routes (`isPublic: false` or omitted):**
  - When unauthenticated: user is redirected to `loginUrl`.
  - When authenticated with empty `roles`, `groupRoles`, and `permissions`: any signed-in user can access the route.
  - When authenticated with non-empty rules: the user must satisfy all configured rule categories.

---

## 12. Redirect Behavior

`RootRouter` delegates path resolution to `resolveNavigationDecision`:

| Scenario | Behavior |
|---|---|
| Unauthenticated user visits protected route | Redirects (`replace`) to `loginUrl` with `location.state = { from: pathname + search }`. |
| Unauthenticated user visits `loginUrl` | Renders the login route without looping, even if `loginUrl` was accidentally marked `isPublic: false`. |
| Authenticated user visits `loginUrl` | Redirects (`replace`) to sanitized `location.state.from` (if safe and not `loginUrl`) or falls back to `homeUrl` (default `'/'`). |
| Misconfigured `homeUrl === loginUrl` | Safely falls back to `'/'` (or renders if `loginUrl === '/'`) to prevent infinite redirect loops. |
| Authenticated user lacks role/group/permission | Renders `ForbiddenPage` (`403 - Forbidden`), **never** `NotFoundPage`. |
| Unmatched URL while authenticated | Renders `NotFoundPage` (`404 - Page Not Found`). |
| Unmatched URL while unauthenticated | Redirects to `loginUrl` when `notFoundIsPublic={false}` (default), or renders `NotFoundPage` when `notFoundIsPublic={true}`. |

All redirect paths pass through `sanitizeRedirectPath`, which rejects protocol-relative (`//evil.com`), backslash (`/\evil.com`), and external URLs (`https://...`), falling back safely to `homeUrl` or `'/'`.

---

## 13. React Router v7 Integration

`access-routing` uses React Router v7's native `matchRoutes` and `matchPath` from `'react-router'`. Because matching uses React Router's own ranking engine:

- Static segments (`/users/new`) take precedence over dynamic params (`/users/:id`) and splats (`*`).
- Trailing slashes (`/dashboard/`) match `/dashboard`.
- Nested `children` routes are matched accurately from parent to leaf.
- `caseSensitive: true` on a `RouteItemType` is respected during both access evaluation and `<Routes>` rendering.

---

## 14. Consumer-Owned Router Setup

`AccessProvider` never creates an internal `<BrowserRouter>`, giving your application full ownership of routing:

### `createBrowserRouter` + `RouterProvider`

See [examples/data-router.tsx](./examples/data-router.tsx):

```tsx
import { createBrowserRouter, RouterProvider } from 'react-router';
import { AccessProvider, RootRouter, type AccessAuthState, type RouteItemType } from 'access-routing';

const PublicLanding = () => <h1>Public Landing</h1>;
const SettingsPage = () => <h1>Settings</h1>;

const routes: readonly RouteItemType[] = [
  { path: '/', pageComponents: PublicLanding, pageTitle: 'Home', isPublic: true },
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

export function DataRouterExampleApp() {
  return <RouterProvider router={router} />;
}
```

### Testing with `MemoryRouter`

```tsx
import { MemoryRouter } from 'react-router';
import { AccessProvider, RootRouter } from 'access-routing';

<MemoryRouter initialEntries={['/dashboard']}>
  <AccessProvider routes={routes} auth={auth}>
    <RootRouter />
  </AccessProvider>
</MemoryRouter>
```

---

## 15. TypeScript Usage

All public types are exported from `'access-routing'`:

- `RouteItemType`, `RouteComponentType`
- `AccessAuthState`, `AccessAuthInput`, `AccessRule`, `NormalizedAccessRule`
- `AccessEvaluationResult`, `AccessEvaluationReason`, `NavigationDecisionStatus`
- `AccessProviderProps`, `AccessContextValue`, `AccessRoutingHookResult`, `AccessLegacyConfig`
- `RootRouterProps`, `NavigationDecision`, `ResolveNavigationInput`, `AccessNavigateResult`
- `RouteValidationResult`, `RouteValidationIssue`

Generic helpers preserve your specific types:

```ts
import { filterAccessibleRoutes, useAccessParams, type AccessAuthState } from 'access-routing';

const customRoutes = [
  { path: '/', isPublic: true, navOrder: 1 },
  { path: '/admin', isPublic: false, roles: ['admin'], navOrder: 2 },
] as const;

const auth: AccessAuthState = { isAuthenticated: true, roles: ['admin'], groupRoles: [] };
const visible = filterAccessibleRoutes(customRoutes, auth); // retains `navOrder`

// Inside a routed component for `/users/:userId`
const { userId } = useAccessParams<{ userId: string }>();
```

---

## 16. Hooks Reference

| Hook | Return Value | Description |
|---|---|---|
| `useAccessRouting()` | `{ allowedRoutes, auth, isAuthenticated, canAccess, allowRouter }` | Returns accessible routes (for menus) and access helpers. `allowRouter` is a deprecated alias for `allowedRoutes`. Throws if outside `AccessProvider`. |
| `useAccessAuth()` | `AccessAuthState` | Returns normalized authentication and role/group/permission state. Throws if outside `AccessProvider`. |
| `useAccessContext()` | `AccessContextValue` | Returns raw context value including `allRoutes`, `loginUrl`, `homeUrl`, `Loader`, and `canAccess`. Throws if outside `AccessProvider`. |
| `useAccessNavigate()` | `{ go: (to, options?) => void }` | Wraps React Router `useNavigate`, accepting a path `To` + `NavigateOptions` or history delta `number`. |
| `useAccessParams<T>()` | `T` | Typed wrapper over React Router `useParams`. |

---

## 17. Components Reference

| Component | Props | Description |
|---|---|---|
| `AccessProvider` | `routes`, `auth`, `loginUrl`, `homeUrl`, `Loader`, `config` (deprecated) | Reactive Context provider without router ownership. |
| `RootRouter` | `Loader`, `loginUrl`, `homeUrl`, `NotFoundPage`, `ForbiddenPage`, `notFoundIsPublic`, `token` (deprecated) | Synchronous guard + `<Suspense>` + `<Routes>` renderer. |
| `PageTitleWrapper` | `pageTitle`, `children` | Updates `document.title` when mounted in browser environments. |
| `AccessRoutingProvider` | Same as `AccessProviderProps` | **Deprecated.** Wraps in `BrowserRouter` only when no parent router exists (`useInRouterContext()`). |

---

## 18. Error Handling

- **Context hook misuse:** Calling `useAccessContext()`, `useAccessAuth()`, or `useAccessRouting()` outside `AccessProvider` throws `'useAccessContext must be used within an AccessProvider'`.
- **Route configuration validation:** Use `validateRouteConfig(routes)` during development or tests to detect non-array configs, missing `path` fields, duplicate paths, or non-array rule fields without throwing.
- **Lazy component load failures:** `RootRouter` wraps routes in `<Suspense>` for loading states; wrap `<RootRouter />` in a React `ErrorBoundary` in your application if you want custom recovery UI for failed network chunk imports.

---

## 19. Security Limitations

- **Client-side only:** `access-routing` runs in the browser and controls UI navigation only. Any client-side route or role check can be bypassed by a malicious user inspecting or modifying client memory/bundles.
- **No cryptographic verification:** `normalizeAuthState` does **not** verify JWT signatures, parse token payloads, or check `exp` claims. Your application is responsible for verifying sessions with your backend and passing an accurate `auth.isAuthenticated` boolean.
- **Backend enforcement required:** Always enforce authentication and RBAC/permissions on every server API endpoint.

---

## 20. Practical Examples

### Validating Routes in Development or Tests

```ts
import { validateRouteConfig } from 'access-routing';

const check = validateRouteConfig(appRoutes);
if (!check.valid) {
  console.warn('Route configuration issues:', check.issues);
}
```

### Conditional UI Actions with `canAccess`

```tsx
import { useAccessRouting } from 'access-routing';

function Toolbar() {
  const { canAccess } = useAccessRouting();
  const canDelete = canAccess({ roles: ['admin'], permissions: ['users:delete'] });

  return canDelete.allowed ? <button>Delete User</button> : null;
}
```

---

## 21. Migration Guide (from v3.0.0)

In `3.0.0`, `AccessRoutingProvider` created a hardcoded `BrowserRouter`, stored `initialData` once in `useState`, and required passing `token` to both the provider and `RootRouter`.

### Recommended Upgrade Steps

1. **Install `react-router` v7** as a peer dependency (`react-router-dom` is no longer required by `access-routing`).
2. **Wrap your app in your own router** (`BrowserRouter` or `RouterProvider`) and switch from `AccessRoutingProvider` to `AccessProvider`:

```tsx
// Before (v3.0.0)
<AccessRoutingProvider config={{ allRoutes: routes, userRoles, groupRole, token, loginUrl: '/login' }}>
  <RootRouter token={token} Loader={<Spinner />} NotFoundPage={NotFound} />
</AccessRoutingProvider>

// After (Recommended)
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

3. **Update `useAccessRouting` destructuring** from `allowRouter` to `allowedRoutes` (`allowRouter` still works with a deprecation warning).

### Compatibility Shims Kept in This Release

- `AccessRoutingProvider` remains exported (`@deprecated`) and uses `useInRouterContext()` so it does not throw if placed inside an existing router.
- `AccessProvider` still accepts legacy `config` (`allRoutes`, `userRoles`, `groupRole`, `token`), and unlike v3.0.0, it is now **reactive** to prop updates.
- `RootRouter` still accepts a deprecated `token` prop override.

---

## 22. Troubleshooting and FAQ

- **Why am I redirected to `/login` when visiting a dynamic route like `/users/42`?**
  Ensure the route is marked `isPublic: true` if guest access is intended, and verify you are using `RootRouter` from the current build (which uses React Router v7 `matchRoutes`).
- **Why does an authenticated user see `403 - Forbidden` instead of `404`?**
  When a URL matches a configured route in `routes` but the authenticated user lacks `roles`, `groupRoles`, or `permissions`, `RootRouter` renders `ForbiddenPage` (`403`) rather than treating it as a missing route (`404`).
- **Can I use `access-routing` with `HashRouter` or `MemoryRouter`?**
  Yes. Render `AccessProvider` inside `<HashRouter>` or `<MemoryRouter>` (or inside a `RouterProvider` route element).

---

## 23. Changelog Reference

See [CHANGELOG.md](./CHANGELOG.md) for release notes and migration details.

---

## License

MIT — see [LICENSE](./LICENSE).
