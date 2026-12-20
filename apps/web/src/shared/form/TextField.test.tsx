import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { renderInForm } from '../../test/render-in-form';
import { TextField } from './TextField';

const Schema = z.object({ name: z.string().min(1, 'validation.required') });

function renderField(props: Partial<Parameters<typeof TextField>[0]> = {}) {
  return renderInForm(
    ({ onSubmit }) => (
      <form onSubmit={onSubmit} noValidate>
        <TextField name="name" labelId="app.name" {...props} />
        <button type="submit">Save</button>
      </form>
    ),
    { schema: Schema, defaultValues: { name: '' } },
  );
}

describe('TextField', () => {
  it('links its label to the input and passes autocomplete, inputMode and lang', () => {
    renderField({ autoComplete: 'nickname', inputMode: 'text', lang: 'uk' });

    const input = screen.getByLabelText('Meridian');
    expect(input).toHaveAttribute('autocomplete', 'nickname');
    expect(input).toHaveAttribute('inputmode', 'text');
    expect(input).toHaveAttribute('lang', 'uk');
    expect(input).not.toHaveAttribute('aria-describedby');
  });

  it('shows the hint and describes the input with it', () => {
    renderField({ hintId: 'home.intro' });

    expect(screen.getByLabelText('Meridian')).toHaveAccessibleDescription(
      'The Meridian app is under construction. Character sheets arrive next.',
    );
  });

  it('announces a validation error and marks the input invalid', async () => {
    const { onValid } = renderField();

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Fill this in.');
    expect(screen.getByLabelText('Meridian')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Meridian')).toHaveAccessibleDescription('Fill this in.');
    expect(onValid).not.toHaveBeenCalled();
  });

  it('submits what was typed, Ukrainian included', async () => {
    const { onValid } = renderField();

    await userEvent.type(screen.getByLabelText('Meridian'), 'Чемпіон');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onValid).toHaveBeenCalledWith({ name: 'Чемпіон' });
  });
});
