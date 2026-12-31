import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  aCampaignDetail,
  aSheetDetail,
  aSheetSummary,
  CAMPAIGN_ID,
  SHEET_ID,
} from '../../../test/fixtures';
import { json, problem } from '../../../test/http';
import { renderHookWithClient } from '../../../test/render';
import { stubApi } from '../../../test/stub-api';
import { useCharactersPanel } from './useCharactersPanel';

const navigate = vi.fn();
vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useNavigate: () => navigate,
  useParams: () => ({ campaignId: CAMPAIGN_ID }),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@meridian/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@meridian/ui')>()),
  toast,
}));

const campaignPath = `/api/campaigns/${CAMPAIGN_ID}`;
const listPath = `${campaignPath}/sheets`;
const ROOKIE_ID = '7a3e9c10-2d4b-4f6a-9b8c-1e2f3a4b5c6d';
const { inviteCode: _code, ...asPlayer } = aCampaignDetail({ myMembership: 'player' });

async function renderLoaded(answers: Record<string, Response | (() => Response)>) {
  const api = stubApi(answers);
  const rendered = renderHookWithClient(() => useCharactersPanel());
  await waitFor(() => {
    expect(rendered.result.current.props.isLoading).toBe(false);
  });
  return { ...rendered, ...api };
}

const submit = async (
  result: { current: ReturnType<typeof useCharactersPanel> },
  heroName: string,
) => {
  act(() => {
    result.current.props.create.onOpenChange(true);
  });
  act(() => {
    result.current.form.setValue('heroName', heroName);
  });
  await act(async () => {
    result.current.props.create.onSubmit();
    await Promise.resolve();
  });
};

