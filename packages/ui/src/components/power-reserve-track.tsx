import { CheckIcon } from 'lucide-react';
import { type ComponentProps, type KeyboardEvent, useRef } from 'react';
import { NumberMarker, type NumberMarkerProps } from '#components/number-marker';
import { cn } from '#lib/cn';

/** One level of the track, as text the app has already translated. */
export interface PowerReserveLevel {
  title: string;
  /** A short handwritten flavour line under the title. */
  line?: string;
}

export interface PowerReserveTrackProps extends Omit<
  ComponentProps<'div'>,
  'onSelect' | 'children'
> {
  /** The current level, an index into `levels`. */
  level: number;
  /** Every level in order, from fresh (0) to out of the fight. */
  levels: readonly PowerReserveLevel[];
  /** Accessible name of the track, already translated ("Power reserve"). */
  label: string;
  /** Makes each level a choice. Without it the track is read-only. */
  onSelect?: (level: number) => void;
  disabled?: boolean;
}

const tones: NonNullable<NumberMarkerProps['tone']>[] = [
  'blue',
  'red',
  'blue',
  'yellow',
  'red',
  'yellow',
];

/**
 * The paper sheet's reserve track: numbered levels with a title and a handwritten line, the
 * current one framed and ticked. With `onSelect` it is a radio group (tap a level, or use the
 * arrow keys); without it, a read-only list that marks the current level with `aria-current`.
 */
export function PowerReserveTrack({
  level,
  levels,
  label,
  onSelect,
  disabled = false,
  className,
  ...props
}: PowerReserveTrackProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const interactive = onSelect !== undefined;

  const choose = (next: number) => {
    const clamped = Math.min(levels.length - 1, Math.max(0, next));
    refs.current[clamped]?.focus();
    if (clamped !== level) onSelect?.(clamped);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const keys: Record<string, number> = {
      ArrowDown: level + 1,
      ArrowRight: level + 1,
      ArrowUp: level - 1,
      ArrowLeft: level - 1,
      Home: 0,
      End: levels.length - 1,
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    choose(next);
  };

  const row = (item: PowerReserveLevel, index: number) => {
    const current = index === level;
    const content = (
      <>
        <NumberMarker tone={tones[index % tones.length]}>{index}</NumberMarker>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-xl leading-tight font-extrabold uppercase italic">
            {item.title}
          </span>
          {item.line ? (
            <span className="block font-hand text-lg leading-tight">{item.line}</span>
          ) : null}
        </span>
        <span
          aria-hidden
          className={cn(
            'flex size-8 shrink-0 items-center justify-center border-3 border-ink bg-photo',
            current ? 'motion-safe:animate-stamp' : 'opacity-0',
          )}
        >
          {current ? <CheckIcon className="size-6" strokeWidth={4} /> : null}
        </span>
      </>
    );
    const rowClass = cn(
      'flex w-full items-center gap-3 rounded-scrap border-3 p-2 text-left text-ink',
      current ? 'border-ink bg-paper shadow-pop' : 'border-transparent bg-paper-aged',
    );

    if (!interactive) {
      return (
        <li key={index} aria-current={current ? 'step' : undefined} className={rowClass}>
          {content}
        </li>
      );
    }
    return (
      <button
        key={index}
        ref={(node) => {
          refs.current[index] = node;
        }}
        type="button"
        role="radio"
        aria-checked={current}
        tabIndex={current ? 0 : -1}
        disabled={disabled}
        onClick={() => {
          choose(index);
        }}
        onKeyDown={onKeyDown}
        className={cn(
          rowClass,
          'min-h-touch cursor-pointer focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-60',
        )}
      >
        {content}
      </button>
    );
  };

  return (
    <div data-slot="power-reserve-track" className={cn('min-w-0', className)} {...props}>
      {interactive ? (
        <div
          role="radiogroup"
          aria-label={label}
          aria-disabled={disabled || undefined}
          className="flex flex-col gap-2"
        >
          {levels.map(row)}
        </div>
      ) : (
        <ol aria-label={label} className="flex flex-col gap-2">
          {levels.map(row)}
        </ol>
      )}
    </div>
  );
}
