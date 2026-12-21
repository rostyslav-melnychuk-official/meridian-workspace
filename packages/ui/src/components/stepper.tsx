import { MinusIcon, PlusIcon } from 'lucide-react';
import type { ComponentProps, KeyboardEvent } from 'react';
import { IconButton } from '#components/button';
import { cn } from '#lib/cn';

export interface StepperProps extends Omit<
  ComponentProps<'div'>,
  'onChange' | 'children' | 'defaultValue'
> {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** Accessible name of the value, already translated ("Brawler"). Or use `aria-labelledby`. */
  'aria-label'?: string;
  'aria-labelledby'?: string;
  /** Names of the − and + buttons, already translated ("Decrease", "Increase"). */
  decrementLabel: string;
  incrementLabel: string;
  /** How the value is shown and announced (e.g. with a sign: `formatSigned`). */
  formatValue?: (value: number) => string;
  disabled?: boolean;
  /** Marks the value as invalid (form errors). */
  'aria-invalid'?: boolean | 'true' | 'false';
  'aria-describedby'?: string;
}

/**
 * A number between `min` and `max` with big − and + buttons for thumbs, and a focusable
 * `spinbutton` for keyboards (Arrow Up/Down, Page Up/Down, Home, End).
 */
export function Stepper({
  value,
  min,
  max,
  onChange,
  decrementLabel,
  incrementLabel,
  formatValue = String,
  disabled = false,
  className,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  ...props
}: StepperProps) {
  const set = (next: number) => {
    const clamped = Math.min(max, Math.max(min, next));
    if (clamped !== value) onChange(clamped);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const keys: Record<string, number> = {
      ArrowUp: value + 1,
      ArrowRight: value + 1,
      ArrowDown: value - 1,
      ArrowLeft: value - 1,
      PageUp: value + 2,
      PageDown: value - 2,
      Home: min,
      End: max,
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    set(next);
  };

  return (
    <div data-slot="stepper" className={cn('inline-flex items-center gap-2', className)} {...props}>
      <IconButton
        type="button"
        variant="paper"
        label={decrementLabel}
        icon={<MinusIcon />}
        disabled={disabled || value <= min}
        onClick={() => {
          set(value - 1);
        }}
        className="shadow-pop-sm"
      />
      <div
        role="spinbutton"
        tabIndex={disabled ? -1 : 0}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={formatValue(value)}
        aria-disabled={disabled || undefined}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        onKeyDown={onKeyDown}
        className={cn(
          'flex min-h-touch min-w-14 items-center justify-center border-3 border-ink bg-photo px-2 text-ink',
          'font-display text-3xl leading-none font-black select-none focus-visible:focus-ring',
          'aria-invalid:border-hero-red-ink aria-disabled:opacity-60',
        )}
      >
        {formatValue(value)}
      </div>
      <IconButton
        type="button"
        variant="paper"
        label={incrementLabel}
        icon={<PlusIcon />}
        disabled={disabled || value >= max}
        onClick={() => {
          set(value + 1);
        }}
        className="shadow-pop-sm"
      />
    </div>
  );
}
