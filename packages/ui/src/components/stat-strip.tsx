import type { ComponentProps } from 'react';
import { StatTile, type StatTileProps } from '#components/stat-tile';
import { cn } from '#lib/cn';

/** One stat to show: its translated name, value, doodle and paint colour. */
export type Stat = Pick<StatTileProps, 'label' | 'value' | 'icon' | 'accent'>;

export interface StatStripProps extends Omit<ComponentProps<'div'>, 'children'> {
  /** The four stats, in order. */
  stats: readonly Stat[];
}

/** The four stat tiles joined into one frame, as on the paper sheet: one row at any width. */
export function StatStrip({ stats, className, ...props }: StatStripProps) {
  return (
    <div
      data-slot="stat-strip"
      className={cn(
        'pop-ink grid grid-cols-4 divide-x-3 divide-ink rounded-scrap border-3 border-ink bg-paper shadow-pop',
        className,
      )}
      {...props}
    >
      {stats.map((stat) => (
        <StatTile key={stat.label} frame="none" {...stat} />
      ))}
    </div>
  );
}
