import { tradeTokenFromLink, type CatalogueVignette } from '@bento-pop/supabase-mobile/bento';
import type {
  TradeError,
  TradeMode,
  TradePartnerRow,
  TradeStatus,
  VignetteHistoryRow,
} from '@/supabase/types';
import type { IconName } from '@/design/icons';
import { episodeInSentence } from './codes';
import { COPY_SOURCE_LABELS, parseAppCatalogue, type Album } from './collection';
import {
  parisDayMonth,
  parisDayNumber,
  parisDayShortMonth,
  parisOffsetMs,
  parisTimeLabel,
} from './paris-time';

/**
 * L'échange de vignettes dans l'app, chantier 47 (§4 de
 * `docs/UX-47-ECHANGE.md`), sans React ni réseau : relire ce que rend la
 * base, ranger « Mes échanges », dire un refus, un délai, une histoire.
 *
 * Un échange se fait toujours un contre un, entre doubles. Partout, ce que je
 * donne vient avant ce que je reçois : « Popy diable contre Popy intello ».
 */

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';
const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;
const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
const isInstant = (value: unknown): value is string =>
  isText(value) && !Number.isNaN(Date.parse(value));

// ─── Relire ce que rend la base ─────────────────────────────────────────

/** Une vignette d'un échange, et de sa série ce que la vignette imprime. */
export type TradeVignette = {
  vignette: CatalogueVignette;
  series: { id: string; name: string; size: number };
};

/**
 * Une vignette seule, avec les colonnes de `collection_catalogue` : les mêmes
 * contrôles que l'album, sur une série d'une case, puis sa vraie place.
 */
export function parseTradeVignette(data: unknown): TradeVignette | null {
  const r = record(data);
  if (!r || !isCount(r.number) || !isCount(r.series_size) || r.number < 1) return null;
  if (r.number > r.series_size) return null;
  const [series] = parseAppCatalogue([{ ...r, number: 1, series_size: 1 }]);
  const vignette = series?.vignettes[0];
  return series && vignette
    ? {
        vignette: { ...vignette, number: r.number },
        series: { id: series.id, name: series.name, size: r.series_size },
      }
    : null;
}

export type TradeAccount = {
  id: string;
  pseudo: string;
  displayName: string | null;
  avatar: string | null;
};

/** Un échange, vu de mon côté. */
export type Trade = {
  id: string;
  mode: TradeMode;
  status: TradeStatus;
  mine: boolean;
  other: TradeAccount | null;
  /** En vrai, la seconde vignette arrive avec le choix de l'autre. */
  give: TradeVignette | null;
  get: TradeVignette | null;
  giveCopies: number;
  getCopies: number;
  otherHas: boolean;
  meOk: boolean;
  otherOk: boolean;
  createdAt: string;
  expiresAt: string;
  closedAt: string | null;
};

const MODES: readonly TradeMode[] = ['remote', 'live'];
const STATUSES: readonly TradeStatus[] = [
  'open',
  'done',
  'refused',
  'cancelled',
  'expired',
  'voided',
];

function parseAccount(data: unknown): TradeAccount | null {
  const r = record(data);
  if (!r || !isText(r.id) || !isText(r.pseudo)) return null;
  return {
    id: r.id,
    pseudo: r.pseudo,
    displayName: isText(r.display_name) ? r.display_name : null,
    avatar: isText(r.avatar) ? r.avatar : null,
  };
}

/**
 * Un échange tel que `trade_row` le rend ; `null` s'il est illisible.
 *
 * En vrai, la fin se compte en secondes : elle passe à l'heure du téléphone,
 * par celle de la base à la lecture (`received`). Un téléphone en avance de
 * trois minutes disait un code fini avant de l'avoir montré.
 */
