import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { aMeResponse } from '../../test/fixtures';
import { json, problem, stubFetch } from '../../test/http';
import { renderHookWithClient } from '../../test/render';
import { useCan } from './useCan';
import { useSession } from './useSession';

function renderCan() {
  return renderHookWithClient(() => ({
    loaded: !useSession().isLoading,
    canCreate: useCan('character.sheet.create'),
    canManage: useCan('identity.permission.manage'),
  }));
}

describe('useCan', () => {
  it("answers from the session user's permissions", async () => {
    stubFetch(json(200, aMeResponse({ permissions: ['character.sheet.create'] })));

    const { result } = renderCan();

    await waitFor(() => {
      expect(result.current.loaded).toBe(true);
    });
    expect(result.current).toMatchObject({ canCreate: true, canManage: false });
  });

  it('is false with every permission when signed out', async () => {
    stubFetch(problem(401, 'NOT_AUTHENTICATED'));

    const { result } = renderCan();

    await waitFor(() => {
      expect(result.current.loaded).toBe(true);
    });
    expect(result.current).toMatchObject({ canCreate: false, canManage: false });
  });
});
