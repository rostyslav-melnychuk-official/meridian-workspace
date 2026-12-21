import { campaignScope } from '../../../shared/api';

export const campaignKeys = {
  all: ['campaigns'] as const,
  list: () => [...campaignKeys.all, 'list'] as const,
  /** Also the prefix of the campaign's sheets (`campaignScope`). */
  detail: (campaignId: string) => campaignScope(campaignId),
  invite: (code: string) => [...campaignKeys.all, 'invite', code] as const,
};