export function parseTrade(data: unknown, received: number = Date.now()): Trade | null {
  const r = record(data);
  if (!r || !isText(r.id) || !isInstant(r.created_at) || !isInstant(r.expires_at)) return null;
  const mode = MODES.find((m) => m === r.mode);
  const status = STATUSES.find((s) => s === r.status);
  if (!mode || !status) return null;
  const give = parseTradeVignette(r.give);
  const get = parseTradeVignette(r.get);
  // Une vignette que cette version ne sait pas dessiner : l'échange ne se montre pas.
  if ((r.give && !give) || (r.get && !get) || (!give && !get)) return null;
  return {
    id: r.id,
    mode,
    status,
    mine: r.mine === true,
    other: parseAccount(r.other),
    give,
    get,
    giveCopies: isCount(r.give_copies) ? r.give_copies : 0,
    getCopies: isCount(r.get_copies) ? r.get_copies : 0,
    otherHas: r.other_has === true,
    meOk: r.me_ok === true,
    otherOk: r.other_ok === true,
    createdAt: r.created_at,
    expiresAt:
      mode === 'live' && isInstant(r.now)
        ? new Date(Date.parse(r.expires_at) - Date.parse(r.now) + received).toISOString()
        : r.expires_at,
    closedAt: isInstant(r.closed_at) ? r.closed_at : null,
  };
}

export function parseTrades(data: unknown): Trade[] {
  return Array.isArray(data)
    ? data.map((row) => parseTrade(row)).filter((t): t is Trade => t !== null)
    : [];
}

/** Un double libre de l'autre (x02-3), ou le mien à donner en vrai (x05-2). */
export type TradeSpare = TradeVignette & { copies: number; otherHas: boolean };

export function parseSpares(data: unknown): TradeSpare[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const r = record(row);
    const art = parseTradeVignette(r?.vignette);
    return r && art
      ? [{ ...art, copies: isCount(r.copies) ? r.copies : 1, otherHas: r.other_has === true }]
      : [];
  });
}

export type TradePartner = TradeAccount & {
  vignettes: number;
  offers: number;
  /** Il a déjà la vignette que je propose. */
  hasGive: boolean;
};

export function parsePartners(data: unknown): TradePartner[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const r = record(row) as Partial<TradePartnerRow> | null;
    const account = parseAccount(r ? { ...r, id: r.user_id } : null);
    return r && account
      ? [
          {
            ...account,
            vignettes: isCount(r.vignettes) ? r.vignettes : 0,
            offers: isCount(r.offers) ? r.offers : 0,
            hasGive: r.has_give === true,
          },
        ]
      : [];
  });
}

// ─── Mes doubles (x01) ──────────────────────────────────────────────────

/** Un de mes doubles, et combien d'exemplaires en sont encore libres. */
export type MyDouble = TradeVignette & {
  copies: number;
  /** Ses doubles moins ceux déjà en jeu ; zéro, il ne se propose plus. */
  free: number;
  /** L'échange qui en tient un, pour « Voir la proposition » (x08-3). */
  heldBy: Trade | null;
};

/** Mes doubles, dans l'ordre de l'album, ceux déjà proposés compris. */
export function myDoubles(album: Pick<Album, 'boxes'>, trades: readonly Trade[]): MyDouble[] {
  return album.boxes.flatMap((box) =>
    box.cases
      .filter((c) => c.copies > 1)
      .map((c) => {
        const held = trades.filter((t) => t.status === 'open' && givesNow(t, c.vignette.id));
        return {
          vignette: c.vignette,
          series: { id: box.series.id, name: box.series.name, size: box.series.size },
          copies: c.copies,
          free: Math.max(0, c.copies - 1 - held.length),
          heldBy: held[0] ?? null,
        };
      }),
  );
}

/** J'ai ce double en jeu : je l'ai proposé, ou je viens de le choisir en vrai. */
const givesNow = (t: Trade, vignetteId: string): boolean =>
  (t.mine || t.mode === 'live') && t.give?.vignette.id === vignetteId;

/**
 * La carte « Échanger tes doubles » de l'onglet Collection : des doubles, ou
 * des échanges à relire ; rien sinon. Une proposition qui attend passe devant.
 */
