/**
 * Ce que `POST /api/boutique/panier` rend au panier : les lignes relues en
 * base, les règles de livraison et l'état de la boutique (docs/BOUTIQUE.md §5).
 * Partagé par la route et la page du panier.
 */

export type CartApiLine =
  | {
      available: true;
      variantId: string;
      quantity: number;
      productId: string;
      slug: string;
      productName: string;
      variantLabel: string;
      unitPriceCents: number;
      stock: number;
      image: { url: string; alt: string } | null;
    }
  | { available: false; variantId: string; quantity: number };

export type CartApiResponse = {
  /** Fermée (D18) : le panier s'affiche, le paiement est refusé. */
  open: boolean;
  /** Faux tant que la clé Stripe n'est pas posée (lot 4). */
  paymentReady: boolean;
  shipping: { feeCents: number; freeFromCents: number | null; delayLabel: string };
  pickups: Array<{ id: string; title: string; date: string; place: string; stand: string }>;
  lines: CartApiLine[];
};
