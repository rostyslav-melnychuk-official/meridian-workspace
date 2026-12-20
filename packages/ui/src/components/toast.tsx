import {
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  LoaderCircleIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import { Toaster as Sonner, toast } from 'sonner';
import { buttonVariants } from '#components/button';

export { toast };

export interface ToasterProps {
  /** Accessible name of the notifications region, already translated (e.g. "Notifications"). */
  label: string;
}

/**
 * Where `toast(...)` messages appear: paper slips with a pop shadow, at the bottom of the screen
 * on phones (in thumb reach). Mount one per app.
 */
export function Toaster({ label }: ToasterProps) {
  return (
    <Sonner
      position="bottom-center"
      containerAriaLabel={label}
      icons={{
        success: <CircleCheckIcon aria-hidden className="size-5 text-hero-blue" />,
        info: <InfoIcon aria-hidden className="size-5" />,
        warning: <TriangleAlertIcon aria-hidden className="size-5" />,
        error: <CircleAlertIcon aria-hidden className="size-5 text-hero-red-ink" />,
        loading: <LoaderCircleIcon aria-hidden className="size-5 motion-safe:animate-spin" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'pop-ink flex w-full items-start gap-3 rounded-scrap border-3 border-ink bg-paper p-4 font-body text-ink shadow-pop',
          title: 'font-display text-lg leading-tight font-extrabold uppercase italic',
          description: 'text-ink-muted',
          icon: 'mt-0.5 shrink-0',
          error: 'border-l-8 border-l-hero-red',
          warning: 'border-l-8 border-l-hero-yellow',
          success: 'border-l-8 border-l-hero-blue',
          actionButton: buttonVariants({ size: 'sm', className: 'ml-auto' }),
          cancelButton: buttonVariants({ size: 'sm', variant: 'paper' }),
        },
      }}
    />
  );
}
