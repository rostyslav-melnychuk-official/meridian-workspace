import type { ReactNode } from 'react';
import { FormProvider } from 'react-hook-form';
import { useCampaignScreen } from '../hooks/useCampaignScreen';
import { CampaignScreen } from '../ui/CampaignScreen';

export function CampaignScreenContainer({ charactersPanel }: { charactersPanel?: ReactNode }) {
  const { form, props } = useCampaignScreen();
  return (
    <FormProvider {...form}>
      <CampaignScreen {...props} charactersPanel={charactersPanel} />
    </FormProvider>
  );
}
