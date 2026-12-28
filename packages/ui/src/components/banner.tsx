import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '#lib/cn';

const bannerVariants = cva(
  'relative isolate inline-block px-5 py-3 font-display font-black tracking-wide uppercase italic',
  {
    variants: {
      tone: {
        red: 'text-on-hero-red',
        ink: 'text-white',
        // Red on black is AA for large text only, which every banner size is.
        'ink-red': 'text-hero-red',
      },
      size: {
        md: 'text-2xl sm:text-3xl',
        lg: 'text-4xl sm:text-5xl',
      },
      tilt: {
        none: '',
        left: '-rotate-1',
        right: 'rotate-1',
      },
    },
    defaultVariants: { tone: 'red', size: 'md', tilt: 'left' },
  },
);

const strokeTone = { red: 'bg-hero-red', ink: 'bg-ink', 'ink-red': 'bg-ink' } as const;

export interface BannerProps extends ComponentProps<'h2'>, VariantProps<typeof bannerVariants> {
  /** Heading level (or a paragraph for a non-heading banner). */
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p';
}

/** A section heading on a brush stroke: red for main sections, black for secondary ones. `ink-red` is red on black. */
export function Banner({
  as: Comp = 'h2',
  tone,
  size,
  tilt,
  className,
  children,
  ...props
}: BannerProps) {
  return (
    <Comp
      data-slot="banner"
      className={cn(bannerVariants({ tone, size, tilt }), className)}
      {...props}
    >
      <span
        aria-hidden
        className={cn('absolute inset-0 -z-10 brush-stroke', strokeTone[tone ?? 'red'])}
      />
      {children}
    </Comp>
  );
}
