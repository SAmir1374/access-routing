import { createBrowserRouter, RouterProvider } from 'react-router';
import { AccessProvider, RootRouter, type AccessAuthState, type RouteItemType } from 'access-routing';

function PublicLanding() {
  return <h1>Public Landing</h1>;
}

function SettingsPage() {
  return <h1>Settings</h1>;
}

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
