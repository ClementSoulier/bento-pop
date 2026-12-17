import type {
  AchievementPopy,
  AchievementTint,
  CapsuleOrigin,
  NotificationKindV2,
  NotificationRowV2,
} from '@/supabase/types';
import { codeAchievementLookup, type AchievementLookup } from './achievements';
import { bentoRoute } from './bento-address';
import { parseCapsuleNotification } from './capsules';
import type { PushTarget } from './push';
import { relativeDate } from './relative-date';
import { parseTradeDetail } from './trades';

/**
 * La zone de notifications, chantier 24 : de la ligne que rend
 * `list_notifications` à ce que l'écran montre. La base regroupe et compte
 * (D6, D8) ; ici, les phrases, les avatars, les destinations et le nombre de
 * la pastille, sans React ni réseau, pour être testés.
 *
 * Un succès se nomme par le catalogue (chantier 42, §8.1), passé en
 * `achievements` : celui de la base nomme même un succès créé après la mise à
 * jour ; sans lui, celui du code, comme la 2.0.0.
 *
 * Depuis le chantier 43 (D14), les lignes de `list_notifications_v2` aussi :
 * le don d'une vignette par l'équipe, nommée par le catalogue de la
 * collection, passé en `vignettes`. Une sorte que cette version ne connaît pas
 * ne se montre pas (`isKnownNotification`).
 *
 * Chantier 44 (k11) : une capsule reçue, et, capsules ouvertes (`capsules`),
 * la ligne d'un succès dit la sienne, sous la capsule fermée.
 *
 * Chantier 47 (x09) : les échanges, sous la double flèche, qui ouvrent
 * l'échange.
 *
 * Chantier 54 (D10) : la liste des j'aime ouverte (`likers`), un j'aime y mène ;
 * éteinte, il mène au bento, comme avant.
 *
 * Chantier 62 (R2, R9) : une réponse à un de ses commentaires, une ligne par
 * commentaire ; elle et un commentaire ouvrent la feuille sur le plus récent.
 */

/** Les sortes que cette version sait dire, celles de la 2.0.0 et de la 2.5. */
export const NOTIFICATION_KINDS: readonly NotificationKindV2[] = [
  'like',
  'comment',
  'comment_reply',
  'follow',
  'follow_request',
  'followed_bento',
  'item_validated',
  'item_rejected',
  'bento_published',
  'comment_hidden',
  'why_hidden',
  'achievement',
  'vignette_gift',
  'capsule',
  'trade_offer',
  'trade_accepted',
  'trade_refused',
  'trade_expired',
  'trade_voided',
];

/** Une ligne d'une sorte que cette version sait dire. */
export function isKnownNotification(row: { kind: unknown }): row is NotificationRowV2 {
  return typeof row.kind === 'string' && (NOTIFICATION_KINDS as readonly string[]).includes(row.kind);
}

/** Le nom d'une vignette par son identifiant ; `null` si le catalogue ne la connaît pas. */
export type VignetteLookup = (id: string) => { name: string } | null;

const noVignette: VignetteLookup = () => null;

/** Lignes par page, comme `list_notifications` (D22). */
export const NOTIFICATION_PAGE = 30;

/** Au-delà, la pastille dit « 9+ ». */
export const BADGE_CAP = 9;

/** Le curseur de la page suivante : la date et la clé de la dernière ligne lue. */
export type NotificationCursor = { before: string; beforeKey: string } | null;

/** Un morceau de phrase ; les pseudos sont en gras. */
export type NotificationPart = { text: string; strong?: true };

/**
 * Le médaillon de tête d'une ligne (D12 du chantier 34) : les sept sortes du
 * dossier pour les onze de la zone.
 */
export type NotificationAvatar =
  /** Le Popy d'un compte : l'auteur d'un commentaire, un abonné, un compte suivi. */
  | { kind: 'account'; pseudo: string; avatar: string | null }
  /** Un like ne dit jamais qui (D7) : un cœur. */
  | { kind: 'like' }
  /** Un item validé, ou un bento publié par la validation : une coche. */
  | { kind: 'validated' }
  /** Un item refusé, un commentaire ou un pourquoi masqués par l'équipe : une croix. */
  | { kind: 'refused' }
  /** Une ligne qui ne porte pas de quoi nommer son compte ou son succès : le Popy de Bento Pop. */
  | { kind: 'team' }
  /** Un succès du chantier 27 (D14) : la Popy de sa médaille, sur sa teinte (chantier 42). */
  | { kind: 'achievement'; popy: AchievementPopy; tint: AchievementTint }
  /** Une capsule reçue, ou celle d'un succès : la capsule fermée, de sa provenance (chantier 44). */
  | { kind: 'capsule'; origin: CapsuleOrigin }
  /** Un échange (chantier 47, x09) : la double flèche. */
  | { kind: 'trade' };

