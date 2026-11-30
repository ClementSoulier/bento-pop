'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { StampButton } from '@/components/StampButton';
import { MAX_PER_VARIANT, cartCount } from '@/lib/shop/cart';
import { useCart, useIsClient } from '@/lib/shop/cart-store';
import type { ShopVariant } from '@/lib/shop/catalog';
import { stockLabel } from '@/lib/shop/pricing';
import { clsx } from '@/lib/clsx';

/**
 * Choix de la taille et de la quantité, puis « Ajouter au panier » (D7). Le
 * panier ne garde que la variante et la quantité ; la quantité proposée tient
 * compte de ce qui est déjà dans le panier et du stock lu à l'affichage. La
 * base revérifie tout au moment de payer.
 */
export function AddToCart({ variants, productName }: { variants: ShopVariant[]; productName: string }) {
  const { cart, add } = useCart();
  const isClient = useIsClient();
  const groupId = useId();
  const single = variants.length === 1;
  // Une seule variante (« Taille unique ») : rien à choisir.
  const [selectedId, setSelectedId] = useState<string | null>(single ? (variants[0]?.id ?? null) : null);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selected = variants.find((v) => v.id === selectedId) ?? null;
  const inCart = isClient && selected ? (cart.find((l) => l.variantId === selected.id)?.quantity ?? 0) : 0;
  const max = selected ? Math.max(0, Math.min(MAX_PER_VARIANT, selected.stock) - inCart) : 0;
  const allSoldOut = variants.every((v) => v.stock <= 0);

  const onAdd = () => {
    setError(null);
    if (!selected) {
      setError('Choisis d’abord une taille.');
      return;
    }
    const qty = Math.min(quantity, max);
    if (qty < 1) return;
    if (!add(selected.id, qty)) {
      setError('Ton navigateur refuse de garder le panier (navigation privée ?).');
      return;
    }
    setQuantity(1);
    setAdded(`${qty} × ${productName}${single ? '' : ` (${selected.label})`} ajouté${qty > 1 ? 's' : ''} au panier.`);
  };

  if (allSoldOut) {
    return (
      <p className="rounded-[18px] border-[3px] border-bento-ink bg-bento-cream px-5 py-4 font-display-sm text-[18px]">
        Épuisé pour le moment.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {!single ? (
        <fieldset>
          <legend id={groupId} className="mb-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-bento-ink/70">
            Taille
          </legend>
          <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-labelledby={groupId}>
            {variants.map((v) => {
              const out = v.stock <= 0;
              const active = v.id === selectedId;
              const hint = stockLabel(v.stock);
              return (
                <button
                  key={v.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={`${v.label}${hint ? `, ${hint.toLowerCase()}` : ''}`}
                  disabled={out}
                  onClick={() => {
                    setSelectedId(v.id);
                    setQuantity(1);
                    setAdded(null);
                    setError(null);
                  }}
                  className={clsx(
                    'min-w-[56px] rounded-[14px] border-[3px] border-bento-ink px-3.5 pt-2 pb-1.5 font-bold text-[15px]',
                    'transition-[transform,box-shadow,background-color]',
                    out
                      ? 'cursor-not-allowed bg-bento-cream/50 text-bento-ink/40 line-through'
                      : active
                        ? 'bg-bento-ink text-bento-yellow'
                        : 'bg-bento-cream text-bento-ink shadow-[0_3px_0_var(--bento-ink)] hover:-translate-y-0.5',
                  )}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
          {selected ? (
            <p className="mt-2 text-[13px] text-bento-ink/70" aria-live="polite">
              {stockLabel(selected.stock) ?? 'En stock'}
            </p>
          ) : null}
        </fieldset>
      ) : selected && stockLabel(selected.stock) ? (
        <p className="text-[13px] text-bento-ink/70">{stockLabel(selected.stock)}</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center rounded-full border-[3px] border-bento-ink bg-bento-cream" role="group" aria-label="Quantité">
          <button
            type="button"
            className="grid h-10 w-10 place-items-center text-[20px] font-bold disabled:opacity-30"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1}
            aria-label="Un de moins"
          >
            −
          </button>
          <span className="min-w-[28px] text-center font-mono text-[16px] font-bold" aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            className="grid h-10 w-10 place-items-center text-[20px] font-bold disabled:opacity-30"
            onClick={() => setQuantity((q) => Math.min(Math.max(1, max), q + 1))}
            disabled={!selected || quantity >= max}
            aria-label="Un de plus"
          >
            +
          </button>
        </div>
        <StampButton variant="primary" size="lg" onClick={onAdd} disabled={Boolean(selected) && max < 1}>
          {selected && max < 1 && inCart > 0 ? 'Déjà tout dans ton panier' : 'Ajouter au panier'}
        </StampButton>
      </div>

      <div aria-live="polite">
        {error ? <p className="text-[14px] font-semibold text-bento-red">{error}</p> : null}
        {added ? (
          <p className="text-[14px]">
            {added}{' '}
            <Link href="/boutique/panier" className="font-bold underline decoration-bento-red decoration-[3px] underline-offset-[3px]">
              Voir le panier ({cartCount(cart)})
            </Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}
