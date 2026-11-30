'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { SmartImage } from '@/components/SmartImage';
import { StampButton, StampLink } from '@/components/StampButton';
import { MAX_PER_VARIANT } from '@/lib/shop/cart';
import type { CartApiLine, CartApiResponse } from '@/lib/shop/cart-api';
import { useCart, useIsClient } from '@/lib/shop/cart-store';
import {
  formatEuros,
  formatEventDate,
  missingForFreeShipping,
  shippingCents,
  vatIncludedCents,
  type Delivery,
} from '@/lib/shop/pricing';
import { clsx } from '@/lib/clsx';

type Load = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; data: CartApiResponse };

/**
 * Le panier (docs/BOUTIQUE.md §5) : les lignes relues en base, le choix entre
 * l'envoi et le retrait sur un événement, le récapitulatif, puis « Payer »,
 * qui reste inactif tant que le paiement n'est pas branché (lot 4) ou que la
 * boutique est fermée.
 */
export function CartView() {
  const isClient = useIsClient();
  const { cart, update, remove } = useCart();
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [delivery, setDelivery] = useState<Delivery>({ kind: 'shipping' });
  const [notice, setNotice] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  // Relire le panier après un refus du paiement (stock, boutique fermée, retrait retiré).
  const [reloadKey, setReloadKey] = useState(0);

  // Relu à chaque changement de variantes ; une quantité changée se calcule ici.
  const idsKey = useMemo(() => cart.map((l) => l.variantId).sort().join(','), [cart]);

  useEffect(() => {
    if (!isClient || idsKey === '') return;
    const controller = new AbortController();
    setLoad((prev) => (prev.state === 'ready' ? prev : { state: 'loading' }));
    fetch('/api/boutique/panier', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lines: cart }),
      signal: controller.signal,
    })
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as (CartApiResponse & { error?: string }) | null;
        if (!res.ok || !body || !Array.isArray(body.lines)) {
          setLoad({ state: 'error', message: body?.error ?? 'Le panier n’a pas pu être relu. Réessaie dans un instant.' });
          return;
        }
        setLoad({ state: 'ready', data: body });
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setLoad({ state: 'error', message: 'Le panier n’a pas pu être relu. Vérifie ta connexion.' });
      });
    return () => controller.abort();
    // `cart` est lu au moment de l'appel ; seules les variantes déclenchent une relecture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isClient, idsKey, reloadKey]);

  const data = load.state === 'ready' ? load.data : null;
  const known = useMemo(() => new Map((data?.lines ?? []).map((l) => [l.variantId, l])), [data]);

  // Une quantité au-delà du stock relu est ramenée au stock, et on le dit.
  useEffect(() => {
    if (!data) return;
    const adjusted: string[] = [];
    for (const line of cart) {
      const info = known.get(line.variantId);
      if (info?.available && info.stock > 0 && line.quantity > info.stock) {
        update(line.variantId, info.stock);
        adjusted.push(`${info.productName}${info.variantLabel === 'Taille unique' ? '' : ` (${info.variantLabel})`}`);
      }
    }
    if (adjusted.length > 0) {
      setNotice(`Il en reste moins que prévu : la quantité de ${adjusted.join(', ')} a été ajustée au stock.`);
    }
  }, [data, cart, known, update]);

  // Un événement de retrait qui n'est plus proposé ramène à l'envoi.
  useEffect(() => {
    if (delivery.kind === 'pickup' && data && !data.pickups.some((p) => p.id === delivery.eventId)) {
      setDelivery({ kind: 'shipping' });
    }
  }, [data, delivery]);

  if (!isClient) return <CartShell>Chargement du panier…</CartShell>;

  if (cart.length === 0) {
    return (
      <div className="rounded-3xl border-[4px] border-bento-ink bg-bento-cream px-8 py-14 text-center shadow-stamp">
        <p className="font-display-sm text-[24px]">Ton panier est vide</p>
        <p className="mt-3 text-[15px] text-bento-ink/70">Les t-shirts, stickers et posters t’attendent.</p>
        <div className="mt-6">
          <StampLink href="/boutique" variant="primary">
            Voir la boutique
          </StampLink>
        </div>
      </div>
    );
  }

  if (load.state === 'loading') return <CartShell>Chargement du panier…</CartShell>;
  if (load.state === 'error') {
    return (
      <CartShell>
        <span className="text-bento-red">{load.message}</span>
      </CartShell>
    );
  }

  const { data: ready } = load;
  type Row = { variantId: string; quantity: number; info: CartApiLine | undefined };
  const rows: Row[] = cart.map((line) => ({ ...line, info: known.get(line.variantId) }));
  const sellable = (r: Row): r is Row & { info: Extract<CartApiLine, { available: true }> } =>
    Boolean(r.info?.available && r.info.stock > 0);
  const valid = rows.filter(sellable);
  const blocked = rows.length - valid.length;
  const subtotal = valid.reduce((sum, r) => sum + r.info.unitPriceCents * r.quantity, 0);
  const shippingSettings = { feeCents: ready.shipping.feeCents, freeFromCents: ready.shipping.freeFromCents };
  const shipping = shippingCents(subtotal, shippingSettings, delivery);
  const shippingIfSent = shippingCents(subtotal, shippingSettings, { kind: 'shipping' });
  const total = subtotal + shipping;
  const missing = delivery.kind === 'shipping' ? missingForFreeShipping(subtotal, shippingSettings) : null;
  const canPay = ready.open && ready.paymentReady && blocked === 0 && valid.length > 0;

  const nameOf = (variantId: string) => {
    const info = known.get(variantId);
    return info?.available
      ? `${info.productName}${info.variantLabel === 'Taille unique' ? '' : ` (${info.variantLabel})`}`
      : 'un article';
  };

  // « Payer » : la landing réserve le stock et ouvre la page de Stripe (lot 4).
  const pay = async () => {
    setPaying(true);
    setPayError(null);
    try {
      const res = await fetch('/api/boutique/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lines: valid.map((r) => ({ variantId: r.variantId, quantity: r.quantity })), delivery }),
      });
      const body = (await res.json().catch(() => null)) as CheckoutReply | null;
      if (res.ok && body && 'url' in body && body.url) {
        window.location.assign(body.url);
        return;
      }
      setPayError(checkoutErrorMessage(body, nameOf));
      if (res.status === 409) setReloadKey((k) => k + 1);
    } catch {
      setPayError('Le paiement n’a pas pu démarrer. Vérifie ta connexion et réessaie.');
    }
    setPaying(false);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-4">
        {!ready.open ? (
          <p className="rounded-[18px] border-[3px] border-bento-ink bg-bento-red px-5 py-4 text-[15px] font-semibold text-bento-cream shadow-stamp">
            La boutique fait une pause : ton panier est gardé, les commandes reprennent bientôt.
          </p>
        ) : null}
        {notice ? (
          <p className="rounded-[18px] border-[3px] border-bento-ink bg-bento-cream px-5 py-3 text-[14px]" role="status">
            {notice}
          </p>
        ) : null}
        <ul className="space-y-4">
          {rows.map((row) => (
            <CartRow
              key={row.variantId}
              row={row}
              onQuantity={(q) => {
                setNotice(null);
                update(row.variantId, q);
              }}
              onRemove={() => {
                setNotice(null);
                remove(row.variantId);
              }}
            />
          ))}
        </ul>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-[110px]">
        <section className="rounded-[22px] border-[4px] border-bento-ink bg-bento-cream p-5 shadow-stamp">
          <h2 className="font-display-sm text-[20px]">Livraison</h2>
          <fieldset className="mt-3 space-y-2.5">
            <legend className="sr-only">Mode de livraison</legend>
            <DeliveryOption
              checked={delivery.kind === 'shipping'}
              onSelect={() => setDelivery({ kind: 'shipping' })}
              title="Envoi en France métropolitaine"
              detail={[shippingIfSent === 0 ? 'Offert' : formatEuros(shippingIfSent), ready.shipping.delayLabel]
                .filter(Boolean)
                .join(' · ')}
            />
            {ready.pickups.map((event) => (
              <DeliveryOption
                key={event.id}
                checked={delivery.kind === 'pickup' && delivery.eventId === event.id}
                onSelect={() => setDelivery({ kind: 'pickup', eventId: event.id })}
                title={`Retrait à ${event.title}`}
                detail={[`Gratuit · ${formatEventDate(event.date)}`, event.place, event.stand].filter(Boolean).join(' · ')}
              />
            ))}
          </fieldset>
          {missing !== null ? (
            <p className="mt-3 text-[13px] text-bento-ink/75">
              Plus que <strong>{formatEuros(missing)}</strong> pour l’envoi offert.
            </p>
          ) : null}
        </section>

        <section className="rounded-[22px] border-[4px] border-bento-ink bg-bento-cream p-5 shadow-stamp">
          <h2 className="font-display-sm text-[20px]">Récapitulatif</h2>
          <dl className="mt-3 space-y-1.5 text-[15px]">
            <div className="flex justify-between gap-4">
              <dt>Articles</dt>
              <dd className="font-mono">{formatEuros(subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>{delivery.kind === 'pickup' ? 'Retrait' : 'Envoi'}</dt>
              <dd className="font-mono">{shipping === 0 ? 'Offert' : formatEuros(shipping)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t-[3px] border-dashed border-bento-ink/25 pt-2 text-[18px] font-bold">
              <dt>Total TTC</dt>
              <dd className="font-mono">{formatEuros(total)}</dd>
            </div>
            <div className="flex justify-between gap-4 text-[12px] text-bento-ink/65">
              <dt>dont TVA (20 %)</dt>
              <dd className="font-mono">{formatEuros(vatIncludedCents(total))}</dd>
            </div>
          </dl>

          <StampButton
            variant="primary"
            size="lg"
            className="mt-5 w-full justify-center"
            disabled={!canPay || paying}
            onClick={pay}
          >
            {!ready.paymentReady ? 'Paiement bientôt disponible' : paying ? 'Ouverture du paiement…' : `Payer ${formatEuros(total)}`}
          </StampButton>
          {payError ? (
            <p role="alert" className="mt-3 text-[14px] font-semibold text-bento-red">
              {payError}
            </p>
          ) : null}
          <p className="mt-3 text-[12px] leading-[1.5] text-bento-ink/70">
            {blocked > 0
              ? 'Retire d’abord les articles qui ne sont plus disponibles.'
              : !ready.open
                ? 'La boutique fait une pause : le paiement reprendra bientôt.'
                : !ready.paymentReady
                  ? 'Le paiement en ligne ouvre très bientôt : ton panier est gardé dans ce navigateur.'
                  : 'Paiement sécurisé par Stripe : carte, Apple Pay ou Google Pay.'}
          </p>
          <p className="mt-3 text-[12px] leading-[1.5] text-bento-ink/70">
            Tu disposes de 14 jours après réception pour changer d’avis (droit de rétractation).{' '}
            <Link href="/cgv" className="underline">
              Conditions générales de vente
            </Link>
          </p>
        </section>
      </aside>
    </div>
  );
}

function CartRow({
  row,
  onQuantity,
  onRemove,
}: {
  row: { variantId: string; quantity: number; info: CartApiLine | undefined };
  onQuantity: (q: number) => void;
  onRemove: () => void;
}) {
  const info = row.info;
  if (!info || !info.available || info.stock <= 0) {
    return (
      <li className="flex items-center justify-between gap-4 rounded-[22px] border-[4px] border-dashed border-bento-ink/50 bg-bento-cream/60 p-4">
        <span className="text-[15px]">
          <strong>{info?.available ? info.productName : 'Un article'}</strong>{' '}
          {info?.available ? 'est épuisé depuis ton ajout.' : 'n’est plus en vente.'}
        </span>
        <button type="button" onClick={onRemove} className="font-bold underline decoration-bento-red decoration-[3px] underline-offset-[3px]">
          Retirer
        </button>
      </li>
    );
  }
  const max = Math.min(MAX_PER_VARIANT, info.stock);
  const showLabel = info.variantLabel !== 'Taille unique';
  return (
    <li className="flex gap-4 rounded-[22px] border-[4px] border-bento-ink bg-bento-cream p-4 shadow-stamp">
      <Link
        href={`/boutique/${info.slug}`}
        className="relative h-[92px] w-[92px] shrink-0 overflow-hidden rounded-[14px] border-[3px] border-bento-ink bg-bento-yellow"
      >
        {info.image ? (
          <SmartImage src={info.image.url} alt={info.image.alt} fill sizes="92px" className="h-full w-full object-cover" />
        ) : null}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/boutique/${info.slug}`} className="font-display-sm text-[18px] leading-tight hover:underline">
              {info.productName}
            </Link>
            {showLabel ? <p className="font-mono text-[12px] uppercase tracking-[0.12em] text-bento-ink/65">Taille {info.variantLabel}</p> : null}
          </div>
          <span className="shrink-0 font-mono text-[16px] font-bold">{formatEuros(info.unitPriceCents * row.quantity)}</span>
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-3">
          <div
            className="flex items-center rounded-full border-[3px] border-bento-ink bg-bento-yellow"
            role="group"
            aria-label={`Quantité de ${info.productName}${showLabel ? ` (${info.variantLabel})` : ''}`}
          >
            <button
              type="button"
              className="grid h-8 w-8 place-items-center font-bold disabled:opacity-30"
              onClick={() => onQuantity(row.quantity - 1)}
              disabled={row.quantity <= 1}
              aria-label="Un de moins"
            >
              −
            </button>
            <span className="min-w-[24px] text-center font-mono text-[14px] font-bold">{row.quantity}</span>
            <button
              type="button"
              className="grid h-8 w-8 place-items-center font-bold disabled:opacity-30"
              onClick={() => onQuantity(row.quantity + 1)}
              disabled={row.quantity >= max}
              aria-label="Un de plus"
            >
              +
            </button>
          </div>
          <span className="font-mono text-[12px] text-bento-ink/60">{formatEuros(info.unitPriceCents)} pièce</span>
          <button
            type="button"
            onClick={onRemove}
            className={clsx('ml-auto text-[13px] font-bold underline decoration-bento-red decoration-[3px] underline-offset-[3px]')}
          >
            Retirer
          </button>
        </div>
      </div>
    </li>
  );
}

function DeliveryOption({
  checked,
  onSelect,
  title,
  detail,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  detail: string;
}) {
  return (
    <label
      className={clsx(
        'flex cursor-pointer gap-3 rounded-[14px] border-[3px] px-3.5 py-3 transition-colors',
        checked ? 'border-bento-ink bg-bento-yellow' : 'border-bento-ink/30 hover:border-bento-ink',
      )}
    >
      <input type="radio" name="livraison" className="mt-1 h-4 w-4 accent-[var(--bento-ink)]" checked={checked} onChange={onSelect} />
      <span>
        <span className="block font-bold text-[15px]">{title}</span>
        <span className="block text-[13px] text-bento-ink/70">{detail}</span>
      </span>
    </label>
  );
}

function CartShell({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-3xl border-[4px] border-bento-ink bg-bento-cream px-8 py-14 text-center text-[16px] shadow-stamp" role="status">
      {children}
    </p>
  );
}

type CheckoutReply =
  | { url: string }
  | { error: 'stock'; problems: Array<{ variantId: string; requested: number; available: number }> }
  | { error: 'closed' | 'pickup_unavailable' }
  | { error: string; message?: string };

/** Ce que le panier dit quand « Payer » est refusé. */
function checkoutErrorMessage(body: CheckoutReply | null, nameOf: (variantId: string) => string): string {
  if (!body || !('error' in body)) return 'Le paiement n’a pas pu démarrer. Réessaie dans un instant.';
  if (body.error === 'stock' && 'problems' in body) {
    const list = body.problems
      .map((p) => (p.available > 0 ? `${nameOf(p.variantId)} (il en reste ${p.available})` : `${nameOf(p.variantId)} (épuisé)`))
      .join(', ');
    return `Il n’en reste plus assez : ${list}. Le panier vient d’être mis à jour.`;
  }
  if (body.error === 'closed') return 'La boutique vient de faire une pause : le paiement reprendra bientôt.';
  if (body.error === 'pickup_unavailable') return 'Ce retrait n’est plus proposé : choisis l’envoi ou un autre événement.';
  return ('message' in body && body.message) || 'Le paiement n’a pas pu démarrer. Réessaie dans un instant.';
}
