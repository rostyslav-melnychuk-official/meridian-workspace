import type { ComponentProps } from 'react';
import { cn } from '#lib/cn';

/**
 * A sheet of paper ruled into a table: an ink strip of display capitals for the header, ink rules
 * between rows, every other row on aged paper. Built for wide screens; on a narrow one the table
 * scrolls sideways inside its own frame instead of squeezing the columns. The frame takes keyboard
 * focus, so arrow keys can scroll it too.
 */
export function Table({ className, ...props }: ComponentProps<'table'>) {
  return (
    <div
      data-slot="table-container"
      // A scrolling region must be reachable by keyboard (axe: scrollable-region-focusable).
      tabIndex={0}
      className="pop-ink focus-visible:focus-ring relative w-full overflow-x-auto rounded-scrap border-3 border-ink bg-paper text-ink shadow-pop"
    >
      <table
        data-slot="table"
        className={cn('w-full caption-bottom border-collapse text-left', className)}
        {...props}
      />
    </div>
  );
}

export function TableHeader({ className, ...props }: ComponentProps<'thead'>) {
  return (
    <thead data-slot="table-header" className={cn('bg-ink text-white', className)} {...props} />
  );
}

export function TableBody({ className, ...props }: ComponentProps<'tbody'>) {
  return (
    <tbody
      data-slot="table-body"
      className={cn(
        '[&>tr]:border-t-2 [&>tr]:border-ink [&>tr:nth-child(even)]:bg-paper-aged',
        className,
      )}
      {...props}
    />
  );
}

export function TableRow({ className, ...props }: ComponentProps<'tr'>) {
  return <tr data-slot="table-row" className={cn(className)} {...props} />;
}

/** A column heading: white condensed capitals on the ink strip. */
export function TableHead({ className, scope = 'col', ...props }: ComponentProps<'th'>) {
  return (
    <th
      data-slot="table-head"
      scope={scope}
      className={cn(
        'px-4 py-2 align-middle font-display text-base leading-tight font-extrabold tracking-wider whitespace-nowrap uppercase italic',
        className,
      )}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return (
    <td data-slot="table-cell" className={cn('px-4 py-3 align-middle', className)} {...props} />
  );
}

/** What the table is, for screen readers; visible under the table unless hidden with `sr-only`. */
export function TableCaption({ className, ...props }: ComponentProps<'caption'>) {
  return (
    <caption
      data-slot="table-caption"
      className={cn('px-4 py-3 text-sm text-ink-muted', className)}
      {...props}
    />
  );
}
