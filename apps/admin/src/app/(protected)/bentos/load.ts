import 'server-only';
import type { MobileClient } from '@/lib/catalogue-types';
import type { BentoRow } from './BentosClient';

/** Les bentos publiés, coups de cœur d'abord, pour l'écran et pour les outils de Claude. */
export async function loadPublishedBentos(mobile: MobileClient): Promise<BentoRow[]> {
  // 1. Fetch bentos publiés
  const { data: bentos } = await mobile
    .from('bentos')
    .select('id, user_id, slug, is_primary, is_featured, featured_order, published_at, updated_at')
    .not('published_at', 'is', null)
    .order('is_featured', { ascending: false })
    .order('featured_order', { ascending: true, nullsFirst: false })
    .order('published_at', { ascending: false });

  const userIds = (bentos ?? []).map((b) => b.user_id);
  // 2. Fetch profils correspondants
  const { data: users } = userIds.length
    ? await mobile.from('users').select('id, pseudo, display_name').in('id', userIds)
    : { data: [] as { id: string; pseudo: string; display_name: string | null }[] };

  const usersById = new Map((users ?? []).map((u) => [u.id, u]));

  const rows: BentoRow[] = (bentos ?? []).map((b) => {
    const u = usersById.get(b.user_id);
    return {
      id: b.id,
      userId: b.user_id,
      slug: b.slug,
      isPrimary: b.is_primary,
      pseudo: u?.pseudo ?? '(supprimé)',
      displayName: u?.display_name ?? null,
      isFeatured: b.is_featured,
      featuredOrder: b.featured_order,
      publishedAt: b.published_at!,
    };
  });

  return rows;
}

export type ItemStatus = 'draft' | 'pending' | 'validated' | 'rejected' | 'merged';
type ItemLite = {
  id: string;
  title: string;
  subtitle: string | null;
  year: number | null;
  image_url: string | null;
  status: ItemStatus;
};
export type BentoCaseRow = {
  categoryLabel: string;
  categoryOrder: number;
  itemId: string;
  title: string;
  subtitle: string | null;
  year: number | null;
  hasImage: boolean;
  status: ItemStatus;
};

/** Un bento, brouillon compris, case par case. */
export async function loadBentoSheet(mobile: MobileClient, id: string) {
  const { data: bento } = await mobile
    .from('bentos')
    .select('id, user_id, slug, is_primary, published_at, created_at, is_featured')
    .eq('id', id)
    .maybeSingle();
  if (!bento) return null;

  const [{ data: user }, { data: bentoItems }, { data: categories }] = await Promise.all([
    mobile.from('users').select('pseudo, display_name').eq('id', bento.user_id).maybeSingle(),
    mobile.from('bento_items').select('category_id, item_id, added_at').eq('bento_id', id),
    mobile.from('bento_categories').select('id, label_fr, display_order'),
  ]);

  const itemIds = [...new Set((bentoItems ?? []).map((bi) => bi.item_id))];
  const { data: items } = itemIds.length
    ? await mobile
        .from('items')
        .select('id, title, subtitle, year, image_url, status')
        .in('id', itemIds)
    : { data: [] as ItemLite[] };
  const itemById = new Map((items ?? []).map((it) => [it.id, it as ItemLite]));
  const catById = new Map(
    (categories ?? []).map((c) => [c.id, { label: c.label_fr, order: c.display_order }]),
  );

  const rows: BentoCaseRow[] = (bentoItems ?? [])
    .map((bi) => {
      const it = itemById.get(bi.item_id);
      const cat = catById.get(bi.category_id);
      return {
        categoryLabel: cat?.label ?? '?',
        categoryOrder: cat?.order ?? 99,
        itemId: bi.item_id,
        title: it?.title ?? '(item introuvable)',
        subtitle: it?.subtitle ?? null,
        year: it?.year ?? null,
        hasImage: Boolean(it?.image_url),
        status: (it?.status ?? 'rejected') as ItemStatus,
      };
    })
    .sort((a, b) => a.categoryOrder - b.categoryOrder);

  const pseudo = user?.pseudo ?? '(supprimé)';
  const published = Boolean(bento.published_at);

  return { bento, pseudo, published, rows };
}
