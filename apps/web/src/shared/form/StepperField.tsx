import { Stepper } from '@meridian/ui';
import { useId } from 'react';
import { useController } from 'react-hook-form';
import { useIntl } from 'react-intl';
import type { MessageId } from '../i18n';
import { describedBy, FieldShell } from './FieldShell';

export interface StepperFieldProps {
  name: string;
  labelId: MessageId;
  hintId?: MessageId;
  /** Bounds from the schema (e.g. `SHEET_LIMITS.statMin`); the schema still checks them. */
  min: number;
  max: number;
  /** How the value is shown and read out, e.g. `formatSigned` for stats. */
  formatValue?: (value: number) => string;
  disabled?: boolean;
}

/**
 * A whole number between `min` and `max`, with big − and + buttons for thumbs and arrow keys for
 * keyboards (the kit's `Stepper`), bound to the surrounding form by `name` (frontend-forms).
 */
export function StepperField({
  name,
  labelId,
  hintId,
  min,
  max,
  ...stepperProps
}: StepperFieldProps) {
  const intl = useIntl();
  // No `ref`: the kit's Stepper puts it on its wrapper, which can't take focus anyway.
  const {
    field: { value: fieldValue, onChange, onBlur },
    fieldState,
  } = useController<Partial<Record<string, number>>>({ name });
  const id = useId();
  const labelElementId = `${id}-label`;
  const messageId = `${id}-message`;
  const error = fieldState.error?.message;
  const label = intl.formatMessage({ id: labelId });
  const value = typeof fieldValue === 'number' ? fieldValue : 0;
  return (
    <FieldShell
      inputId={id}
      labelElementId={labelElementId}
      messageId={messageId}
      labelId={labelId}
      hintId={hintId}
      error={error}
    >
      <Stepper
        id={id}
        value={value}
        min={min}
        max={max}
        onChange={onChange}
        onBlur={onBlur}
        aria-labelledby={labelElementId}
        decrementLabel={intl.formatMessage({ id: 'form.stepper.decrease' }, { label })}
        incrementLabel={intl.formatMessage({ id: 'form.stepper.increase' }, { label })}
        aria-invalid={fieldState.invalid || undefined}
        aria-describedby={describedBy(messageId, hintId, error)}
        {...stepperProps}
      />
    </FieldShell>
  );
}
