import { formatSigned } from '@meridian/ui';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { renderInForm } from '../../test/render-in-form';
import { StepperField } from './StepperField';

const Schema = z.object({ brawler: z.number().int().min(-6).max(6, 'validation.outOfRange') });

function renderField(brawler = 0, props: Partial<Parameters<typeof StepperField>[0]> = {}) {
  return renderInForm(
    ({ onSubmit }) => (
      <form onSubmit={onSubmit} noValidate>
        <StepperField
          name="brawler"
          labelId="sheet.stat.brawler"
          min={-6}
          max={6}
          formatValue={formatSigned}
          {...props}
        />
        <button type="submit">Save</button>
      </form>
    ),
    { schema: Schema, defaultValues: { brawler } },
  );
}

describe('StepperField', () => {
  it('names the value after its label and the buttons after the field', () => {
    renderField(2);

    const value = screen.getByRole('spinbutton', { name: 'Brawler' });
    expect(value).toHaveAttribute('aria-valuetext', '+2');
    expect(screen.getByRole('button', { name: 'Decrease Brawler' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Increase Brawler' })).toBeEnabled();
  });

  it('changes the value by tap and by keyboard, and submits it', async () => {
    const { onValid } = renderField(0);

    await userEvent.click(screen.getByRole('button', { name: 'Increase Brawler' }));
    await userEvent.click(screen.getByRole('button', { name: 'Increase Brawler' }));
    screen.getByRole('spinbutton', { name: 'Brawler' }).focus();
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onValid).toHaveBeenCalledWith({ brawler: 1 });
  });

  it('stops at its limits', async () => {
    const { onValid } = renderField(5);

    await userEvent.click(screen.getByRole('button', { name: 'Increase Brawler' }));
    expect(screen.getByRole('button', { name: 'Increase Brawler' })).toBeDisabled();
    screen.getByRole('spinbutton', { name: 'Brawler' }).focus();
    await userEvent.keyboard('{Home}');
    expect(screen.getByRole('spinbutton', { name: 'Brawler' })).toHaveAttribute(
      'aria-valuetext',
      '−6',
    );
    expect(screen.getByRole('button', { name: 'Decrease Brawler' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onValid).toHaveBeenCalledWith({ brawler: -6 });
  });

  it('announces an error and marks the value invalid', async () => {
    const { form } = renderField(0);

    form.setError('brawler', { type: 'server', message: 'validation.outOfRange' });

    expect(await screen.findByRole('alert')).toHaveTextContent('Out of range.');
    const value = screen.getByRole('spinbutton', { name: 'Brawler' });
    expect(value).toHaveAttribute('aria-invalid', 'true');
    expect(value).toHaveAccessibleDescription('Out of range.');
  });
});
