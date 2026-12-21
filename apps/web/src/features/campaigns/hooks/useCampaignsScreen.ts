import { zodResolver } from '@hookform/resolvers/zod';
import { CreateCampaignRequestSchema } from '@meridian/api-schemas';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { applyServerErrors, formLevelErrorId } from '../../../shared/form';
import { useCan } from '../../../shared/hooks/useCan';
import { appPaths } from '../../../shared/lib/app-paths';
import { toErrorMessageId } from '../../../shared/lib/error-message';
import { toCampaignCard } from '../lib/campaigns';
import type { CampaignsScreenProps } from '../ui/CampaignsScreen';
import { useCampaigns, useCreateCampaign } from './campaigns.queries';

/**
 * The Campaigns screen: the caller's campaigns, and "New campaign" for holders of
 * `game.campaign.create` (display only; game decides). Creating opens the new campaign.
 */
export function useCampaignsScreen() {
  const navigate = useNavigate();
  const query = useCampaigns();
  const create = useCreateCampaign();
  const canCreate = useCan('game.campaign.create');
  const [isCreateOpen, setCreateOpen] = useState(false);
  const form = useForm({
    resolver: zodResolver(CreateCampaignRequestSchema),
    defaultValues: { name: '' },
  });

  const props: CampaignsScreenProps = {
    isLoading: query.isPending,
    errorMessageId: query.data ? null : toErrorMessageId(query.error),
    campaigns: query.data?.campaigns.map(toCampaignCard) ?? [],
    onRetry: () => void query.refetch(),
    canCreate,
    create: {
      open: isCreateOpen,
      onOpenChange: (open) => {
        if (open) {
          form.reset({ name: '' });
          create.reset();
        }
        setCreateOpen(open);
      },
      onSubmit: (event) =>
        void form.handleSubmit(({ name }) => {
          create.mutate(name, {
            onSuccess: (created) => {
              setCreateOpen(false);
              void navigate(appPaths.campaign(created.id));
            },
            onError: (error) => applyServerErrors(form, error),
          });
        })(event),
      isSubmitting: create.isPending,
      formErrorId: formLevelErrorId(create.error),
    },
  };
  return { form, props };
}
