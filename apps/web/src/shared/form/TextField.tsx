import { Input } from '@meridian/ui';
import { useId, type HTMLInputAutoCompleteAttribute } from 'react';
import { useController } from 'react-hook-form';
import type { MessageId } from '../i18n';
import { describedBy, FieldShell } from './FieldShell';

export interface TextFieldProps {
  name: string;
  labelId: MessageId;
  hintId?: MessageId;
  type?: 'text' | 'email' | 'url' | 'search' | 'tel';
  autoComplete?: HTMLInputAutoCompleteAttribute;
  inputMode?: 'text' | 'email' | 'url' | 'search' | 'tel' | 'numeric' | 'decimal';
  /** `uk` for fields that hold Ukrainian (vault or player-written) text. */
  lang?: string;
  disabled?: boolean;
}

/** A single-line text input bound to the surrounding form by `name` (frontend-forms). */
export function TextField({ name, labelId, hintId, type = 'text', ...inputProps }: TextFieldProps) {
  const { field, fieldState } = useController({ name });
  const id = useId();
  const messageId = `${id}-message`;
  const error = fieldState.error?.message;
  return (
    <FieldShell inputId={id} messageId={messageId} labelId={labelId} hintId={hintId} error={error}>
      <Input
        id={id}
        type={type}
        {...inputProps}
        {...field}
        value={(field.value as string | undefined) ?? ''}
        aria-invalid={fieldState.invalid || undefined}
        aria-describedby={describedBy(messageId, hintId, error)}
      />
    </FieldShell>
  );
}
