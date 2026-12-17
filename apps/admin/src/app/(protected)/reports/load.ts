import 'server-only';
import type { MobileClient } from '@/lib/catalogue-types';
import type { ReportRow, WhyRow } from './ReportsClient';

/** Les 200 derniers signalements, pour l'écran et pour les outils de Claude. */
export async function loadReports(mobile: MobileClient): Promise<ReportRow[]> {
  // 1. Les signalements, tous statuts, du plus récent au plus ancien.
  const { data: reports } = await mobile
    .from('reports')
    .select(
      'id, reporter_id, target_kind, target_pseudo, target_bento_id, target_comment_id, target_why_id, target_user_id, reason, reason_code, details, target_text, status, created_at, reviewed_at, reviewed_by, alerted_at',
    )
    .order('created_at', { ascending: false })
    .limit(200);

  // 2. Les comptes visés, pour bannir. `target_user_id` depuis le chantier 22 ;
  //    par le pseudo pour les signalements d'avant.
  const targetPseudos = [...new Set((reports ?? []).map((r) => r.target_pseudo.toLowerCase()))];
  const reporterIds = [
    ...new Set((reports ?? []).map((r) => r.reporter_id).filter(Boolean)),
  ] as string[];
  const { data: users } =
    targetPseudos.length || reporterIds.length
      ? await mobile
          .from('users')
          .select('id, pseudo')
          .or(
            [
              targetPseudos.length
                ? `pseudo.in.(${targetPseudos.map((p) => `"${p}"`).join(',')})`
                : null,
              reporterIds.length ? `id.in.(${reporterIds.join(',')})` : null,
            ]
              .filter(Boolean)
              .join(','),
          )
      : { data: [] as { id: string; pseudo: string }[] };
  const userIdByPseudo = new Map((users ?? []).map((u) => [u.pseudo.toLowerCase(), u.id]));
  const pseudoById = new Map((users ?? []).map((u) => [u.id, u.pseudo]));

  // 3. Les bentos visés, et l'état des commentaires visés.
  const bentoIds = [
    ...new Set((reports ?? []).map((r) => r.target_bento_id).filter(Boolean)),
  ] as string[];
  const { data: bentos } = bentoIds.length
    ? await mobile.from('bentos').select('id, slug, is_primary').in('id', bentoIds)
    : { data: [] as { id: string; slug: string; is_primary: boolean }[] };
  const bentoById = new Map((bentos ?? []).map((b) => [b.id, b]));
  const commentIds = [
    ...new Set((reports ?? []).map((r) => r.target_comment_id).filter(Boolean)),
  ] as string[];
  const { data: targetComments } = commentIds.length
    ? await mobile.from('bento_comments').select('id, status').in('id', commentIds)
    : { data: [] as { id: string; status: 'visible' | 'hidden' }[] };
  const commentStatus = new Map((targetComments ?? []).map((c) => [c.id, c.status]));
  const whyIds = [
    ...new Set((reports ?? []).map((r) => r.target_why_id).filter(Boolean)),
  ] as string[];
  const { data: targetWhys } = whyIds.length
    ? await mobile.from('bento_whys').select('id, status').in('id', whyIds)
    : { data: [] as { id: string; status: 'visible' | 'hidden' }[] };
  const whyStatus = new Map((targetWhys ?? []).map((w) => [w.id, w.status]));

  // 4. Chantier 25 : les réseaux des comptes signalés, pour les effacer
  //    (D6). Avant la migration, la table manque : aucun lien, sans erreur.
  const targetUserOf = (r: { target_user_id: string | null; target_pseudo: string }) =>
    r.target_user_id ?? userIdByPseudo.get(r.target_pseudo.toLowerCase()) ?? null;
  const linkedIds = [
    ...new Set(
      (reports ?? [])
        .filter((r) => r.target_kind === 'account' || r.target_kind === 'pseudo')
        .map(targetUserOf)
        .filter(Boolean),
    ),
  ] as string[];
  const { data: links } = linkedIds.length
    ? await mobile
        .from('account_links')
        .select('user_id, instagram, tiktok')
        .in('user_id', linkedIds)
    : { data: [] as { user_id: string; instagram: string | null; tiktok: string | null }[] };
  const linksById = new Map(
    (links ?? []).map((l) => [l.user_id, { instagram: l.instagram, tiktok: l.tiktok }]),
  );

  const rows: ReportRow[] = (reports ?? []).map((r) => ({
    id: r.id,
    targetKind: r.target_kind,
    targetPseudo: r.target_pseudo,
    targetUserId: targetUserOf(r),
    targetLinks:
      r.target_kind === 'account' || r.target_kind === 'pseudo'
        ? (linksById.get(targetUserOf(r) ?? '') ?? null)
        : null,
    targetBentoId: r.target_bento_id,
    // Nuls ensemble : un signalement d'avant le chantier 16, ou visant un
    // pseudo plutôt qu'un bento, n'a pas d'adresse à montrer.
    targetBentoSlug: r.target_bento_id ? (bentoById.get(r.target_bento_id)?.slug ?? null) : null,
    targetBentoIsPrimary: r.target_bento_id
      ? (bentoById.get(r.target_bento_id)?.is_primary ?? null)
      : null,
    targetCommentId: r.target_comment_id,
    // Supprimé depuis par son auteur ou le propriétaire : il ne se masque plus,
    // mais son texte reste lisible ici.
    targetCommentStatus: r.target_comment_id
      ? (commentStatus.get(r.target_comment_id) ?? null)
      : null,
    // Chantier 12 : effacé depuis avec sa case, il ne se masque plus.
    targetWhyId: r.target_why_id,
    targetWhyStatus: r.target_why_id ? (whyStatus.get(r.target_why_id) ?? null) : null,
    targetText: r.target_text,
    reason: r.reason,
    reasonCode: r.reason_code,
    details: r.details,
    reporterPseudo: r.reporter_id ? (pseudoById.get(r.reporter_id) ?? null) : null,
    status: r.status,
    createdAt: r.created_at,
    reviewedAt: r.reviewed_at,
    reviewedBy: r.reviewed_by,
  }));

  return rows;
}

