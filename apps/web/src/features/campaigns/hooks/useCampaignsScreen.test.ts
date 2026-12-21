import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  aCampaignDetail,
  aCampaignSummary,
  aMeResponse,
  CAMPAIGN_ID,
} from '../../../test/fixtures';
import { json, problem } from '../../../test/http';
import { renderHookWithClient } from '../../../test/render';
import { stubApi } from '../../../test/stub-api';
import { useCampaignsScreen } from './useCampaignsScreen';

const navigate = vi.fn();
vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useNavigate: () => navigate,
}));

const gm = aMeResponse({ permissions: ['game.campaign.create'] });

describe('useCampaignsScreen', () => {
  beforeEach(() => {
    navigate.mockClear();
  });

  it('maps the campaigns to cards and offers "New campaign" to GMs only', async () => {
    stubApi({
      'GET /api/me': json(200, aMeResponse()),
      'GET /api/campaigns': json(200, { campaigns: [aCampaignSummary()] }),
    });

    const { result } = renderHookWithClient(() => useCampaignsScreen());

    await waitFor(() => {
      expect(result.current.props.campaigns).toHaveLength(1);
    });
    expect(result.current.props.canCreate).toBe(false);
  });

  it('creating opens the new campaign', async () => {
    stubApi({
      'GET /api/me': json(200, gm),
      'GET /api/campaigns': json(200, { campaigns: [] }),
      'POST /api/campaigns': json(201, aCampaignDetail()),
    });
    const { result } = renderHookWithClient(() => useCampaignsScreen());
    await waitFor(() => {
      expect(result.current.props.canCreate).toBe(true);
    });

    act(() => {
      result.current.props.create.onOpenChange(true);
      result.current.form.setValue('name', 'Нові герої');
    });
    act(() => {
      result.current.props.create.onSubmit();
    });

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith(`/campaigns/${CAMPAIGN_ID}`);
    });
    expect(result.current.props.create.open).toBe(false);
  });

  it('a refused create stays open with the error', async () => {
    stubApi({
      'GET /api/me': json(200, gm),
      'GET /api/campaigns': json(200, { campaigns: [] }),
      'POST /api/campaigns': problem(403, 'PERMISSION_REQUIRED'),
    });
    const { result } = renderHookWithClient(() => useCampaignsScreen());
    await waitFor(() => {
      expect(result.current.props.canCreate).toBe(true);
    });

    act(() => {
      result.current.props.create.onOpenChange(true);
      result.current.form.setValue('name', 'Mine');
    });
    act(() => {
      result.current.props.create.onSubmit();
    });

    await waitFor(() => {
      expect(result.current.props.create.formErrorId).toBe('error.PERMISSION_REQUIRED');
    });
    expect(result.current.props.create.open).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });
});
