import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { aMeResponse } from '../../../test/fixtures';
import { json, stubFetch } from '../../../test/http';
import { renderHookWithClient } from '../../../test/render';
import { useAccount } from './useAccount';

describe('useAccount', () => {
  it('maps the session to the details shown', async () => {
    stubFetch(
      json(
        200,
        aMeResponse({ displayName: 'Ada Lovelace', avatarUrl: 'https://example.com/a.png' }),
      ),
    );

    const { result } = renderHookWithClient(() => useAccount());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.account).toEqual({
      displayName: 'Ada Lovelace',
      nameLang: 'en',
      email: 'champion@example.com',
      avatarUrl: 'https://example.com/a.png',
      permissions: [],
    });
  });

  it('localization › Permissions in Ukrainian', async () => {
    stubFetch(json(200, aMeResponse({ permissions: ['game.campaign.create'] })));

    const { result } = renderHookWithClient(() => useAccount());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.account?.permissions).toEqual(['permission.game.campaign.create']);
  });
});
