import { CheckIcon } from 'lucide-react';
import { DropdownMenu as DropdownMenuPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '#lib/cn';

/**
 * Non-modal by default: the page stays scrollable and readable to screen readers while the menu is
 * open (a modal menu would `aria-hide` the page, trigger included). Escape, a tap outside and
 * focus return to the trigger work either way.
 */
export function DropdownMenu({
  modal = false,
  ...props
}: ComponentProps<typeof DropdownMenuPrimitive.Root>) {
  return <DropdownMenuPrimitive.Root modal={modal} {...props} />;
}

export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;
export const DropdownMenuGroup = DropdownMenuPrimitive.Group;

/**
 * A paper scrap that drops from its trigger. Radix handles focus, arrow keys, typeahead, Escape
 * and the `menu` roles; items are 44px tall for thumbs at the table.
 */
export function DropdownMenuContent({
  className,
  sideOffset = 6,
  align = 'end',
  collisionPadding = 8,
  ...props
}: ComponentProps<typeof DropdownMenuPrimitive.Content>) {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        data-slot="dropdown-menu-content"
        sideOffset={sideOffset}
        align={align}
        collisionPadding={collisionPadding}
        className={cn(
          'pop-ink z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-48 overflow-y-auto',
          'max-w-(--radix-dropdown-menu-content-available-width) rounded-scrap border-3 border-ink bg-paper p-1 text-ink shadow-pop',
          'origin-(--radix-dropdown-menu-content-transform-origin) motion-safe:data-[state=open]:animate-stamp',
          className,
        )}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  );
}

const itemBase = [
  'relative flex min-h-touch cursor-pointer items-center gap-3 rounded-scrap px-3 py-2 outline-none select-none',
  // The highlighted item (pointer or keyboard) is a mustard strip with an ink edge.
  'data-highlighted:bg-hero-yellow data-highlighted:text-on-hero-yellow data-highlighted:shadow-pop-sm',
  'data-disabled:cursor-not-allowed data-disabled:opacity-60',
];

export function DropdownMenuItem({
  className,
  ...props
}: ComponentProps<typeof DropdownMenuPrimitive.Item>) {
  return (
    <DropdownMenuPrimitive.Item
      data-slot="dropdown-menu-item"
      className={cn(
        itemBase,
        'font-display text-lg leading-tight font-extrabold tracking-wide uppercase italic',
        '[&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0',
        className,
      )}
      {...props}
    />
  );
}

/**
 * An item that is ticked or not, like a checkbox: an inked box with the tick, then the label in
 * body text (these labels are often whole phrases). Selecting it closes the menu unless the
 * `onSelect` handler calls `event.preventDefault()`, which keeps it open for ticking several.
 */
export function DropdownMenuCheckboxItem({
  className,
  children,
  ...props
}: ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem>) {
  return (
    <DropdownMenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      className={cn(itemBase, 'text-base leading-snug whitespace-normal', className)}
      {...props}
    >
      <span
        aria-hidden
        className="grid size-6 shrink-0 place-content-center rounded-scrap border-3 border-ink bg-photo text-ink"
      >
        <DropdownMenuPrimitive.ItemIndicator className="motion-safe:animate-stamp">
          <CheckIcon strokeWidth={4} className="size-4" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {children}
    </DropdownMenuPrimitive.CheckboxItem>
  );
}

/** A non-interactive heading inside the menu (e.g. whose account it is), shown as written. */
export function DropdownMenuLabel({
  className,
  ...props
}: ComponentProps<typeof DropdownMenuPrimitive.Label>) {
  return (
    <DropdownMenuPrimitive.Label
      data-slot="dropdown-menu-label"
      className={cn('px-3 py-2 text-sm text-ink-muted wrap-anywhere', className)}
      {...props}
    />
  );
}

export function DropdownMenuSeparator({
  className,
  ...props
}: ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn('-mx-1 my-1 h-0.5 bg-ink', className)}
      {...props}
    />
  );
}
