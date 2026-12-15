import type { BentoLikersJson } from '@/supabase/types';
import { accountRowLabel, metaLine } from '@/design/social/social-rules';
import { isBlockedAccount, type BlockedAccounts } from './blocked-accounts';
import { relativeDate } from './relative-date';
import { formatCount, type ActionPill } from './social';

/**
 * Voir qui a aimé son bento, chantier 54 : ce qui se décide sans réseau ni
 * écran. Pur, testé sous `node:test`. Cf. `docs/UX-54-QUI-A-AIME.md`.
 *
 * Les règles vivent dans la base (`20261215200000_bento_likers.sql`) : elle ne
 * rend la liste qu'au propriétaire du bento, et compte sans les nommer les
 * comptes sans pseudo et les comptes bloqués. Ce module en fait des lignes et
 * des phrases.
 */

/** 50 lignes par page, le plafond de `bento_likers` (D9). */
export const LIKERS_PAGE = 50;

/** Une personne qui a aimé ce bento. */
export type Liker = {
  userId: string;
  pseudo: string;
  displayName: string | null;
  avatar: string | null;
  likedAt: string;
};

export type LikersPage = {
  /** Le nombre du cœur, celui que tout le monde voit. */
  total: number;
  people: Liker[];
};

/** La réponse de la base. `null` reste `null` : elle a refusé, sans dire pourquoi (D8). */
export function toLikersPage(json: BentoLikersJson | null): LikersPage | null {
  if (!json) return null;
  return {
    total: json.total,
    people: json.people.map((row) => ({
      userId: row.user_id,
      pseudo: row.pseudo,
      displayName: row.display_name,
      avatar: row.avatar,
      likedAt: row.liked_at,
    })),
  };
}

export type LikersCursor = { before: string; beforeId: string };

/** La page suivante commence après la dernière ligne lue ; `null` quand la page n'est pas pleine. */
export function likersCursor(page: LikersPage): LikersCursor | null {
  if (page.people.length < LIKERS_PAGE) return null;
  const last = page.people[page.people.length - 1];
  return last ? { before: last.likedAt, beforeId: last.userId } : null;
}

// ─── La feuille ──────────────────────────────────────────────────────────

/** Le titre de la feuille, et ce que lit le cœur de son bento : « 12 j'aime », invariable. */
export function likesTitle(total: number): string {
  return `${formatCount(total)} j'aime`;
}

/** Sous le titre, dès qu'il y a un cœur (D2). */
export const LIKERS_SUBTITLE = 'Visible par toi uniquement. Les autres voient seulement le nombre.';

/** Sans un seul cœur (D15). */
export const LIKERS_EMPTY_TITLE = "Personne n'a encore aimé ce bento";
export const LIKERS_EMPTY_MESSAGE = 'Partage-le : les cœurs arriveront ici.';
export const LIKERS_EMPTY_ACTION = 'Partager mon bento';

/** La base a refusé, sans dire pourquoi (D8) : la fonction ou les j'aime coupés entre-temps. */
export const LIKERS_UNAVAILABLE = "Cette liste n'est pas disponible pour le moment.";

/** Les cœurs sans nom, au bout de la liste (D5, D7) : vrai quelle que soit la raison. */
export const UNNAMED_MESSAGE =
  "Certains cœurs comptent sans donner de nom, comme celui d'un compte sans pseudo.";

export type LikersSheet =
  | { state: 'empty'; title: string; message: string; action: string }
  /** Des cœurs, aucun nom : le seul qui a aimé n'a pas encore de pseudo, par exemple. */
  | { state: 'unnamed'; title: string; message: string }
  | {
      state: 'list';
      people: Liker[];
      /** « Et 3 autres personnes », une fois la dernière page lue ; `null` quand tout le monde a un nom. */
      others: { title: string; message: string } | null;
    };

/**
 * Ce que la feuille montre, d'après les pages lues. Les comptes bloqués sur ce
 * téléphone sortent aussitôt de la liste, sans attendre la base, et rejoignent
 * les cœurs sans nom, comme elle le fera : le total ne bouge pas.
 *
 * Le total est celui de la dernière page lue, le plus frais. `null` tant
 * qu'aucune ne l'est.
 */
export function likersSheet(
  pages: readonly LikersPage[],
  blocked: BlockedAccounts,
): LikersSheet | null {
  const last = pages[pages.length - 1];
  if (!last) return null;
  if (last.total <= 0) {
    return {
      state: 'empty',
      title: LIKERS_EMPTY_TITLE,
      message: LIKERS_EMPTY_MESSAGE,
      action: LIKERS_EMPTY_ACTION,
    };
  }

  // Un cœur retiré puis redonné entre deux pages reviendrait deux fois.
  const read = new Map<string, Liker>();
  for (const page of pages) {
    for (const liker of page.people) if (!read.has(liker.userId)) read.set(liker.userId, liker);
  }
  const people = [...read.values()].filter((liker) => !isBlockedAccount(blocked, liker));
  const complete = likersCursor(last) === null;
  const unnamed = last.total - people.length;

  if (people.length === 0 && complete) return unnamedState(last.total);
  return {
    state: 'list',
    people,
    others:
      complete && unnamed > 0 ? { title: othersTitle(unnamed), message: UNNAMED_MESSAGE } : null,
  };
}

function unnamedState(total: number): LikersSheet {
  const one = total === 1;
  return {
    state: 'unnamed',
    title: one
      ? '1 personne a aimé ton bento'
      : `${formatCount(total)} personnes ont aimé ton bento`,
    message: `${one ? 'Son cœur compte' : 'Leurs cœurs comptent'} sans donner de nom, comme celui d'un compte sans pseudo.`,
  };
}

function othersTitle(n: number): string {
  return n === 1 ? 'Et 1 autre personne' : `Et ${formatCount(n)} autres personnes`;
}

export type LikerRow = {
  handle: string;
  /** « Noé · il y a 2 h », ou l'heure seule pour un compte sans nom. */
  meta: string;
  accessibilityLabel: string;
};

/** Une ligne de la liste (D6) ; elle ouvre le compte. */
export function likerRow(
  liker: Liker,
  { guest = false, now = Date.now() }: { guest?: boolean; now?: number } = {},
): LikerRow {
  const handle = `@${liker.pseudo}`;
  const when = relativeDate(liker.likedAt, now);
  return {
    handle,
    // Un nom long passe à la ligne : « 1 h » ne se coupe pas entre ses deux lignes.
    meta: metaLine(liker.displayName, when.replace(/ (?=\S+$)/, '\u00a0')),
    accessibilityLabel: accountRowLabel({ handle, name: liker.displayName, detail: when, guest }),
  };
}

// ─── Le cœur de son propre bento ─────────────────────────────────────────

/**
 * Le cœur de son bento (D1, D14) : même dessin, il s'ouvre. `pill` est celui
 * d'`actionBarModel`, qui ne se touche pas ; interrupteur éteint, il le reste.
 */
export function ownHeart(pill: ActionPill | null, likersEnabled: boolean): ActionPill | null {
  if (!pill || !likersEnabled) return pill;
  return { ...pill, pressable: true, accessibilityHint: 'Montre qui a aimé ton bento' };
}
