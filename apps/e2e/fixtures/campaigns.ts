import {
  CampaignDetailSchema,
  CampaignListResponseSchema,
  InvitePreviewSchema,
  JoinCampaignResponseSchema,
} from '@meridian/api-schemas';
import { expect, type APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { fromTheApp } from './auth.js';

/** A campaign name of its own for one test, in Ukrainian like the real campaign. */
export function uniqueCampaignName(): string {
  return `Нові герої ${randomUUID().slice(0, 6)}`;
}

/** Creates a campaign as the user of `request` (who needs `game.campaign.create`). */
export async function createCampaign(
  request: APIRequestContext,
  baseURL: string | undefined,
  name = uniqueCampaignName(),
) {
  const res = await request.post('/api/campaigns', {
    headers: fromTheApp(baseURL),
    data: { name },
  });
  expect(res.status(), await res.text()).toBe(201);
  return CampaignDetailSchema.parse(await res.json());
}

export async function getCampaign(request: APIRequestContext, campaignId: string) {
  return request.get(`/api/campaigns/${campaignId}`);
}

export async function listCampaigns(request: APIRequestContext) {
  const res = await request.get('/api/campaigns');
  expect(res.status()).toBe(200);
  return CampaignListResponseSchema.parse(await res.json()).campaigns;
}

/** `POST /api/invites/preview`: the raw response, for status checks. */
export function previewInvite(
  request: APIRequestContext,
  baseURL: string | undefined,
  code: string,
) {
  return request.post('/api/invites/preview', { headers: fromTheApp(baseURL), data: { code } });
}

export async function previewOf(
  request: APIRequestContext,
  baseURL: string | undefined,
  code: string,
) {
  const res = await previewInvite(request, baseURL, code);
  expect(res.status()).toBe(200);
  return InvitePreviewSchema.parse(await res.json());
}

/** `POST /api/invites/join`: the raw response. */
export function joinWith(request: APIRequestContext, baseURL: string | undefined, code: string) {
  return request.post('/api/invites/join', { headers: fromTheApp(baseURL), data: { code } });
}

/** Joins and returns the campaign id. */
export async function join(request: APIRequestContext, baseURL: string | undefined, code: string) {
  const res = await joinWith(request, baseURL, code);
  expect(res.status()).toBe(200);
  return JoinCampaignResponseSchema.parse(await res.json()).campaignId;
}

export function removeMember(
  request: APIRequestContext,
  baseURL: string | undefined,
  campaignId: string,
  userId: string,
) {
  return request.delete(`/api/campaigns/${campaignId}/members/${userId}`, {
    headers: fromTheApp(baseURL),
  });
}
