import type { ComponentProps } from 'react';
import { Doodle } from '#components/doodle';
import { cn } from '#lib/cn';

/**
 * A portrait taped to the page, slightly tilted. Pass an `<img>` with its `alt` as the child; it
 * fills the frame. Without one the frame is an empty decoration, hidden from screen readers. The
 * frame takes the width it is given and keeps a 4:5 shape.
 */
export function PortraitFrame({ className, children, ...props }: ComponentProps<'div'>) {
  const empty = children === undefined || children === null || children === false;
  return (
    <div
      data-slot="portrait-frame"
      aria-hidden={empty || undefined}
      className={cn('pop-ink relative rotate-1', className)}
      {...props}
    >
      <div className="rounded-scrap border-3 border-ink bg-photo p-1.5 shadow-pop md:p-2.5">
        <div className="relative flex aspect-4/5 items-center justify-center overflow-hidden border-2 border-ink bg-paper [&>img]:size-full [&>img]:object-cover">
          {empty ? (
            <>
              <div className="absolute inset-0 halftone opacity-10" />
              <Doodle shape="star" className="size-1/2 text-paper-aged" />
            </>
          ) : (
            children
          )}
        </div>
      </div>
      <Doodle
        shape="tape"
        className="absolute -top-4 -right-1 size-12 rotate-30 text-hero-blue md:-top-8 md:-right-6 md:size-24"
      />
    </div>
  );
}
