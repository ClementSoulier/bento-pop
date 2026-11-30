/**
 * Mise en forme du catalogue lu en base (docs/BOUTIQUE.md). Fonctions pures,
 * testées à part : les chargeurs de `content/shop.ts` ne font que lire.
 *
 * La RLS ne rend à la clé anonyme que les fiches publiées, leurs photos et
 * leurs variantes visibles : une variante masquée n'arrive jamais ici.
 */
import { asBlogDoc, type BlogDoc, type BlogNode } from '../blog/document';

export type ShopImage = { url: string; alt: string; width: number; height: number };
export type ShopVariant = { id: string; label: string; stock: number };

export type ShopProductSummary = {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  cover: ShopImage | null;
  /** Stock vendable, toutes variantes visibles confondues. */
  stock: number;
};

export type ShopProduct = ShopProductSummary & {
  description: BlogDoc;
  seoDescription: string | null;
  updatedAt: string;
  images: ShopImage[];
  variants: ShopVariant[];
};

export type DbImage = { url: string; alt: string | null; width: number; height: number; display_order: number };
export type DbVariant = { id: string; label: string; stock: number; display_order: number };

export type DbProductRow = {
  id: string;
  slug: string;
  name: string;
  price_cents: number;
  description?: unknown;
  seo_description?: string | null;
  updated_at?: string;
  shop_product_images: DbImage[] | null;
  shop_variants: DbVariant[] | null;
};

const byOrder = <T extends { display_order: number }>(a: T, b: T) => a.display_order - b.display_order;

export function mapImages(rows: DbImage[] | null | undefined): ShopImage[] {
  return [...(rows ?? [])]
    .sort(byOrder)
    .map((img) => ({ url: img.url, alt: img.alt ?? '', width: img.width, height: img.height }));
}

export function mapVariants(rows: DbVariant[] | null | undefined): ShopVariant[] {
  return [...(rows ?? [])]
    .sort(byOrder)
    .map((v) => ({ id: v.id, label: v.label, stock: Math.max(0, v.stock) }));
}

export function mapSummary(row: DbProductRow): ShopProductSummary {
  const images = mapImages(row.shop_product_images);
  const variants = mapVariants(row.shop_variants);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    priceCents: row.price_cents,
    cover: images[0] ?? null,
    stock: variants.reduce((sum, v) => sum + v.stock, 0),
  };
}

export function mapProduct(row: DbProductRow): ShopProduct {
  return {
    ...mapSummary(row),
    description: asBlogDoc(row.description),
    seoDescription: row.seo_description?.trim() || null,
    updatedAt: row.updated_at ?? new Date(0).toISOString(),
    images: mapImages(row.shop_product_images),
    variants: mapVariants(row.shop_variants),
  };
}

/** Le texte d'une description, un bloc par phrase, pour les métadonnées. */
export function descriptionText(doc: BlogDoc): string {
  const parts: string[] = [];
  const walk = (node: BlogNode) => {
    if (node.type === 'text' && typeof node.text === 'string') parts.push(node.text);
    else if (node.type === 'hardBreak') parts.push(' ');
    for (const child of node.content ?? []) walk(child);
    if (node.type === 'paragraph' || node.type === 'listItem') parts.push(' ');
  };
  for (const node of doc.content ?? []) walk(node);
  return parts.join('').replace(/\s+/g, ' ').trim();
}

/** Coupe un texte à `max` caractères sur un mot, avec « … ». */
export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
