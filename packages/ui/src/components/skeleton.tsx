import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '#lib/cn';

const skeletonVariants = cva('rounded-scrap motion-safe:animate-pulse', {
  variants: {
    tone: {
      // Placeholder on a paper card.
      'paper-aged': 'bg-paper-aged',
      // Placeholder on a khaki panel.
      paper: 'bg-paper',
    },
  },
  defaultVariants: { tone: 'paper-aged' },
});

export type SkeletonProps = ComponentProps<'div'> & VariantProps<typeof skeletonVariants>;

/**
 * A placeholder block with the size of the content it stands for, so loading doesn't shift the
 * layout. Hidden from screen readers: announce loading on the region (`aria-busy`) instead.
 */
export function Skeleton({ tone, className, ...props }: SkeletonProps) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden
      className={cn(skeletonVariants({ tone }), className)}
      {...props}
    />
  );
}
