import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { navigateToUrl } from '../../../shared/lib/browser';
import { aMeResponse } from '../../../test/fixtures';
import { json, problem, stubFetch } from '../../../test/http';
import { renderHookWithClient } from '../../../test/render';
import { useAccountMenu } from './useAccountMenu';

vi.mock('../../../shared/lib/browser', () => ({ navigateToUrl: vi.fn() }));
const toastError = vi.fn<(message: string) => void>();
vi.mock('@meridian/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@meridian/ui')>()),
  toast: {
    error: (message: string) => {
      toastError(message);
    },
  },
}));

function renderAt(url: string) {
  return renderHookWithClient(() => useAccountMenu(), { url });
}

describe('useAccountMenu', () => {
  beforeEach(() => {
    vi.mocked(navigateToUrl).mockClear();
    toastError.mockClear();
  });

  it('authentication › Signed-out visitor sees the sign-in option', async () => {
    stubFetch(problem(401, 'NOT_AUTHENTICATED'));
    const { result } = renderAt('/heroes?sort=rank');

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.user).toBeNull();
    expect(result.current.signInHref).toBe('/sign-in?returnTo=%2Fheroes%3Fsort%3Drank');
  });

  it('keeps the return target on the sign-in screen itself', async () => {
    stubFetch(problem(401, 'NOT_AUTHENTICATED'));
    const { result } = renderAt('/sign-in?returnTo=%2Faccount');

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.signInHref).toBe('/sign-in?returnTo=%2Faccount');
  });

  it('shows the signed-in user as written, marked Ukrainian when Cyrillic', async () => {
    stubFetch(json(200, aMeResponse({ avatarUrl: 'https://example.com/a.png' })));
    const { result } = renderAt('/');

    await waitFor(() => {
      expect(result.current.user).not.toBeNull();
    });
    expect(result.current.user).toEqual({
      displayName: 'Чемпіон Сили',
      nameLang: 'uk',
      avatarUrl: 'https://example.com/a.png',
    });
    expect(result.current.accountHref).toBe('/account');
    expect(result.current.campaignsHref).toBe('/campaigns');
  });

  it('authentication › User signs out', async () => {
    const fetchMock = stubFetch(json(200, aMeResponse()), new Response(null, { status: 204 }));
    const { result } = renderAt('/account');
    await waitFor(() => {
      expect(result.current.user).not.toBeNull();
    });

    act(() => {
      result.current.onSignOut();
    });

    // A full page load of the start page: nothing of the previous user stays in memory.
    await waitFor(() => {
      expect(navigateToUrl).toHaveBeenCalledWith('/');
    });
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/auth/logout',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(result.current.isSigningOut).toBe(true);
  });

  it('stays signed in and says so when sign-out fails', async () => {
    stubFetch(json(200, aMeResponse()), new TypeError('Failed to fetch'));
    const { result } = renderAt('/');
    await waitFor(() => {
      expect(result.current.user).not.toBeNull();
    });

    act(() => {
      result.current.onSignOut();
    });

    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith(
        'No connection to the server. Check your network and try again.',
      );
    });
    expect(result.current.user).not.toBeNull();
    expect(navigateToUrl).not.toHaveBeenCalled();
  });

  it('links to the Users screen only for a holder of identity.permission.manage', async () => {
    stubFetch(json(200, aMeResponse({ permissions: ['character.sheet.create'] })));
    const player = renderAt('/');
    await waitFor(() => {
      expect(player.result.current.user).not.toBeNull();
    });
    expect(player.result.current.usersHref).toBeNull();

    stubFetch(json(200, aMeResponse({ permissions: ['identity.permission.manage'] })));
    const admin = renderAt('/');
    await waitFor(() => {
      expect(admin.result.current.user).not.toBeNull();
    });
    expect(admin.result.current.usersHref).toBe('/admin/users');
  });
});
