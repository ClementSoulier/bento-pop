'use server';

import { revalidatePath } from 'next/cache';
import type {
  ShopAdminImageInput,
  ShopAdminProductInput,
  ShopAdminSaveResult,
  ShopAdminVariantInput,
} from '@bento-pop/supabase/types';
import { logAdminAction } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth';
import { revalidateLanding } from '@/lib/revalidate-landing';
import { createServerClient } from '@/lib/supabase/server';
import { SHOP_BUCKET, shopSaveErrorMessage, storagePathFromPublicUrl } from '@/lib/shop/catalog';
import { validateProductDoc } from '@/lib/shop/description';
import {
  shopProductSchema,
  shopSettingsSchema,
  type ShopProductPayload,
  type ShopSettingsPayload,
} from '@/lib/shop/schemas';

export type ActionResult = { ok: true } | { ok: false; error: string };
export type SavedVariant = { id: string; label: string; stock: number; archived: boolean };

/**
 * Après un enregistrement, les variantes telles que la base les a gardées : le
 * formulaire repart de leurs identifiants et de leur stock à jour, sans quoi le
 * prochain enregistrement recréerait les nouvelles et croirait le stock bougé.
 */
export type SaveProductResult =
  | { ok: true; id: string; archived: string[]; variants: SavedVariant[] }
  | { ok: false; error: string };

/**
 * Les pages de la boutique sont rendues à chaque requête (docs/BOUTIQUE.md,
 * D19) : seul le sitemap est en cache côté landing.
 */
async function revalidateShop(id?: string) {
  revalidatePath('/boutique');
  if (id) revalidatePath(`/boutique/${id}`);
  await revalidateLanding(['/sitemap.xml']);
}

/**
 * Enregistre une fiche, ses photos et ses variantes en une transaction
 * (`shop_admin_save_product`). Les photos retirées sont ensuite effacées du
 * bucket, au mieux : un échec laisse un fichier orphelin, jamais une fiche
 * cassée.
 */
export async function saveProduct(input: ShopProductPayload): Promise<SaveProductResult> {
  await requireAdmin();
  const parsed = shopProductSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Champs invalides.' };
  }
  const data = parsed.data;
  const doc = validateProductDoc(data.description);
  if (!doc.ok) return { ok: false, error: doc.error };

  const supabase = await createServerClient();
  // Le client typé du BO rend `never` pour ces tables et fonctions (cf. les autres
  // actions) : les formes envoyées et lues sont nommées par les types partagés.
  const before = data.id
    ? (((await supabase.from('shop_product_images').select('url').eq('product_id', data.id)).data ??
        []) as unknown as Array<{ url: string }>)
    : [];

  const p_product: ShopAdminProductInput = {
    ...(data.id ? { id: data.id } : {}),
    slug: data.slug,
    name: data.name,
    // Un document Tiptap est du JSON, mais ses `attrs` sont typés `unknown`.
    description: doc.doc as unknown as ShopAdminProductInput['description'],
    price_cents: data.price_cents,
    status: data.status,
    seo_description: data.seo_description,
  };
  const p_images: ShopAdminImageInput[] = data.images.map((img) => ({
    url: img.url,
    alt: img.alt,
    width: img.width,
    height: img.height,
  }));
  const p_variants: ShopAdminVariantInput[] = data.variants.map((v) => ({
    ...(v.id ? { id: v.id } : {}),
    label: v.label,
    stock: v.stock,
    expected_stock: v.expected_stock ?? null,
    archived: v.archived,
  }));
  const { data: savedRaw, error } = await supabase.rpc('shop_admin_save_product', {
    p_product,
    p_images,
    p_variants,
  } as never);
  const saved = savedRaw as unknown as ShopAdminSaveResult | null;
  if (error || !saved) {
    return { ok: false, error: error ? shopSaveErrorMessage(error) : 'Enregistrement échoué.' };
  }

  const kept = new Set(data.images.map((img) => img.url));
  const orphans = before
    .map((row) => row.url)
    .filter((url) => !kept.has(url))
    .map((url) => storagePathFromPublicUrl(url))
    .filter((path): path is string => path !== null);
  if (orphans.length > 0) {
    const { error: removeError } = await supabase.storage.from(SHOP_BUCKET).remove(orphans);
    if (removeError) console.warn('[boutique] photos retirées non effacées :', removeError.message);
  }

  const { data: variants } = await supabase
    .from('shop_variants')
    .select('id, label, stock, archived')
    .eq('product_id', saved.id)
    .order('display_order', { ascending: true });

  await revalidateShop(saved.id);
  return {
    ok: true,
    id: saved.id,
    archived: saved.archived,
    variants: (variants ?? []) as unknown as SavedVariant[],
  };
}

/**
 * Efface une fiche jamais commandée, avec ses photos. Une fiche déjà commandée
 * s'archive : ses commandes gardent leur lien vers elle.
 */
export async function deleteProduct(id: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  const supabase = await createServerClient();
  const { count, error: countError } = await supabase
    .from('shop_order_items')
    .select('id', { count: 'exact', head: true })
    .eq('product_id', id);
  if (countError) return { ok: false, error: countError.message };
  if ((count ?? 0) > 0) {
    return {
      ok: false,
      error: 'Cet article a déjà été commandé : passe-le en « Archivé » (il quitte le site, ses commandes restent).',
    };
  }

  const { data: imagesRaw } = await supabase.from('shop_product_images').select('url').eq('product_id', id);
  const images = imagesRaw as unknown as Array<{ url: string }> | null;
  const { error } = await supabase.from('shop_products').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };

  const paths = (images ?? [])
    .map((row) => storagePathFromPublicUrl(row.url))
    .filter((path): path is string => path !== null);
  if (paths.length > 0) {
    const { error: removeError } = await supabase.storage.from(SHOP_BUCKET).remove(paths);
    if (removeError) console.warn('[boutique] photos non effacées :', removeError.message);
  }

  await revalidateShop();
  await logAdminAction(admin, { action: 'boutique.produit_supprime', target: id });
  return { ok: true };
}

/** Range les fiches dans l'ordre de la liste. */
export async function reorderProducts(ids: string[]): Promise<ActionResult> {
  await requireAdmin();
  if (ids.length === 0 || ids.length > 500) return { ok: false, error: 'Liste à ranger invalide.' };
  const supabase = await createServerClient();
  const { error } = await supabase.rpc('shop_admin_reorder_products', { p_ids: ids } as never);
  if (error) return { ok: false, error: shopSaveErrorMessage(error) };
  await revalidateShop();
  return { ok: true };
}

export async function saveShopSettings(input: ShopSettingsPayload): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = shopSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Champs invalides.' };
  }
  const supabase = await createServerClient();
  const { error } = await supabase
    .from('shop_settings')
    .update(parsed.data as never)
    .eq('id', 'singleton');
  if (error) return { ok: false, error: error.message };
  revalidatePath('/boutique');
  revalidatePath('/boutique/reglages');
  await logAdminAction(admin, { action: 'boutique.reglages' });
  return { ok: true };
}
