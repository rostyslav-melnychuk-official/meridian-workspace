import { cva, type VariantProps } from 'class-variance-authority';
import { Avatar as AvatarPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '#lib/cn';

const avatarVariants = cva(
  'relative inline-flex shrink-0 overflow-hidden rounded-scrap border-ink bg-photo select-none',
  {
    variants: {
      size: {
        sm: 'size-8 border-2',
        md: 'size-12 border-3 shadow-pop-sm',
        lg: 'size-24 border-3 shadow-pop',
      },
      tilt: { none: '', left: '-rotate-2', right: 'rotate-2' },
    },
    defaultVariants: { size: 'md', tilt: 'none' },
  },
);

const fallbackText = { sm: 'text-base', md: 'text-2xl', lg: 'text-5xl' } as const;

/**
 * Up to two initials of a name: the first letter of its first and last word ("Чемпіон Сили" →
 * "ЧС", "Їжак" → "Ї"). Works by code point, so any script (Cyrillic, Latin, …) is fine.
 */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/u).filter(Boolean);
  const first = words[0];
  if (first === undefined) return '?';
  const last = words.length > 1 ? words.at(-1) : undefined;
  return [first, last]
    .map((word) => (word === undefined ? '' : (Array.from(word)[0] ?? '')))
    .join('')
    .toLocaleUpperCase();
}

export interface AvatarProps
  extends
    Omit<ComponentProps<typeof AvatarPrimitive.Root>, 'children'>,
    VariantProps<typeof avatarVariants> {
  /** Picture URL; while it loads, or when it fails or is missing, the initials show instead. */
  src?: string | undefined;
  /** Whose picture it is, as written (any language). The initials come from it. */
  name: string;
  /**
   * Accessible name, already translated; defaults to `name`. Pass `""` when the name is shown next
   * to the avatar anyway: the avatar is then decorative and hidden from screen readers.
   */
  alt?: string;
}

/**
 * A portrait in an ink photo frame, like the photo on the paper sheet. Falls back to the person's
 * initials on mustard when there is no picture.
 */
export function Avatar({
  src,
  name,
  alt = name,
  size,
  tilt,
  className,
  lang,
  ...props
}: AvatarProps) {
  const decorative = alt === '';
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      className={cn(avatarVariants({ size, tilt }), className)}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': alt })}
      lang={lang}
      {...props}
    >
      {src && (
        <AvatarPrimitive.Image
          data-slot="avatar-image"
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          className="size-full object-cover"
        />
      )}
      <AvatarPrimitive.Fallback
        data-slot="avatar-fallback"
        aria-hidden
        className={cn(
          fallbackText[size ?? 'md'],
          'flex size-full items-center justify-center bg-hero-yellow font-display leading-none font-black text-on-hero-yellow uppercase italic',
        )}
      >
        {initialsOf(name)}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
