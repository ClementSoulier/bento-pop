/**
 * La liste des commentaires du back-office : ce que l'adresse demande, et
 * comment deux recherches se fondent en une. Pur, testé sous `node:test`.
 */

export type CommentFilter = 'tous' | 'signales' | 'masques';

export const PAGE_SIZE = 50;
/** Au-delà, chercher vaut mieux que dérouler. */
export const MAX_COMMENTS = 500;
export const MAX_SEARCH = 80;

export type CommentQuery = { filter: CommentFilter; search: string; limit: number };

type Params = { filtre?: string | string[]; q?: string | string[]; nombre?: string | string[] };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parseCommentQuery(params: Params): CommentQuery {
  const filter = first(params.filtre);
  const limit = Number.parseInt(first(params.nombre) ?? '', 10);
  return {
    filter: filter === 'signales' || filter === 'masques' ? filter : 'tous',
    // « @pseudo » se cherche comme « pseudo ».
    search: (first(params.q) ?? '').trim().replace(/^@/, '').slice(0, MAX_SEARCH),
    limit: Number.isNaN(limit) ? PAGE_SIZE : Math.min(Math.max(limit, PAGE_SIZE), MAX_COMMENTS),
  };
}

/** L'adresse d'une vue, sans ce qui vaut déjà par défaut. */
export function commentsHref({ filter, search, limit }: Partial<CommentQuery>): string {
  const params = new URLSearchParams();
  if (filter && filter !== 'tous') params.set('filtre', filter);
  if (search) params.set('q', search);
  if (limit && limit > PAGE_SIZE) params.set('nombre', String(limit));
  const query = params.toString();
  return query ? `/commentaires?${query}` : '/commentaires';
}

/** Un texte cherché tel quel par `ilike` : `%`, `_` et `\` perdent leur sens. */
export function likePattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, '\\$&')}%`;
}

/**
 * Les plus récents de plusieurs listes, sans doublon. Juste tant que chaque
 * liste a été lue avec au moins `limit` lignes.
 */
export function mergeLatest<T extends { id: string; created_at: string }>(
  lists: readonly (readonly T[])[],
  limit: number,
): T[] {
  const byId = new Map(lists.flat().map((row) => [row.id, row]));
  return [...byId.values()]
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, limit);
}
