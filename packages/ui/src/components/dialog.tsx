import { XIcon } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '#lib/cn';
import { IconButton } from '#components/button';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export interface DialogContentProps extends ComponentProps<typeof DialogPrimitive.Content> {
  /** Accessible name of the close button, already translated. */
  closeLabel: string;
}

/**
 * A paper card stamped onto a dimmed page. Radix handles focus trapping, Escape and `aria-modal`;
 * give it a `DialogTitle` and either a `DialogDescription` or `aria-describedby={undefined}`.
 */
export function DialogContent({ className, children, closeLabel, ...props }: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="dialog-overlay"
        className="fixed inset-0 z-50 bg-page/85"
      />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          'pop-ink fixed inset-4 z-50 m-auto h-fit max-h-overlay max-w-lg overflow-y-auto rounded-scrap border-3 border-ink bg-paper p-5 text-ink shadow-pop-lg sm:p-6',
          'focus-visible:focus-ring motion-safe:data-[state=open]:animate-stamp',
          className,
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close asChild>
          <IconButton
            label={closeLabel}
            icon={<XIcon strokeWidth={3} />}
            variant="paper"
            className="absolute top-2 right-2 shadow-pop-sm"
          />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn('mb-4 flex flex-col gap-2 pr-12', className)}
      {...props}
    />
  );
}

/** Actions; stacked full-width on phones (primary first, in thumb reach), in a row on desktop. */
export function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn('mt-6 flex flex-col gap-3 sm:flex-row-reverse sm:justify-start', className)}
      {...props}
    />
  );
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        'font-display text-3xl leading-none font-black text-hero-red-ink uppercase italic',
        className,
      )}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('text-ink-muted', className)}
      {...props}
    />
  );
}
