import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircleIcon } from 'lucide-react';
import { Slot } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '#lib/cn';

export const buttonVariants = cva(
  [
    'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-scrap border-3 border-ink',
    'font-display font-extrabold tracking-wide whitespace-nowrap uppercase italic shadow-pop select-none',
    'transition duration-100 motion-reduce:transition-none focus-visible:focus-ring',
    // Pressed: the button moves into its shadow.
    'active:translate-x-1 active:translate-y-1 active:shadow-none',
    'disabled:cursor-not-allowed disabled:opacity-60 disabled:active:translate-none disabled:active:shadow-pop',
    'aria-busy:cursor-progress [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:size-5',
  ],
  {
    variants: {
      variant: {
        primary: 'bg-hero-red text-on-hero-red',
        secondary: 'bg-hero-blue text-on-hero-blue',
        accent: 'bg-hero-yellow text-on-hero-yellow',
        paper: 'bg-paper text-ink',
        ghost:
          'border-transparent bg-transparent text-current shadow-none active:translate-none hover:bg-ink/10',
      },
      size: {
        sm: 'min-h-touch px-3 text-base',
        md: 'min-h-12 px-5 text-lg',
        lg: 'min-h-14 px-7 text-xl',
        icon: 'size-touch p-0',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps extends ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  /** Render the child element (e.g. a link) with the button's look. */
  asChild?: boolean;
  /** Shows a spinner, sets `aria-busy` and blocks clicks while an action runs. */
  loading?: boolean;
}

/** The comic action button: bold, slanted capitals on a solid colour with a hard pop shadow. */
export function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && !asChild ? (
        <>
          <LoaderCircleIcon aria-hidden className="motion-safe:animate-spin" />
          {children}
        </>
      ) : (
        children
      )}
    </Comp>
  );
}

export interface IconButtonProps extends Omit<ButtonProps, 'size' | 'asChild' | 'children'> {
  /** Accessible name, already translated (the icon alone says nothing to a screen reader). */
  label: string;
  /** The icon (decorative). */
  icon: ReactNode;
}

/** A square, icon-only button that still has a name. */
export function IconButton({ label, icon, ...props }: IconButtonProps) {
  return (
    <Button size="icon" {...props}>
      <span aria-hidden className="contents">
        {icon}
      </span>
      <span className="sr-only">{label}</span>
    </Button>
  );
}
