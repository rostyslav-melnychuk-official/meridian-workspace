import type { NumberMarkerProps } from '#components/number-marker';

const tones = ['blue', 'red', 'blue', 'yellow', 'red', 'yellow'] as const;

/** The paint colour of a power reserve level, the same wherever the level is shown. */
export function powerReserveTone(level: number): NonNullable<NumberMarkerProps['tone']> {
  return tones[level % tones.length] ?? 'blue';
}
