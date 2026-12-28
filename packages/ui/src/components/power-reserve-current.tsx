import type { ComponentProps, ReactNode } from 'react';
import { NumberMarker } from '#components/number-marker';
import { cn } from '#lib/cn';
import { powerReserveTone } from '#lib/power-reserve-tone';

export interface PowerReserveCurrentProps extends Omit<
  ComponentProps<'div'>,
  'title' | 'children'
> {
  /** The current level, from fresh (0) to out of the fight. */
  level: number;
  /** The level's title, already translated. */
  title: string;
  /** A short handwritten flavour line under the title. */
  line?: string;
  /** What the viewer can do about it, e.g. a "Change" button. */
  action?: ReactNode;
}

/**
 * Only the current power reserve level: its number, title and line, and room for one action. The
 * whole scale is `PowerReserveTrack`; a level has the same colour in both.
 */
export function PowerReserveCurrent({
  level,
  title,
  line,
  action,
  className,
  ...props
}: PowerReserveCurrentProps) {
  return (
    <div
      data-slot="power-reserve-current"
      className={cn('flex min-w-0 flex-col items-start gap-4 text-ink', className)}
      {...props}
    >
      <div className="flex w-full items-center gap-3">
        <NumberMarker size="lg" tone={powerReserveTone(level)}>
          {level}
        </NumberMarker>
        <p className="min-w-0 flex-1">
          <span className="block font-display text-2xl leading-tight font-extrabold wrap-anywhere uppercase italic">
            {title}
          </span>
          {line ? <span className="block font-hand text-xl leading-tight">{line}</span> : null}
        </p>
      </div>
      {action}
    </div>
  );
}
