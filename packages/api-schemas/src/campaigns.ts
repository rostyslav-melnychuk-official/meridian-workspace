import { z } from 'zod';

/** Longest campaign name, in Unicode code points (campaigns spec). */
export const CAMPAIGN_NAME_MAX = 80;

/**
 * A campaign's name: trimmed, 1–80 code points, any language. Errors are message IDs, so the web
 * form shows them translated (frontend-forms). The `game` service applies the same rule.
 */
export const CampaignNameSchema = z
  .string()
  .trim()
  .min(1, { error: 'validation.required' })
  .refine((name) => codePoints(name) <= CAMPAIGN_NAME_MAX, { error: 'validation.tooLong' });

/** Length in Unicode code points, so an emoji or a Cyrillic letter counts once. */
function codePoints(text: string): number {
  return text.match(/./gsu)?.length ?? 0;
}

/** A user's relationship to a campaign (ADR-020): not a permission. */
export const MembershipSchema = z.enum(['gm', 'player']);

export type Membership = z.infer<typeof MembershipSchema>;

/** `POST /api/campaigns`. */
export const CreateCampaignRequestSchema = z
  .object({ name: CampaignNameSchema })
  .meta({ id: 'CreateCampaignRequest' });

export type CreateCampaignRequest = z.infer<typeof CreateCampaignRequestSchema>;

/** `PATCH /api/campaigns/{campaignId}`. */
export const RenameCampaignRequestSchema = z
  .object({ name: CampaignNameSchema })
  .meta({ id: 'RenameCampaignRequest' });

export type RenameCampaignRequest = z.infer<typeof RenameCampaignRequestSchema>;

/** One campaign in the caller's list. */
export const CampaignSummarySchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    myMembership: MembershipSchema,
    memberCount: z.number().int().nonnegative(),
  })
  .meta({ id: 'CampaignSummary' });

export type CampaignSummary = z.infer<typeof CampaignSummarySchema>;

/** `GET /api/campaigns`: the campaigns the caller is a member of, by name. */
export const CampaignListResponseSchema = z
  .object({ campaigns: z.array(CampaignSummarySchema) })
  .meta({ id: 'CampaignList' });

export type CampaignListResponse = z.infer<typeof CampaignListResponseSchema>;

/** One member of a campaign. Never carries an email. */
export const CampaignMemberSchema = z
  .object({
    userId: z.uuid(),
    /** "Unknown user" when identity has no profile for the id. */
    displayName: z.string(),
    avatarUrl: z.url().optional(),
    membership: MembershipSchema,
    joinedAt: z.iso.datetime(),
  })
  .meta({ id: 'CampaignMember' });

export type CampaignMember = z.infer<typeof CampaignMemberSchema>;

/** `GET`, `POST` and `PATCH` of one campaign: the campaign as a member sees it. */
export const CampaignDetailSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    myMembership: MembershipSchema,
    /** GM first, then players by join time. */
    members: z.array(CampaignMemberSchema),
    /** Only for the GM. The invite link is `<origin>/join/<inviteCode>`. */
    inviteCode: z.string().optional(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'CampaignDetail' });

export type CampaignDetail = z.infer<typeof CampaignDetailSchema>;

/** `POST /api/campaigns/{campaignId}/invite-code`: the new code. */
export const InviteCodeResponseSchema = z
  .object({ inviteCode: z.string() })
  .meta({ id: 'InviteCode' });

export type InviteCodeResponse = z.infer<typeof InviteCodeResponseSchema>;

/** `POST /api/invites/preview`: what the invite link leads to. */
export const InvitePreviewSchema = z
  .object({
    campaignId: z.uuid(),
    campaignName: z.string(),
    gmDisplayName: z.string(),
    alreadyMember: z.boolean(),
  })
  .meta({ id: 'InvitePreview' });

export type InvitePreview = z.infer<typeof InvitePreviewSchema>;

/** `POST /api/invites/join`. */
export const JoinCampaignResponseSchema = z
  .object({ campaignId: z.uuid() })
  .meta({ id: 'JoinCampaignResponse' });

export type JoinCampaignResponse = z.infer<typeof JoinCampaignResponseSchema>;

/** Path parameters. */
export const CampaignParamsSchema = z.object({ campaignId: z.uuid() });
export const CampaignMemberParamsSchema = z.object({ campaignId: z.uuid(), userId: z.uuid() });
/**
 * `POST /api/invites/preview` and `POST /api/invites/join`. The code travels in the body, never in
 * an API URL, so request logs and traces (gateway and edge) never hold it. Codes are 22 base64url
 * characters; anything else can't match one.
 */
export const InviteCodeRequestSchema = z
  .object({ code: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/) })
  .meta({ id: 'InviteCodeRequest' });

export type InviteCodeRequest = z.infer<typeof InviteCodeRequestSchema>;

/** Problem `code`s of campaigns (ADR-020). */
export const CampaignErrorCodeSchema = z.enum([
  /** 404: no such campaign, or the caller isn't a member. */
  'CAMPAIGN_NOT_FOUND',
  /** 403: only the campaign's GM may do this. */
  'CAMPAIGN_GM_REQUIRED',
  /** 404: no campaign has this invite code (unknown or regenerated). */
  'INVITE_NOT_FOUND',
  /** 404: the user isn't a member of the campaign. */
  'MEMBER_NOT_FOUND',
  /** 422: the GM can't leave or be removed from their campaign. */
  'GM_CANNOT_LEAVE',
]);

export type CampaignErrorCode = z.infer<typeof CampaignErrorCodeSchema>;
