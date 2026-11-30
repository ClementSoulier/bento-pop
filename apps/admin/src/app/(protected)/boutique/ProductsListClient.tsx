'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ShopProductStatus } from '@bento-pop/supabase/types';
import { StatusBadge, type StatusKind } from '@/components/StatusBadge';
import { PencilIcon } from '@/components/icons';
import { PRODUCT_STATUS_LABELS } from '@/lib/shop/catalog';
import { formatEuros } from '@/lib/shop/money';
import { clsx } from '@/lib/clsx';
import { reorderProducts } from './actions';

export type ProductListRow = {
  id: string;
  slug: string;
  name: string;
  price_cents: number;
  status: ShopProductStatus;
  cover_url: string | null;
  /** Stock des variantes visibles. */
  stock: number;
  visible_variants: number;
};

const FILTERS = [
  { value: 'all', label: 'Tous' },
  { value: 'published', label: 'En ligne' },
  { value: 'draft', label: 'Brouillons' },
  { value: 'archived', label: 'Archivés' },
] as const;

type Filter = (typeof FILTERS)[number]['value'];

const BADGE: Record<ShopProductStatus, StatusKind> = {
  published: 'live',
  draft: 'draft',
  archived: 'archived',
};

export function ProductsListClient({
  products,
  landingUrl,
}: {
  products: ProductListRow[];
  landingUrl: string | null;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const [order, setOrder] = useState(products);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // La liste du serveur fait foi à chaque rafraîchissement.
  const [source, setSource] = useState(products);
  if (source !== products) {
    setSource(products);
    setOrder(products);
  }

  const rows = useMemo(
    () => order.filter((p) => filter === 'all' || p.status === filter),
    [order, filter],
  );

  // Monter ou descendre d'un cran dans la liste complète, puis enregistrer l'ordre.
  const move = (id: string, delta: -1 | 1) => {
    const index = order.findIndex((p) => p.id === id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= order.length) return;
    const next = [...order];
    const [moved] = next.splice(index, 1);
    if (moved) next.splice(target, 0, moved);
    setOrder(next);
    setError(null);
    startTransition(async () => {
      const result = await reorderProducts(next.map((p) => p.id));
      if (!result.ok) {
        setError(result.error);
        setOrder(products);
        return;
      }
      router.refresh();
    });
  };

  return (
    <>
      <div className="mb-5 flex items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            className={clsx('admin-btn admin-btn-sm', filter === f.value && 'admin-btn-primary')}
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </button>
        ))}
        {error ? <span className="ml-3 text-[12px] text-bento-red">{error}</span> : null}
      </div>

      <div className="admin-card overflow-hidden">
        <table className="w-full text-left">
          <thead className="border-b border-admin-border bg-admin-surface-2">
            <tr className="font-mono text-[10px] uppercase tracking-[0.15em] text-admin-muted">
              <th className="w-[72px] px-4 py-2.5"></th>
              <th className="px-4 py-2.5">Article</th>
              <th className="px-4 py-2.5">Prix</th>
              <th className="px-4 py-2.5">Stock</th>
              <th className="px-4 py-2.5">Statut</th>
              <th className="px-4 py-2.5">Ordre</th>
              <th className="px-4 py-2.5"></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-[13px] text-admin-muted">
                  {products.length === 0 ? (
                    <>
                      Aucun article pour l’instant.{' '}
                      <Link href="/boutique/nouveau" className="underline">
                        Créer le premier
                      </Link>
                    </>
                  ) : (
                    'Aucun article dans ce filtre.'
                  )}
                </td>
              </tr>
            ) : (
              rows.map((p) => {
                const index = order.findIndex((o) => o.id === p.id);
                return (
                  <tr key={p.id} className="border-b border-admin-border last:border-b-0 hover:bg-admin-bg/40">
                    <td className="px-4 py-2">
                      {p.cover_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.cover_url}
                          alt=""
                          className="h-12 w-12 rounded-md border border-admin-border object-cover"
                        />
                      ) : (
                        <div className="grid h-12 w-12 place-items-center rounded-md border border-dashed border-admin-border font-mono text-[9px] uppercase text-admin-muted">
                          Photo
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/boutique/${p.id}`} className="text-[13px] font-semibold hover:underline">
                        {p.name}
                      </Link>
                      <div className="font-mono text-[11px] text-admin-muted">/boutique/{p.slug}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[12px]">{formatEuros(p.price_cents)}</td>
                    <td className="px-4 py-3 text-[12px]">
                      {p.visible_variants === 0 ? (
                        <span className="text-admin-muted">Aucune variante visible</span>
                      ) : p.stock === 0 ? (
                        <span className="font-semibold text-bento-red">Épuisé</span>
                      ) : (
                        <span className="font-mono">
                          {p.stock}
                          {p.visible_variants > 1 ? (
                            <span className="text-admin-muted"> · {p.visible_variants} variantes</span>
                          ) : null}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={BADGE[p.status]} label={PRODUCT_STATUS_LABELS[p.status]} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <button
                        type="button"
                        className="admin-btn admin-btn-sm admin-btn-ghost"
                        aria-label={`Monter ${p.name}`}
                        title={filter === 'all' ? 'Monter' : 'L’ordre se change dans « Tous »'}
                        disabled={pending || filter !== 'all' || index <= 0}
                        onClick={() => move(p.id, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn-sm admin-btn-ghost"
                        aria-label={`Descendre ${p.name}`}
                        title={filter === 'all' ? 'Descendre' : 'L’ordre se change dans « Tous »'}
                        disabled={pending || filter !== 'all' || index >= order.length - 1}
                        onClick={() => move(p.id, 1)}
                      >
                        ↓
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {p.status === 'published' && landingUrl ? (
                        <a
                          href={`${landingUrl.replace(/\/$/, '')}/boutique/${p.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="admin-btn admin-btn-sm admin-btn-ghost"
                        >
                          Voir
                        </a>
                      ) : null}
                      <Link href={`/boutique/${p.id}`} className="admin-btn admin-btn-sm admin-btn-ghost">
                        <PencilIcon />
                        Éditer
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