export function tradesEntry(
  album: Pick<Album, 'boxes'> | null,
  trades: readonly Trade[],
): { title: string; detail: string; waiting: boolean } | null {
  const doubles = album ? myDoubles(album, trades).reduce((n, d) => n + d.copies - 1, 0) : 0;
  if (doubles === 0 && trades.length === 0) return null;
  const toAnswer = trades.filter(isToAnswer);
  const [first] = toAnswer;
  const title = doubles > 0 ? 'Échanger tes doubles' : 'Tes échanges';
  if (first) {
    return {
      title,
      detail:
        toAnswer.length === 1
          ? `${otherHandle(first)} te propose un échange`
          : `${toAnswer.length} propositions t’attendent`,
      waiting: true,
    };
  }
  return {
    title,
    detail:
      doubles === 0
        ? 'Ceux qui attendent et ceux qui sont faits'
        : `${doubles} double${doubles > 1 ? 's' : ''} à échanger`,
    waiting: false,
  };
}

// ─── Mes échanges (x04) ─────────────────────────────────────────────────

export const isToAnswer = (t: Trade): boolean =>
  t.status === 'open' && t.mode === 'remote' && !t.mine;

/** La pastille d'une ligne, son ton, et ce que le lecteur d'écran en dit. */
export type TradeState = { label: string; tone: 'pending' | 'live' | 'muted'; spoken: string };

export function tradeState(t: Pick<Trade, 'status' | 'mine' | 'mode'>): TradeState {
  switch (t.status) {
    case 'open':
      return t.mine || t.mode === 'live'
        ? { label: 'En attente', tone: 'pending', spoken: 'en attente de réponse' }
        : { label: 'À toi', tone: 'pending', spoken: 'à toi de répondre' };
    case 'done':
      return { label: 'Échangé', tone: 'live', spoken: 'échangé' };
    case 'refused':
      return { label: 'Refusé', tone: 'muted', spoken: 'refusé' };
    case 'expired':
      return { label: 'Expiré', tone: 'muted', spoken: 'expiré' };
    case 'cancelled':
    case 'voided':
      return { label: 'Annulé', tone: 'muted', spoken: 'annulé' };
  }
}

/** Le pseudo de l'autre ; un compte supprimé ne se nomme plus. */
export const otherHandle = (t: Pick<Trade, 'other'>): string =>
  t.other ? `@${t.other.pseudo}` : 'Compte supprimé';

