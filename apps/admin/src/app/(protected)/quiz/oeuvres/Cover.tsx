import { clsx } from '@/lib/clsx';

/** L'image d'une fiche, à sa taille de vignette ; un carré vide si elle n'en a pas. */
export function Cover({ src, large }: { src: string | null; large?: boolean }) {
  const size = large ? 'h-14 w-14' : 'h-10 w-10';
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      className={clsx(size, 'shrink-0 rounded-md border border-admin-border object-cover')}
    />
  ) : (
    <span
      aria-hidden
      className={clsx(size, 'shrink-0 rounded-md border border-dashed border-admin-border-strong')}
    />
  );
}
