import { Textarea } from '@meridian/ui';
import { useId } from 'react';
import { useController } from 'react-hook-form';
import type { MessageId } from '../i18n';
import { describedBy, FieldShell } from './FieldShell';

export interface TextareaFieldProps {
  name: string;
  labelId: MessageId;
  hintId?: MessageId;
  /** `uk` for fields that hold Ukrainian (vault or player-written) text. */
  lang?: string;
  variant?: 'lined' | 'plain';
  /** `sm` starts at two lines, for a short note. */
  size?: 'md' | 'sm';
  rows?: number;
  disabled?: boolean;
}

/** Multi-line text (abilities, long Ukrainian descriptions) bound to the form by `name`. */
export function TextareaField({ name, labelId, hintId, ...textareaProps }: TextareaFieldProps) {
  const { field, fieldState } = useController({ name });
  const id = useId();
  const messageId = `${id}-message`;
  const error = fieldState.error?.message;
  return (
    <FieldShell inputId={id} messageId={messageId} labelId={labelId} hintId={hintId} error={error}>
      <Textarea
        id={id}
        {...textareaProps}
        {...field}
        value={(field.value as string | undefined) ?? ''}
        aria-invalid={fieldState.invalid || undefined}
        aria-describedby={describedBy(messageId, hintId, error)}
      />
    </FieldShell>
  );
}