/** « La nuit des nanars contre Yanis Okafor » : ce que je donne, ce que je reçois. */
export function tradePair(t: Pick<Trade, 'give' | 'get'>): string {
  return [t.give, t.get]
    .filter((v): v is TradeVignette => v !== null)
    .map((v) => v.vignette.name)
    .join(' contre ');
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** « dans 2 jours », « dans 5 h », « dans 12 min » : ce qui reste pour répondre. */
export function remainingLabel(at: string, now: number): string {
  const left = Date.parse(at) - now;
  if (left < HOUR) return `dans ${Math.max(1, Math.ceil(left / MINUTE))} min`;
  if (left < DAY) return `dans ${Math.round(left / HOUR)} h`;
  const days = Math.round(left / DAY);
  return `dans ${days} jour${days > 1 ? 's' : ''}`;
}

const firstOfMonth = (day: string) => day.replace(/^1(?=\s)/u, '1er');

/** « Il expire dans 2 jours, le 16 mars à 18 h 40. » (x03), à l'heure de Paris. */
export function deadlineLine(t: Pick<Trade, 'expiresAt'>, now: number): string {
  const at = Date.parse(t.expiresAt);
  return `Il expire ${remainingLabel(t.expiresAt, now)}, le ${firstOfMonth(parisDayMonth(at))} à ${parisTimeLabel(at)}.`;
}

/** « envoyée aujourd’hui », « envoyée hier », « envoyée il y a 2 jours ». */
function sentLabel(at: string, now: number): string {
  const days = parisDayNumber(now) - parisDayNumber(Date.parse(at));
  if (days <= 0) return 'envoyée aujourd’hui';
  return days === 1 ? 'envoyée hier' : `envoyée il y a ${days} jours`;
}

/** Sous le pseudo : les deux vignettes, puis le délai, l'envoi ou la date de fin. */
export function tradeDetail(t: Trade, now: number): string {
  const when =
    t.status !== 'open'
      ? t.closedAt
        ? firstOfMonth(parisDayShortMonth(Date.parse(t.closedAt)))
        : null
      : t.mine
        ? sentLabel(t.createdAt, now)
        : `expire ${remainingLabel(t.expiresAt, now)}`;
  // Le point reste au bout de sa ligne, jamais en tête de la suivante.
  return [tradePair(t), when].filter(Boolean).join('\u00a0· ');
}

/** Ce que lit le lecteur d'écran d'une ligne, d'un trait (TradeRow). */
export function tradeRowLabel(t: Trade, now: number): string {
  return [otherHandle(t), tradeDetail(t, now).replace('\u00a0· ', ', '), tradeState(t).spoken].join(
    ', ',
  );
}

/** « Échange avec @lea.cine : tu donnes Popy diable, tu reçois Popy intello » (TradeSummary). */
export function tradeSummaryLabel(t: Pick<Trade, 'give' | 'get' | 'other'>, done = false): string {
  const who = t.other ? ` avec @${t.other.pseudo}` : '';
  const parts = [
    t.give ? `${done ? 'tu as donné' : 'tu donnes'} ${t.give.vignette.name}` : null,
    t.get ? `${done ? 'tu as reçu' : 'tu reçois'} ${t.get.vignette.name}` : null,
  ].filter(Boolean);
  return `Échange${who} : ${parts.join(', ')}`;
}

/** Les trois sections de x04, sans celle qui serait vide. */
export function tradeSections(trades: readonly Trade[]): { title: string; data: Trade[] }[] {
  return [
    { title: 'À toi de répondre', data: trades.filter(isToAnswer) },
    {
      title: 'En attente de réponse',
      data: trades.filter((t) => t.status === 'open' && !isToAnswer(t)),
    },
    { title: 'Terminés', data: trades.filter((t) => t.status !== 'open') },
  ].filter((s) => s.data.length > 0);
}

/** Ce que dit un échange fini, à la place de ses boutons. */
export function tradeEndLine(t: Trade): string {
  const who = t.other ? `@${t.other.pseudo}` : 'L’autre compte';
  switch (t.status) {
    case 'done':
      return 'C’est fait : les deux vignettes ont changé de mains.';
    case 'refused':
      return t.mine
        ? `${who} a refusé. Ton double est de nouveau libre.`
        : 'Tu as refusé. Ton double reste à toi.';
    case 'expired':
      return t.mine
        ? `${who} n’a pas répondu à temps. Ton double est de nouveau libre.`
        : 'Les 3 jours sont passés sans réponse. Ton double reste à toi.';
    case 'cancelled':
      return t.mine ? 'Tu as annulé cette proposition.' : `${who} a annulé cette proposition.`;
    case 'voided':
      return 'L’équipe a annulé cet échange : chacun a retrouvé sa vignette.';
    case 'open':
      return '';
  }
}

// ─── Proposer (x02) ─────────────────────────────────────────────────────

/** « 31 vignettes · 4 doubles que tu n’as pas », « 9 vignettes · aucun double pour toi ». */
export function partnerLine(p: Pick<TradePartner, 'vignettes' | 'offers'>): string {
  const owned = `${p.vignettes}\u00a0vignette${p.vignettes > 1 ? 's' : ''}`;
  const offers =
    p.offers === 0
      ? 'aucun double pour toi'
      : `${p.offers} double${p.offers > 1 ? 's' : ''} que tu n’as pas`;
  return `${owned} · ${offers}`;
}

/** Les abonnés dont le pseudo ou le nom contient la recherche, accents à part. */
export function filterPartners(partners: readonly TradePartner[], query: string): TradePartner[] {
  const wanted = plain(query);
  if (!wanted) return [...partners];
  return partners.filter((p) => plain(`${p.pseudo} ${p.displayName ?? ''}`).includes(wanted));
}

const plain = (text: string) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^@/, '').trim().toLowerCase();

