import 'server-only';
import { readAll, type MobileClient } from '@/lib/catalogue-types';
import type { SuggestionGroup } from './IllustrationsClient';

/** Les images Commons proposées par le script, fiche par fiche, encore à trancher. */
export async function loadSuggestionGroups(mobile: MobileClient): Promise<SuggestionGroup[]> {
  const { data: suggestions } = await mobile
    .from('item_image_suggestions')
    .select(
      'id, item_id, source_url, thumbnail_url, attribution, license_code, wikipedia_page_url, fetched_at',
    )
    .eq('status', 'pending')
    .order('fetched_at', { ascending: true })
    .limit(600);

  const itemIds = [...new Set((suggestions ?? []).map((s) => s.item_id))];
  if (itemIds.length === 0) return [];

  const { data: items } = await mobile
    .from('items')
    .select('id, title, subtitle, year, image_url, type_id, status')
    .in('id', itemIds);

  const { data: typeRows } = await mobile.from('item_types').select('id, label_fr');
  const typeLabel = new Map((typeRows ?? []).map((t) => [t.id, t.label_fr]));

  // Compte de bentos par item : on traite en priorité ce qui est visible. Par
  // pages : Supabase coupe une réponse à 1 000 lignes sans le dire.
  const bentoItems = await readAll((from, to) =>
    mobile
      .from('bento_items')
      .select('item_id')
      .in('item_id', itemIds)
      .order('bento_id')
      .order('category_id')
      .range(from, to),
  );
  const bentoCount = new Map<string, number>();
  bentoItems.forEach((bi) => {
    bentoCount.set(bi.item_id, (bentoCount.get(bi.item_id) ?? 0) + 1);
  });

  const byItem = new Map<string, SuggestionGroup>();
  for (const item of items ?? []) {
    if (item.image_url) continue; // déjà illustré depuis
    if (item.status === 'merged' || item.status === 'rejected') continue;
    byItem.set(item.id, {
      itemId: item.id,
      title: item.title,
      subtitle: item.subtitle ?? null,
      year: item.year ?? null,
      typeLabel: typeLabel.get(item.type_id) ?? '?',
      bentoCount: bentoCount.get(item.id) ?? 0,
      candidates: [],
    });
  }
  for (const suggestion of suggestions ?? []) {
    const group = byItem.get(suggestion.item_id);
    if (!group) continue;
    group.candidates.push({
      id: suggestion.id,
      thumbnailUrl: suggestion.thumbnail_url ?? suggestion.source_url,
      attribution: suggestion.attribution ?? null,
      licenseCode: suggestion.license_code ?? null,
      wikipediaPageUrl: suggestion.wikipedia_page_url ?? null,
    });
  }

  return [...byItem.values()]
    .filter((g) => g.candidates.length > 0)
    .sort((a, b) => b.bentoCount - a.bentoCount || a.title.localeCompare(b.title));
}
