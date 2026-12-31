import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogues } from '../../../shared/i18n';
import { navigateToUrl } from '../../../shared/lib/browser';
import { aMeResponse } from '../../../test/fixtures';
import { json, problem, stubFetch } from '../../../test/http';
import { renderHookWithClient } from '../../../test/render';
import { useSignIn } from './useSignIn';

const navigate = vi.fn();
vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useNavigate: () => navigate,
}));
vi.mock('../../../shared/lib/browser', () => ({ navigateToUrl: vi.fn() }));

function renderAt(url: string) {
  return renderHookWithClient(() => useSignIn(), { url });
}

function shownMessage(id: string | null): string | undefined {
  return id === null ? undefined : catalogues.en[id as keyof typeof catalogues.en];
}

describe('useSignIn', () => {
  beforeEach(() => {
    navigate.mockReset();
  });

  it('sends the visitor to Google sign-in with the page to come back to', () => {
    stubFetch(problem(401, 'NOT_AUTHENTICATED'));
    const { result } = renderAt('/sign-in?returnTo=%2Faccount%3Ftab%3D1');

    expect(result.current.errorMessageId).toBeNull();
    act(() => {
      result.current.onSignIn();
    });

    expect(navigateToUrl).toHaveBeenCalledWith('/api/auth/google?returnTo=%2Faccount%3Ftab%3D1');
    expect(result.current.isRedirecting).toBe(true);
  });

  it('comes back to the start page by default, and never to another site', () => {
    stubFetch(problem(401, 'NOT_AUTHENTICATED'));
    const { result } = renderAt('/sign-in?returnTo=https%3A%2F%2Fevil.example%2F');

    act(() => {
      result.current.onSignIn();
    });

    expect(navigateToUrl).toHaveBeenCalledWith('/api/auth/google?returnTo=%2F');
  });

  it('authentication › Google account without a verified email is refused', () => {
    stubFetch(problem(401, 'NOT_AUTHENTICATED'));
    const { result } = renderAt('/sign-in?error=EMAIL_NOT_VERIFIED&returnTo=%2Faccount');

    expect(result.current.errorMessageId).toBe('auth.signIn.error.EMAIL_NOT_VERIFIED');
    expect(shownMessage(result.current.errorMessageId)).toMatch(/email isn’t verified/);
  });

  it('authentication › Stale sign-in is refused', () => {
    stubFetch(problem(401, 'NOT_AUTHENTICATED'));
    const { result } = renderAt('/sign-in?error=SIGN_IN_EXPIRED');

    expect(result.current.errorMessageId).toBe('auth.signIn.error.SIGN_IN_EXPIRED');
    expect(shownMessage(result.current.errorMessageId)).toMatch(/try again/i);
  });

  it("authentication › Visitor cancels Google's consent screen", () => {
    stubFetch(problem(401, 'NOT_AUTHENTICATED'));
    const { result } = renderAt('/sign-in?error=SIGN_IN_CANCELLED');

    expect(result.current.errorMessageId).toBe('auth.signIn.error.SIGN_IN_CANCELLED');
    expect(shownMessage(result.current.errorMessageId)).toMatch(/cancelled/);
  });

  it('sends someone already signed in on to where they were going', async () => {
    stubFetch(json(200, aMeResponse()));
    renderAt('/sign-in?returnTo=%2Faccount');

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith('/account', { replace: true });
    });
  });
});
