import { SetPowerReserveRequestSchema } from '@meridian/api-schemas';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderInForm } from '../../../test/render-in-form';
import { PowerReserveDialog, type PowerReserveDialogProps } from './PowerReserveDialog';

const base: PowerReserveDialogProps = {
  open: true,
  onOpenChange: vi.fn(),
  level: 1,
  onLevelChange: vi.fn(),
  canSave: false,
  onSubmit: vi.fn(),
  isSubmitting: false,
  formErrorId: null,
};

function renderDialog(props: Partial<PowerReserveDialogProps> = {}, reason = '') {
  return renderInForm(
    ({ onSubmit }) => <PowerReserveDialog {...base} onSubmit={onSubmit} {...props} />,
    {
      schema: SetPowerReserveRequestSchema,
      defaultValues: { level: props.level ?? 1, reason },
    },
  );
}

const dialog = () => screen.getByRole('dialog', { name: 'Change power reserve' });

describe('PowerReserveDialog', () => {
  it('opens from the "Change" button', async () => {
    const onOpenChange = vi.fn();
    renderDialog({ open: false, onOpenChange });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Change' }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it('character-sheets › Save needs a different level', () => {
    renderDialog();

    expect(within(dialog()).getAllByRole('radio')).toHaveLength(6);
    expect(screen.getByRole('radio', { checked: true })).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: 'Save level' })).toBeDisabled();
    expect(dialog()).toMatchSnapshot();
  });

  it('character-sheets › Choosing a level does not save it', async () => {
    const onLevelChange = vi.fn();
    const onOpenChange = vi.fn();
    const { onValid } = renderDialog({ onLevelChange, onOpenChange });

    await userEvent.click(screen.getByRole('radio', { name: /For everyone I protect!/ }));
    expect(onLevelChange).toHaveBeenCalledWith(4);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onValid).not.toHaveBeenCalled();
  });

  it('character-sheets › Player marks power reserve during play', async () => {
    const { onValid } = renderDialog({ level: 2, canSave: true });

    await userEvent.type(screen.getByLabelText('What happened?'), 'Бій з Чемпіоном');
    await userEvent.click(screen.getByRole('button', { name: 'Save level' }));

    expect(onValid).toHaveBeenCalledWith({ level: 2, reason: 'Бій з Чемпіоном' });
  });

  it('character-sheets › Refused change keeps the input', () => {
    renderDialog({ level: 3, canSave: true, formErrorId: 'error.SHEET_ARCHIVED' }, 'Рана');

    expect(screen.getByRole('alert')).toHaveTextContent('This sheet is archived');
    expect(screen.getByRole('radio', { checked: true })).toHaveTextContent('3');
    expect(screen.getByLabelText('What happened?')).toHaveValue('Рана');
    expect(dialog()).toMatchSnapshot();
  });

  it('blocks everything while it saves', () => {
    renderDialog({ level: 3, canSave: true, isSubmitting: true });

    expect(screen.getByRole('button', { name: 'Save level' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled();
  });
});
