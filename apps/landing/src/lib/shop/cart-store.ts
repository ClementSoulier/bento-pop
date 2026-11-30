'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { addToCart, parseCart, removeLine, setQuantity, type CartLine } from './cart';

/**
 * Le panier dans le stockage du navigateur (docs/BOUTIQUE.md, D7), partagé par
 * tous les onglets : un ajout dans l'un met à jour la pastille des autres
 * (`storage`), et du même onglet par un événement à nous. Un navigateur qui
 * refuse le stockage (navigation privée stricte) garde un panier vide plutôt
 * que de planter.
 */

const KEY = 'bento-pop:panier';
const SAME_TAB_EVENT = 'bento-pop:panier';
const EMPTY: CartLine[] = [];

let snapshot: { raw: string | null; cart: CartLine[] } = { raw: null, cart: EMPTY };

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function getSnapshot(): CartLine[] {
  const raw = readRaw();
  if (raw !== snapshot.raw) {
    let cart: CartLine[] = EMPTY;
    try {
      cart = raw ? parseCart(JSON.parse(raw)) : EMPTY;
    } catch {
      cart = EMPTY;
    }
    snapshot = { raw, cart };
  }
  return snapshot.cart;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(SAME_TAB_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(SAME_TAB_EVENT, onChange);
  };
}

function write(cart: CartLine[]): boolean {
  try {
    if (cart.length === 0) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, JSON.stringify(cart));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(SAME_TAB_EVENT));
  return true;
}

const noSubscribe = () => () => {};

/** `false` au rendu serveur et à l'hydratation, `true` ensuite. */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
}

export function useCart() {
  const cart = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
  const add = useCallback((variantId: string, quantity: number) => write(addToCart(getSnapshot(), variantId, quantity)), []);
  const update = useCallback(
    (variantId: string, quantity: number) => write(setQuantity(getSnapshot(), variantId, quantity)),
    [],
  );
  const remove = useCallback((variantId: string) => write(removeLine(getSnapshot(), variantId)), []);
  const clear = useCallback(() => write([]), []);
  return { cart, add, update, remove, clear };
}
