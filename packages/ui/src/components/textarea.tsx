import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '#lib/cn';
import { fieldClasses } from '#components/input';

const textareaVariants = cva([fieldClasses, 'field-sizing-content resize-y'], {
  variants: {
    variant: {
      plain: 'min-h-28 py-2',
      // Text sits on notebook rules; no vertical padding, so lines and rules stay aligned.
      lined: 'lined min-h-32 py-0',
    },
    size: {
      md: '',
      // Two lines, for a short note. Grows like the other.
      sm: 'min-h-16',
    },
  },
  defaultVariants: { variant: 'lined', size: 'md' },
});

export type TextareaProps = ComponentProps<'textarea'> & VariantProps<typeof textareaVariants>;

/** Multi-line text, on notebook rules by default. Grows with its content. */
export function Textarea({ className, variant, size, ...props }: TextareaProps) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(textareaVariants({ variant, size }), className)}
      {...props}
    />
  );
}
