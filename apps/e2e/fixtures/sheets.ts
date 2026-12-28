import {
  SheetDetailSchema,
  SheetListResponseSchema,
  type CreateSheetRequest,
  type SheetContentInput,
  type SheetStatus,
} from '@meridian/api-schemas';
import { expect, type APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { fromTheApp } from './auth.js';
import { createCampaign, join } from './campaigns.js';

/**
 * Character sheets through the public API (character-sheets spec). Helpers named for the action
 * check its status and return the parsed body; `…Res` variants return the raw response, for tests
 * of refusals.
 */

/** A hero name of its own for one test, in Ukrainian like the real campaign. */
export function uniqueHeroName(): string {
  return `Чемпіон ${randomUUID().slice(0, 6)}`;
}

/** A campaign run by `gm` with each of `players` joined through the invite link. */
export async function campaignWith(
  gm: APIRequestContext,
  baseURL: string | undefined,
  ...players: APIRequestContext[]
) {
  const campaign = await createCampaign(gm, baseURL);
  for (const player of players) await join(player, baseURL, campaign.inviteCode ?? '');
  return campaign;
}

export function createSheetRes(
  request: APIRequestContext,
  baseURL: string | undefined,
  campaignId: string,
  body: CreateSheetRequest = { heroName: uniqueHeroName() },
) {
  return request.post(`/api/campaigns/${campaignId}/sheets`, {
    headers: fromTheApp(baseURL),
    data: body,
  });
}

/** Creates a sheet as the user of `request` (the GM, or a player for their own). */
export async function createSheet(
  request: APIRequestContext,
  baseURL: string | undefined,
  campaignId: string,
  body?: CreateSheetRequest,
) {
  const res = await createSheetRes(request, baseURL, campaignId, body);
  expect(res.status(), await res.text()).toBe(201);
  return SheetDetailSchema.parse(await res.json());
}

export function getSheetRes(request: APIRequestContext, sheetId: string) {
  return request.get(`/api/sheets/${sheetId}`);
}

export async function getSheet(request: APIRequestContext, sheetId: string) {
  const res = await getSheetRes(request, sheetId);
  expect(res.status(), await res.text()).toBe(200);
  return SheetDetailSchema.parse(await res.json());
}

export function listSheetsRes(request: APIRequestContext, campaignId: string) {
  return request.get(`/api/campaigns/${campaignId}/sheets`);
}

export async function listSheets(request: APIRequestContext, campaignId: string) {
  const res = await listSheetsRes(request, campaignId);
  expect(res.status(), await res.text()).toBe(200);
  return SheetListResponseSchema.parse(await res.json()).sheets;
}

export function updateSheetRes(
  request: APIRequestContext,
  baseURL: string | undefined,
  sheetId: string,
  version: number,
  content: SheetContentInput,
) {
  return request.put(`/api/sheets/${sheetId}`, {
    headers: fromTheApp(baseURL),
    data: { version, content },
  });
}

export function setPowerReserveRes(
  request: APIRequestContext,
  baseURL: string | undefined,
  sheetId: string,
  level: number,
  reason?: string,
) {
  return request.put(`/api/sheets/${sheetId}/power-reserve`, {
    headers: fromTheApp(baseURL),
    data: { level, reason },
  });
}

export function assignSheetRes(
  request: APIRequestContext,
  baseURL: string | undefined,
  sheetId: string,
  userId: string | null,
) {
  return request.put(`/api/sheets/${sheetId}/assignee`, {
    headers: fromTheApp(baseURL),
    data: { userId },
  });
}

/** Assigns as the GM of `request`; `null` unassigns. */
export async function assignSheet(
  request: APIRequestContext,
  baseURL: string | undefined,
  sheetId: string,
  userId: string | null,
) {
  const res = await assignSheetRes(request, baseURL, sheetId, userId);
  expect(res.status(), await res.text()).toBe(200);
  return SheetDetailSchema.parse(await res.json());
}

export function setSheetStatusRes(
  request: APIRequestContext,
  baseURL: string | undefined,
  sheetId: string,
  status: SheetStatus,
) {
  return request.put(`/api/sheets/${sheetId}/status`, {
    headers: fromTheApp(baseURL),
    data: { status },
  });
}

export function deleteSheetRes(
  request: APIRequestContext,
  baseURL: string | undefined,
  sheetId: string,
) {
  return request.delete(`/api/sheets/${sheetId}`, { headers: fromTheApp(baseURL) });
}