/** Ce qu'il faut pour nommer les lignes : les succès et les vignettes. */
export type NotificationLookups = {
  achievements?: AchievementLookup;
  vignettes?: VignetteLookup;
};

export type NotificationTarget =
  | { kind: 'page'; href: `/u/${string}` }
  /** `at` : la date du commentaire annoncé, que la feuille va chercher (R9 du 62). */
  | { kind: 'comments'; bentoId: string; at?: string }
  /** Qui a aimé son bento (chantier 54, D10). */
  | { kind: 'likers'; bentoId: string }
  | { kind: 'followers'; userId: string; pseudo: string }
  /** Le tap du push du 17, suivi par le composer (D10). */
  | { kind: 'push'; target: PushTarget }
  | { kind: 'whys'; bentoId: string; pseudo: string; slug: string | null }
  /**
   * La feuille du succès, sur place (D3 du retour de recette de la 2.0.0) : ce
   * qu'il récompense et quand il a été débloqué, comme sur sa page.
   */
  | { kind: 'achievement'; key: string; unlockedAt: string }
  /** L'onglet Collection, où attend la vignette donnée (chantier 43). */
  | { kind: 'collection'; vignetteId: string }
  /** L'onglet Collection, où attend la capsule (chantier 44). */
  | { kind: 'capsules' }
  /** L'échange (chantier 47, x03). */
  | { kind: 'trade'; tradeId: string };

export type Notification = {
  /** Unique dans la liste : un sujet a au plus une moitié nouvelle et une plus tôt. */
  key: string;
  kind: NotificationKindV2;
  isNew: boolean;
  at: string;
  parts: NotificationPart[];
  text: string;
  avatar: NotificationAvatar;
  target: NotificationTarget | null;
};

/** Qui lit : son identifiant et son pseudo, pour nommer son bento et ouvrir ses listes. */
export type NotificationViewer = { id: string; pseudo: string };

const COUNT = new Intl.NumberFormat('fr-FR');
/** Au-delà, le texte d'un commentaire s'arrête sur une ellipse. */
const EXCERPT_MAX = 80;

const at = (pseudo: string): NotificationPart => ({ text: `@${pseudo}`, strong: true });
const plain = (text: string): NotificationPart => ({ text });

function excerpt(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= EXCERPT_MAX) return flat;
  return `${flat.slice(0, EXCERPT_MAX - 1).trimEnd()}…`;
}

function quoted(title: string): string {
  return `« ${title} »`;
}

/** « ton bento », ou « ton bento « Le film de ta vie » » pour une édition (D24). */
function bentoName(row: NotificationRowV2, possessive: 'ton' | 'son'): string {
  return row.edition_title ? `${possessive} bento ${quoted(row.edition_title)}` : `${possessive} bento`;
}

/**
 * Les auteurs d'un sujet : un, deux nommés, ou le plus récent et les autres
 * comptés. `actors` compte les auteurs distincts, `pseudos` nomme les deux
 * plus récents.
 */
function authors(pseudos: string[], actors: number): { parts: NotificationPart[]; plural: boolean } {
  const [first, second] = pseudos;
  if (!first) return { parts: [plain("Quelqu'un")], plural: false };
  if (actors <= 1) return { parts: [at(first)], plural: false };
  if (actors === 2 && second) return { parts: [at(first), plain(' et '), at(second)], plural: true };
  const others = Math.max(actors - 1, 1);
  return {
    parts: [at(first), plain(` et ${COUNT.format(others)} ${others > 1 ? 'autres' : 'autre'}`)],
    plural: true,
  };
}

function itemTitles(row: NotificationRowV2): string {
  const [first, second] = row.item_titles;
  const shown = [first, second].filter((t): t is string => Boolean(t)).map(quoted);
  const rest = row.events - shown.length;
  if (rest > 0) return `${shown.join(', ')} et ${COUNT.format(rest)} ${rest > 1 ? 'autres' : 'autre'}`;
  return shown.join(' et ');
}

