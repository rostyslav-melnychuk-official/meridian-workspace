import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '#lib/cn';

const numberMarkerVariants = cva(
  'relative isolate inline-flex shrink-0 items-center justify-center font-display leading-none font-black italic',
  {
    variants: {
      tone: {
        red: 'text-on-hero-red',
        blue: 'text-on-hero-blue',
        yellow: 'text-on-hero-yellow',
      },
      size: {
        md: 'size-12 text-3xl',
        lg: 'size-16 text-5xl',
      },
    },
    defaultVariants: { tone: 'red', size: 'md' },
  },
);

const paintTone = { red: 'bg-hero-red', blue: 'bg-hero-blue', yellow: 'bg-hero-yellow' } as const;

export type NumberMarkerProps = ComponentProps<'span'> & VariantProps<typeof numberMarkerVariants>;

/** A big numeral on a paint-stroke square, like the 1–4 track on the paper sheet. */
export function NumberMarker({ tone, size, className, children, ...props }: NumberMarkerProps) {
  return (
    <span
      data-slot="number-marker"
      className={cn(numberMarkerVariants({ tone, size }), className)}
      {...props}
    >
      <span
        aria-hidden
        className={cn('absolute inset-0 -z-10 paint-square', paintTone[tone ?? 'red'])}
      />
      {children}
    </span>
  );
}
