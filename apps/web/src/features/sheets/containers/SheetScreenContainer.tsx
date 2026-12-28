import { FormProvider } from 'react-hook-form';
import { useSheetScreen } from '../hooks/useSheetScreen';
import { SheetScreen } from '../ui/SheetScreen';
import { PowerReserveDialogContainer } from './PowerReserveDialogContainer';

export function SheetScreenContainer() {
  const { form, props } = useSheetScreen();
  return (
    <FormProvider {...form}>
      <SheetScreen {...props} powerReserveAction={<PowerReserveDialogContainer />} />
    </FormProvider>
  );
}
