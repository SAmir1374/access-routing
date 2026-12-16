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
