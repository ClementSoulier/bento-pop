import type { PickupEvent, ShopSettings } from '@/content/shop';
import { formatEuros, formatEventDate } from '@/lib/shop/pricing';

/** Bandeau des pages de la boutique quand elle est fermée (D18). */
export function ClosedNotice() {
  return (
    <p className="mb-8 rounded-[18px] border-[3px] border-bento-ink bg-bento-red px-5 py-4 text-[15px] font-semibold text-bento-cream shadow-stamp">
      La boutique fait une pause : les articles restent visibles, les commandes reprennent bientôt.
    </p>
  );
}

export function EmptyShop() {
  return (
    <div className="rounded-3xl border-[4px] border-bento-ink bg-bento-cream px-8 py-16 text-center shadow-stamp">
      <p className="font-display-sm text-[24px]">Le merch arrive</p>
      <p className="mt-3 text-[15px] text-bento-ink/70">
        T-shirts, stickers et posters Bento Pop : la boutique ouvre très bientôt.
      </p>
    </div>
  );
}

/** Comment l'article arrive chez soi : envoi et retrait sur un événement (D8, D9). */
export function DeliveryInfo({ settings, pickups }: { settings: ShopSettings; pickups: PickupEvent[] }) {
  const fee =
    settings.shippingFeeCents === 0
      ? 'envoi offert'
      : `${formatEuros(settings.shippingFeeCents)}${
          settings.freeShippingFromCents !== null
            ? `, offert dès ${formatEuros(settings.freeShippingFromCents)} d’achats`
            : ''
        }`;
  return (
    <div className="rounded-[22px] border-[3px] border-bento-ink bg-bento-cream p-5 text-[14px] leading-[1.55]">
      <p>
        <strong>Envoi en France métropolitaine</strong> : {fee}.
        {settings.shippingDelayLabel ? ` ${settings.shippingDelayLabel}.` : ''}
      </p>
      {pickups.length > 0 ? (
        <p className="mt-2">
          <strong>Retrait gratuit</strong> sur{' '}
          {pickups
            .slice(0, 3)
            .map((e) => `${e.title} (${formatEventDate(e.date)})`)
            .join(', ')}
          {pickups.length > 3 ? ' et d’autres événements' : ''}. À choisir dans le panier.
        </p>
      ) : null}
      <p className="mt-2 text-bento-ink/70">Prix TTC. 14 jours pour changer d’avis après réception.</p>
    </div>
  );
}
