import type { BentoThreadRow } from '@/supabase/types';

/**
 * Les réponses aux commentaires, chantier 62 : des lignes que rend
 * `list_bento_threads` à ce que la feuille montre, et ce que deviennent les
 * pages gardées quand on écrit ou qu'on supprime. Pur, testé sous `node:test`.
 *
 * Un fil est un commentaire et ses réponses, un seul niveau (R1). La base les
 * rend déjà rangés : les fils du plus ancien au plus récent, la tête puis les
 * réponses dans l'ordre où elles ont été écrites.
 */

/** Ce que dit un fil dont la tête n'est plus là (R7). */
export const GONE_COMMENT = "Ce commentaire n'est plus là.";

/** Une ligne de la feuille : un commentaire, une réponse, ou la place d'une tête partie. */
export type ThreadItem =
  | {
      kind: 'comment';
      key: string;
      comment: BentoThreadRow;
      /** Une réponse, en retrait. */
      reply: boolean;
      /** « @theo.pixel », quand elle vise une autre réponse que la tête du fil (R1). */
      mention: string | null;
      /** Ouvre un fil : l'écart au-dessus est plus grand. */
      opens: boolean;
    }
  | { kind: 'gone'; key: string; opens: true };

/** Le fil d'un commentaire : celui de sa tête, ou lui-même. */
export function threadOf(row: Pick<BentoThreadRow, 'id' | 'thread_id'>): string {
  return row.thread_id ?? row.id;
}

/** Les lignes de la feuille, une tête absente remplacée par sa place. */
export function toThreadItems(rows: readonly BentoThreadRow[]): ThreadItem[] {
  const items: ThreadItem[] = [];
  let thread: string | null = null;
  for (const row of rows) {
    const opens = threadOf(row) !== thread;
    thread = threadOf(row);
    const reply = row.thread_id !== null;
    if (opens && reply) items.push({ kind: 'gone', key: `gone:${thread}`, opens: true });
    items.push({
      kind: 'comment',
      key: row.id,
      comment: row,
      reply,
      mention:
        row.reply_to !== null && row.reply_to !== row.thread_id && row.reply_to_pseudo
          ? `@${row.reply_to_pseudo}`
          : null,
      opens: opens && !reply,
    });
  }
  return items;
}

/**
 * Le curseur de la page d'avant : la date de la tête du premier fil, si la page
 * en a autant que demandé ; `null` quand il n'y a plus rien avant.
 */
export function olderThanPage(page: readonly BentoThreadRow[], size: number): string | null {
  const first = page[0];
  if (!first || new Set(page.map(threadOf)).size < size) return null;
  return first.thread_at ?? first.created_at;
}

/**
 * Les pages après un envoi, la première étant la plus récente. Un commentaire
 * va en bas ; une réponse, au bout de son fil, où qu'il soit.
 */
export function withPosted(
  pages: readonly BentoThreadRow[][],
  row: BentoThreadRow,
): BentoThreadRow[][] {
  const inThread = (c: BentoThreadRow) => threadOf(c) === row.thread_id;
  if (row.thread_id !== null && pages.some((page) => page.some(inThread))) {
    return pages.map((page) => {
      const after = page.map(inThread).lastIndexOf(true) + 1;
      return after === 0 ? page : [...page.slice(0, after), row, ...page.slice(after)];
    });
  }
  return [[...(pages[0] ?? []), row], ...pages.slice(1)];
}

/**
 * Les pages après une suppression : le commentaire part, ses réponses restent
 * (R7) et ne disent plus à qui elles répondaient, comme la base.
 */
export function withRemoved(pages: readonly BentoThreadRow[][], id: string): BentoThreadRow[][] {
  return pages.map((page) =>
    page
      .filter((c) => c.id !== id)
      .map((c) => (c.reply_to === id ? { ...c, reply_to: null, reply_to_pseudo: null } : c)),
  );
}

/** Le commentaire a des réponses sous les yeux : le supprimer les laisse. */
export function hasReplies(rows: readonly BentoThreadRow[], comment: BentoThreadRow): boolean {
  return comment.thread_id === null && rows.some((c) => c.thread_id === comment.id);
}

/**
 * Le commentaire qu'annonçait une notification (R9) : par son identifiant,
 * celui du push, ou par sa date exacte, celle de la ligne de Notifs.
 */
export function arrivalKey(
  rows: readonly BentoThreadRow[],
  wanted: { id?: string | null; at?: string | null },
): string | null {
  const found = rows.find((c) => c.id === wanted.id || (wanted.at && c.created_at === wanted.at));
  return found?.id ?? null;
}
