import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { createMemoryRouter, MemoryRouter, Outlet, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import {
  AccessProvider,
  AccessRoutingProvider,
  RootRouter,
  useAccessAuth,
  useAccessNavigate,
  useAccessParams,
  useAccessRouting,
  type AccessAuthState,
  type RouteItemType,
} from '../src';

function HomePage() {
  return <h1>Home Page</h1>;
}

function LoginPage() {
  return <h1>Login Page</h1>;
}

function DashboardPage() {
  const { go } = useAccessNavigate();
  return (
    <div>
      <h1>Dashboard Page</h1>
      <button onClick={() => go('/users/77')}>Go User 77</button>
    </div>
  );
}

function UserDetailsPage() {
  const { id } = useAccessParams<{ id: string }>();
  return <h1>User Profile: {id}</h1>;
}

function AdminLayout() {
  return (
    <div>
      <span>Admin Layout</span>
      <Outlet />
    </div>
  );
}

function AdminAuditPage() {
  return <h1>Admin Audit</h1>;
}

function ForbiddenPage() {
  return <h1>403 Forbidden Custom</h1>;
}

function NotFoundPage() {
  return <h1>404 Not Found Custom</h1>;
}

function MenuProbe() {
  const { allowedRoutes, allowRouter } = useAccessRouting();
  const auth = useAccessAuth();
  return (
    <div>
      <span data-testid="auth-flag">{String(auth.isAuthenticated)}</span>
      <span data-testid="menu-paths">{allowedRoutes.map((r) => r.path).join(',')}</span>
      <span data-testid="legacy-menu-paths">{allowRouter.map((r) => r.path).join(',')}</span>
    </div>
  );
}

const baseRoutes: RouteItemType[] = [
  { path: '/', pageComponents: HomePage, pageTitle: 'Home', isPublic: true },
  { path: '/login', pageComponents: LoginPage, pageTitle: 'Login', isPublic: true },
  { path: '/public-user/:id', pageComponents: UserDetailsPage, pageTitle: 'Public User', isPublic: true },
  {
    path: '/dashboard',
    pageComponents: DashboardPage,
    pageTitle: 'Dashboard',
    isPublic: false,
    roles: ['user', 'admin'],
  },
  {
    path: '/users/:id',
    pageComponents: UserDetailsPage,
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
        pageTitle: 'Audit',
        permissions: ['audit:read'],
      },
    ],
  },
];

