import { describe, expect, it } from 'vitest';
import {
  CampaignDetailSchema,
  CampaignMemberSchema,
  CreateCampaignRequestSchema,
  InviteCodeRequestSchema,
} from './campaigns.js';

const issues = (name: string) =>
  CreateCampaignRequestSchema.safeParse({ name }).error?.issues.map((i) => i.message) ?? [];

describe('CampaignNameSchema', () => {
  it('campaigns › Campaign name is checked', () => {
    expect(issues('   ')).toEqual(['validation.required']);
    expect(issues('я'.repeat(81))).toEqual(['validation.tooLong']);
    expect(issues('я'.repeat(80))).toEqual([]);
  });

  it('campaigns › Ukrainian campaign name is kept as written', () => {
    expect(CreateCampaignRequestSchema.parse({ name: '  Нові герої  ' }).name).toBe('Нові герої');
  });

  it('counts code points, not UTF-16 units', () => {
    expect(issues('🦸'.repeat(80))).toEqual([]);
  });
});

describe('CampaignDetailSchema', () => {
  const detail = {
    id: '0193f4a0-0000-7000-8000-000000000001',
    name: 'NEW HEROES - MERIDIAN',
    myMembership: 'player',
    members: [
      {
        userId: '0193f4a0-0000-7000-8000-000000000002',
        displayName: 'Ростислав',
        membership: 'gm',
        joinedAt: '2026-12-21T10:00:00.000Z',
      },
    ],
    createdAt: '2026-12-21T10:00:00.000Z',
  };

  it('has an optional invite code', () => {
    expect(CampaignDetailSchema.parse(detail).inviteCode).toBeUndefined();
    expect(CampaignDetailSchema.parse({ ...detail, inviteCode: 'abc' }).inviteCode).toBe('abc');
  });

  it('carries no email for members', () => {
    expect(Object.keys(CampaignMemberSchema.shape)).not.toContain('email');
  });
});

describe('InviteCodeRequestSchema', () => {
  it('accepts base64url codes only', () => {
    expect(InviteCodeRequestSchema.safeParse({ code: 'AbC-_d123' }).success).toBe(true);
    expect(InviteCodeRequestSchema.safeParse({ code: '../etc' }).success).toBe(false);
  });
});
