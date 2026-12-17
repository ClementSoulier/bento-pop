import 'server-only';
import { lookalikesFor } from '@/lib/catalogue-insights';
import { loadItemUsage, readAll, type ItemStatus, type MobileClient } from '@/lib/catalogue-types';
import { isStarterItem } from '@/lib/starter-import';
import type { ItemDetail, Lookalike, Placement, TypeChoice } from './ItemEditClient';

export type BentoUsage = { bentoId: string; pseudo: string; published: boolean };

export type ItemSheet = {
  detail: ItemDetail;
  types: TypeChoice[];
  usage: BentoUsage[];
  placements: Placement[];
  lookalikes: Lookalike[];
};

/** Une fiche du catalogue et ce qui l'entoure, pour l'écran et pour les outils de Claude. */
export async function loadItemSheet(mobile: MobileClient, id: string): Promise<ItemSheet | null> {
  const { data: item } = await mobile
    .from('items')
    .select(
      'id, category_id, type_id, external_source, external_id, title, subtitle, year, image_url, image_credit, status, submitted_by, submitted_at, validated_by, validated_at, rejected_by, rejected_at, rejected_reason, merged_into_id, created_at, about, about_checked_at',
    )
    .eq('id', id)
    .maybeSingle();
  if (!item) return null;

  const [{ data: category }, { data: aliases }, { data: submitter }, { data: typeRows }] =
    await Promise.all([
      // Un item sans case, un livre créé par le back-office, n'a pas de catégorie.
      item.category_id === null
        ? Promise.resolve({ data: null })
        : mobile
            .from('bento_categories')
            .select('label_fr, key')
            .eq('id', item.category_id)
            .maybeSingle(),
      mobile.from('item_aliases').select('id, alias').eq('item_id', item.id).order('alias'),
      item.submitted_by
        ? mobile.from('users').select('pseudo').eq('id', item.submitted_by).maybeSingle()
        : Promise.resolve({ data: null }),
      mobile.from('item_types').select('id, key, label_fr, is_active').order('display_order'),
    ]);
  const types = (typeRows ?? []).map((t) => ({
    id: t.id,
    key: t.key,
    label: t.label_fr,
    active: t.is_active,
  }));

  const detail: ItemDetail = {
    id: item.id,
    title: item.title,
    subtitle: item.subtitle,
    year: item.year,
    imageUrl: item.image_url,
    imageCredit: item.image_credit,
    status: item.status,
    // La source affichée : un import de liste de départ se lit comme tel.
    externalSource: isStarterItem(item.external_id) ? 'liste de départ' : item.external_source,
    caseLabel: category?.label_fr ?? null,
    typeId: item.type_id,
    typeLabel: types.find((t) => t.id === item.type_id)?.label ?? '?',
    typeKey: types.find((t) => t.id === item.type_id)?.key ?? '',
    about: item.about,
    aboutCheckedAt: item.about_checked_at,
    submittedByPseudo: submitter?.pseudo ?? null,
    submittedAt: item.submitted_at,
    validatedAt: item.validated_at,
    rejectedAt: item.rejected_at,
    rejectedReason: item.rejected_reason,
    mergedIntoId: item.merged_into_id,
    createdAt: item.created_at,
    aliases: (aliases ?? []).map((a) => ({ id: a.id, alias: a.alias })),
  };

  // Bentos contenant cet item (toutes publications confondues). Audit admin
  // via service-role : pas de filtre published_at. Trois requêtes séparées
  // (bento_items → bentos → users), cohérent avec le reste du BO qui évite
  // les jointures cross-schema.
  const { data: usageRows } = await mobile.from('bento_items').select('bento_id').eq('item_id', id);
  const usageBentoIds = [...new Set((usageRows ?? []).map((r) => r.bento_id))];
  const { data: usageBentos } = usageBentoIds.length
    ? await mobile.from('bentos').select('id, user_id, published_at').in('id', usageBentoIds)
    : { data: [] as { id: string; user_id: string; published_at: string | null }[] };
  const usageUserIds = [...new Set((usageBentos ?? []).map((b) => b.user_id))];
  const { data: usageUsers } = usageUserIds.length
    ? await mobile.from('users').select('id, pseudo').in('id', usageUserIds)
    : { data: [] as { id: string; pseudo: string }[] };
  const usagePseudoById = new Map((usageUsers ?? []).map((u) => [u.id, u.pseudo]));
  const usage: BentoUsage[] = (usageBentos ?? [])
    .map((b) => ({
      bentoId: b.id,
      pseudo: usagePseudoById.get(b.user_id) ?? '(supprimé)',
      published: Boolean(b.published_at),
    }))
    .sort((a, b) => a.pseudo.localeCompare(b.pseudo, 'fr'));

  // Où l'item est posé, case par case, pour dire d'avance ce qui empêche de
  // changer son type.
  const pseudoByBento = new Map(usage.map((u) => [u.bentoId, u.pseudo]));
  const placements = (await loadItemUsage(mobile, id)).map((p) => ({
    ...p,
    pseudo: pseudoByBento.get(p.bentoId) ?? '(supprimé)',
  }));

  // Les items validés du même type qui lui ressemblent : de quoi fusionner un
  // doublon sans le chercher (cf. docs/MON-BENTO-POP-CATALOG.md §14).
  let lookalikes: Lookalike[] = [];
  if (item.status !== 'merged') {
    const pool = await readAll((from, to) =>
      mobile
        .from('items')
        .select('id, title, subtitle, year, image_url, type_id, status, created_at')
        .eq('type_id', item.type_id)
        .eq('status', 'validated')
        .order('id')
        .range(from, to),
    );
    lookalikes = lookalikesFor(
      {
        id: item.id,
        title: item.title,
        subtitle: item.subtitle,
        year: item.year,
        typeId: item.type_id,
      },
      pool.map((p) => ({
        id: p.id,
        title: p.title,
        subtitle: p.subtitle,
        year: p.year,
        typeId: p.type_id,
        status: p.status as ItemStatus,
        imageUrl: p.image_url,
        createdAt: p.created_at,
        bentoCount: 0,
        source: 'import',
      })),
    ).map((l) => ({
      id: l.item.id,
      title: l.item.title,
      meta: [
        l.item.subtitle,
        l.item.year && String(l.item.year) !== l.item.subtitle ? String(l.item.year) : null,
      ]
        .filter(Boolean)
        .join(' · '),
      imageUrl: l.item.imageUrl,
      score: l.score,
      warning: l.warning,
      likely: l.likely,
    }));
  }

  return { detail, types, usage, placements, lookalikes };
}
