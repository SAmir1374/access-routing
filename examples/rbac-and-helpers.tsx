import { useState } from 'react';
import { BrowserRouter, Link } from 'react-router';
import {
  AccessProvider,
  RootRouter,
  createUnauthenticatedState,
  evaluateRouteAccess,
  filterAccessibleRoutes,
  normalizeAuthState,
  sanitizeRedirectPath,
  useAccessNavigate,
  useAccessParams,
  useAccessRouting,
  validateRouteConfig,
  type AccessAuthState,
  type RouteItemType,
} from 'access-routing';

function PostDetailPage() {
  const { slug } = useAccessParams<{ slug: string }>();
  return <h1>Post: {slug}</h1>;
}

function DeploymentsPage() {
  const { go } = useAccessNavigate();
  const { canAccess } = useAccessRouting();
  const canDelete = canAccess({ roles: ['lead'], permissions: ['deployments:delete'] });

  return (
    <div>
      <h1>Deployments</h1>
      <button type="button" onClick={() => go(-1)}>
        Go Back
      </button>
      {canDelete.allowed && <button type="button">Delete Deployment</button>}
    </div>
  );
}

const rbacRoutes: readonly RouteItemType[] = [
  { path: '/posts/:slug', pageComponents: PostDetailPage, isPublic: true },
  {
    path: '/internal/deployments',
    pageComponents: DeploymentsPage,
    pageTitle: 'Deployments',
    groupRoles: ['platform', 'sre'],
    roles: ['engineer', 'lead'],
  },
];

const routeValidation = validateRouteConfig(rbacRoutes);
if (!routeValidation.valid) {
  throw new Error(routeValidation.issues.map((i) => i.message).join(', '));
}

const menuRoutes = [
  { path: '/', isPublic: true, navOrder: 1 },
  { path: '/admin', isPublic: false, roles: ['admin'], navOrder: 2 },
] as const;

const sampleAuth: AccessAuthState = normalizeAuthState({
  isAuthenticated: true,
  roles: ['admin'],
  groupRoles: [],
});

const visibleMenu = filterAccessibleRoutes(menuRoutes, sampleAuth);
const evalResult = evaluateRouteAccess({ roles: ['admin'] }, sampleAuth);
const safeReturnUrl = sanitizeRedirectPath('https://evil.example', '/dashboard');

function Sidebar() {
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

export function RbacExampleApp() {
  const [auth, setAuth] = useState<AccessAuthState>(createUnauthenticatedState);
  void evalResult;
  void visibleMenu;

  function handleLoginSuccess(session: { token: string; roles: string[]; groups: string[] }) {
    setAuth({
      isAuthenticated: true,
      token: session.token,
      roles: session.roles,
      groupRoles: session.groups,
      permissions: ['deployments:delete'],
    });
  }

  function handleLogout() {
    setAuth(createUnauthenticatedState());
  }

  return (
    <BrowserRouter>
      <AccessProvider routes={rbacRoutes} auth={auth} loginUrl="/login" homeUrl={safeReturnUrl}>
        <button
          type="button"
          onClick={() =>
            handleLoginSuccess({ token: 'session-id', roles: ['lead'], groups: ['platform'] })
          }
        >
          Login
        </button>
        <button type="button" onClick={handleLogout}>
          Logout
        </button>
        <Sidebar />
        <RootRouter />
      </AccessProvider>
    </BrowserRouter>
  );
}