// ─── Les refus (x08) ────────────────────────────────────────────────────

export type TradeRefusalView = {
  icon: IconName;
  title: string;
  message: string;
  primary: string;
  secondary?: string;
  /**
   * Ce que fait le bouton : fermer, ouvrir la proposition qui tient ce
   * double, garder son compte, composer d'abord, mettre l'app à jour, ou
   * relire ce qui a changé.
   */
  next: 'close' | 'see' | 'keep' | 'compose' | 'update' | 'reload';
  /** `see` : la proposition. */
  tradeId?: string;
};

/** Un refus de la base : sa raison, et ce qui va avec. */
export type TradeRefusalInfo = {
  error: TradeError;
  tradeId: string | null;
  pseudo: string | null;
  trade: Trade | null;
};

const ERRORS: readonly TradeError[] = [
  'disabled',
  'needs_account',
  'suspended',
  'impossible',
  'not_mutual',
  'daily_limit',
  'other_limit',
  'proposal_limit',
  'not_double',
  'in_play',
  'gone',
  'closed',
  'unknown',
  'own',
  'taken',
  'stale',
  'changed',
];

/** Le refus d'une réponse de la base ; `null` si ce n'en est pas un. Une raison neuve se lit « impossible ». */
export function parseTradeRefusal(data: unknown): TradeRefusalInfo | null {
  const r = record(data);
  if (!r || !isText(r.error)) return null;
  return {
    error: ERRORS.find((e) => e === r.error) ?? 'impossible',
    tradeId: isText(r.trade_id) ? r.trade_id : null,
    pseudo: isText(r.pseudo) ? r.pseudo : null,
    trade: parseTrade(r.trade),
  };
}

/**
 * La feuille d'un refus (x08) ; ceux que le design ne dessine pas suivent sa
 * forme. Sans bento, il n'y a pas encore de compte à garder.
 */
