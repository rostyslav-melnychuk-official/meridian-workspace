import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '#lib/cn';

const panelVariants = cva('pop-ink relative p-4 text-ink sm:p-6', {
  variants: {
    tone: {
      paper: 'bg-paper',
      'paper-aged': 'bg-paper-aged',
      photo: 'bg-photo',
    },
    edge: {
      clean: 'rounded-scrap border-3 border-ink shadow-pop',
      // The mask eats 10px at the top and bottom; extra padding keeps content clear of it.
      torn: 'torn-edge py-7 sm:py-8',
    },
    // A coloured frame that makes a block stand out. For clean edges: a torn panel has no border.
    accent: {
      none: '',
      red: 'border-6 border-hero-red',
    },
  },
  defaultVariants: { tone: 'paper', edge: 'clean', accent: 'none' },
});

export interface PanelProps extends ComponentProps<'div'>, VariantProps<typeof panelVariants> {
  /** The element to render, for landmarks and document structure. */
  as?: 'div' | 'section' | 'article' | 'aside';
}

/**
 * A piece of paper for content: cream `paper`, khaki `paper-aged` for text lists, white `photo`.
 * `edge="torn"` gives it ragged edges and a hard drop shadow, like a cut-out on the page.
 * `accent="red"` frames the one block of a screen that matters most.
 */
export function Panel({ as: Comp = 'div', tone, edge, accent, className, ...props }: PanelProps) {
  const panel = (
    <Comp
      data-slot="panel"
      className={cn(panelVariants({ tone, edge, accent }), edge === 'torn' ? undefined : className)}
      {...props}
    />
  );
  if (edge !== 'torn') return panel;
  // The shadow sits on a wrapper: a mask would cut away a shadow on the panel itself.
  return <div className={cn('pop-ink drop-shadow-pop', className)}>{panel}</div>;
}
