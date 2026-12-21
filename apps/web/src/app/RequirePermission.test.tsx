import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { aMeResponse } from '../test/fixtures';
import { json, problem, stubFetch } from '../test/http';
import { createTestQueryClient } from '../test/render';
import { TestIntlProvider } from '../test/TestIntlProvider';
import { NotAllowedPage } from './NotAllowedPage';
import { RequirePermission } from './RequirePermission';

function WhereAmI() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname + location.search}</p>;
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      {
        element: <RequirePermission permission="identity.permission.manage" />,
        children: [{ path: '/admin/users', element: <h1>Users page</h1> }],
      },
      { path: '/sign-in', element: <WhereAmI /> },
    ],
    { initialEntries: [path] },
  );
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <TestIntlProvider>
        <RouterProvider router={router} />
      </TestIntlProvider>
    </QueryClientProvider>,
  );
}

describe('RequirePermission', () => {
  it('sends a signed-out visitor to sign in and back', async () => {
    stubFetch(problem(401, 'NOT_AUTHENTICATED'));

    renderAt('/admin/users');

    expect(await screen.findByTestId('location')).toHaveTextContent(
      '/sign-in?returnTo=%2Fadmin%2Fusers',
    );
  });

  it('access-control › Non-admin cannot open the Users screen', async () => {
    stubFetch(json(200, aMeResponse({ permissions: ['character.sheet.create'] })));

    renderAt('/admin/users');

    expect(await screen.findByRole('heading', { name: 'Not for you' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Users page' })).not.toBeInTheDocument();
  });

  it('shows the screen to a user with the permission', async () => {
    stubFetch(json(200, aMeResponse({ permissions: ['identity.permission.manage'] })));

    renderAt('/admin/users');

    expect(await screen.findByRole('heading', { name: 'Users page' })).toBeInTheDocument();
  });
});

describe('NotAllowedPage', () => {
  it('explains and links back to the start', () => {
    const router = createMemoryRouter([{ path: '/', element: <NotAllowedPage /> }]);
    const { container } = render(
      <TestIntlProvider>
        <RouterProvider router={router} />
      </TestIntlProvider>,
    );

    expect(screen.getByRole('link', { name: 'Back to the start' })).toHaveAttribute('href', '/');
    expect(container).toMatchSnapshot();
  });
});
