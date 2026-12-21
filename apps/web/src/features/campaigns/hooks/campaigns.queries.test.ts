import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { isApiError } from '../../../shared/api';
import { aCampaignDetail, aCampaignSummary, CAMPAIGN_ID } from '../../../test/fixtures';
import { json, problem } from '../../../test/http';
import { renderHookWithClient } from '../../../test/render';
import { stubApi } from '../../../test/stub-api';
import { useCampaign, useCampaigns, useCreateCampaign, useJoinCampaign } from './campaigns.queries';
import { campaignKeys } from './query-keys';

describe('campaign queries', () => {
  it('lists the campaigns, parsed', async () => {
    stubApi({ 'GET /api/campaigns': json(200, { campaigns: [aCampaignSummary()] }) });

    const { result } = renderHookWithClient(() => useCampaigns());

    await waitFor(() => {
      expect(result.current.data?.campaigns).toEqual([aCampaignSummary()]);
    });
  });

  it('creating stores the new campaign and refreshes the list', async () => {
    const created = aCampaignDetail({ name: 'Меридіан' });
    const { requests } = stubApi({
      'GET /api/campaigns': json(200, { campaigns: [] }),
      'POST /api/campaigns': json(201, created),
    });
    const { result, queryClient } = renderHookWithClient(() => ({
      list: useCampaigns(),
      create: useCreateCampaign(),
    }));
    await waitFor(() => {
      expect(result.current.list.isSuccess).toBe(true);
    });

    await act(() => result.current.create.mutateAsync('Меридіан'));

    expect(requests.find((r) => r.method === 'POST')?.body).toEqual({ name: 'Меридіан' });
    expect(queryClient.getQueryData(campaignKeys.detail(CAMPAIGN_ID))).toEqual(created);
    expect(requests.filter((r) => r.url === '/api/campaigns' && r.method === 'GET')).toHaveLength(
      2,
    );
  });

  it('surfaces CAMPAIGN_NOT_FOUND as an ApiError code', async () => {
    stubApi({ [`GET /api/campaigns/${CAMPAIGN_ID}`]: problem(404, 'CAMPAIGN_NOT_FOUND') });

    const { result } = renderHookWithClient(() => useCampaign(CAMPAIGN_ID));

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(isApiError(result.current.error) && result.current.error.code).toBe(
      'CAMPAIGN_NOT_FOUND',
    );
  });

  it('joins with the code in the body, never in the URL', async () => {
    const { requests } = stubApi({
      'POST /api/invites/join': json(200, { campaignId: CAMPAIGN_ID }),
    });
    const { result } = renderHookWithClient(() => useJoinCampaign());

    await act(() => result.current.mutateAsync('secret-code'));

    expect(requests).toEqual([
      { method: 'POST', url: '/api/invites/join', body: { code: 'secret-code' } },
    ]);
  });
});
