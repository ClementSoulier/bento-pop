/**
 * Ce que disent les notifications, et ce qu'elles portent. Chantier 17, §5.1.
 *
 * Le texte nomme l'item, pas l'action : « Interstellar est validé » dit
 * quelque chose, « un de vos items a été modéré » ne dit rien.
 *
 * **Le verdict en titre, le nom dessous** (D24). Mesuré au simulateur le 23
 * septembre 2026 : un titre de notification ne montre qu'une ligne, environ
 * 28 caractères sur un iPhone 17 Pro, et « « Le Voyage de Recette » est… »
 * perdait son verdict. Sur les 146 propositions réelles, 40 % des validations
 * et 79 % des refus l'auraient perdu. Le corps, lui, se lit sur deux lignes.
 */

import type { PushSocialSort } from '@bento-pop/supabase-mobile/types';

/**
 * Ce que retiennent les tickets et le contrôle de santé. `achievement` :
 * chantier 42 ; `collection_series`, l'annonce d'une série : chantier 44 ;
 * `streak_reminder`, le rappel du soir de la série de jours : chantier 59.
 */
export type PushKind =
  | 'item_moderated'
  | 'edition_released'
  | 'social'
  | 'achievement'
  | 'collection_series'
  | 'streak_reminder';
/** Les sortes à un seul canal : les deux du chantier 17, et l'annonce d'une série. */
export type PlainPushKind = Exclude<PushKind, 'social' | 'achievement'>;
export type ModerationStatus = 'validated' | 'merged' | 'rejected';
export type { PushSocialSort };

/**
 * Les canaux Android que l'app crée avant toute demande (lot 2,
 * `apps/mobile/src/lib/push-runtime.ts`). D'après Expo, un canal absent de
 * l'appareil et la notification ne s'affiche pas : ces noms ne bougent pas.
 */
export const PUSH_CHANNEL: Record<PlainPushKind, string> = {
  item_moderated: 'items',
  edition_released: 'editions',
  // Chantier 44 (§6.9) : l'annonce d'une série suit le réglage des nouveautés,
  // celui des éditions, et prend leur canal, qui existe sur toutes les apps.
  collection_series: 'editions',
  // Chantier 59 : l'app crée ce canal quand on accepte le rappel du soir.
  streak_reminder: 'streak',
};

/**
 * Un canal par réglage, chantier 40 (D6) : abonnés et demandes partagent le
 * leur. L'app les crée au lot 3 ; ces noms ne bougent pas non plus.
 */
export const SOCIAL_CHANNEL: Record<PushSocialSort, string> = {
  follow: 'followers',
  follow_request: 'followers',
  like: 'likes',
  comment: 'comments',
  // Chantier 62 : le réglage « Commentaires » vaut pour les réponses.
  comment_reply: 'comments',
  followed_bento: 'following',
  // Chantier 47 (T9) : l'app 2.5 crée ce canal ; avant elle, rien ne part.
  trade_offer: 'trades',
  trade_accepted: 'trades',
  trade_refused: 'trades',
  trade_expired: 'trades',
};

/**
 * Le canal Android des succès, chantier 42 (§7.2) : l'app le crée avec sa
 * mise à jour à distance. La 2.0.0 sans elle ne l'a pas, et Android n'affiche
 * pas le push (D14). Ce nom ne bouge pas.
 */
export const ACHIEVEMENT_CHANNEL = 'achievements';

/** Au-delà, un nom se coupe : le corps n'en montre pas plus sur deux lignes. */
export const PUSH_TITLE_MAX = 60;
/** Une raison de refus s'écrit au back-office, sans limite. */
export const PUSH_REASON_MAX = 200;
/** Le texte d'un commentaire, coupé comme dans Notifs (D20 du 40). */
export const PUSH_COMMENT_MAX = 80;

export type PushText = { title: string; body: string };

/**
 * Espaces resserrés, et coupe sur un mot quand elle ne perd pas trop.
 * Compte en caractères, pas en unités UTF-16 : un emoji ne se coupe pas en
 * deux.
 */
export function shorten(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const chars = Array.from(clean);
  if (chars.length <= max) return clean;
  const cut = chars.slice(0, max - 1).join('');
  const space = cut.lastIndexOf(' ');
  const base = space >= cut.length * 0.6 ? cut.slice(0, space) : cut;
  return `${base.replace(/[\s,;:.!?'-]+$/u, '')}…`;
}

