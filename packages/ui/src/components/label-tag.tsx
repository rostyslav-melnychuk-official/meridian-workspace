import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '#lib/cn';

const labelTagVariants = cva(
  'inline-block px-2 py-0.5 font-display text-base leading-tight font-extrabold tracking-wider uppercase italic',
  {
    variants: {
      tone: {
        ink: 'bg-ink text-white',
        red: 'bg-hero-red text-on-hero-red',
      },
      tilt: {
        none: '',
        left: '-rotate-1',
        right: 'rotate-1',
      },
    },
    defaultVariants: { tone: 'ink', tilt: 'left' },
  },
);

export interface LabelTagProps
  extends ComponentProps<'span'>, VariantProps<typeof labelTagVariants> {
  /** Render the child (e.g. a `<label htmlFor>`) with the tag's look. */
  asChild?: boolean;
}

/** A punched label strip ("HERO NAME:"): white condensed capitals on black, slightly tilted. */
export function LabelTag({ tone, tilt, asChild = false, className, ...props }: LabelTagProps) {
  const Comp = asChild ? Slot.Root : 'span';
  return (
    <Comp
      data-slot="label-tag"
      className={cn(labelTagVariants({ tone, tilt }), className)}
      {...props}
    />
  );
}