describe('AccessProvider + RootRouter lifecycle & React Router v7 integration', () => {
  it('redirects unauthenticated visitors on protected routes and allows public dynamic routes', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AccessProvider routes={baseRoutes} auth={{ isAuthenticated: false, roles: [], groupRoles: [] }}>
          <MenuProbe />
          <RootRouter NotFoundPage={NotFoundPage} ForbiddenPage={ForbiddenPage} />
        </AccessProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.getByTestId('menu-paths')).toHaveTextContent('/,/login,/public-user/:id');
    expect(screen.getByTestId('legacy-menu-paths')).toHaveTextContent('/,/login,/public-user/:id');

    render(
      <MemoryRouter initialEntries={['/public-user/99']}>
        <AccessProvider routes={baseRoutes} auth={{ isAuthenticated: false, roles: [], groupRoles: [] }}>
          <RootRouter NotFoundPage={NotFoundPage} />
        </AccessProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('User Profile: 99')).toBeInTheDocument();
  });

  it('reactively updates allowed routes, roles, groupRoles, permissions, login, and logout', () => {
    function Harness() {
      const [auth, setAuth] = useState<AccessAuthState>({
        isAuthenticated: false,
        token: null,
        roles: [],
        groupRoles: [],
        permissions: [],
      });

      return (
        <MemoryRouter initialEntries={['/dashboard']}>
          <AccessProvider routes={baseRoutes} auth={auth} homeUrl="/dashboard">
            <MenuProbe />
            <button
              onClick={() =>
                setAuth({
                  isAuthenticated: true,
                  token: 'tok-1',
                  roles: ['user'],
                  groupRoles: [],
                  permissions: [],
                })
              }
            >
              Login User
            </button>
            <button
              onClick={() =>
                setAuth({
                  isAuthenticated: true,
                  token: 'tok-2',
                  roles: ['admin'],
                  groupRoles: ['staff'],
                  permissions: ['audit:read'],
                })
              }
            >
              Promote Admin
            </button>
            <button
              onClick={() =>
                setAuth({
                  isAuthenticated: false,
                  token: null,
                  roles: [],
                  groupRoles: [],
                  permissions: [],
                })
              }
            >
              Logout
            </button>
            <RootRouter NotFoundPage={NotFoundPage} ForbiddenPage={ForbiddenPage} />
          </AccessProvider>
        </MemoryRouter>
      );
    }

    render(<Harness />);
    expect(screen.getByText('Login Page')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Login User'));
    expect(screen.getByText('Dashboard Page')).toBeInTheDocument();
    expect(screen.getByTestId('auth-flag')).toHaveTextContent('true');
    expect(screen.getByTestId('menu-paths')).toHaveTextContent('/,/login,/public-user/:id,/dashboard,/users/:id');

    fireEvent.click(screen.getByText('Go User 77'));
    expect(screen.getByText('User Profile: 77')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Promote Admin'));
    expect(screen.getByTestId('menu-paths')).toHaveTextContent('/admin');

    fireEvent.click(screen.getByText('Logout'));
    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.getByTestId('auth-flag')).toHaveTextContent('false');
  });

  it('distinguishes 403 Forbidden from 404 NotFound for authenticated users and supports nested routes', () => {
    render(
      <MemoryRouter initialEntries={['/admin/audit']}>
        <AccessProvider
          routes={baseRoutes}
          auth={{
            isAuthenticated: true,
            roles: ['admin'],
            groupRoles: ['staff'],
            permissions: [],
          }}
        >
          <RootRouter NotFoundPage={NotFoundPage} ForbiddenPage={ForbiddenPage} />
        </AccessProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('403 Forbidden Custom')).toBeInTheDocument();

    render(
      <MemoryRouter initialEntries={['/admin/audit']}>
        <AccessProvider
          routes={baseRoutes}
          auth={{
            isAuthenticated: true,
            roles: ['admin'],
            groupRoles: ['staff'],
            permissions: ['audit:read'],
          }}
        >
          <RootRouter NotFoundPage={NotFoundPage} ForbiddenPage={ForbiddenPage} />
        </AccessProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Admin Layout')).toBeInTheDocument();
    expect(screen.getByText('Admin Audit')).toBeInTheDocument();

    render(
      <MemoryRouter initialEntries={['/unknown-page']}>
        <AccessProvider routes={baseRoutes} auth={{ isAuthenticated: true, roles: ['user'], groupRoles: [] }}>
          <RootRouter NotFoundPage={NotFoundPage} ForbiddenPage={ForbiddenPage} />
        </AccessProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('404 Not Found Custom')).toBeInTheDocument();
  });

  it('supports legacy AccessRoutingProvider inside an existing router without nested router errors', () => {
    function LegacyApp() {
      const [token, setToken] = useState('');
      return (
        <AccessRoutingProvider
          config={{
            allRoutes: baseRoutes,
            userRoles: ['user'],
            groupRole: [],
            token,
          }}
        >
          <button onClick={() => setToken('legacy-token')}>Set Token</button>
          <RootRouter token={token} NotFoundPage={NotFoundPage} />
        </AccessRoutingProvider>
      );
    }

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <LegacyApp />
      </MemoryRouter>
    );

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Set Token'));
    expect(screen.getByText('Dashboard Page')).toBeInTheDocument();
  });

  it('works cleanly inside React Router v7 createMemoryRouter + RouterProvider', () => {
    const router = createMemoryRouter(
      [
        {
          path: '*',
          element: (
            <AccessProvider
              routes={baseRoutes}
              auth={{ isAuthenticated: true, roles: ['user'], groupRoles: [] }}
            >
              <RootRouter NotFoundPage={NotFoundPage} ForbiddenPage={ForbiddenPage} />
            </AccessProvider>
          ),
        },
      ],
      { initialEntries: ['/dashboard'] }
    );

    render(<RouterProvider router={router} />);
    expect(screen.getByText('Dashboard Page')).toBeInTheDocument();
    expect(document.title).toBe('Dashboard');
  });
});
