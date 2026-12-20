import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '#lib/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-scrap border-2 border-ink px-2 py-0.5 font-display text-sm font-extrabold tracking-wide whitespace-nowrap uppercase italic shadow-pop-sm [&_svg]:size-4',
  {
    variants: {
      tone: {
        red: 'bg-hero-red text-on-hero-red',
        blue: 'bg-hero-blue text-on-hero-blue',
        yellow: 'bg-hero-yellow text-on-hero-yellow',
        ink: 'bg-ink text-white',
        paper: 'bg-paper text-ink',
      },
      tilt: {
        none: '',
        left: '-rotate-2',
        right: 'rotate-2',
      },
    },
    defaultVariants: { tone: 'ink', tilt: 'none' },
  },
);

export type BadgeProps = ComponentProps<'span'> & VariantProps<typeof badgeVariants>;

/** A small sticker for a status or count. Never the only signal: its text says what it means. */
export function Badge({ tone, tilt, className, ...props }: BadgeProps) {
  return (
    <span data-slot="badge" className={cn(badgeVariants({ tone, tilt }), className)} {...props} />
  );
}
