import { IconButton, Button, Input, LabelTag } from '@meridian/ui';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { get, useController, useFormState, type FieldError } from 'react-hook-form';
import { FormattedMessage, useIntl } from 'react-intl';
import type { MessageId } from '../i18n';
import { FieldMessage } from './FieldShell';

export interface TextListFieldProps {
  name: string;
  labelId: MessageId;
  hintId?: MessageId;
  /** The add button's text, e.g. "Add a move". */
  addLabelId: MessageId;
  /** The most items the schema allows (e.g. `SHEET_LIMITS.listMaxItems`); add stops there. */
  maxItems: number;
  /** `uk` for lists that hold Ukrainian (player-written) text. */
  lang?: string;
  disabled?: boolean;
}

/** react-hook-form keeps an array's errors per index, plus one for the array itself. */
type ListError = FieldError &
  Partial<Record<number, FieldError | undefined>> & { root?: FieldError };

/**
 * A list of short texts (signature moves, allies and enemies) bound to the form by `name`: one
 * input per item, a remove button on each and "Add" below. No dragging, so it works the same by
 * touch and keyboard. Item errors come from paths like `signatureMoves.3` (frontend-forms).
 */
export function TextListField({
  name,
  labelId,
  hintId,
  addLabelId,
  maxItems,
  lang,
  disabled = false,
}: TextListFieldProps) {
  const intl = useIntl();
  const { field } = useController({ name });
  // Not `fieldState`: the controller only re-renders for errors on `name` itself, and server
  // errors land on items (`signatureMoves.3`). This subscription covers both.
  const { errors: formErrors } = useFormState({ name });
  const id = useId();
  const labelElementId = `${id}-label`;
  const messageId = `${id}-message`;
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const addButton = useRef<HTMLButtonElement>(null);

  const items: string[] = Array.isArray(field.value) ? (field.value as string[]) : [];
  const listErrors: unknown = get(formErrors, name);
  const errors = listErrors as ListError | undefined;
  const listError = errors?.message ?? errors?.root?.message;
  const label = intl.formatMessage({ id: labelId });
  const isFull = items.length >= maxItems;

  // After add or remove, focus moves to the new item, or the next one (the add button if none).
  const pendingFocus = useRef<number | null>(null);
  useEffect(() => {
    if (pendingFocus.current === null) return;
    (inputs.current[pendingFocus.current] ?? addButton.current)?.focus();
    pendingFocus.current = null;
  });
  const focusSoon = (index: number) => {
    pendingFocus.current = index;
  };

  return (
    <div role="group" aria-labelledby={labelElementId} className="flex flex-col gap-2">
      <LabelTag asChild className="self-start">
        <span id={labelElementId}>
          <FormattedMessage id={labelId} />
        </span>
      </LabelTag>
      {items.length > 0 && (
        <ol className="flex flex-col gap-2">
          {items.map((item, index) => {
            const itemError = errors?.[index]?.message;
            const itemMessageId = `${id}-item-${index}-message`;
            const number = index + 1;
            return (
              // Items have no identity of their own; inputs are controlled, so index keys are safe.
              <li key={index} className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <Input
                    ref={(node) => {
                      inputs.current[index] = node;
                    }}
                    value={item}
                    lang={lang}
                    disabled={disabled}
                    aria-label={intl.formatMessage({ id: 'form.list.item' }, { label, number })}
                    aria-invalid={itemError ? true : undefined}
                    aria-describedby={itemError ? itemMessageId : undefined}
                    onChange={(event) => {
                      field.onChange(items.map((v, i) => (i === index ? event.target.value : v)));
                    }}
                    onBlur={field.onBlur}
                    className="min-w-0 flex-1"
                  />
                  <IconButton
                    type="button"
                    variant="paper"
                    disabled={disabled}
                    label={intl.formatMessage({ id: 'form.list.remove' }, { label, number })}
                    icon={<Trash2Icon />}
                    onClick={() => {
                      field.onChange(items.filter((_, i) => i !== index));
                      focusSoon(Math.min(index, items.length - 2));
                    }}
                  />
                </div>
                {itemError && <FieldMessage id={itemMessageId} error={itemError} />}
              </li>
            );
          })}
        </ol>
      )}
      <Button
        ref={addButton}
        type="button"
        variant="paper"
        size="sm"
        className="self-start"
        disabled={disabled || isFull}
        onClick={() => {
          field.onChange([...items, '']);
          focusSoon(items.length);
        }}
      >
        <PlusIcon aria-hidden />
        <FormattedMessage id={addLabelId} />
      </Button>
      <FieldMessage id={messageId} hintId={isFull ? 'form.list.full' : hintId} error={listError} />
    </div>
  );
}
