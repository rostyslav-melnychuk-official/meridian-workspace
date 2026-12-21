import type { CreateSheetRequest, SheetDetail, SheetStatus } from '@meridian/api-schemas';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  assignSheet,
  createSheet,
  deleteSheet,
  getCampaign,
  getSheet,
  listCampaignSheets,
  setPowerReserve,
  setSheetStatus,
  updateSheet,
} from '../api/sheets.api';
import { sheetKeys } from './query-keys';

// Server state of sheets (frontend-data §2). Screen hooks build on these and return view values.

/** The campaign the sheets belong to (shared cache entry with the campaign screen). */
export function useSheetsCampaign(campaignId: string) {
  return useQuery({
    queryKey: sheetKeys.campaign(campaignId),
    queryFn: ({ signal }) => getCampaign(campaignId, signal),
  });
}

export function useCampaignSheets(campaignId: string) {
  return useQuery({
    queryKey: sheetKeys.list(campaignId),
    queryFn: ({ signal }) => listCampaignSheets(campaignId, signal),
  });
}

export function useSheet(sheetId: string) {
  return useQuery({
    queryKey: sheetKeys.detail(sheetId),
    queryFn: ({ signal }) => getSheet(sheetId, signal),
  });
}

/** A changed sheet: store it, and refresh its campaign's list (names, assignee, status). */
async function storeSheet(queryClient: QueryClient, sheet: SheetDetail) {
  queryClient.setQueryData(sheetKeys.detail(sheet.id), sheet);
  await queryClient.invalidateQueries({ queryKey: sheetKeys.list(sheet.campaignId) });
}

export function useCreateSheet(campaignId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateSheetRequest) => createSheet(campaignId, body),
    onSuccess: (created) => storeSheet(queryClient, created),
  });
}

/** Saves the whole content from a version; a stale version is a 409 the form shows. */
export function useUpdateSheet(sheetId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Parameters<typeof updateSheet>[1]) => updateSheet(sheetId, body),
    onSuccess: (saved) => storeSheet(queryClient, saved),
  });
}

/**
 * One tap on the power reserve: shown at once (optimistic), rolled back if the server refuses
 * (frontend-data). Taps on one sheet run one after another (a mutation scope), so they reach the
 * server in order; only the last tap's answer is stored, so earlier answers don't flicker back.
 */
export function useSetPowerReserve(sheetId: string) {
  const queryClient = useQueryClient();
  const detailKey = sheetKeys.detail(sheetId);
  const mutationKey = sheetKeys.powerReserve(sheetId);
  const isLastTap = () => queryClient.isMutating({ mutationKey }) <= 1;
  return useMutation({
    mutationKey,
    scope: { id: mutationKey.join('/') },
    mutationFn: (level: number) => setPowerReserve(sheetId, level),
    onMutate: async (level) => {
      await queryClient.cancelQueries({ queryKey: detailKey });
      const previous = queryClient.getQueryData<SheetDetail>(detailKey);
      queryClient.setQueryData<SheetDetail>(
        detailKey,
        (sheet) => sheet && { ...sheet, content: { ...sheet.content, powerReserve: level } },
      );
      return { previous };
    },
    onError: (_error, _level, context) => {
      if (context?.previous) queryClient.setQueryData(detailKey, context.previous);
    },
    onSuccess: async (sheet) => {
      if (isLastTap()) await storeSheet(queryClient, sheet);
    },
  });
}

// GM actions from the Characters panel act on any row, so they take the sheet id per call.

export function useAssignSheet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sheetId, userId }: { sheetId: string; userId: string | null }) =>
      assignSheet(sheetId, userId),
    onSuccess: (sheet) => storeSheet(queryClient, sheet),
  });
}

export function useSetSheetStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sheetId, status }: { sheetId: string; status: SheetStatus }) =>
      setSheetStatus(sheetId, status),
    onSuccess: (sheet) => storeSheet(queryClient, sheet),
  });
}

export function useDeleteSheet(campaignId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sheetId: string) => deleteSheet(sheetId),
    onSuccess: async (_data, sheetId) => {
      queryClient.removeQueries({ queryKey: sheetKeys.detail(sheetId) });
      await queryClient.invalidateQueries({ queryKey: sheetKeys.list(campaignId) });
    },
  });
}
