import type { ComponentProps, ReactElement } from 'react';
import { cn } from '#lib/cn';

/*
 * Hand-drawn accents (stars, bolts, a scribbled X, a crown, tape, a safety pin). Purely
 * decorative: always hidden from screen readers, a few per screen, never inside controls.
 * They draw in `currentColor`, so colour them with a text token (`text-hero-red`).
 */

const shapes = {
  star: (
    <path
      d="M50 6 L61 37 L94 38 L68 58 L78 91 L50 72 L22 91 L32 58 L6 38 L39 37 Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinejoin="round"
    />
  ),
  bolt: (
    <path
      d="M58 4 L22 54 L46 54 L34 96 L78 40 L52 40 L66 4 Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinejoin="round"
    />
  ),
  'scribble-x': (
    <g fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round">
      <path d="M14 16 C38 40 60 62 86 88" />
      <path d="M20 12 C42 38 64 58 90 80" strokeWidth="4" />
      <path d="M86 14 C60 38 40 62 12 86" />
    </g>
  ),
  crown: (
    <path
      d="M10 78 L14 30 L34 54 L50 18 L66 54 L86 30 L90 78 Z M10 86 H90"
      fill="none"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  ),
  tape: (
    <path
      d="M4 34 L8 30 L4 26 L96 22 L92 27 L97 31 L94 36 L97 40 L6 44 L9 39 Z"
      fill="currentColor"
      fillOpacity="0.75"
    />
  ),
  'safety-pin': (
    <g
      transform="rotate(-35 50 50)"
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="16" cy="50" r="8" />
      <path d="M23 45 H80" />
      <path d="M23 55 L78 51" />
      <path d="M76 39 H92 V53 H76 Z" fill="currentColor" />
    </g>
  ),
} satisfies Record<string, ReactElement>;

export type DoodleShape = keyof typeof shapes;

export const doodleShapes = Object.keys(shapes) as DoodleShape[];

export interface DoodleProps extends Omit<ComponentProps<'svg'>, 'children'> {
  shape: DoodleShape;
}

export function Doodle({ shape, className, ...props }: DoodleProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden
      focusable="false"
      data-slot="doodle"
      className={cn('pointer-events-none size-12 shrink-0', className)}
      {...props}
    >
      {shapes[shape]}
    </svg>
  );
}