export function tradeRefusalView(
  refusal: TradeRefusalInfo,
  mode: TradeMode,
  hasProfile = true,
): TradeRefusalView {
  const ok = { primary: 'Compris', next: 'close' } as const;
  switch (refusal.error) {
    case 'not_mutual':
      return {
        ...ok,
        icon: 'users-three',
        title: 'Vous ne vous suivez pas tous les deux',
        message:
          'À distance, l’échange se fait entre abonnés mutuels. Abonnez-vous l’un à l’autre, ou échangez en vrai.',
      };
    case 'daily_limit':
      return {
        ...ok,
        icon: 'calendar-blank',
        title: 'Assez d’échanges pour aujourd’hui',
        message: 'Tu as fait 5 échanges aujourd’hui. Les suivants reprennent à minuit.',
      };
    case 'other_limit':
      return {
        ...ok,
        icon: 'calendar-blank',
        title: 'Pas aujourd’hui',
        message: 'L’autre compte a déjà fait 5 échanges aujourd’hui. Réessaie après minuit.',
      };
    case 'proposal_limit':
      return {
        ...ok,
        icon: 'calendar-blank',
        title: 'Assez de propositions pour aujourd’hui',
        message: 'Tu en as envoyé 20 aujourd’hui. Les suivantes reprennent à minuit.',
      };
    case 'in_play':
      return refusal.tradeId
        ? {
            icon: 'hourglass-medium',
            title: 'Ce double est déjà en jeu',
            message: `Tu l’as proposé à ${refusal.pseudo ? `@${refusal.pseudo}` : 'quelqu’un d’autre'}. Attends sa réponse, ou annule cette proposition.`,
            primary: 'Voir la proposition',
            secondary: 'Fermer',
            next: 'see',
            tradeId: refusal.tradeId,
          }
        : {
            ...ok,
            icon: 'hourglass-medium',
            title: 'Ce double est déjà en jeu',
            message: 'Un échange en vrai le tient encore. Réessaie dans deux minutes.',
          };
    case 'needs_account':
      if (!hasProfile) {
        return {
          icon: 'squares-four',
          title: 'Compose ton bento d’abord',
          message:
            'Un échange, c’est un double contre un double. Compose ton bento, garde ton compte, et tes vignettes arrivent.',
          primary: 'Composer mon bento',
          secondary: 'Plus tard',
          next: 'compose',
        };
      }
      return {
        icon: 'shield-check',
        title: 'Garde ton compte pour échanger',
        message:
          'Les échanges sont réservés aux comptes gardés : tes vignettes restent à toi, même sur un autre téléphone.',
        primary: 'Garder mon compte',
        secondary: 'Plus tard',
        next: 'keep',
      };
    case 'impossible':
      return {
        ...ok,
        icon: 'x-circle',
        title: 'Cet échange n’est pas possible',
        message: 'Tes doubles restent à toi. Tu peux les proposer à quelqu’un d’autre.',
      };
    case 'suspended':
      return {
        ...ok,
        icon: 'prohibit',
        title: 'Tes échanges sont suspendus',
        message:
          'L’équipe a coupé les échanges de ton compte. Une erreur ? Écris à contact@bento-pop.com.',
      };
    case 'disabled':
      return {
        ...ok,
        icon: 'pause',
        title: 'Les échanges font une pause',
        message: 'Tes doubles restent à toi. Reviens un peu plus tard.',
      };
    case 'not_double':
      return {
        ...ok,
        icon: 'sticker',
        title: 'Ce n’est plus un double',
        message: 'Il te reste un seul exemplaire de cette vignette : il reste dans ta collection.',
        next: 'reload',
      };
    case 'gone':
      return {
        ...ok,
        icon: 'sticker',
        title: 'Cette vignette n’est plus à échanger',
        message:
          'Son double est parti ailleurs, tu l’as déjà demandée, ou elle est dans ta collection.',
        next: 'reload',
      };
    case 'closed':
      return {
        ...ok,
        icon: 'check-circle',
        title: 'Cet échange est terminé',
        message: 'Il a été accepté, refusé ou annulé entre-temps.',
        next: 'reload',
      };
    case 'changed':
      return {
        ...ok,
        icon: 'arrows-left-right',
        title: 'L’échange a changé',
        message: 'L’autre compte a choisi une autre vignette. Regarde avant de confirmer.',
        next: 'reload',
      };
    case 'own':
      return {
        ...ok,
        icon: 'info',
        title: 'C’est ton propre code',
        message: 'C’est à l’autre personne de le lire, avec l’appareil photo de son téléphone.',
      };
    case 'taken':
      return {
        ...ok,
        icon: 'x-circle',
        title: 'Quelqu’un l’a déjà lu',
        message: 'Ce code sert à un seul échange. Demande à en voir un nouveau.',
      };
    case 'stale':
      return {
        ...ok,
        icon: 'hourglass-medium',
        title: 'Ce code ne marche plus',
        message: 'Il marche 2 minutes. Demande à en voir un nouveau.',
      };
    case 'unknown':
      return mode === 'live'
        ? {
            ...ok,
            icon: 'x-circle',
            title: 'Ce code ne correspond à rien',
            message: 'Demande à en voir un nouveau, et lis-le encore une fois.',
          }
        : {
            ...ok,
            icon: 'x-circle',
            title: 'Cet échange n’existe plus',
            message: 'Tes doubles restent à toi.',
            next: 'reload',
          };
  }
}

/** Le lien d'un échange dans une app d'avant la 2.5 (chantier 49, D3). */
export const TRADE_TOO_OLD_VIEW: TradeRefusalView = {
  icon: 'arrows-clockwise',
  title: 'Mets l’app à jour pour échanger',
  message: 'Les échanges arrivent avec la nouvelle version. Après, demande à voir un nouveau code.',
  primary: 'Mettre à jour',
  secondary: 'Plus tard',
  next: 'update',
};

/** Le message d'une panne de réseau, en toast : rien n'a changé. */
export const TRADE_NETWORK_ERROR = 'Pas de réponse. Vérifie ta connexion et réessaie.';

