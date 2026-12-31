import { SheetContentSchema } from '@meridian/api-schemas';
import { zodResolver } from '@hookform/resolvers/zod';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { SignInScreen } from '../features/auth/ui/SignInScreen';
import { toFormValues } from '../features/sheets/lib/sheets';
import { SheetEditForm } from '../features/sheets/ui/SheetEditForm';
import { AppIntlProvider } from '../shared/i18n';
import { aSheetDetail } from '../test/fixtures';
import { LanguageSwitchContainer } from './LanguageSwitchContainer';

/** A screen under the header switch, as an English browser opens it. */
function renderWithSwitch(screenUnderTest: ReactNode) {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US']);
  return render(
    <AppIntlProvider>
      <LanguageSwitchContainer />
      {screenUnderTest}
    </AppIntlProvider>,
  );
}

function EditForm({ onValid }: { onValid: () => void }) {
  const form = useForm({
    resolver: zodResolver(SheetContentSchema),
    defaultValues: toFormValues(aSheetDetail()),
  });
  return (
    <FormProvider {...form}>
      <SheetEditForm
        onSubmit={(event) => void form.handleSubmit(onValid)(event)}
        onCancel={vi.fn()}
        isSubmitting={false}
        formErrorId={null}
        isConflict={false}
        onReload={vi.fn()}
        isReloading={false}
      />
    </FormProvider>
  );
}

describe('language switch', () => {
  it('localization › Signed-out visitor switches', async () => {
    renderWithSwitch(
      <SignInScreen errorMessageId={null} isRedirecting={false} onSignIn={vi.fn()} />,
    );
    const offer = screen.getByRole('button', { name: 'Українська' });
    expect(offer).toHaveTextContent('УКР');
    expect(offer).toHaveAttribute('lang', 'uk');

    await userEvent.click(offer);

    expect(screen.getByRole('heading', { level: 1, name: 'Вхід' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('lang', 'en');
  });

  it('localization › Switching keeps unsaved input', async () => {
    const onValid = vi.fn();
    renderWithSwitch(<EditForm onValid={onValid} />);
    const realName = screen.getByLabelText('Real name');
    await userEvent.clear(realName);
    await userEvent.type(realName, 'Рен');

    await userEvent.click(screen.getByRole('button', { name: 'Українська' }));

    expect(screen.getByLabelText('Справжнє імʼя')).toBe(realName);
    expect(realName).toHaveValue('Рен');
    expect(onValid).not.toHaveBeenCalled();
  });
});
