import Link from 'next/link';
import { SmartImage } from '@/components/SmartImage';
import { clsx } from '@/lib/clsx';
import type { ShopProductSummary } from '@/lib/shop/catalog';
import { formatEuros, stockLabel } from '@/lib/shop/pricing';

/** Carte d'un article dans la grille de `/boutique`. */
export function ProductCard({ product, priority = false }: { product: ShopProductSummary; priority?: boolean }) {
  const label = stockLabel(product.stock);
  const soldOut = product.stock <= 0;
  return (
    <Link
      href={`/boutique/${product.slug}`}
      className={clsx(
        'group flex flex-col overflow-hidden rounded-[22px]',
        'border-[4px] border-bento-ink bg-bento-cream',
        'shadow-stamp transition-[transform,box-shadow] duration-150',
        'hover:-translate-y-1 hover:shadow-stamp-lg',
        'active:translate-y-0.5 active:shadow-[0_3px_0_var(--bento-ink)]',
      )}
    >
      <div className="relative aspect-square w-full overflow-hidden border-b-[4px] border-bento-ink bg-bento-yellow">
        {product.cover ? (
          <SmartImage
            src={product.cover.url}
            alt={product.cover.alt}
            fill
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className={clsx(
              'h-full w-full object-cover transition-transform duration-300 group-hover:scale-105',
              soldOut && 'opacity-60 grayscale',
            )}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-display text-[48px] text-bento-ink/80">
            Merch
          </div>
        )}
        {label ? (
          <span
            className={clsx(
              'absolute right-3 top-3 rounded-[12px] border-[3px] border-bento-ink px-2.5 pt-1.5 pb-1',
              'font-display-sm text-[14px] leading-none shadow-[0_3px_0_var(--bento-ink)]',
              soldOut ? 'bg-bento-ink text-bento-yellow' : 'bg-bento-red text-bento-cream',
            )}
            style={{ transform: 'rotate(4deg)' }}
          >
            {label}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 items-end justify-between gap-3 p-4">
        <h3 className="font-display-sm line-clamp-2 text-[19px] leading-[1.15] text-bento-ink">{product.name}</h3>
        <span className="shrink-0 font-display text-[22px] leading-none text-bento-ink">
          {formatEuros(product.priceCents)}
        </span>
      </div>
    </Link>
  );
}

export function ProductGrid({ products }: { products: ShopProductSummary[] }) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={i < 3} />
      ))}
    </div>
  );
}
