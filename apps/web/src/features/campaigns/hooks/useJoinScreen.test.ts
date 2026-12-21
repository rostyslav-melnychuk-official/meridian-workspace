import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { anInvitePreview, CAMPAIGN_ID } from '../../../test/fixtures';
import { json, problem } from '../../../test/http';
import { renderHookWithClient } from '../../../test/render';
import { stubApi } from '../../../test/stub-api';
import { useJoinScreen } from './useJoinScreen';

const navigate = vi.fn();
const params = { code: 'Ab3_dE-fGh1jK2lM3nO4pQ' };
vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useNavigate: () => navigate,
  useParams: () => params,
}));

describe('useJoinScreen', () => {
  beforeEach(() => {
    navigate.mockClear();
  });

  it('campaigns › Invite preview shows the campaign', async () => {
    stubApi({ 'POST /api/invites/preview': json(200, anInvitePreview()) });

    const { result } = renderHookWithClient(() => useJoinScreen());

    await waitFor(() => {
      expect(result.current.invite).toEqual({
        campaignName: 'Нові герої',
        campaignNameLang: 'uk',
        gmName: 'Ростислав',
        gmNameLang: 'uk',
        alreadyMember: false,
        campaignHref: `/campaigns/${CAMPAIGN_ID}`,
      });
    });
  });

  it('joining opens the campaign', async () => {
    const { requests } = stubApi({
      'POST /api/invites/preview': json(200, anInvitePreview()),
      'POST /api/invites/join': json(200, { campaignId: CAMPAIGN_ID }),
    });
    const { result } = renderHookWithClient(() => useJoinScreen());
    await waitFor(() => {
      expect(result.current.invite).not.toBeNull();
    });

    act(() => {
      result.current.onJoin();
    });

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith(`/campaigns/${CAMPAIGN_ID}`);
    });
    expect(requests.at(-2)?.body).toEqual({ code: params.code });
  });

  it('campaigns › Unknown invite code', async () => {
    stubApi({ 'POST /api/invites/preview': problem(404, 'INVITE_NOT_FOUND') });

    const { result } = renderHookWithClient(() => useJoinScreen());

    await waitFor(() => {
      expect(result.current.isInvalid).toBe(true);
    });
    expect(result.current.errorMessageId).toBeNull();
  });

  it('a link regenerated meanwhile fails at join as a dead link', async () => {
    stubApi({
      'POST /api/invites/preview': json(200, anInvitePreview()),
      'POST /api/invites/join': problem(404, 'INVITE_NOT_FOUND'),
    });
    const { result } = renderHookWithClient(() => useJoinScreen());
    await waitFor(() => {
      expect(result.current.invite).not.toBeNull();
    });

    act(() => {
      result.current.onJoin();
    });

    await waitFor(() => {
      expect(result.current.isInvalid).toBe(true);
    });
    expect(navigate).not.toHaveBeenCalled();
  });
});
