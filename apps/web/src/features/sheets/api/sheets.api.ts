import {
  CampaignDetailSchema,
  SheetDetailSchema,
  SheetListResponseSchema,
  type CampaignDetail,
  type CreateSheetRequest,
  type SetPowerReserveRequest,
  type SheetDetail,
  type SheetListResponse,
  type SheetStatus,
  type UpdateSheetRequest,
} from '@meridian/api-schemas';
import { apiRequest, apiRoutes } from '../../../shared/api';

/**
 * `GET /api/campaigns/{campaignId}`: who the viewer is in the campaign and its players, for the
 * Characters panel. Cached under the campaign's own key (`campaignScope`), so the campaign screen
 * and the panel share one request.
 */
export function getCampaign(campaignId: string, signal?: AbortSignal): Promise<CampaignDetail> {
  return apiRequest(apiRoutes.campaign(campaignId), { schema: CampaignDetailSchema, signal });
}

/** `GET /api/campaigns/{campaignId}/sheets`: every sheet for the GM, their own for a player. */
export function listCampaignSheets(
  campaignId: string,
  signal?: AbortSignal,
): Promise<SheetListResponse> {
  return apiRequest(apiRoutes.campaignSheets(campaignId), {
    schema: SheetListResponseSchema,
    signal,
  });
}

/** `POST /api/campaigns/{campaignId}/sheets`. A player's own sheet is assigned to them. */
export function createSheet(campaignId: string, body: CreateSheetRequest): Promise<SheetDetail> {
  return apiRequest(apiRoutes.campaignSheets(campaignId), {
    method: 'POST',
    body,
    schema: SheetDetailSchema,
  });
}

/** `GET /api/sheets/{sheetId}`. */
export function getSheet(sheetId: string, signal?: AbortSignal): Promise<SheetDetail> {
  return apiRequest(apiRoutes.sheet(sheetId), { schema: SheetDetailSchema, signal });
}

/** `PUT /api/sheets/{sheetId}`: the whole content, from `version` (409 when it's stale). */
export function updateSheet(sheetId: string, body: UpdateSheetRequest): Promise<SheetDetail> {
  return apiRequest(apiRoutes.sheet(sheetId), { method: 'PUT', body, schema: SheetDetailSchema });
}

/** `PUT /api/sheets/{sheetId}/power-reserve`: the new level and why, no version. */
export function setPowerReserve(
  sheetId: string,
  body: SetPowerReserveRequest,
): Promise<SheetDetail> {
  return apiRequest(apiRoutes.sheetPowerReserve(sheetId), {
    method: 'PUT',
    body,
    schema: SheetDetailSchema,
  });
}

/** `PUT /api/sheets/{sheetId}/assignee`: a player of the campaign, or `null`. GM only. */
export function assignSheet(sheetId: string, userId: string | null): Promise<SheetDetail> {
  return apiRequest(apiRoutes.sheetAssignee(sheetId), {
    method: 'PUT',
    body: { userId },
    schema: SheetDetailSchema,
  });
}

/** `PUT /api/sheets/{sheetId}/status`: archive or restore. GM only. */
export function setSheetStatus(sheetId: string, status: SheetStatus): Promise<SheetDetail> {
  return apiRequest(apiRoutes.sheetStatus(sheetId), {
    method: 'PUT',
    body: { status },
    schema: SheetDetailSchema,
  });
}

/** `DELETE /api/sheets/{sheetId}`. GM only. */
export function deleteSheet(sheetId: string): Promise<void> {
  return apiRequest(apiRoutes.sheet(sheetId), { method: 'DELETE' });
}