/** La phrase d'une ligne, en morceaux (§2 de la spécification). */
export function notificationParts(
  row: NotificationRowV2,
  viewer: NotificationViewer,
  achievements: AchievementLookup = codeAchievementLookup,
  vignettes: VignetteLookup = noVignette,
  capsules = false,
): NotificationPart[] {
  switch (row.kind) {
    case 'like': {
      const n = row.events;
      const who = n > 1 ? `${COUNT.format(n)} personnes ont` : '1 personne a';
      return [plain(`${who} aimé ${bentoName(row, 'ton')}`)];
    }
    case 'comment': {
      const { parts, plural } = authors(row.actor_pseudos, row.actors);
      const verb = plural ? ' ont commenté ' : ' a commenté ';
      const tail = row.detail ? ` : ${quoted(excerpt(row.detail))}` : '';
      return [...parts, plain(`${verb}${bentoName(row, 'ton')}${tail}`)];
    }
    case 'comment_reply': {
      const { parts, plural } = authors(row.actor_pseudos, row.actors);
      const verb = plural ? ' ont répondu' : ' a répondu';
      const tail = row.detail ? ` : ${quoted(excerpt(row.detail))}` : '';
      return [...parts, plain(`${verb} à ton commentaire${tail}`)];
    }
    case 'follow': {
      const { parts, plural } = authors(row.actor_pseudos, row.actors);
      return [...parts, plain(plural ? ' te suivent' : ' te suit')];
    }
    case 'follow_request': {
      const { parts, plural } = authors(row.actor_pseudos, row.actors);
      return [...parts, plain(plural ? ' demandent à te suivre' : ' demande à te suivre')];
    }
    case 'followed_bento': {
      const owner = row.owner_pseudo ?? row.actor_pseudos[0];
      return [owner ? at(owner) : plain('Un compte que tu suis'), plain(` a publié ${bentoName(row, 'son')}`)];
    }
    case 'item_validated': {
      const many = row.events > 1;
      return [plain(`${many ? 'Tes items' : 'Ton item'} ${itemTitles(row)} ${many ? 'sont validés' : 'est validé'}`)];
    }
    case 'item_rejected': {
      const reason = row.detail ? ` : ${row.detail}` : '';
      return [plain(`Ton item ${itemTitles(row)} est refusé${reason}`)];
    }
    case 'bento_published': {
      const name = row.edition_title ? `Ton bento ${quoted(row.edition_title)}` : 'Ton bento';
      return [plain(`${name} est publié : tous ses items sont validés`)];
    }
    case 'comment_hidden': {
      const own = row.owner_pseudo === null || row.owner_pseudo === viewer.pseudo;
      const reason = row.detail ? ` : ${row.detail}` : '';
      return own
        ? [plain(`L'équipe a masqué ton commentaire sur ${bentoName(row, 'ton')}${reason}`)]
        : [plain("L'équipe a masqué ton commentaire sur le bento de "), at(row.owner_pseudo ?? ''), plain(reason)];
    }
    case 'why_hidden': {
      const title = row.item_titles[0];
      const reason = row.detail ? ` : ${row.detail}` : '';
      return [plain(`L'équipe a masqué ton pourquoi${title ? ` sur ${quoted(title)}` : ''}${reason}`)];
    }
    case 'achievement': {
      // Une clé que le catalogue ne connaît pas se lit sans son nom. Le nom
      // du succès en gras, comme les pseudos (`n04`, chantier 34).
      const achievement = row.detail ? achievements(row.detail) : null;
      // Chantier 44 (k11) : capsules ouvertes, le succès en a donné une.
      const capsule = capsules ? [plain(". Une capsule t'attend.")] : [];
      return achievement
        ? [plain('Succès débloqué : '), { text: achievement.title, strong: true }, ...capsule]
        : [plain('Nouveau succès débloqué'), ...capsule];
    }
    case 'vignette_gift': {
      // Chantier 43 (D18) : la vignette en gras, comme un succès ; sans le
      // catalogue, la phrase seule.
      const vignette = row.detail ? vignettes(row.detail) : null;
      return vignette
        ? [plain("L'équipe t'a donné une vignette : "), { text: vignette.name, strong: true }]
        : [plain("L'équipe t'a donné une vignette")];
    }
    case 'capsule': {
      // Chantier 44 (k11) : d'où elle vient, en gras ; une provenance que
      // cette version ne connaît pas se lit sans elle.
      const capsule = parseCapsuleNotification(row.detail);
      switch (capsule?.origin) {
        case 'week':
          return [plain("Une capsule t'attend : "), { text: 'la capsule de la semaine', strong: true }];
        case 'edition':
          return capsule.editionTitle
            ? [plain("La capsule de l'édition "), { text: capsule.editionTitle, strong: true }, plain(" t'attend")]
            : [plain("La capsule d'une édition t'attend")];
        case 'gift':
          return [plain("L'équipe t'a offert une capsule")];
        case 'streak':
          return [plain("Une capsule t'attend : "), { text: 'celle de ta série', strong: true }];
        default:
          return [plain("Une capsule t'attend")];
      }
    }
    case 'trade_offer':
    case 'trade_accepted':
    case 'trade_refused':
    case 'trade_expired':
    case 'trade_voided': {
      // Chantier 47 (x09) : toujours ce que je donne contre ce que je reçois.
      const trade = parseTradeDetail(row.detail);
      const who = row.actor_pseudos[0] ? at(row.actor_pseudos[0]) : null;
      const subject = who ?? plain('Un compte');
      switch (row.kind) {
        case 'trade_offer':
          return [
            subject,
            plain(` te propose un échange${trade ? ` : ${trade.give} contre ${trade.get}` : ''}`),
          ];
        case 'trade_accepted':
          return [
            subject,
            plain(` a accepté ton échange${trade ? ` : ${trade.get} est dans ta collection` : ''}`),
          ];
        case 'trade_refused':
          return [subject, plain(' a refusé ton échange')];
        case 'trade_expired':
          return [
            plain('Ta proposition'),
            ...(who ? [plain(' à '), who] : []),
            plain(` a expiré${trade ? ` : ${trade.give} est de nouveau libre` : ''}`),
          ];
        case 'trade_voided':
          return [
            plain("L'équipe a annulé ton échange"),
            ...(who ? [plain(' avec '), who] : []),
            plain(trade ? ` : ${trade.give} est de retour dans ta collection` : ''),
          ];
      }
    }
  }
}

