import { SheetListSchema } from '@meridian/api-schemas';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { renderInForm } from '../../test/render-in-form';
import { TextListField } from './TextListField';

const Schema = z.object({ signatureMoves: SheetListSchema });

function renderField(signatureMoves: string[] = [], maxItems = 20) {
  return renderInForm(
    ({ onSubmit }) => (
      <form onSubmit={onSubmit} noValidate>
        <TextListField
          name="signatureMoves"
          labelId="sheet.signatureMoves"
          hintId="sheet.form.listHint"
          addLabelId="sheet.form.addMove"
          maxItems={maxItems}
          lang="uk"
        />
        <button type="submit">Save</button>
      </form>
    ),
    { schema: Schema, defaultValues: { signatureMoves } },
  );
}

const group = () => screen.getByRole('group', { name: 'Signature moves' });

describe('TextListField', () => {
  it('shows one labelled input per item, with a remove button each', () => {
    renderField(['Удар грому', 'Leap of faith']);

    expect(within(group()).getByRole('textbox', { name: 'Signature moves, item 1' })).toHaveValue(
      'Удар грому',
    );
    expect(
      within(group()).getByRole('textbox', { name: 'Signature moves, item 2' }),
    ).toHaveAttribute('lang', 'uk');
    expect(
      within(group()).getByRole('button', { name: 'Remove Signature moves, item 2' }),
    ).toBeEnabled();
    expect(screen.getByText(/Up to 20 items/)).toBeInTheDocument();
  });

  it('adds, edits and removes items, and submits them with blanks dropped', async () => {
    const { onValid } = renderField(['Удар грому']);

    await userEvent.click(screen.getByRole('button', { name: 'Add a move' }));
    const added = screen.getByRole('textbox', { name: 'Signature moves, item 2' });
    expect(added).toHaveFocus();
    await userEvent.type(added, 'Leap of faith');
    await userEvent.click(screen.getByRole('button', { name: 'Add a move' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove Signature moves, item 1' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.queryByDisplayValue('Удар грому')).not.toBeInTheDocument();
    expect(onValid).toHaveBeenCalledWith({ signatureMoves: ['Leap of faith'] });
  });

  it('works from the keyboard alone', async () => {
    const { onValid } = renderField([]);

    screen.getByRole('button', { name: 'Add a move' }).focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('Щит');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onValid).toHaveBeenCalledWith({ signatureMoves: ['Щит'] });
  });

  it('stops adding at the limit and says why', async () => {
    renderField(['a'], 2);

    await userEvent.click(screen.getByRole('button', { name: 'Add a move' }));

    expect(screen.getByRole('button', { name: 'Add a move' })).toBeDisabled();
    expect(
      screen.getByText('This list is full. Remove an item to add another.'),
    ).toBeInTheDocument();
  });

  it('shows an item error on the item its path points at', async () => {
    const { onValid } = renderField(['ok', '', 'x'.repeat(301)]);

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    const third = screen.getByRole('textbox', { name: 'Signature moves, item 3' });
    expect(third).toHaveAttribute('aria-invalid', 'true');
    expect(third).toHaveAccessibleDescription('Too long.');
    expect(screen.getByRole('textbox', { name: 'Signature moves, item 1' })).not.toHaveAttribute(
      'aria-invalid',
    );
    expect(onValid).not.toHaveBeenCalled();
  });

  it('shows a server error for one item (signatureMoves.3) and for the whole list', async () => {
    const { form } = renderField(['a', 'b', 'c', 'd']);

    act(() => {
      form.setError('signatureMoves.3', { type: 'server', message: 'validation.tooLong' });
    });
    expect(
      await screen.findByRole('textbox', {
        name: 'Signature moves, item 4',
        description: 'Too long.',
      }),
    ).toHaveAttribute('aria-invalid', 'true');

    act(() => {
      form.clearErrors();
      form.setError('signatureMoves', { type: 'server', message: 'validation.tooMany' });
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Too many items.');
    expect(screen.getByRole('textbox', { name: 'Signature moves, item 4' })).not.toHaveAttribute(
      'aria-invalid',
    );
  });
});
