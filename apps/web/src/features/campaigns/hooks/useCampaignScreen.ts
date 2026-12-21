import { zodResolver } from '@hookform/resolvers/zod';
import { RenameCampaignRequestSchema } from '@meridian/api-schemas';
import { toast } from '@meridian/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useIntl } from 'react-intl';
import { useNavigate, useParams } from 'react-router';
import { isApiError } from '../../../shared/api';
import { applyServerErrors, formLevelErrorId } from '../../../shared/form';
import { useSession } from '../../../shared/hooks/useSession';
import type { MessageId } from '../../../shared/i18n';
import { appPaths } from '../../../shared/lib/app-paths';
import { copyText, currentOrigin } from '../../../shared/lib/browser';
import { toErrorMessageId } from '../../../shared/lib/error-message';
import { toCampaignView } from '../lib/campaigns';
import type { CampaignScreenProps } from '../ui/CampaignScreen';
import {
  useCampaign,
  useRegenerateInviteCode,
  useRemoveMember,
  useRenameCampaign,
} from './campaigns.queries';

/**
 * One campaign (`/campaigns/:campaignId`): members; for the GM the invite link, rename and remove;
 * for a player "Leave campaign". What the viewer may do comes from the response; game decides.
 */
export function useCampaignScreen() {
  const { campaignId = '' } = useParams();
  const intl = useIntl();
  const navigate = useNavigate();
  const { user: me } = useSession();
  const query = useCampaign(campaignId);
  const rename = useRenameCampaign(campaignId);
  const regenerate = useRegenerateInviteCode(campaignId);
  const remove = useRemoveMember(campaignId);
  const [isRenameOpen, setRenameOpen] = useState(false);
  const form = useForm({
    resolver: zodResolver(RenameCampaignRequestSchema),
    defaultValues: { name: '' },
  });

  const toastError = (error: unknown) => {
    const id: MessageId = toErrorMessageId(error) ?? 'error.INTERNAL';
    toast.error(intl.formatMessage({ id }));
  };
  const isNotFound =
    !query.data && isApiError(query.error) && query.error.code === 'CAMPAIGN_NOT_FOUND';
  const campaign = query.data ? toCampaignView(query.data, me?.id, currentOrigin()) : null;

  const props: CampaignScreenProps = {
    isLoading: query.isPending,
    isNotFound,
    errorMessageId: query.data || isNotFound ? null : toErrorMessageId(query.error),
    campaign,
    campaignsHref: appPaths.campaigns,
    onRetry: () => void query.refetch(),
    onCopyInvite: () => {
      if (!campaign?.inviteUrl) return;
      copyText(campaign.inviteUrl).then(
        () => toast.success(intl.formatMessage({ id: 'campaigns.invite.copied' })),
        () => toast.error(intl.formatMessage({ id: 'campaigns.invite.copyFailed' })),
      );
    },
    onRegenerateInvite: () => {
      regenerate.mutate(undefined, {
        onSuccess: () => toast.success(intl.formatMessage({ id: 'campaigns.invite.regenerated' })),
        onError: toastError,
      });
    },
    isRegenerating: regenerate.isPending,
    rename: {
      open: isRenameOpen,
      onOpenChange: (open) => {
        if (open) {
          form.reset({ name: query.data?.name ?? '' });
          rename.reset();
        }
        setRenameOpen(open);
      },
      onSubmit: (event) =>
        void form.handleSubmit(({ name }) => {
          rename.mutate(name, {
            onSuccess: () => {
              setRenameOpen(false);
            },
            onError: (error) => applyServerErrors(form, error),
          });
        })(event),
      isSubmitting: rename.isPending,
      formErrorId: formLevelErrorId(rename.error),
    },
    onRemoveMember: (userId) => {
      remove.mutate({ userId, leaving: false }, { onError: toastError });
    },
    onLeave: () => {
      if (!me) return;
      remove.mutate(
        { userId: me.id, leaving: true },
        {
          // The campaign isn't refetched (it would be 404 now); its cache goes when the screen does.
          onSuccess: () => void navigate(appPaths.campaigns),
          onError: toastError,
        },
      );
    },
    removingUserId: remove.isPending ? remove.variables.userId : null,
  };
  return { form, props };
}
