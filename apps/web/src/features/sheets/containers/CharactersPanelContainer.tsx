import { FormProvider } from 'react-hook-form';
import { useCharactersPanel } from '../hooks/useCharactersPanel';
import { CharactersPanel } from '../ui/CharactersPanel';

export function CharactersPanelContainer() {
  const { form, props } = useCharactersPanel();
  return (
    <FormProvider {...form}>
      <CharactersPanel {...props} />
    </FormProvider>
  );
}