/** « Titre », ou `null` si le titre est vide. Mêmes guillemets que l'app. */
function quoted(title: string | null | undefined): string | null {
  const short = shorten(title ?? '', PUSH_TITLE_MAX);
  return short ? `« ${short} »` : null;
}

/**
 * Un item proposé vient d'être modéré. Pour une fusion, l'auteur voit le
 * titre de l'item conservé : c'est lui qui remplit désormais sa case (D12).
 *
 * `published` : la validation, ou la fusion, vient de publier le bento de
 * l'auteur (chantier 18, D4). Le verdict devient « Bento publié », pour une
 * seule alerte au lieu de deux ; un refus ne publie jamais.
 */
export function itemModeratedText(input: {
  status: ModerationStatus;
  title: string;
  keptTitle?: string | null;
  reason?: string | null;
  published?: boolean;
}): PushText {
  if (input.status === 'rejected') {
    const name = quoted(input.title);
    const reason = shorten(input.reason ?? '', PUSH_REASON_MAX);
    const next = 'Tu peux choisir un autre item pour cette case.';
    let body: string;
    if (name && reason) body = `${name} : ${reason}`;
    else if (name) body = `${name} n'a pas été retenu. ${next}`;
    else body = reason || next;
    return { title: 'Proposition non retenue', body };
  }

  const shown =
    input.status === 'merged' && input.keptTitle?.trim() ? input.keptTitle : input.title;
  const name = quoted(shown);
  if (input.published) {
    return {
      title: 'Bento publié',
      body: name ? `${name} est validé : ton bento est en ligne.` : 'Ton bento est en ligne.',
    };
  }
  return {
    title: 'Proposition validée',
    body: name ? `${name} est au catalogue : ta case est en ligne.` : 'Ta case est en ligne.',
  };
}

/** Une édition vient de sortir. Son titre tient en 30 caractères. */
export function editionReleasedText(title: string): PushText {
  const name = quoted(title);
  const next = 'Compose ton bento de la semaine.';
  return {
    title: 'Nouvelle édition',
    body: name ? `${name} est sortie. ${next}` : next,
  };
}

/**
 * Une série entre dans la collection, annoncée depuis le back-office
 * (chantier 44, §6.9). Une série des capsules le dit.
 */
export function collectionSeriesText(name: string, inCapsules: boolean): PushText {
  const title = quoted(name);
  const next = inCapsules ? 'Ses vignettes sortent des capsules.' : 'Va voir ses vignettes.';
  return {
    title: 'Nouvelle série',
    body: title
      ? `${title} arrive dans ta collection. ${next}`
      : `Une série arrive dans ta collection. ${next}`,
  };
}

/** Les cases de la boîte de la série de jours (chantier 59). */
const STREAK_BOX = 7;

/**
 * Le rappel du soir (chantier 59, §4.3) : la bouchée qui manque à la boîte, jamais
 * ce qu'on perdrait. Boîte finie la veille : une neuve commence.
 */
export function streakReminderText(streak: number): PushText {
  const next = (Math.max(0, Math.trunc(streak)) % STREAK_BOX) + 1;
  return {
    title: next === 1 ? "Une nouvelle boîte t'attend" : `Ta boîte attend sa ${next}e bouchée`,
    body: 'Le quiz du jour prend deux minutes.',
  };
}

// ─── Les push sociaux, chantier 40, §5.1 ─────────────────────────────────

/** Ce qu'il faut d'un push social pour l'écrire : ce que rend la base. */
export type SocialTextInput = {
  kind: PushSocialSort;
  actor_pseudo: string | null;
  edition_title: string | null;
  cases: number | null;
  comment_body: string | null;
  likes: number | null;
  /** Chantier 47 : ce que le destinataire donne, et ce qu'il reçoit. */
  trade_give: string | null;
  trade_get: string | null;
};

const NUMBERS = [
  'zéro',
  'une',
  'deux',
  'trois',
  'quatre',
  'cinq',
  'six',
  'sept',
  'huit',
  'neuf',
  'dix',
  'onze',
  'douze',
];

/** « @lea », ou `null` sans pseudo. */
function handle(pseudo: string | null): string | null {
  const clean = pseudo?.trim();
  return clean ? `@${clean}` : null;
}

