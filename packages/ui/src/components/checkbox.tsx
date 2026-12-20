import { CheckIcon } from 'lucide-react';
import { Checkbox as CheckboxPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '#lib/cn';

/**
 * An inked square box with a bold tick. The box is 28px; an invisible margin makes the touch
 * target 44px. Pair it with a `<label htmlFor>` (or wrap it in one).
 */
export function Checkbox({ className, ...props }: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        'peer relative size-7 shrink-0 cursor-pointer rounded-scrap border-3 border-ink bg-photo text-ink',
        'before:absolute before:-inset-2.5 focus-visible:focus-ring',
        'disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-hero-red-ink',
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-content-center motion-safe:animate-stamp"
      >
        <CheckIcon aria-hidden strokeWidth={4} className="size-5" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