/**
 * Les 100 derniers pourquoi (chantier 12, D9). Lus à part, sans requête embarquée :
 * l'auteur par son bento, la case par son intitulé, l'item par la case.
 */
export async function loadWhys(mobile: MobileClient): Promise<WhyRow[]> {
  const { data } = await mobile
    .from('bento_whys')
    .select('id, bento_id, category_id, body, status, hidden_reason, updated_at')
    .order('updated_at', { ascending: false })
    .limit(100);
  const whyBentoIds = [...new Set((data ?? []).map((w) => w.bento_id))];
  const categoryIds = [...new Set((data ?? []).map((w) => w.category_id))];
  const [{ data: whyBentos }, { data: cases }, { data: links }] = await Promise.all([
    whyBentoIds.length
      ? mobile.from('bentos').select('id, slug, is_primary, user_id').in('id', whyBentoIds)
      : Promise.resolve({
          data: [] as { id: string; slug: string; is_primary: boolean; user_id: string }[],
        }),
    categoryIds.length
      ? mobile.from('bento_categories').select('id, prompt').in('id', categoryIds)
      : Promise.resolve({ data: [] as { id: number; prompt: string }[] }),
    whyBentoIds.length
      ? mobile
          .from('bento_items')
          .select('bento_id, category_id, item_id')
          .in('bento_id', whyBentoIds)
      : Promise.resolve({
          data: [] as { bento_id: string; category_id: number; item_id: string }[],
        }),
  ]);
  const ownerIds = [...new Set((whyBentos ?? []).map((b) => b.user_id))];
  const itemIds = [...new Set((links ?? []).map((l) => l.item_id))];
  const [{ data: owners }, { data: items }] = await Promise.all([
    ownerIds.length
      ? mobile.from('users').select('id, pseudo').in('id', ownerIds)
      : Promise.resolve({ data: [] as { id: string; pseudo: string }[] }),
    itemIds.length
      ? mobile.from('items').select('id, title').in('id', itemIds)
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
  ]);
  const ownerPseudo = new Map((owners ?? []).map((o) => [o.id, o.pseudo]));
  const bentoOfWhy = new Map(
    (whyBentos ?? []).map((b) => [
      b.id,
      { slug: b.slug, isPrimary: b.is_primary, ownerPseudo: ownerPseudo.get(b.user_id) ?? null },
    ]),
  );
  const casePrompt = new Map((cases ?? []).map((c) => [c.id, c.prompt]));
  const itemTitle = new Map((items ?? []).map((i) => [i.id, i.title]));
  const itemOfCase = new Map(
    (links ?? []).map((l) => [`${l.bento_id}:${l.category_id}`, itemTitle.get(l.item_id) ?? null]),
  );
  return (data ?? []).map((w) => ({
    id: w.id,
    body: w.body,
    status: w.status,
    hiddenReason: w.hidden_reason,
    updatedAt: w.updated_at,
    casePrompt: casePrompt.get(w.category_id) ?? '?',
    itemTitle: itemOfCase.get(`${w.bento_id}:${w.category_id}`) ?? null,
    bento: bentoOfWhy.get(w.bento_id) ?? null,
  }));
}