/** « bento », ou « bento « Titre » » pour un bento d'édition. */
function bentoName(editionTitle: string | null): string {
  const title = quoted(editionTitle);
  return title ? `bento ${title}` : 'bento';
}

/** « Découvre ses six cases. », en lettres jusqu'à douze. */
function discoverCases(cases: number | null): string {
  if (!cases || cases < 1) return 'Découvre-le.';
  if (cases === 1) return 'Découvre sa case.';
  return `Découvre ses ${NUMBERS[cases] ?? String(cases)} cases.`;
}

/**
 * Les textes du §5.1. Un j'aime ne nomme personne (D2) ; groupés, ils se
 * comptent. Un bento d'édition se nomme par son titre.
 */
export function socialText(input: SocialTextInput): PushText {
  const who = handle(input.actor_pseudo);
  const bento = bentoName(input.edition_title);

  switch (input.kind) {
    case 'follow':
      return { title: 'Nouvel abonné', body: who ? `${who} te suit.` : "Quelqu'un te suit." };
    case 'follow_request':
      return {
        title: "Demande d'abonnement",
        body: who ? `${who} demande à te suivre.` : "Quelqu'un demande à te suivre.",
      };
    case 'like': {
      const n = input.likes ?? 1;
      if (n <= 1) return { title: "Un j'aime", body: `Quelqu'un a aimé ton ${bento}.` };
      return { title: `${n} nouveaux j'aime`, body: `${n} personnes ont aimé ton ${bento}.` };
    }
    case 'comment': {
      const said = shorten(input.comment_body ?? '', PUSH_COMMENT_MAX);
      return {
        title: who ? `${who} a commenté ton ${bento}` : `Nouveau commentaire sur ton ${bento}`,
        body: said ? `« ${said} »` : 'Va voir ce qui a été dit.',
      };
    }
    // Chantier 62 (R2) : le bento n'est pas nommé, il peut être à n'importe qui.
    case 'comment_reply': {
      const said = shorten(input.comment_body ?? '', PUSH_COMMENT_MAX);
      return {
        title: who ? `${who} a répondu à ton commentaire` : 'Une réponse à ton commentaire',
        body: said ? `« ${said} »` : 'Va voir ce qui a été dit.',
      };
    }
    case 'followed_bento':
      return {
        title: who ? `${who} a publié son ${bento}` : `Un compte que tu suis a publié son ${bento}`,
        body: discoverCases(input.cases),
      };
    // Les échanges, chantier 47 (x09) : ce que tu donnes, puis ce que tu reçois.
    case 'trade_offer': {
      const pair = tradePair(input.trade_give, input.trade_get);
      return {
        title: who ? `${who} te propose un échange` : "Un échange t'est proposé",
        body: `${pair ? `${pair}. ` : ''}Tu as 3 jours pour répondre.`,
      };
    }
    case 'trade_accepted': {
      const get = shorten(input.trade_get ?? '', PUSH_TITLE_MAX);
      return {
        title: 'Échange accepté',
        body: `${who ?? "L'autre compte"} a accepté${get ? ` : ${get} est dans ta collection.` : '.'}`,
      };
    }
    case 'trade_refused':
      return {
        title: 'Échange refusé',
        body: `${who ?? "L'autre compte"} a refusé. Ton double est de nouveau libre.`,
      };
    case 'trade_expired': {
      const give = shorten(input.trade_give ?? '', PUSH_TITLE_MAX);
      return {
        title: 'Proposition expirée',
        body: `${who ?? "L'autre compte"} n'a pas répondu. ${give || 'Ton double'} est de nouveau libre.`,
      };
    }
  }
}

/** « La nuit des nanars contre Yanis Okafor », ou rien s'il manque un nom. */
function tradePair(give: string | null, get: string | null): string {
  const [a, b] = [shorten(give ?? '', PUSH_TITLE_MAX), shorten(get ?? '', PUSH_TITLE_MAX)];
  return a && b ? `${a} contre ${b}` : '';
}

/**
 * Ce que porte un push social pour son tap (D15), des identifiants
 * seulement : l'app ouvre ses abonnés, la page d'un bento, ses commentaires
 * ou un échange.
 */