describe('useCharactersPanel', () => {
  beforeEach(() => {
    navigate.mockClear();
    toast.success.mockClear();
    toast.error.mockClear();
  });

  it('character-sheets › GM sees the table’s characters (every sheet, players to assign)', async () => {
    const { result } = await renderLoaded({
      [`GET ${campaignPath}`]: json(200, aCampaignDetail()),
      [`GET ${listPath}`]: json(200, {
        sheets: [aSheetSummary(), aSheetSummary({ id: ROOKIE_ID, assignee: null })],
      }),
    });

    const { props } = result.current;
    expect(props.isGm).toBe(true);
    expect(props.canCreate).toBe(true);
    expect(props.rows.map((r) => r.assignee?.name ?? null)).toEqual(['Чемпіон Сили', null]);
    expect(props.players.map((p) => p.userId)).toContain(ROOKIE_ID);
  });

  it('character-sheets › Player without a character creates one (taken to the new sheet)', async () => {
    const created = aSheetDetail({ version: 1 });
    const { result, requests } = await renderLoaded({
      [`GET ${campaignPath}`]: json(200, asPlayer),
      [`GET ${listPath}`]: json(200, { sheets: [] }),
      [`POST ${listPath}`]: json(201, created),
    });
    expect(result.current.props.canCreate).toBe(true);
    expect(result.current.props.isGm).toBe(false);

    await submit(result, '  Чемпіон ');

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith(`/campaigns/${CAMPAIGN_ID}/sheets/${SHEET_ID}`);
    });
    expect(requests.find((r) => r.method === 'POST')?.body).toMatchObject({ heroName: 'Чемпіон' });
    expect(result.current.props.create.open).toBe(false);
  });

  it('character-sheets › Player already has an active sheet (shown on the form)', async () => {
    const { result } = await renderLoaded({
      [`GET ${campaignPath}`]: json(200, asPlayer),
      [`GET ${listPath}`]: json(200, { sheets: [] }),
      [`POST ${listPath}`]: problem(409, 'ACTIVE_SHEET_EXISTS'),
    });

    await submit(result, 'Чемпіон');

    await waitFor(() => {
      expect(result.current.props.create.formErrorId).toBe('error.ACTIVE_SHEET_EXISTS');
    });
    expect(result.current.props.create.open).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('a player with an active sheet gets no create button', async () => {
    const { result } = await renderLoaded({
      [`GET ${campaignPath}`]: json(200, asPlayer),
      [`GET ${listPath}`]: json(200, { sheets: [aSheetSummary({ myAccess: 'edit' })] }),
    });

    expect(result.current.props.canCreate).toBe(false);
  });

  it('the GM stays on the panel after creating, to hand the sheet out', async () => {
    const { result, requests } = await renderLoaded({
      [`GET ${campaignPath}`]: json(200, aCampaignDetail()),
      [`GET ${listPath}`]: json(200, { sheets: [] }),
      [`POST ${listPath}`]: json(201, aSheetDetail({ assignee: null, myAccess: 'manage' })),
    });

    await submit(result, 'Чемпіон');

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(
        expect.objectContaining({ props: { id: 'sheets.new.created', name: 'Чемпіон' } }),
      );
    });
    expect(navigate).not.toHaveBeenCalled();
    expect(requests.filter((r) => r.method === 'GET' && r.url === listPath)).toHaveLength(2);
  });

  it('a blank hero name is refused before sending', async () => {
    const { result, requests } = await renderLoaded({
      [`GET ${campaignPath}`]: json(200, aCampaignDetail()),
      [`GET ${listPath}`]: json(200, { sheets: [] }),
    });

    await submit(result, '   ');

    await waitFor(() => {
      expect(result.current.form.getFieldState('heroName').error?.message).toBe(
        'validation.required',
      );
    });
    expect(requests.some((r) => r.method === 'POST')).toBe(false);
  });

  it('character-sheets › GM hands a sheet to a player (assigns, then the list refreshes)', async () => {
    const { result, requests } = await renderLoaded({
      [`GET ${campaignPath}`]: json(200, aCampaignDetail()),
      [`GET ${listPath}`]: json(200, { sheets: [aSheetSummary({ assignee: null })] }),
      [`PUT /api/sheets/${SHEET_ID}/assignee`]: json(200, aSheetDetail({ myAccess: 'manage' })),
    });

    act(() => {
      result.current.props.onAssign(SHEET_ID, ROOKIE_ID);
    });

    await waitFor(() => {
      expect(requests.filter((r) => r.method === 'GET' && r.url === listPath)).toHaveLength(2);
    });
    expect(requests.find((r) => r.method === 'PUT')?.body).toEqual({ userId: ROOKIE_ID });
  });

  it('a refused GM action is a toast (NOT_A_PLAYER)', async () => {
    const { result } = await renderLoaded({
      [`GET ${campaignPath}`]: json(200, aCampaignDetail()),
      [`GET ${listPath}`]: json(200, { sheets: [aSheetSummary()] }),
      [`PUT /api/sheets/${SHEET_ID}/status`]: problem(409, 'ACTIVE_SHEET_EXISTS'),
      [`PUT /api/sheets/${SHEET_ID}/assignee`]: problem(422, 'NOT_A_PLAYER'),
    });

    act(() => {
      result.current.props.onAssign(SHEET_ID, ROOKIE_ID);
    });
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        'Sheets can only go to current players of this campaign.',
      );
    });
    act(() => {
      result.current.props.onSetStatus(SHEET_ID, 'active');
    });
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledTimes(2);
    });
  });

  it('deleting asks the server and refreshes the list', async () => {
    const { result, requests } = await renderLoaded({
      [`GET ${campaignPath}`]: json(200, aCampaignDetail()),
      [`GET ${listPath}`]: json(200, { sheets: [aSheetSummary()] }),
      [`DELETE /api/sheets/${SHEET_ID}`]: () => new Response(null, { status: 204 }),
    });

    act(() => {
      result.current.props.onDelete(SHEET_ID);
    });

    await waitFor(() => {
      expect(requests.filter((r) => r.method === 'GET' && r.url === listPath)).toHaveLength(2);
    });
    expect(requests.some((r) => r.method === 'DELETE')).toBe(true);
  });
});
