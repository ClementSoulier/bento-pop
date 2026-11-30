'use client';

import { useState } from 'react';
import { SmartImage } from '@/components/SmartImage';
import { clsx } from '@/lib/clsx';
import type { ShopImage } from '@/lib/shop/catalog';

/** Les photos d'une fiche : la grande, et les vignettes pour changer. */
export function ProductGallery({ images, name }: { images: ShopImage[]; name: string }) {
  const [current, setCurrent] = useState(0);
  const main = images[current] ?? images[0];

  return (
    <div>
      <div className="relative aspect-square w-full overflow-hidden rounded-[26px] border-[4px] border-bento-ink bg-bento-cream shadow-stamp-lg">
        {main ? (
          <SmartImage
            src={main.url}
            alt={main.alt || name}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 560px"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-display text-[64px] text-bento-ink/70">
            Merch
          </div>
        )}
      </div>
      {images.length > 1 ? (
        <ul className="mt-4 flex flex-wrap gap-3" aria-label="Autres photos">
          {images.map((img, i) => (
            <li key={img.url}>
              <button
                type="button"
                onClick={() => setCurrent(i)}
                aria-label={`Voir la photo ${i + 1} : ${img.alt || name}`}
                aria-pressed={i === current}
                className={clsx(
                  'relative block h-[72px] w-[72px] overflow-hidden rounded-[14px] border-[3px] border-bento-ink bg-bento-cream',
                  'transition-[transform,box-shadow]',
                  i === current
                    ? 'shadow-[0_0_0_3px_var(--bento-red)]'
                    : 'shadow-[0_3px_0_var(--bento-ink)] hover:-translate-y-0.5',
                )}
              >
                <SmartImage src={img.url} alt="" fill sizes="72px" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