export function socialData(input: {
  kind: PushSocialSort;
  recipient_id: string;
  bento_id: string | null;
  bento_slug: string | null;
  bento_owner_pseudo: string | null;
  comment_id: string | null;
  trade_id: string | null;
}): Record<string, string> {
  const pick = (entries: [string, string | null][]) =>
    Object.fromEntries(
      entries.filter((e): e is [string, string] => typeof e[1] === 'string' && e[1] !== ''),
    );

  switch (input.kind) {
    case 'follow':
    case 'follow_request':
      return pick([['userId', input.recipient_id]]);
    case 'comment':
    case 'comment_reply':
      return pick([
        ['bentoId', input.bento_id],
        ['commentId', input.comment_id],
      ]);
    case 'like':
    case 'followed_bento':
      return pick([
        ['bentoId', input.bento_id],
        ['pseudo', input.bento_owner_pseudo],
        ['slug', input.bento_slug],
      ]);
    case 'trade_offer':
    case 'trade_accepted':
    case 'trade_refused':
    case 'trade_expired':
      return pick([['tradeId', input.trade_id]]);
  }
}

/**
 * Le message Expo d'un appareil. `data` ne porte que le type et des
 * identifiants, jamais d'adresse : l'app du lot 4 ouvre un écran qu'elle
 * connaît, rien d'autre (§6.5).
 */
export type PushMessage = {
  to: string;
  title: string;
  body: string;
  data: Record<string, string | number>;
  channelId: string;
  sound: 'default';
  priority: 'default';
  /** En secondes. Absent, chaque service applique sa durée par défaut. */
  ttl?: number;
};

export function buildMessage(
  token: string,
  kind: PlainPushKind,
  text: PushText,
  data: Record<string, string | number>,
  ttl?: number,
): PushMessage {
  return {
    to: token,
    title: text.title,
    body: text.body,
    data: { type: kind, ...data },
    channelId: PUSH_CHANNEL[kind],
    sound: 'default',
    priority: 'default',
    ...(ttl === undefined ? {} : { ttl }),
  };
}

/** Chantier 44 (§6.9, D14) : le texte d'un succès qui a donné une capsule, pour une app 2.5. */
export const ACHIEVEMENT_CAPSULE_BODY = 'Une capsule t’attend dans ta collection.';

/**
 * Un succès vient d'être débloqué : ses textes du back-office, déjà bornés
 * par la base (60 et 140 caractères), resserrés par sécurité.
 *
 * Chantier 44 (§6.9, D14) : quand il a donné une capsule et que l'app du
 * compte la montre, le texte dit « Une capsule t’attend dans ta
 * collection. », sauf s'il parle déjà d'une capsule (Collectionneur). Le
 * titre nomme toujours le succès.
 */
export function achievementText(
  input: { pushTitle: string; pushBody: string },
  options: { capsule?: boolean } = {},
): PushText {
  const body = shorten(input.pushBody, 140);
  return {
    title: shorten(input.pushTitle, PUSH_TITLE_MAX) || 'Succès débloqué',
    body:
      options.capsule && !/capsule/i.test(body)
        ? ACHIEVEMENT_CAPSULE_BODY
        : body || 'Ta médaille est sur ton profil.',
  };
}

/** Le message d'un succès : sa clé seule, l'app ouvre son profil et la feuille (§8.1). */
export function buildAchievementMessage(token: string, text: PushText, key: string): PushMessage {
  return {
    to: token,
    title: text.title,
    body: text.body,
    data: { type: 'achievement', key },
    channelId: ACHIEVEMENT_CHANNEL,
    sound: 'default',
    priority: 'default',
  };
}

/**
 * Le message d'un push social : sa sorte en `type`, son canal (D6). Une réponse
 * (chantier 62) part sous le type d'un commentaire : les apps d'avant la 2.5
 * l'ouvrent alors au bon endroit, elles ne connaissent pas l'autre.
 */
export function buildSocialMessage(
  token: string,
  sort: PushSocialSort,
  text: PushText,
  data: Record<string, string | number>,
): PushMessage {
  return {
    to: token,
    title: text.title,
    body: text.body,
    data: { type: sort === 'comment_reply' ? 'comment' : sort, ...data },
    channelId: SOCIAL_CHANNEL[sort],
    sound: 'default',
    priority: 'default',
  };
}