// ─── En vrai (x05) ──────────────────────────────────────────────────────

/** Ce que porte le QR de x05-1 : la page du site, qui ouvre l'app. */
export const liveUrl = (token: string): string => `https://bento-pop.com/echange/${token}`;

/** Le jeton du lien lu : la règle du paquet partagé, que la page du site lit aussi. */
export const liveToken = tradeTokenFromLink;

/** Les secondes qui restent, jamais sous zéro. */
export const secondsLeft = (expiresAt: string, now: number): number =>
  Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000));

/** « Ce code marche encore 1 min 34 » (x05-1). */
export function liveCaption(seconds: number): string {
  if (seconds <= 0) return 'Ce code ne marche plus';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const parts = [
    minutes > 0 ? `${minutes} min` : null,
    rest > 0 ? `${rest}${minutes > 0 ? '' : ' s'}` : null,
  ];
  return `Ce code marche encore ${parts.filter(Boolean).join(' ')}`;
}

/** À la fin de la confirmation, ce qui reste se dit aussi. */
const HURRY_FROM = 30;

export const confirmCaption = (seconds: number): string | null =>
  seconds > 0 && seconds <= HURRY_FROM ? `Encore ${seconds}\u00a0s pour confirmer` : null;

/** Un échange en vrai qui s'arrête avant d'être fait : l'autre l'a annulé, ou le temps a passé. */
export function liveEndView(t: Pick<Trade, 'status' | 'other'>): TradeRefusalView | null {
  const who = t.other ? `@${t.other.pseudo}` : 'L’autre personne';
  switch (t.status) {
    case 'cancelled':
    case 'refused':
    case 'voided':
      return {
        icon: 'x-circle',
        title: 'Échange annulé',
        message: `${who} a arrêté l’échange. Ton double reste à toi.`,
        primary: 'Compris',
        next: 'close',
      };
    case 'expired':
      return {
        icon: 'hourglass-medium',
        title: 'Le temps est passé',
        message: 'Vous aviez 2 minutes pour confirmer. Vos doubles restent à vous : recommencez.',
        primary: 'Compris',
        next: 'close',
      };
    case 'open':
    case 'done':
      return null;
  }
}

// ─── L'échange fait (x06) ───────────────────────────────────────────────

/** « Popy intello rejoint ta collection. Popy diable part chez @lea.cine, avec son histoire. » */
export function doneLine(t: Pick<Trade, 'give' | 'get' | 'other'>): string {
  const to = t.other ? `chez @${t.other.pseudo}` : 'chez son nouveau compte';
  return `${t.get?.vignette.name ?? 'Ta vignette'} rejoint ta collection. ${t.give?.vignette.name ?? 'Ton double'} part ${to}, avec son histoire.`;
}

// ─── L'histoire d'un exemplaire (x07) ───────────────────────────────────

export type HistoryStep = { icon: IconName; title: string; body: string };

const fullDay = (at: string): string => {
  const ms = Date.parse(at);
  // L'année à l'heure de Paris : le 31 décembre à 23 h 30 UTC est déjà l'an neuf.
  const year = new Date(ms + parisOffsetMs(ms)).getUTCFullYear();
  return `le ${firstOfMonth(parisDayMonth(ms))} ${year}`;
};

const MODE_WORDS: Readonly<Record<TradeMode, string>> = {
  remote: 'à distance',
  live: 'en vrai',
};

/** Comment il est arrivé la première fois : le titre, puis la fin de la phrase. */
function originWords(
  origin: VignetteHistoryRow['origin'],
  numbered: boolean,
): [string, string | null] {
  if (numbered) {
    return [
      origin.event_name ? `Obtenue à ${origin.event_name}` : 'Obtenue sur un salon',
      origin.source === 'event' ? 'avec le QR du stand' : 'avec une carte du stand',
    ];
  }
  switch (origin.source) {
    case 'capsule':
      return ['Sortie d’une capsule', null];
    case 'code':
      return [
        origin.episode_number
          ? `Obtenue avec le code de l’épisode ${episodeInSentence(origin.episode_season, origin.episode_number)}`
          : 'Obtenue avec un code',
        null,
      ];
    case 'gift':
      return [COPY_SOURCE_LABELS.gift, null];
    case 'event':
      return ['Obtenue au stand', null];
    case 'trade':
      return ['Arrivée par un échange', null];
  }
}

