import { Checkbox } from '@meridian/ui';
import { useId } from 'react';
import { useController } from 'react-hook-form';
import { FormattedMessage } from 'react-intl';
import type { MessageId } from '../i18n';
import { describedBy, FieldMessage } from './FieldShell';

export interface CheckboxFieldProps {
  name: string;
  labelId: MessageId;
  hintId?: MessageId;
  disabled?: boolean;
}

/** A yes/no choice with its label beside the box, bound to the form by `name`. */
export function CheckboxField({ name, labelId, hintId, disabled }: CheckboxFieldProps) {
  const {
    field: { ref, value, onChange, onBlur, disabled: fieldDisabled },
    fieldState,
  } = useController<Record<string, boolean | undefined>>({ name });
  const id = useId();
  const messageId = `${id}-message`;
  const error = fieldState.error?.message;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-touch items-center gap-3">
        <Checkbox
          id={id}
          ref={ref}
          name={name}
          checked={value === true}
          onCheckedChange={(checked) => {
            onChange(checked === true);
          }}
          onBlur={onBlur}
          disabled={disabled ?? fieldDisabled}
          aria-invalid={fieldState.invalid || undefined}
          aria-describedby={describedBy(messageId, hintId, error)}
        />
        <label htmlFor={id} className="cursor-pointer">
          <FormattedMessage id={labelId} />
        </label>
      </div>
      <FieldMessage id={messageId} hintId={hintId} error={error} />
    </div>
  );
}
