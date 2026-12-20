import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { renderInForm } from '../../test/render-in-form';
import { CheckboxField } from './CheckboxField';

const Schema = z.object({ hidden: z.boolean() });

function renderField() {
  return renderInForm(
    ({ onSubmit }) => (
      <form onSubmit={onSubmit} noValidate>
        <CheckboxField name="hidden" labelId="app.name" hintId="home.intro" />
        <button type="submit">Save</button>
      </form>
    ),
    { schema: Schema, defaultValues: { hidden: false } },
  );
}

describe('CheckboxField', () => {
  it('is named by its label, described by its hint, and submits the choice', async () => {
    const { onValid } = renderField();
    const checkbox = screen.getByRole('checkbox', { name: 'Meridian' });
    expect(checkbox).toHaveAccessibleDescription(
      'The Meridian app is under construction. Character sheets arrive next.',
    );

    await userEvent.click(screen.getByText('Meridian'));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(checkbox).toBeChecked();
    expect(onValid).toHaveBeenCalledWith({ hidden: true });
  });

  it('announces an error set by the server', () => {
    const view = renderField();

    act(() => {
      view.form.setError('hidden', { message: 'error.FORBIDDEN' });
    });

    expect(screen.getByRole('alert')).toHaveTextContent('You aren’t allowed to do that.');
    expect(screen.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'true');
  });
});
