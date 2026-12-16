import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@bento-pop/supabase-mobile/types';
import { likePattern, mergeLatest, type CommentQuery } from './comment-list';
import { reasonLabel } from './digest';

type MobileClient = SupabaseClient<Database>;

export type CommentRow = {
  id: string;
  body: string;
  status: 'visible' | 'hidden';
  hiddenReason: string | null;
  hiddenBy: string | null;
  createdAt: string;
  authorId: string;
  authorPseudo: string;
  bento: { slug: string; isPrimary: boolean; ownerPseudo: string } | null;
  /** Une réponse (chantier 62) : l'auteur visé, `null` si son commentaire a été supprimé. */
  reply: { to: string | null } | null;
  /** Les motifs des signalements en attente, sans doublon. */
  reportReasons: string[];
};

/** Les commentaires visés par un signalement en attente, et leurs motifs. */
export async function loadReportedComments(db: MobileClient): Promise<Map<string, string[]>> {
  const { data, error } = await db
    .from('reports')
    .select('target_comment_id, reason_code')
    .eq('status', 'pending')
    .eq('target_kind', 'comment')
    .not('target_comment_id', 'is', null)
    .order('created_at', { ascending: false })
    // Les identifiants repartent dans une adresse : au-delà, elle serait refusée.
    .limit(100);
  if (error) throw new Error(error.message);
  const reasons = new Map<string, string[]>();
  for (const r of data ?? []) {
    if (!r.target_comment_id) continue;
    const label = reasonLabel(r.reason_code);
    const known = reasons.get(r.target_comment_id) ?? [];
    reasons.set(r.target_comment_id, known.includes(label) ? known : [...known, label]);
  }
  return reasons;
}

const COLUMNS =
  'id, body, status, hidden_reason, hidden_by, created_at, author_id, thread_id, reply_to, bento:bentos(slug, is_primary, user_id)';

/**
 * Les derniers commentaires, tous bentos confondus. La recherche porte sur le
 * texte et sur le pseudo de l'auteur, en deux lectures fondues ensuite : rien
 * de ce qui est saisi n'entre dans la syntaxe des filtres de PostgREST.
 */
export async function loadComments(
  db: MobileClient,
  { filter, search, limit }: CommentQuery,
  reported: Map<string, string[]>,
): Promise<{ rows: CommentRow[]; hasMore: boolean }> {
  if (filter === 'signales' && reported.size === 0) return { rows: [], hasMore: false };

  // Une ligne de plus que demandé : c'est elle qui dit s'il en reste.
  const base = () => {
    let query = db.from('bento_comments').select(COLUMNS);
    if (filter === 'masques') query = query.eq('status', 'hidden');
    if (filter === 'signales') query = query.in('id', [...reported.keys()]);
    return query.order('created_at', { ascending: false }).limit(limit + 1);
  };

  const readAll = async () => {
    if (!search) return [await base()];
    const pattern = likePattern(search);
    const { data: authors, error } = await db
      .from('users')
      .select('id')
      .ilike('pseudo', pattern)
      .limit(100);
    if (error) throw new Error(error.message);
    const authorIds = (authors ?? []).map((a) => a.id);
    return Promise.all([
      base().ilike('body', pattern),
      ...(authorIds.length ? [base().in('author_id', authorIds)] : []),
    ]);
  };

  const results = await readAll();
  const lists = results.map(({ data, error }) => {
    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as RawComment[];
  });
  const found = mergeLatest(lists, limit + 1);
  const page = found.slice(0, limit);

  const targets = await loadAuthors(
    db,
    page.flatMap((c) => (c.reply_to ? [c.reply_to] : [])),
  );
  const pseudos = await loadPseudos(db, [
    ...page.map((c) => c.author_id),
    ...targets.values(),
    ...page.flatMap((c) => (c.bento ? [c.bento.user_id] : [])),
  ]);

  return {
    hasMore: found.length > limit,
    rows: page.map((c) => {
      const ownerPseudo = c.bento ? pseudos.get(c.bento.user_id) : undefined;
      return {
        id: c.id,
        body: c.body,
        status: c.status,
        hiddenReason: c.hidden_reason,
        hiddenBy: c.hidden_by,
        createdAt: c.created_at,
        authorId: c.author_id,
        authorPseudo: pseudos.get(c.author_id) ?? '?',
        bento:
          c.bento && ownerPseudo
            ? { slug: c.bento.slug, isPrimary: c.bento.is_primary, ownerPseudo }
            : null,
        reply: c.thread_id
          ? { to: pseudos.get(targets.get(c.reply_to ?? '') ?? '') ?? null }
          : null,
        reportReasons: reported.get(c.id) ?? [],
      };
    }),
  };
}

type RawComment = {
  id: string;
  body: string;
  status: 'visible' | 'hidden';
  hidden_reason: string | null;
  hidden_by: string | null;
  created_at: string;
  author_id: string;
  thread_id: string | null;
  reply_to: string | null;
  bento: { slug: string; is_primary: boolean; user_id: string } | null;
};

/** Les pseudos de ces comptes. */
async function loadPseudos(db: MobileClient, ids: string[]): Promise<Map<string, string>> {
  return byChunks(ids, async (chunk) => {
    const { data, error } = await db.from('users').select('id, pseudo').in('id', chunk);
    if (error) throw new Error(error.message);
    return (data ?? []).map((u) => [u.id, u.pseudo] as const);
  });
}

/** Les auteurs des commentaires auxquels on répond (chantier 62). */
async function loadAuthors(db: MobileClient, ids: string[]): Promise<Map<string, string>> {
  return byChunks(ids, async (chunk) => {
    const { data, error } = await db.from('bento_comments').select('id, author_id').in('id', chunk);
    if (error) throw new Error(error.message);
    return (data ?? []).map((c) => [c.id, c.author_id] as const);
  });
}

/** Par lots : les identifiants voyagent dans l'adresse de la requête. */
async function byChunks(
  ids: string[],
  load: (chunk: string[]) => Promise<(readonly [string, string])[]>,
): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += 100) chunks.push(unique.slice(i, i + 100));
  return new Map((await Promise.all(chunks.map(load))).flat());
}
