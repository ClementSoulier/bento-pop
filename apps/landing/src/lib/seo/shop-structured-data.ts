import type { ShopProduct } from '@/lib/shop/catalog';
import { descriptionText, truncate } from '@/lib/shop/catalog';

/**
 * JSON-LD d'une fiche de la boutique (docs/BOUTIQUE.md, D19) : `Product` avec
 * son offre (prix TTC, disponibilité), pour les résultats enrichis de Google.
 * Le vendeur renvoie à l'organisation déclarée sur toutes les pages.
 */

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://bento-pop.com').replace(/\/$/, '');
}

export function productSchema(product: ShopProduct) {
  const base = siteUrl();
  const url = `${base}/boutique/${product.slug}`;
  const description = product.seoDescription || truncate(descriptionText(product.description), 300) || undefined;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#product`,
    name: product.name,
    url,
    description,
    image: product.images.length > 0 ? product.images.map((img) => img.url) : undefined,
    brand: { '@type': 'Brand', name: 'Bento Pop' },
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'EUR',
      price: (product.priceCents / 100).toFixed(2),
      availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': `${base}/#organization` },
    },
  } as const;
}
