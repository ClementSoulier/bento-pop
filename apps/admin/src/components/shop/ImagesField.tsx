'use client';

import { PhotoUploader } from '@/components/PhotoUploader';
import { SHOP_BUCKET } from '@/lib/shop/catalog';
import { MAX_IMAGES } from '@/lib/shop/schemas';
import { clsx } from '@/lib/clsx';

export type ImageItem = { url: string; alt: string; width: number; height: number };

/** Côté des photos recadrées : carrées, 1600 px (docs/BOUTIQUE.md, D6). */
const PHOTO_SIZE = 1600;

type Props = {
  value: ImageItem[];
  onChange: (next: ImageItem[]) => void;
  /** Messages par chemin (« images », « images.0.alt »). */
  errors: Record<string, string>;
};

/**
 * Les photos d'une fiche : jusqu'à six, recadrées en carré à l'envoi. La
 * première sert de couverture sur le site et de photo dans la page de paiement.
 */
export function ImagesField({ value, onChange, errors }: Props) {
  const full = value.length >= MAX_IMAGES;

  const update = (index: number, patch: Partial<ImageItem>) =>
    onChange(value.map((img, i) => (i === index ? { ...img, ...patch } : img)));
  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    const [moved] = next.splice(index, 1);
    if (moved) next.splice(target, 0, moved);
    onChange(next);
  };
  const remove = (index: number) => onChange(value.filter((_, i) => i !== index));

  return (
    <div>
      {value.length === 0 ? (
        <p className="mb-3 text-[12px] text-admin-muted">
          Aucune photo. La première ajoutée sert de couverture.
        </p>
      ) : (
        <ul className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {value.map((img, i) => {
            const altError = errors[`images.${i}.alt`];
            return (
              <li key={img.url} className="rounded-admin-input border border-admin-border bg-admin-surface-2 p-2">
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.alt || `Photo ${i + 1}`}
                    className="aspect-square w-full rounded-md border border-admin-border object-cover"
                  />
                  {i === 0 ? (
                    <span className="absolute left-1.5 top-1.5 rounded bg-bento-yellow px-1.5 py-px font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-bento-ink">
                      Couverture
                    </span>
                  ) : null}
                </div>
                <label className="mt-2 block">
                  <span className="sr-only">Texte alternatif de la photo {i + 1}</span>
                  <input
                    className={clsx('admin-input text-[12px]', altError && 'border-bento-red')}
                    placeholder="Ce que montre la photo"
                    value={img.alt}
                    maxLength={200}
                    onChange={(e) => update(i, { alt: e.target.value })}
                  />
                </label>
                {altError ? <span className="mt-1 block text-[11px] text-bento-red">{altError}</span> : null}
                <div className="mt-2 flex items-center gap-1">
                  <button
                    type="button"
                    className="admin-btn admin-btn-sm admin-btn-ghost"
                    title="Avancer la photo"
                    aria-label={`Avancer la photo ${i + 1}`}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn-sm admin-btn-ghost"
                    title="Reculer la photo"
                    aria-label={`Reculer la photo ${i + 1}`}
                    disabled={i === value.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    →
                  </button>
                  <span className="flex-1" />
                  <button
                    type="button"
                    className="admin-btn admin-btn-sm admin-btn-ghost hover:text-bento-red"
                    title="Retirer la photo"
                    aria-label={`Retirer la photo ${i + 1}`}
                    onClick={() => remove(i)}
                  >
                    ✕
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <PhotoUploader
        currentUrl={null}
        showPreview={false}
        buttonLabel={full ? `${MAX_IMAGES} photos au plus` : '+ Ajouter une photo'}
        disabled={full}
        bucket={SHOP_BUCKET}
        pathPrefix="products/"
        outputFormat="webp"
        targetSize={PHOTO_SIZE}
        aspect={1}
        modalLabel="Photo d’article · format carré"
        onUploaded={(url) => onChange([...value, { url, alt: '', width: PHOTO_SIZE, height: PHOTO_SIZE }])}
      />
      {errors.images ? <p className="mt-2 text-[11px] text-bento-red">{errors.images}</p> : null}
    </div>
  );
}
