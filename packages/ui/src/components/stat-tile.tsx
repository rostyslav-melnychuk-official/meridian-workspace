import { cva, type VariantProps } from 'class-variance-authority';
import { type ComponentProps, type ReactElement, useId } from 'react';
import { cn } from '#lib/cn';

/*
 * Our own doodle icons for the four stat tiles (a fist, a leaping figure, a head with a plan, a
 * megaphone), drawn in ink on a paint burst. Decorative: the tile's label names the stat.
 */
const icons = {
  fist: (
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M32 46 C32 38 38 34 44 36 C46 30 54 30 56 36 C58 30 66 30 68 37 C72 33 78 36 78 43 L78 62 C78 72 70 80 60 80 L48 80 C40 80 34 74 34 66 Z"
        fill="currentColor"
        fillOpacity="0.9"
      />
      <path
        d="M44 36 L44 50 M56 36 L56 50 M68 37 L68 50"
        stroke="var(--color-paper)"
        strokeWidth="3"
      />
      <path d="M34 58 C26 58 24 50 30 46 L44 50" />
      <path d="M48 80 L48 92 M64 80 L64 92" />
    </g>
  ),
  leap: (
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="66" cy="20" r="8" fill="currentColor" />
      <path d="M60 32 L46 52 L26 56" />
      <path d="M58 34 L74 46 L88 40" />
      <path d="M46 52 L58 66 L52 86" />
      <path d="M46 52 L30 70 L14 70" />
      <path d="M10 30 L22 34 M8 44 L20 46" strokeWidth="3" />
    </g>
  ),
  plan: (
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M30 88 L30 70 C18 64 16 48 20 36 C26 18 50 10 66 20 C78 28 82 42 78 54 L84 66 L76 68 L76 78 L62 80 L62 88" />
      <path d="M36 34 L44 42 M44 34 L36 42 M54 46 L62 54 M62 46 L54 54" strokeWidth="4" />
      <path d="M40 54 C46 58 52 60 58 62" strokeDasharray="3 5" strokeWidth="3" />
      <path d="M58 62 L56 56 M58 62 L52 63" strokeWidth="3" />
    </g>
  ),
  megaphone: (
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 44 L22 60 L36 60 L66 78 L66 26 L36 44 Z" fill="currentColor" fillOpacity="0.9" />
      <path d="M30 60 L36 80 L46 80 L42 62" />
      <path d="M76 40 C82 46 82 58 76 64" />
      <path d="M84 32 C94 44 94 60 84 72" />
    </g>
  ),
} satisfies Record<string, ReactElement>;

export type StatIcon = keyof typeof icons;

/** Icon names, for stories and pickers. */
export const statIcons = Object.keys(icons) as StatIcon[];

const burstTone = {
  red: 'text-hero-red',
  blue: 'text-hero-blue',
  yellow: 'text-hero-yellow',
} as const;

const statTileVariants = cva('flex min-w-0 flex-col items-center gap-1 p-2 text-ink', {
  variants: {
    frame: {
      card: 'rounded-scrap border-3 border-ink bg-paper shadow-pop-sm',
      // No border, paper or shadow of its own: `StatStrip` draws one frame around the tiles.
      none: 'justify-center px-1 sm:px-2',
    },
    size: {
      md: '',
      lg: 'gap-2 p-3',
    },
  },
  defaultVariants: { frame: 'card', size: 'md' },
});

/** "+4", "0", "−1": stats always show their sign. */
export function formatSigned(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `\u2212${Math.abs(value)}`;
  return '0';
}

export interface StatDoodleProps {
  icon: StatIcon;
  /** The paint burst behind the icon. */
  accent?: keyof typeof burstTone | undefined;
  className?: string;
}

/** A stat's doodle on its paint burst. Decorative: name the stat in text beside it. */
export function StatDoodle({ icon, accent = 'red', className }: StatDoodleProps) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={cn('text-ink', className)}>
      <path
        className={burstTone[accent]}
        fill="currentColor"
        d="M50 2 L58 26 L80 8 L74 34 L98 30 L80 50 L98 70 L74 66 L80 92 L58 74 L50 98 L42 74 L20 92 L26 66 L2 70 L20 50 L2 30 L26 34 L20 8 L42 26 Z"
      />
      {icons[icon]}
    </svg>
  );
}

export interface StatTileProps
  extends Omit<ComponentProps<'figure'>, 'children'>, VariantProps<typeof statTileVariants> {
  /** The stat's name, already translated ("Brawler"). */
  label: string;
  /** The stat's value; shown with its sign. */
  value: number;
  /** The paint burst behind the icon. */
  accent?: keyof typeof burstTone;
  /** Which doodle to draw. */
  icon: StatIcon;
}

/**
 * One stat card from the paper sheet: the stat's name, a doodle on a paint burst and the value in
 * a framed box. Read-only; pair it with a `Stepper` to edit.
 */
export function StatTile({
  label,
  value,
  accent = 'red',
  icon,
  frame,
  size,
  className,
  ...props
}: StatTileProps) {
  const labelId = useId();
  return (
    <figure
      data-slot="stat-tile"
      aria-labelledby={labelId}
      className={cn(statTileVariants({ frame, size }), className)}
      {...props}
    >
      <figcaption
        id={labelId}
        className="w-full text-center font-display text-base leading-none tracking-tight wrap-anywhere sm:text-lg font-black uppercase italic"
      >
        {label}
      </figcaption>
      <StatDoodle icon={icon} accent={accent} className="aspect-square h-auto w-full max-w-16" />
      <data
        value={value}
        className="min-w-12 border-3 border-ink bg-photo px-2 text-center font-display text-3xl leading-tight font-black"
      >
        {formatSigned(value)}
      </data>
    </figure>
  );
}
