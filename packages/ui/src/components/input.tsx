import type { ComponentProps } from 'react';
import { cn } from '#lib/cn';

/** Shared by Input and Textarea: a clear ink boundary, a thick focus ring, red when invalid. */
export const fieldClasses = [
  'block w-full rounded-scrap border-2 border-ink bg-photo px-3 text-base text-ink',
  'placeholder:text-ink-muted focus-visible:focus-ring',
  'aria-invalid:border-3 aria-invalid:border-hero-red-ink',
  'disabled:cursor-not-allowed disabled:bg-paper-aged disabled:opacity-70 read-only:bg-paper',
];

/** A single-line text input (16px text, so phones don't zoom on focus). Never rotated. */
export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return (
    <input
      data-slot="input"
      type={type}
      className={cn(fieldClasses, 'min-h-touch py-2', className)}
      {...props}
    />
  );
}
