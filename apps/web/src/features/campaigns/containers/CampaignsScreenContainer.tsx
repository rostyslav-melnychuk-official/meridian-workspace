import { FormProvider } from 'react-hook-form';
import { useCampaignsScreen } from '../hooks/useCampaignsScreen';
import { CampaignsScreen } from '../ui/CampaignsScreen';

export function CampaignsScreenContainer() {
  const { form, props } = useCampaignsScreen();
  return (
    <FormProvider {...form}>
      <CampaignsScreen {...props} />
    </FormProvider>
  );
}
