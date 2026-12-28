import type { ComponentProps } from 'react';
import { StatDoodle, formatSigned } from '#components/stat-tile';
import type { Stat } from '#components/stat-strip';
import { cn } from '#lib/cn';

export interface StatRowProps extends Omit<ComponentProps<'dl'>, 'children'> {
  /** The stats, in order. */
  stats: readonly Stat[];
}

/**
 * Stats on one line for lists: each a small doodle and a signed value, with the stat's name for
 * screen readers. The same doodles and colours as `StatTile`. Never breaks across lines.
 */
export function StatRow({ stats, className, ...props }: StatRowProps) {
  return (
    <dl
      data-slot="stat-row"
      className={cn('flex w-fit items-center gap-2 text-ink sm:gap-3', className)}
      {...props}
    >
      {stats.map((stat) => (
        <div key={stat.label} className="flex items-center gap-1">
          <dt>
            <StatDoodle icon={stat.icon} accent={stat.accent} className="size-6 sm:size-7" />
            <span className="sr-only">{stat.label}</span>
          </dt>
          <dd className="font-display text-xl leading-none font-black">
            <data value={stat.value}>{formatSigned(stat.value)}</data>
          </dd>
        </div>
      ))}
    </dl>
  );
}
