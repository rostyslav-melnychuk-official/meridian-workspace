import { useNavigate, useParams } from 'react-router';
import { isApiError } from '../../../shared/api';
import { appPaths } from '../../../shared/lib/app-paths';
import { contentLang } from '../../../shared/lib/content-lang';
import { toErrorMessageId } from '../../../shared/lib/error-message';
import type { JoinScreenProps } from '../ui/JoinScreen';
import { useInvite, useJoinCampaign } from './campaigns.queries';

/** A code no campaign has, or one that can't be a code at all: the link doesn't work. */
function isDeadLink(error: unknown): boolean {
  return (
    isApiError(error) && (error.code === 'INVITE_NOT_FOUND' || error.code === 'VALIDATION_FAILED')
  );
}

/**
 * `/join/:code`: what the invite leads to and "Join campaign"; joining (again) opens the campaign.
 * Behind `<RequireSession>`, which brings a signed-out visitor back here after sign-in.
 */
export function useJoinScreen(): JoinScreenProps {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const query = useInvite(code);
  const join = useJoinCampaign();
  const isInvalid = (!query.data && isDeadLink(query.error)) || isDeadLink(join.error);
  const invite = query.data;

  return {
    isLoading: query.isPending,
    isInvalid,
    errorMessageId: isInvalid
      ? null
      : invite
        ? toErrorMessageId(join.error)
        : toErrorMessageId(query.error),
    invite: invite
      ? {
          campaignName: invite.campaignName,
          campaignNameLang: contentLang(invite.campaignName),
          gmName: invite.gmDisplayName,
          gmNameLang: contentLang(invite.gmDisplayName),
          alreadyMember: invite.alreadyMember,
          campaignHref: appPaths.campaign(invite.campaignId),
        }
      : null,
    campaignsHref: appPaths.campaigns,
    onRetry: () => void query.refetch(),
    onJoin: () => {
      join.mutate(code, {
        onSuccess: ({ campaignId }) => void navigate(appPaths.campaign(campaignId)),
      });
    },
    isJoining: join.isPending,
  };
}
