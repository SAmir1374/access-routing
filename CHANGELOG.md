# Changelog

All notable changes to `access-routing` are documented in this file.

## Unreleased (Phase 1 Stabilization)

### Fixed
- Resolved broken `@/` path aliases in generated TypeScript declaration (`.d.ts`) files.
- Externalized `react`, `react-dom`, `react/jsx-runtime`, and `react-router` (including subpath imports) in Vite/Rollup build output so dependencies are never duplicated in bundles.
- Fixed conflicting `react` dependency declarations by moving `react`, `react-dom`, and `react-router` to `peerDependencies` (`react` `^18.0.0 || ^19.0.0`, `react-router` `^7.0.0`).
- Replaced `useState(initialData)` context caching with reactive `useMemo` state normalization so login, logout, role, group, and permission updates propagate immediately.
- Replaced manual string equality route matching with React Router v7 `matchRoutes` and `matchPath` for static, dynamic (`/users/:id`), nested, wildcard (`*`), trailing-slash, and case-sensitive routes.
- Fixed login redirect loops and eliminated initial render flashes and stale protected renders on logout.
- Separated `403 Forbidden` handling from `404 Not Found`.

### Added
- Three-layer modular architecture: `core` (pure access engine), `react` (reactive provider/hooks), and `router` (React Router v7 integration).
- Explicit `AccessAuthState` model (`isAuthenticated`, `token`, `roles`, `groupRoles`, `permissions`).
- New router-agnostic `AccessProvider` compatible with `BrowserRouter`, `MemoryRouter`, `HashRouter`, and `createBrowserRouter` / `RouterProvider`.
- `useAccessAuth`, `useAccessContext`, `evaluateRouteAccess`, `filterAccessibleRoutes`, `normalizeAuthState`, `validateRouteConfig`, `sanitizeRedirectPath`, `findMatchedRouteBranch`, `isPathMatching`, and `resolveNavigationDecision`.
- Comprehensive JSDoc across all public exports and automated Vitest + React Testing Library test suite.

### Deprecated
- `AccessRoutingProvider`: Prefer `AccessProvider` inside your own router.
- `useAccessRouting().allowRouter`: Prefer `useAccessRouting().allowedRoutes`.
- `AccessProviderProps.config` (`AccessLegacyConfig`) and `RootRouterProps.token`: Prefer top-level `routes` and `auth` props on `AccessProvider`.

## 3.0.0 - 2025-06-01
- Initial public v3 release with `AccessRoutingProvider`, `RootRouter`, `useAccessRouting`, `useAccessNavigate`, and `useAccessParams`.
