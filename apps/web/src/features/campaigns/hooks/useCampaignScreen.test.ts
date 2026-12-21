import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { copyText } from '../../../shared/lib/browser';
import { aCampaignDetail, aMeResponse, CAMPAIGN_ID, GM_ID } from '../../../test/fixtures';
import { json, problem } from '../../../test/http';
import { renderHookWithClient } from '../../../test/render';
import { stubApi } from '../../../test/stub-api';
import { useCampaignScreen } from './useCampaignScreen';

const navigate = vi.fn();
vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useNavigate: () => navigate,
  useParams: () => ({ campaignId: CAMPAIGN_ID }),
}));
vi.mock('../../../shared/lib/browser', () => ({
  currentOrigin: () => 'https://meridian.example',
  copyText: vi.fn(() => Promise.resolve()),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@meridian/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@meridian/ui')>()),
  toast,
}));

const gm = aMeResponse({ id: GM_ID, displayName: 'Ростислав' });
const player = aMeResponse();
const campaignPath = `/api/campaigns/${CAMPAIGN_ID}`;

async function renderLoaded(me = gm, detail = aCampaignDetail()) {
  const api = stubApi({
    'GET /api/me': json(200, me),
    [`GET ${campaignPath}`]: json(200, detail),
    'GET /api/campaigns': json(200, { campaigns: [] }),
    [`DELETE ${campaignPath}/members/${player.id}`]: new Response(null, { status: 204 }),
    [`POST ${campaignPath}/invite-code`]: json(200, { inviteCode: 'NewCode_123' }),
  });
  const rendered = renderHookWithClient(() => useCampaignScreen());
  await waitFor(() => {
    expect(rendered.result.current.props.campaign?.members[0]?.isMe).toBe(me === gm);
  });
  return { ...rendered, ...api };
}

describe('useCampaignScreen', () => {
  beforeEach(() => {
    navigate.mockClear();
    vi.mocked(copyText).mockClear();
    toast.success.mockClear();
    toast.error.mockClear();
  });

  it('campaigns › GM sees the invite link (copy writes the full /join/<code> URL)', async () => {
    const { result } = await renderLoaded();

    expect(result.current.props.campaign?.inviteUrl).toBe(
      'https://meridian.example/join/Ab3_dE-fGh1jK2lM3nO4pQ',
    );
    act(() => {
      result.current.props.onCopyInvite();
    });

    expect(copyText).toHaveBeenCalledWith('https://meridian.example/join/Ab3_dE-fGh1jK2lM3nO4pQ');
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Invite link copied.');
    });
  });

  it('a new invite link replaces the old one in the campaign', async () => {
    const { result } = await renderLoaded();

    act(() => {
      result.current.props.onRegenerateInvite();
    });

    await waitFor(() => {
      expect(result.current.props.campaign?.inviteUrl).toBe(
        'https://meridian.example/join/NewCode_123',
      );
    });
  });

  it('leaving takes the player to their campaigns without refetching the campaign', async () => {
    const { inviteCode: _code, ...asPlayer } = aCampaignDetail({ myMembership: 'player' });
    const { result, requests } = await renderLoaded(player, asPlayer);

    act(() => {
      result.current.props.onLeave();
    });

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith('/campaigns');
    });
    const afterLeave = requests.slice(requests.findIndex((r) => r.method === 'DELETE'));
    expect(afterLeave.map((r) => `${r.method} ${r.url}`)).toEqual([
      `DELETE ${campaignPath}/members/${player.id}`,
    ]);
  });

  it('shows "not found" for CAMPAIGN_NOT_FOUND, not a retry', async () => {
    stubApi({
      'GET /api/me': json(200, player),
      [`GET ${campaignPath}`]: problem(404, 'CAMPAIGN_NOT_FOUND'),
    });

    const { result } = renderHookWithClient(() => useCampaignScreen());

    await waitFor(() => {
      expect(result.current.props.isNotFound).toBe(true);
    });
    expect(result.current.props.errorMessageId).toBeNull();
  });

  it('a refused removal shows a toast', async () => {
    const { result, fetchMock } = await renderLoaded();
    fetchMock.mockResolvedValueOnce(problem(403, 'CAMPAIGN_GM_REQUIRED'));

    act(() => {
      result.current.props.onRemoveMember(player.id);
    });

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Only the campaign’s GM can do that.');
    });
  });
});
