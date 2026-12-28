import { campaignScope } from '../../../shared/api';

export const sheetKeys = {
  all: ['sheets'] as const,
  detail: (sheetId: string) => [...sheetKeys.all, 'detail', sheetId] as const,
  /** Under the campaign's scope: refreshing the campaign refreshes its sheets. */
  list: (campaignId: string) => [...campaignScope(campaignId), 'sheets'] as const,
  /** The campaign itself, shared with the campaigns feature. */
  campaign: (campaignId: string) => campaignScope(campaignId),
};
