import type { CampaignDetail } from '@meridian/api-schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createCampaign,
  getCampaign,
  joinCampaign,
  listCampaigns,
  previewInvite,
  regenerateInviteCode,
  removeMember,
  renameCampaign,
} from '../api/campaigns.api';
import { campaignKeys } from './query-keys';

// Server state of campaigns (frontend-data §2). Screen hooks build on these and return view values.

export function useCampaigns() {
  return useQuery({
    queryKey: campaignKeys.list(),
    queryFn: ({ signal }) => listCampaigns(signal),
  });
}

export function useCampaign(campaignId: string) {
  return useQuery({
    queryKey: campaignKeys.detail(campaignId),
    queryFn: ({ signal }) => getCampaign(campaignId, signal),
  });
}

/** The invite preview. A POST (the code stays out of URLs) that changes nothing, so a query. */
export function useInvite(code: string) {
  return useQuery({
    queryKey: campaignKeys.invite(code),
    queryFn: ({ signal }) => previewInvite(code, signal),
  });
}

export function useCreateCampaign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => createCampaign(name),
    onSuccess: async (created) => {
      queryClient.setQueryData(campaignKeys.detail(created.id), created);
      await queryClient.invalidateQueries({ queryKey: campaignKeys.list() });
    },
  });
}

export function useRenameCampaign(campaignId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => renameCampaign(campaignId, name),
    onSuccess: async (renamed) => {
      queryClient.setQueryData(campaignKeys.detail(campaignId), renamed);
      await queryClient.invalidateQueries({ queryKey: campaignKeys.list() });
    },
  });
}

export function useRegenerateInviteCode(campaignId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => regenerateInviteCode(campaignId),
    onSuccess: ({ inviteCode }) => {
      queryClient.setQueryData<CampaignDetail>(
        campaignKeys.detail(campaignId),
        (campaign) => campaign && { ...campaign, inviteCode },
      );
    },
  });
}

/**
 * Removes a player, or leaves (`leaving`, with the caller's own id). After leaving, the campaign
 * isn't refetched: the caller can't see it any more, and the screen moves away.
 */
export function useRemoveMember(campaignId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId }: { userId: string; leaving: boolean }) =>
      removeMember(campaignId, userId),
    onSuccess: async (_data, { leaving }) => {
      await queryClient.invalidateQueries({ queryKey: campaignKeys.list() });
      if (!leaving)
        await queryClient.invalidateQueries({ queryKey: campaignKeys.detail(campaignId) });
    },
  });
}

export function useJoinCampaign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => joinCampaign(code),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: campaignKeys.all });
    },
  });
}
