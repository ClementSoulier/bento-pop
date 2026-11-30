'use client';

import { useEffect } from 'react';
import { useCart } from '@/lib/shop/cart-store';

/** Vide le panier du navigateur une fois le paiement reçu (page de remerciement). */
export function ClearCart() {
  const { clear } = useCart();
  useEffect(() => {
    clear();
  }, [clear]);
  return null;
}
