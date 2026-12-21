import { FormProvider } from 'react-hook-form';
import { useCampaignScreen } from '../hooks/useCampaignScreen';
import { CampaignScreen } from '../ui/CampaignScreen';

export function CampaignScreenContainer() {
  const { form, props } = useCampaignScreen();
  return (
    <FormProvider {...form}>
      <CampaignScreen {...props} />
    </FormProvider>
  );
}