/** Les étapes de x07 : d'où il vient, chaque échange, jusqu'à toi. */
export function historySteps(history: VignetteHistoryRow): HistoryStep[] {
  const { origin, moves } = history;
  const [title, how] = originWords(origin, history.serial !== null);
  // Offerte : le compte l'a reçue, il ne l'a pas donnée.
  const to = origin.source === 'gift' ? 'À' : 'Par';
  const by = origin.me
    ? `${to} toi`
    : `${to} ${origin.pseudo ? `@${origin.pseudo}` : 'un autre compte'}`;
  const who = (name: string | null) => (name ? `@${name}` : 'un autre compte');
  return [
    { icon: 'star', title, body: `${[by, fullDay(origin.at), how].filter(Boolean).join(', ')}.` },
    ...moves.map((m): HistoryStep => {
      const when = fullDay(m.at);
      if (m.to_me) {
        const face = m.mode === 'live' ? 'en vrai, face à face' : 'à distance';
        return {
          icon: 'arrows-clockwise',
          title: 'Arrivée chez toi',
          body: `Échangée avec ${who(m.from)}, ${when}, ${face}.`,
        };
      }
      const from = m.from_me ? 'De toi' : m.from ? `De @${m.from}` : 'D’un autre compte';
      return {
        icon: 'arrows-clockwise',
        title: 'Échangée',
        body: `${from} à ${who(m.to)}, ${when}, ${MODE_WORDS[m.mode]}.`,
      };
    }),
  ];
}

const SOURCES = Object.keys(COPY_SOURCE_LABELS);

/** L'histoire telle que `my_vignette_history` la rend ; `null` illisible, ou sans exemplaire. */
export function parseHistory(data: unknown): VignetteHistoryRow | null {
  const r = record(data);
  const o = record(r?.origin);
  if (!r || !o || !isText(r.copy_id) || !isInstant(o.at)) return null;
  if (typeof o.source !== 'string' || !SOURCES.includes(o.source)) return null;
  const moves = Array.isArray(r.moves) ? r.moves : [];
  return {
    copy_id: r.copy_id,
    serial: isCount(r.serial) && r.serial > 0 ? r.serial : null,
    origin: {
      source: o.source as VignetteHistoryRow['origin']['source'],
      at: o.at,
      me: o.me === true,
      pseudo: isText(o.pseudo) ? o.pseudo : null,
      event_name: isText(o.event_name) ? o.event_name : null,
      episode_season: isCount(o.episode_season) ? o.episode_season : null,
      episode_number: isCount(o.episode_number) ? o.episode_number : null,
    },
    moves: moves.flatMap((row) => {
      const m = record(row);
      const mode = MODES.find((x) => x === m?.mode);
      return m && mode && isInstant(m.at)
        ? [
            {
              at: m.at,
              mode,
              from_me: m.from_me === true,
              from: isText(m.from) ? m.from : null,
              to_me: m.to_me === true,
              to: isText(m.to) ? m.to : null,
            },
          ]
        : [];
    }),
  };
}

// ─── Notifs (x09) ───────────────────────────────────────────────────────

/** Le détail d'une ligne d'échange : l'échange, ce que je donne, ce que je reçois. */
export function parseTradeDetail(
  detail: string | null,
): { tradeId: string; give: string; get: string } | null {
  if (!detail) return null;
  try {
    const row: unknown = JSON.parse(detail);
    if (!Array.isArray(row)) return null;
    const [tradeId, give, get] = row as unknown[];
    return isText(tradeId) && isText(give) && isText(get) ? { tradeId, give, get } : null;
  } catch {
    return null;
  }
}
