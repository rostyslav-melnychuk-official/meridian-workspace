import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { aMeResponse } from '../test/fixtures';
import { json, problem, stubFetch } from '../test/http';
import { createTestQueryClient } from '../test/render';
import { TestIntlProvider } from '../test/TestIntlProvider';
import { RequireSession } from './RequireSession';

function WhereAmI() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname + location.search}</p>;
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      {
        element: <RequireSession />,
        children: [{ path: '/account', element: <h1>Account page</h1> }],
      },
      { path: '/sign-in', element: <WhereAmI /> },
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <TestIntlProvider>
        <RouterProvider router={router} />
      </TestIntlProvider>
    </QueryClientProvider>,
  );
}

describe('RequireSession', () => {
  it('authentication › Deep link survives sign-in', async () => {
    stubFetch(problem(401, 'NOT_AUTHENTICATED'));

    renderAt('/account?tab=profile');

    expect(await screen.findByTestId('location')).toHaveTextContent(
      '/sign-in?returnTo=%2Faccount%3Ftab%3Dprofile',
    );
  });

  it('shows the screen to a signed-in user', async () => {
    stubFetch(json(200, aMeResponse()));

    renderAt('/account');

    expect(await screen.findByRole('heading', { name: 'Account page' })).toBeInTheDocument();
  });

  it('waits for the session before deciding', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<never>(() => undefined)),
    );

    renderAt('/account');

    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(screen.queryByTestId('location')).not.toBeInTheDocument();
  });

  it('offers a retry when the session cannot be read', async () => {
    stubFetch(problem(503, 'SERVICE_UNAVAILABLE'), json(200, aMeResponse()));

    renderAt('/account');

    expect(await screen.findByRole('alert')).toHaveTextContent('The server is busy');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Account page' })).toBeInTheDocument();
  });
});
