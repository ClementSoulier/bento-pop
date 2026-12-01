/**
 * Garde des requêtes POST de la boutique (`/api/boutique/*`), sans dépendance
 * à Next pour être testée seule.
 *
 * - Un corps JSON seulement : un formulaire HTML ne sait pas en envoyer, ce
 *   qui ferme la porte aux formulaires postés depuis un autre site.
 * - La même origine que la landing, quand le navigateur le dit
 *   (`Sec-Fetch-Site`, à défaut `Origin`). Un client sans navigateur peut
 *   s'en passer : il n'a pas de session à détourner, et les limites par
 *   adresse s'appliquent à lui comme aux autres.
 * - Un corps de 64 Ko au plus, refusé avant d'être lu.
 */

type HeaderReader = { get(name: string): string | null };

export const MAX_BODY_BYTES = 64 * 1024;

export type RequestRefusal = 'bad_type' | 'cross_site' | 'too_large';

export function refuseRequest(headers: HeaderReader, siteUrl: string): RequestRefusal | null {
  const length = Number(headers.get('content-length') ?? '0');
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) return 'too_large';

  const type = (headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase();
  if (type !== 'application/json') return 'bad_type';

  const fetchSite = headers.get('sec-fetch-site');
  if (fetchSite) return fetchSite === 'same-origin' ? null : 'cross_site';

  const origin = headers.get('origin');
  if (origin) {
    let expected: string;
    try {
      expected = new URL(siteUrl).origin;
    } catch {
      return 'cross_site';
    }
    return origin === expected ? null : 'cross_site';
  }
  return null;
}

/**
 * La clé de limitation d'une adresse : l'adresse IPv4 telle quelle, le
 * préfixe /64 d'une adresse IPv6 (un abonné en reçoit un entier, et en
 * changerait à chaque requête pour contourner une limite par adresse).
 */
export function addressKey(address: string | null): string {
  if (!address) return 'inconnu';
  if (!address.includes(':')) return address;
  const [head = '', tail = ''] = address.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = address.includes('::')
    ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right]
    : left;
  return `${groups
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ''))
    .join(':')}::/64`;
}

/**
 * Les commandes en attente de paiement, par clé d'adresse, en mémoire du
 * serveur (un seul conteneur, cf. `createRateLimiter`). Une réservation garde
 * le stock 31 minutes (D10) : au-delà de `limit` réservations dans cette
 * fenêtre, la suivante attend.
 */
export function createPendingTracker({ limit, windowMs }: { limit: number; windowMs: number }) {
  const pending = new Map<string, Map<string, number>>();

  function live(key: string, now: number): Map<string, number> {
    const orders = pending.get(key) ?? new Map<string, number>();
    for (const [orderId, at] of orders) if (now - at >= windowMs) orders.delete(orderId);
    if (orders.size === 0) pending.delete(key);
    else pending.set(key, orders);
    return orders;
  }

  return {
    /** `true` si cette adresse peut encore réserver. */
    canReserve(key: string, now = Date.now()): boolean {
      return live(key, now).size < limit;
    },
    /** Note une réservation faite. */
    record(key: string, orderId: string, now = Date.now()): void {
      const orders = live(key, now);
      orders.set(orderId, now);
      pending.set(key, orders);
    },
    /** Oublie une réservation rendue (Stripe a refusé la session). */
    release(key: string, orderId: string): void {
      pending.get(key)?.delete(orderId);
    },
  };
}
