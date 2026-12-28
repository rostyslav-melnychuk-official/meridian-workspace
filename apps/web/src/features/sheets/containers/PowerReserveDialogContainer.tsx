import { FormProvider } from 'react-hook-form';
import { usePowerReserveDialog } from '../hooks/usePowerReserveDialog';
import { PowerReserveDialog } from '../ui/PowerReserveDialog';

export function PowerReserveDialogContainer() {
  const { form, props } = usePowerReserveDialog();
  return (
    <FormProvider {...form}>
      <PowerReserveDialog {...props} />
    </FormProvider>
  );
}
