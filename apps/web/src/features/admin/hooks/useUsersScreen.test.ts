import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_QUERY_KEY } from '../../../shared/hooks/useSession';
import { aMeResponse, aUserSummary } from '../../../test/fixtures';
import { json, problem, stubFetch } from '../../../test/http';
import { renderHookWithClient } from '../../../test/render';
import { useUsersScreen } from './useUsersScreen';

const toastError = vi.fn<(message: string) => void>();
vi.mock('@meridian/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@meridian/ui')>()),
  toast: {
    error: (message: string) => {
      toastError(message);
    },
  },
}));

const admin = aMeResponse({ permissions: ['identity.permission.manage'] });
const player = aUserSummary();
const users = { users: [aUserSummary({ ...admin, permissions: admin.permissions }), player] };

/** Answers by URL and method, so the order of the hook's requests doesn't matter. */
function stubApi(
  answers: { grant?: () => Response | Promise<Response>; usersAfter?: unknown } = {},
) {
  let listed = 0;
  const fetchMock = vi.fn<typeof fetch>((input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url === '/api/me') return Promise.resolve(json(200, admin));
    if (url === '/api/users') {
      listed += 1;
      return Promise.resolve(
        json(200, listed > 1 && answers.usersAfter ? answers.usersAfter : users),
      );
    }
    if (init?.method === 'PUT' || init?.method === 'DELETE') {
      return Promise.resolve(answers.grant?.() ?? new Response(null, { status: 204 }));
    }
    return Promise.reject(new Error(`unexpected ${url}`));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function renderLoaded() {
  const rendered = renderHookWithClient(() => useUsersScreen());
  await waitFor(() => {
    expect(rendered.result.current.users).toHaveLength(2);
  });
  return rendered;
}

const createFor = (userId: string) => ({
  userId,
  permission: 'character.sheet.create' as const,
  granted: true,
});

describe('useUsersScreen', () => {
  beforeEach(() => {
    toastError.mockClear();
  });

  it('lists users as rows', async () => {
    stubApi();
    const { result } = await renderLoaded();

    expect(result.current.errorMessageId).toBeNull();
    expect(result.current.users[0]?.managesPermissions).toBe(true);
    expect(result.current.users[1]?.permissions.every((p) => !p.granted)).toBe(true);
  });

  it('access-control › Admin grants a permission on the Users screen (ticks at once, then PUT)', async () => {
    let release: () => void = () => undefined;
    const answered = new Promise<Response>((resolve) => {
      release = () => {
        resolve(new Response(null, { status: 204 }));
      };
    });
    const fetchMock = stubApi({
      grant: () => answered,
      usersAfter: {
        users: [users.users[0], { ...player, permissions: ['character.sheet.create'] }],
      },
    });
    const { result } = await renderLoaded();

    act(() => {
      result.current.onToggle(createFor(player.id));
    });

    // Ticked while the PUT is still in flight.
    await waitFor(() => {
      expect(
        result.current.users[1]?.permissions.find((p) => p.permission === 'character.sheet.create'),
      ).toMatchObject({ granted: true });
    });
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/users/${player.id}/permissions/character.sheet.create`,
      expect.objectContaining({ method: 'PUT' }),
    );
    release();
    await waitFor(() => {
      expect(fetchMock.mock.calls.filter(([url]) => url === '/api/users')).toHaveLength(2);
    });
    expect(
      result.current.users[1]?.permissions.find((p) => p.permission === 'character.sheet.create')
        ?.granted,
    ).toBe(true);
  });

  it('rolls back and shows a toast when the server refuses', async () => {
    stubApi({ grant: () => problem(403, 'PERMISSION_REQUIRED') });
    const { result } = await renderLoaded();

    act(() => {
      result.current.onToggle(createFor(player.id));
    });

    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith('You don’t have the permission to do that.');
    });
    expect(
      result.current.users[1]?.permissions.find((p) => p.permission === 'character.sheet.create')
        ?.granted,
    ).toBe(false);
  });

  it('refreshes the session when you change your own permissions', async () => {
    stubApi();
    const { result, queryClient } = await renderLoaded();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    act(() => {
      result.current.onToggle(createFor(admin.id));
    });

    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: SESSION_QUERY_KEY });
    });
  });

  it('reports a list it could not load, with a retry', async () => {
    stubFetch(json(200, admin), problem(503, 'SERVICE_UNAVAILABLE'), json(200, users));
    const { result } = renderHookWithClient(() => useUsersScreen());

    await waitFor(() => {
      expect(result.current.errorMessageId).toBe('error.SERVICE_UNAVAILABLE');
    });
    act(() => {
      result.current.onRetry();
    });
    await waitFor(() => {
      expect(result.current.users).toHaveLength(2);
    });
  });
});