/**
 * Le médaillon d'une ligne (D12 du chantier 34) : un compte, son avatar ; un
 * like, le cœur ; une validation, la coche ; une décision de l'équipe qui
 * retire, la croix, comme un refus ; un succès, sa Popy.
 */
function avatarOf(
  row: NotificationRowV2,
  achievements: AchievementLookup,
  capsules: boolean,
): NotificationAvatar {
  switch (row.kind) {
    case 'like':
      return { kind: 'like' };
    case 'comment':
    case 'comment_reply':
    case 'follow':
    case 'follow_request':
    case 'followed_bento': {
      const pseudo = row.kind === 'followed_bento' ? (row.owner_pseudo ?? row.actor_pseudos[0]) : row.actor_pseudos[0];
      return pseudo ? { kind: 'account', pseudo, avatar: row.actor_avatar } : { kind: 'team' };
    }
    case 'item_validated':
    case 'bento_published':
      return { kind: 'validated' };
    case 'item_rejected':
    case 'comment_hidden':
    case 'why_hidden':
      return { kind: 'refused' };
    case 'achievement': {
      if (capsules) return { kind: 'capsule', origin: 'achievement' };
      const achievement = row.detail ? achievements(row.detail) : null;
      return achievement ? { kind: 'achievement', popy: achievement.popy, tint: achievement.tint } : { kind: 'team' };
    }
    case 'vignette_gift':
      return { kind: 'team' };
    case 'capsule':
      return { kind: 'capsule', origin: parseCapsuleNotification(row.detail)?.origin ?? 'week' };
    case 'trade_offer':
    case 'trade_accepted':
    case 'trade_refused':
    case 'trade_expired':
    case 'trade_voided':
      return { kind: 'trade' };
  }
}

function pageOf(row: NotificationRowV2): NotificationTarget | null {
  if (!row.owner_pseudo) return null;
  return { kind: 'page', href: bentoRoute(row.owner_pseudo, row.bento_slug, row.bento_primary ?? true) };
}

