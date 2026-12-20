import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { renderInForm } from '../../test/render-in-form';
import { TextareaField } from './TextareaField';

const Schema = z.object({ origin: z.string().max(10, 'validation.tooLong') });

describe('TextareaField', () => {
  it('links its label, keeps lang and announces a validation error', async () => {
    const { onValid } = renderInForm(
      ({ onSubmit }) => (
        <form onSubmit={onSubmit} noValidate>
          <TextareaField name="origin" labelId="app.name" lang="uk" />
          <button type="submit">Save</button>
        </form>
      ),
      { schema: Schema, defaultValues: { origin: '' } },
    );
    const textarea = screen.getByLabelText('Meridian');
    expect(textarea).toHaveAttribute('lang', 'uk');

    await userEvent.type(textarea, 'Тіло виділяє чорнила');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Too long.');
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    expect(onValid).not.toHaveBeenCalled();
  });
});
