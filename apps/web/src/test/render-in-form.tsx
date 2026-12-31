import { zodResolver } from '@hookform/resolvers/zod';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { FormProvider, useForm, type DefaultValues, type FieldValues } from 'react-hook-form';
import { vi } from 'vitest';
import type { ZodType } from 'zod';
import type { Language } from '../shared/i18n';
import { TestIntlProvider } from './TestIntlProvider';

/**
 * Renders form UI or a form component inside a real form, set up like the form hook does: the
 * api-schema's resolver, `FormProvider`, and a spy as the valid-submit handler (frontend-testing).
 */
export function renderInForm<T extends FieldValues>(
  ui: (props: { onSubmit: () => void }) => ReactElement,
  {
    schema,
    defaultValues,
    language = 'en',
  }: { schema: ZodType<T, T>; defaultValues?: DefaultValues<T>; language?: Language },
) {
  const onValid = vi.fn<(values: T) => void>();
  let form: ReturnType<typeof useForm<T>> | undefined;
  function Harness() {
    const f = useForm<T>({
      resolver: zodResolver(schema),
      ...(defaultValues && { defaultValues }),
    });
    form = f;
    return (
      <FormProvider {...f}>
        {ui({
          onSubmit: () =>
            void f.handleSubmit((values) => {
              onValid(values);
            })(),
        })}
      </FormProvider>
    );
  }
  const result = render(
    <TestIntlProvider language={language}>
      <Harness />
    </TestIntlProvider>,
  );
  return {
    ...result,
    onValid,
    /** The live form, e.g. to `setError` as the server would. */
    get form() {
      if (!form) throw new Error('form not rendered');
      return form;
    },
  };
}
