import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { isApiError } from '../../../shared/api';
import { aSheetDetail, aSheetSummary, CAMPAIGN_ID, SHEET_ID } from '../../../test/fixtures';
import { json, problem } from '../../../test/http';
import { renderHookWithClient } from '../../../test/render';
import { stubApi } from '../../../test/stub-api';
import { sheetKeys } from './query-keys';
import {
  useAssignSheet,
  useCampaignSheets,
  useCreateSheet,
  useDeleteSheet,
  useSetPowerReserve,
  useSheet,
} from './sheets.queries';

const listPath = `/api/campaigns/${CAMPAIGN_ID}/sheets`;
const sheetPath = `/api/sheets/${SHEET_ID}`;

describe('sheet queries', () => {
  it('lists a campaign’s sheets, parsed', async () => {
    stubApi({ [`GET ${listPath}`]: json(200, { sheets: [aSheetSummary()] }) });

    const { result } = renderHookWithClient(() => useCampaignSheets(CAMPAIGN_ID));

    await waitFor(() => {
      expect(result.current.data?.sheets).toEqual([aSheetSummary()]);
    });
  });

  it('a sheet that doesn’t exist is an ApiError with code SHEET_NOT_FOUND', async () => {
    stubApi({ [`GET ${sheetPath}`]: problem(404, 'SHEET_NOT_FOUND') });

    const { result } = renderHookWithClient(() => useSheet(SHEET_ID));

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(isApiError(result.current.error) && result.current.error.code).toBe('SHEET_NOT_FOUND');
  });

  it('creating stores the new sheet and refreshes the campaign’s list', async () => {
    const created = aSheetDetail({ version: 1 });
    const { requests } = stubApi({
      [`GET ${listPath}`]: json(200, { sheets: [] }),
      [`POST ${listPath}`]: json(201, created),
    });
    const { result, queryClient } = renderHookWithClient(() => ({
      list: useCampaignSheets(CAMPAIGN_ID),
      create: useCreateSheet(CAMPAIGN_ID),
    }));
    await waitFor(() => {
      expect(result.current.list.isSuccess).toBe(true);
    });

    await act(() => result.current.create.mutateAsync({ heroName: 'Чемпіон' }));

    expect(requests.find((r) => r.method === 'POST')?.body).toEqual({ heroName: 'Чемпіон' });
    expect(queryClient.getQueryData(sheetKeys.detail(SHEET_ID))).toEqual(created);
    expect(requests.filter((r) => r.method === 'GET' && r.url === listPath)).toHaveLength(2);
  });

  it('the sheet list sits under the campaign, so refreshing the campaign refreshes it', async () => {
    const { requests } = stubApi({ [`GET ${listPath}`]: json(200, { sheets: [] }) });
    const { result, queryClient } = renderHookWithClient(() => useCampaignSheets(CAMPAIGN_ID));
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    await act(() => queryClient.invalidateQueries({ queryKey: sheetKeys.campaign(CAMPAIGN_ID) }));

    expect(requests.filter((r) => r.url === listPath)).toHaveLength(2);
  });

  it('a new power reserve sends the reason, stores the answer and refreshes the list', async () => {
    const saved = aSheetDetail({
      version: 4,
      content: { ...aSheetDetail().content, powerReserve: 3 },
    });
    const { requests } = stubApi({
      [`GET ${listPath}`]: json(200, { sheets: [] }),
      [`PUT ${sheetPath}/power-reserve`]: json(200, saved),
    });
    const { result, queryClient } = renderHookWithClient(() => ({
      list: useCampaignSheets(CAMPAIGN_ID),
      setPowerReserve: useSetPowerReserve(SHEET_ID),
    }));
    await waitFor(() => {
      expect(result.current.list.isSuccess).toBe(true);
    });

    await act(() =>
      result.current.setPowerReserve.mutateAsync({ level: 3, reason: 'Бій з Чемпіоном' }),
    );

    expect(requests.find((r) => r.method === 'PUT')?.body).toEqual({
      level: 3,
      reason: 'Бій з Чемпіоном',
    });
    expect(queryClient.getQueryData(sheetKeys.detail(SHEET_ID))).toEqual(saved);
    expect(requests.filter((r) => r.url === listPath)).toHaveLength(2);
  });

  it('a refused power reserve leaves the cached sheet alone (422 SHEET_ARCHIVED)', async () => {
    stubApi({ [`PUT ${sheetPath}/power-reserve`]: problem(422, 'SHEET_ARCHIVED') });
    const { result, queryClient } = renderHookWithClient(() => useSetPowerReserve(SHEET_ID));
    queryClient.setQueryData(sheetKeys.detail(SHEET_ID), aSheetDetail());

    await act(async () => {
      await result.current.mutateAsync({ level: 4, reason: '' }).catch(() => undefined);
    });

    await waitFor(() => {
      expect(isApiError(result.current.error) && result.current.error.code).toBe('SHEET_ARCHIVED');
    });
    expect(queryClient.getQueryData(sheetKeys.detail(SHEET_ID))).toEqual(aSheetDetail());
  });

  it('assigning sends the player and stores the answer', async () => {
    const assigned = aSheetDetail({ myAccess: 'manage' });
    const { requests } = stubApi({
      [`PUT ${sheetPath}/assignee`]: json(200, assigned),
      [`GET ${listPath}`]: json(200, { sheets: [] }),
    });
    const { result, queryClient } = renderHookWithClient(() => useAssignSheet());

    await act(() =>
      result.current.mutateAsync({ sheetId: SHEET_ID, userId: assigned.assignee?.userId ?? null }),
    );

    expect(requests[0]?.body).toEqual({ userId: assigned.assignee?.userId });
    expect(queryClient.getQueryData(sheetKeys.detail(SHEET_ID))).toEqual(assigned);
  });

  it('deleting forgets the sheet and refreshes the list', async () => {
    const { requests } = stubApi({
      [`DELETE ${sheetPath}`]: new Response(null, { status: 204 }),
      [`GET ${listPath}`]: json(200, { sheets: [] }),
    });
    const { result, queryClient } = renderHookWithClient(() => ({
      list: useCampaignSheets(CAMPAIGN_ID),
      remove: useDeleteSheet(CAMPAIGN_ID),
    }));
    queryClient.setQueryData(sheetKeys.detail(SHEET_ID), aSheetDetail());
    await waitFor(() => {
      expect(result.current.list.isSuccess).toBe(true);
    });

    await act(() => result.current.remove.mutateAsync(SHEET_ID));

    expect(queryClient.getQueryData(sheetKeys.detail(SHEET_ID))).toBeUndefined();
    expect(requests.filter((r) => r.url === listPath)).toHaveLength(2);
  });
});
