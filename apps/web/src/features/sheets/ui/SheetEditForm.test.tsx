import { SheetContentSchema } from '@meridian/api-schemas';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Language } from '../../../shared/i18n';
import { aSheetDetail } from '../../../test/fixtures';
import { renderInForm } from '../../../test/render-in-form';
import { toFormValues } from '../lib/sheets';
import { SheetEditForm, type SheetEditFormProps } from './SheetEditForm';

const base: SheetEditFormProps = {
  onSubmit: vi.fn(),
  onCancel: vi.fn(),
  isSubmitting: false,
  formErrorId: null,
  isConflict: false,
  onReload: vi.fn(),
  isReloading: false,
};

function renderForm(props: Partial<SheetEditFormProps> = {}, language: Language = 'en') {
  return renderInForm(
    ({ onSubmit }) => <SheetEditForm {...base} onSubmit={onSubmit} {...props} />,
    {
      schema: SheetContentSchema,
      defaultValues: toFormValues(aSheetDetail()),
      language,
    },
  );
}

describe('SheetEditForm', () => {
  it('holds every field of the sheet, filled in', () => {
    const { container } = renderForm();

    expect(screen.getByLabelText('Hero name')).toHaveValue('Чемпіон');
    expect(screen.getByLabelText('Real name')).toHaveValue('Рен Оказакі');
    expect(screen.getByRole('spinbutton', { name: 'Tactician' })).toHaveAttribute(
      'aria-valuetext',
      '−1',
    );
    expect(screen.getByLabelText('Origin')).toHaveValue(
      'Вижив після аварії на Меридіані.\nТепер чує, як гуде місто.',
    );
    expect(screen.getByRole('textbox', { name: 'Signature moves, item 2' })).toHaveValue(
      'Leap of faith',
    );
    expect(screen.getByRole('textbox', { name: 'Allies and enemies, item 1' })).toHaveValue(
      'Тактик (друг)',
    );
    expect(container).toMatchSnapshot();
  });

  it('character-sheets › Edit form follows the sheet', () => {
    renderForm();

    const inOrder = [
      screen.getByLabelText('Hero name'),
      screen.getByLabelText('Real name'),
      screen.getByRole('group', { name: 'Stats' }),
      screen.getByRole('textbox', { name: 'Signature moves, item 1' }),
      screen.getByLabelText('Abilities'),
      screen.getByLabelText('Limitations'),
      screen.getByRole('textbox', { name: 'Allies and enemies, item 1' }),
      screen.getByLabelText('Origin'),
    ];
    for (const [i, field] of inOrder.entries()) {
      const next = inOrder[i + 1];
      if (next) {
        expect(field.compareDocumentPosition(next)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      }
    }
  });

  it('character-sheets › Player edits a sheet assigned to them (typed values are submitted)', async () => {
    const { onValid } = renderForm();

    await userEvent.clear(screen.getByLabelText('Real name'));
    await userEvent.type(screen.getByLabelText('Real name'), 'Рен');
    await userEvent.click(screen.getByRole('button', { name: 'Increase Brawler' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add a move' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Signature moves, item 3' }), 'Щит');
    await userEvent.click(screen.getByRole('button', { name: 'Save sheet' }));

    expect(onValid).toHaveBeenCalledWith(
      expect.objectContaining({
        realName: 'Рен',
        brawler: 4,
        powerReserve: 2,
        signatureMoves: ['Удар грому', 'Leap of faith', 'Щит'],
      }),
    );
  });

  it('shows a validation error and doesn’t submit', async () => {
    const { onValid, container } = renderForm();

    await userEvent.clear(screen.getByLabelText('Hero name'));
    await userEvent.click(screen.getByRole('button', { name: 'Save sheet' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Fill this in.');
    expect(screen.getByLabelText('Hero name')).toHaveAttribute('aria-invalid', 'true');
    expect(onValid).not.toHaveBeenCalled();
    expect(container).toMatchSnapshot();
  });

  it('character-sheets › Version conflict on save (says so, offers reload, keeps the input)', async () => {
    const onReload = vi.fn();
    const { container } = renderForm({
      formErrorId: 'error.SHEET_VERSION_CONFLICT',
      isConflict: true,
      onReload,
    });

    await userEvent.type(screen.getByLabelText('Real name'), ' (secret)');
    expect(screen.getByRole('alert')).toHaveTextContent('Someone else saved this sheet');
    expect(screen.getByLabelText('Real name')).toHaveValue('Рен Оказакі (secret)');
    await userEvent.click(screen.getByRole('button', { name: 'Reload sheet' }));
    expect(onReload).toHaveBeenCalled();
    expect(container).toMatchSnapshot();
  });

  it('shows a server error on the field it belongs to', () => {
    const { form } = renderForm();

    act(() => {
      form.setError('signatureMoves.1', { type: 'server', message: 'validation.tooLong' });
    });

    expect(
      screen.getByRole('textbox', { name: 'Signature moves, item 2' }),
    ).toHaveAccessibleDescription('Too long.');
  });

  it('disables saving while it saves, and cancels', async () => {
    const onCancel = vi.fn();
    renderForm({ isSubmitting: true, onCancel });

    expect(screen.getByRole('button', { name: 'Save sheet' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
  });

  it('localization › Refusal in Ukrainian', async () => {
    const { onValid } = renderForm(
      { formErrorId: 'error.SHEET_VERSION_CONFLICT', isConflict: true },
      'uk',
    );
    const realName = screen.getByLabelText('Справжнє імʼя');
    await userEvent.clear(realName);
    await userEvent.type(realName, 'Рен');

    expect(screen.getByRole('alert')).toHaveTextContent('хтось інший зберіг цей аркуш');
    expect(screen.getByRole('button', { name: 'Оновити аркуш' })).toBeInTheDocument();
    expect(realName).toHaveValue('Рен');
    expect(onValid).not.toHaveBeenCalled();
  });

  it('localization › Form validation in Ukrainian', async () => {
    const { onValid } = renderForm({}, 'uk');

    await userEvent.clear(screen.getByLabelText('Геройське імʼя'));
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти аркуш' }));

    expect(await screen.findByText('Заповніть це поле.')).toBeInTheDocument();
    expect(onValid).not.toHaveBeenCalled();
  });
});
