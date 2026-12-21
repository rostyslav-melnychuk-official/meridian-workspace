import {
  CampaignDetailSchema,
  CampaignListResponseSchema,
  InviteCodeResponseSchema,
  InvitePreviewSchema,
  JoinCampaignResponseSchema,
  type CampaignDetail,
  type CampaignListResponse,
  type InviteCodeResponse,
  type InvitePreview,
  type JoinCampaignResponse,
} from '@meridian/api-schemas';
import { apiRequest, apiRoutes } from '../../../shared/api';

/** `GET /api/campaigns`: the caller's campaigns, by name. */
export function listCampaigns(signal?: AbortSignal): Promise<CampaignListResponse> {
  return apiRequest(apiRoutes.campaigns(), { schema: CampaignListResponseSchema, signal });
}

/** `POST /api/campaigns`: the caller becomes the GM. */
export function createCampaign(name: string): Promise<CampaignDetail> {
  return apiRequest(apiRoutes.campaigns(), {
    method: 'POST',
    body: { name },
    schema: CampaignDetailSchema,
  });
}

/** `GET /api/campaigns/{campaignId}`. */
export function getCampaign(campaignId: string, signal?: AbortSignal): Promise<CampaignDetail> {
  return apiRequest(apiRoutes.campaign(campaignId), { schema: CampaignDetailSchema, signal });
}

/** `PATCH /api/campaigns/{campaignId}`. GM only. */
export function renameCampaign(campaignId: string, name: string): Promise<CampaignDetail> {
  return apiRequest(apiRoutes.campaign(campaignId), {
    method: 'PATCH',
    body: { name },
    schema: CampaignDetailSchema,
  });
}

/** `POST /api/campaigns/{campaignId}/invite-code`. GM only; the old link stops working. */
export function regenerateInviteCode(campaignId: string): Promise<InviteCodeResponse> {
  return apiRequest(apiRoutes.campaignInviteCode(campaignId), {
    method: 'POST',
    schema: InviteCodeResponseSchema,
  });
}

/** `DELETE /api/campaigns/{campaignId}/members/{userId}`: remove a player, or leave. */
export function removeMember(campaignId: string, userId: string): Promise<void> {
  return apiRequest(apiRoutes.campaignMember(campaignId, userId), { method: 'DELETE' });
}

/** `POST /api/invites/preview`: what the invite link leads to. */
export function previewInvite(code: string, signal?: AbortSignal): Promise<InvitePreview> {
  return apiRequest(apiRoutes.invitePreview(), {
    method: 'POST',
    body: { code },
    schema: InvitePreviewSchema,
    signal,
  });
}

/** `POST /api/invites/join`. Joining again changes nothing. */
export function joinCampaign(code: string): Promise<JoinCampaignResponse> {
  return apiRequest(apiRoutes.inviteJoin(), {
    method: 'POST',
    body: { code },
    schema: JoinCampaignResponseSchema,
  });
}