/** Où mène le tap (§5) ; `null` quand la ligne ne porte pas de quoi y aller. */
export function notificationTarget(
  row: NotificationRowV2,
  viewer: NotificationViewer,
  achievements: AchievementLookup = codeAchievementLookup,
  likers = false,
): NotificationTarget | null {
  switch (row.kind) {
    // Chantier 54 (D10) : la phrase ne nomme toujours personne, la liste si.
    case 'like':
      return likers && row.bento_id ? { kind: 'likers', bentoId: row.bento_id } : pageOf(row);
    case 'followed_bento':
    case 'bento_published':
      return pageOf(row);
    case 'comment':
    case 'comment_reply':
      return row.bento_id ? { kind: 'comments', bentoId: row.bento_id, at: row.latest_at } : null;
    // La date d'un masquage n'est pas celle du commentaire.
    case 'comment_hidden':
      return row.bento_id ? { kind: 'comments', bentoId: row.bento_id } : null;
    case 'follow':
    case 'follow_request':
      return { kind: 'followers', userId: viewer.id, pseudo: viewer.pseudo };
    case 'item_validated':
    case 'item_rejected': {
      const status = row.item_status;
      if (!row.item_id || !status) return null;
      return {
        kind: 'push',
        target: { kind: 'item', status, itemId: row.item_id, keptItemId: row.kept_item_id, publishedBentoId: null },
      };
    }
    case 'why_hidden':
      return row.bento_id && row.owner_pseudo
        ? { kind: 'whys', bentoId: row.bento_id, pseudo: row.owner_pseudo, slug: row.bento_primary ? null : row.bento_slug }
        : null;
    // D14, puis le retour de recette de la 2.0.0 (D3) : la feuille de la
    // médaille, sur place, plutôt que sa page empilée sur « Notifs ». La ligne
    // est datée du déblocage, `account_achievements.unlocked_at`. Une clé que
    // le catalogue ne connaît pas mène encore à sa page.
    case 'achievement':
      return row.detail && achievements(row.detail)
        ? { kind: 'achievement', key: row.detail, unlockedAt: row.latest_at }
        : { kind: 'page', href: `/u/${viewer.pseudo}` };
    case 'vignette_gift':
      return row.detail ? { kind: 'collection', vignetteId: row.detail } : null;
    case 'capsule':
      return { kind: 'capsules' };
    case 'trade_offer':
    case 'trade_accepted':
    case 'trade_refused':
    case 'trade_expired':
    case 'trade_voided': {
      const trade = parseTradeDetail(row.detail);
      return trade ? { kind: 'trade', tradeId: trade.tradeId } : null;
    }
  }
}

export function toNotification(
  row: NotificationRowV2,
  viewer: NotificationViewer,
  achievements: AchievementLookup = codeAchievementLookup,
  vignettes: VignetteLookup = noVignette,
  capsules = false,
  likers = false,
): Notification {
  const parts = notificationParts(row, viewer, achievements, vignettes, capsules);
  return {
    key: `${row.group_key}|${row.is_new ? 'new' : 'old'}`,
    kind: row.kind,
    isNew: row.is_new,
    at: row.latest_at,
    parts,
    text: parts.map((p) => p.text).join(''),
    avatar: avatarOf(row, achievements, capsules),
    target: notificationTarget(row, viewer, achievements, likers),
  };
}

/** Ce que lit le lecteur d'écran (D20) : la phrase, « nouveau », et l'heure. */
export function notificationAccessibilityLabel(n: Notification, now: number = Date.now()): string {
  const when = relativeDate(n.at, now);
  return [n.text, n.isNew ? 'nouveau' : null, when || null].filter(Boolean).join(', ');
}

/** Les deux sections de l'écran, sans celle qui serait vide. */
export function notificationSections(items: Notification[]): { title: string; data: Notification[] }[] {
  const fresh = items.filter((n) => n.isNew);
  const earlier = items.filter((n) => !n.isNew);
  return [
    ...(fresh.length > 0 ? [{ title: 'Nouveau', data: fresh }] : []),
    ...(earlier.length > 0 ? [{ title: 'Plus tôt', data: earlier }] : []),
  ];
}

/** La page suivante, ou `null` quand celle-ci était la dernière. */
export function notificationCursor(page: readonly { latest_at: string; group_key: string }[]): NotificationCursor {
  if (page.length < NOTIFICATION_PAGE) return null;
  const last = page[page.length - 1];
  return last ? { before: last.latest_at, beforeKey: last.group_key } : null;
}

/**
 * La date à poser comme lue (D8) : celle de la ligne la plus récente que
 * l'écran montre, la première. Ce qui arrive ensuite reste nouveau.
 */
export function seenUntil(rows: readonly { latest_at: string }[]): string | null {
  return rows[0]?.latest_at ?? null;
}

/** Le texte de la pastille ; `null` quand il n'y a rien de nouveau. */
export function badgeText(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  return count > BADGE_CAP ? `${BADGE_CAP}+` : String(Math.floor(count));
}

/** « Notifications, 2 nouvelles » : la cloche de La table (chantier 43), et l'onglet. */
export function notificationsLabel(count: number): string {
  const n = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  const news = n === 0 ? '' : `, ${COUNT.format(n)} ${n > 1 ? 'nouvelles' : 'nouvelle'}`;
  return `Notifications${news}`;
}

/** Le libellé de l'onglet pour le lecteur d'écran (D20). */
export function notificationsTabLabel(count: number, position: number, total: number): string {
  return `${notificationsLabel(count)}, onglet ${position} sur ${total}`;
}
