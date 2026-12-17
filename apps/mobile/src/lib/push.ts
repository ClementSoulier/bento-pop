import { bentoRoute } from './bento-address';
import { PSEUDO_REGEX } from './pseudo-match';
import { SLUG_REGEX } from './public-bento';

/**
 * Notifications push, la logique sans module natif. Chantier 17, lot 2.
 *
 * Tout ce qui décide vit ici et se teste en Node : faut-il proposer la
 * demande d'autorisation, faut-il réenregistrer l'appareil, que dire. Le
 * branchement sur `expo-notifications` et Supabase est dans
 * `push-runtime.ts`. Cf. `docs/UX-17-NOTIFICATIONS-PUSH.md`, §5.3.
 */

export type PushPlatform = 'ios' | 'android';

/** L'état de l'autorisation système, tel qu'`expo-notifications` le rend. */
export type PushPermission = {
  granted: boolean;
  /** Faux quand le système ne montrera plus jamais sa boîte. */
  canAskAgain: boolean;
};

/**
 * Proposer la phrase qui précède la boîte du système (D14) ?
 *
 * Seulement si l'autorisation manque et que le système peut encore la
 * demander. Après un refus, iOS ne montre plus jamais sa boîte : une phrase
 * dont le « Oui » n'ouvrirait rien serait pire que rien.
 */
export function shouldOfferPushAsk(permission: PushPermission): boolean {
  return !permission.granted && permission.canAskAgain;
}

/**
 * La phrase, qui nomme l'item plutôt que l'action (§5.1) : « Interstellar »
 * dit quelque chose, « ton item » presque rien.
 */
export function pushAskTitle(itemTitle: string): string {
  const title = itemTitle.trim();
  return title
    ? `On te prévient quand «\u00a0${title}\u00a0» est validé\u00a0?`
    : 'On te prévient quand ton item est validé\u00a0?';
}

export const PUSH_ASK_MESSAGE =
  "L'équipe relit chaque proposition. Une notification te préviendra dès qu'elle aura répondu.";
export const PUSH_ASK_ACCEPT = 'Oui, préviens-moi';
export const PUSH_ASK_LATER = 'Plus tard';

/**
 * Un enregistrement récent n'a pas à être refait à chaque retour au premier
 * plan. Une heure suffit largement à tenir `last_seen_at`, dont la péremption
 * est de 60 jours (D7).
 */
export const PUSH_REFRESH_INTERVAL_MS = 60 * 60 * 1000;

/** Le dernier enregistrement réussi, gardé en mémoire le temps de la session. */
export type PushRegistrationMemory = {
  token: string;
  userId: string;
  at: number;
} | null;

export type PushRegistrationOutcome =
  | { state: 'skipped'; reason: 'no-session' | 'not-granted' | 'recent' }
  | { state: 'registered'; token: string }
  | { state: 'failed'; step: 'permission' | 'token' | 'register'; error: unknown };

export type PushRegistrationDeps = {
  platform: PushPlatform;
  /** Le compte connecté, anonyme compris, ou `null` sans session. */
  userId: () => string | null;
  permission: () => Promise<PushPermission>;
  expoToken: () => Promise<string>;
  register: (token: string, platform: PushPlatform) => Promise<void>;
  now: () => number;
};

/**
 * Une seule tentative à la fois.
 *
 * Accorder l'autorisation déclenche deux rafraîchissements presque ensemble :
 * celui qu'on demande juste après la boîte du système, et celui du retour au
 * premier plan, puisque la boîte l'avait fait quitter. Mesuré au simulateur et
 * à l'émulateur le 17 septembre 2026 : deux appels, deux fois le même travail.
 *
 * Un appel pendant une tentative en cours la partage. Un appel forcé la
 * partage aussi quand elle a enregistré l'appareil, et la refait sinon : la
 * tentative en cours a pu lire l'autorisation avant qu'elle soit accordée.
 */
export function coalescePushRefresh(
  run: (force: boolean) => Promise<PushRegistrationOutcome>,
): (force?: boolean) => Promise<PushRegistrationOutcome> {
  let inFlight: Promise<PushRegistrationOutcome> | null = null;

  const start = (force: boolean) => {
    const attempt = run(force).finally(() => {
      if (inFlight === attempt) inFlight = null;
    });
    inFlight = attempt;
    return attempt;
  };

  return async (force = false) => {
    if (inFlight) {
      const current = await inFlight;
      if (!force || current.state === 'registered') return current;
      if (inFlight) return inFlight;
    }
    return start(force);
  };
}

/**
 * Enregistre l'appareil si l'autorisation est accordée. **Ne demande jamais
 * rien** et ne lève jamais : un échec se lit dans le résultat, l'app continue
 * exactement pareil (§2, critère 7).
 *
 * Refait l'enregistrement quand le compte a changé depuis le dernier, même
 * récent : une session anonyme perdue recrée un compte sur le même appareil,
 * et le jeton doit le suivre.
 */
export async function refreshPushRegistration(
  deps: PushRegistrationDeps,
  memory: PushRegistrationMemory,
  options: { force?: boolean } = {},
): Promise<{ outcome: PushRegistrationOutcome; memory: PushRegistrationMemory }> {
  const userId = deps.userId();
  if (!userId) {
    return { outcome: { state: 'skipped', reason: 'no-session' }, memory };
  }

  let permission: PushPermission;
  try {
    permission = await deps.permission();
  } catch (error) {
    return { outcome: { state: 'failed', step: 'permission', error }, memory };
  }
  if (!permission.granted) {
    return { outcome: { state: 'skipped', reason: 'not-granted' }, memory };
  }

  const recent =
    memory !== null &&
    memory.userId === userId &&
    deps.now() - memory.at < PUSH_REFRESH_INTERVAL_MS;
  if (recent && !options.force) {
    return { outcome: { state: 'skipped', reason: 'recent' }, memory };
  }

  let token: string;
  try {
    token = await deps.expoToken();
  } catch (error) {
    return { outcome: { state: 'failed', step: 'token', error }, memory };
  }

  try {
    await deps.register(token, deps.platform);
  } catch (error) {
    return { outcome: { state: 'failed', step: 'register', error }, memory };
  }

  return {
    outcome: { state: 'registered', token },
    memory: { token, userId, at: deps.now() },
  };
}

// ─── Lot 5b : le simulateur iOS, au bac à sable d'APNs ───────────────────

/**
 * Déclarer le jeton au bac à sable d'APNs, plutôt qu'à sa production ?
 *
 * `expo-notifications` le déduit du profil d'approvisionnement embarqué. Un
 * simulateur n'en a pas : son jeton, qui ne vaut qu'au bac à sable, partait
 * déclaré en production, et APNs le refusait (`BadDeviceToken`). Mesuré à la
 * recette du lot 5b, le 28 octobre 2026. Seulement en build de
 * développement : une build de production sans profil lisible garde le choix
 * d'`expo-notifications`. Un profil présent décide seul, comme avant.
 */
export function apnsSandboxOverride(input: {
  platform: PushPlatform;
  /** `__DEV__` : une build de développement. */
  dev: boolean;
  /** L'environnement d'APNs du profil embarqué, `null` sans profil, `undefined` s'il ne se lit pas. */
  profileEnvironment: string | null | undefined;
}): boolean {
  return input.platform === 'ios' && input.dev && input.profileEnvironment === null;
}

// ─── Lot 4 : ce qu'ouvre une notification ────────────────────────────────

/**
 * Où mène le tap d'une notification. Chantier 17, lot 4, §5.1, D21 et D22.
 *
 * `data` vient de dehors : on n'en garde que ce qu'on connaît, et un type, un
 * statut ou un identifiant inattendus ne mènent nulle part. Le back-office n'y
 * met que le type et des identifiants, jamais d'adresse (§6.5) : l'app
 * n'ouvre que des écrans qu'elle connaît.
 */
export type PushTarget =
  | {
      kind: 'item';
      status: 'validated' | 'merged' | 'rejected';
      itemId: string;
      /** Pour une fusion, l'item conservé : c'est lui qui remplit la case. */
      keptItemId: string | null;
      /**
       * Le bento que cette validation a publié, s'il y en a un : le tap
       * ouvre alors sa page publique. Chantier 18, D4.
       */
      publishedBentoId: string | null;
    }
  | { kind: 'edition'; editionId: number }
  /**
   * Le rappel d'un bento prêt, programmé par le téléphone (chantier 8, D11) :
   * l'identifiant du bento, ou `draft` pour le brouillon d'un compte sans
   * profil. Le tap ouvre le composer sur ce bento, le bouton en évidence.
   */
  | { kind: 'ready-bento'; bento: string }
  /**
   * Chantier 40 (D15) : un abonné ou une demande. Le tap ouvre ses abonnés,
   * où les demandes s'affichent en tête. `userId` est le destinataire.
   */
  | { kind: 'followers'; userId: string }
  /**
   * Chantier 40 (D15) : un j'aime sur son bento, ou la publication d'un compte
   * suivi. Le tap ouvre la page de ce bento ; sans slug, celle du compte.
   */
  | { kind: 'bento'; pseudo: string; slug: string | null }
  /**
   * Chantier 40 (D15) : un commentaire, ou une réponse au sien (chantier 62). Le
   * tap ouvre les commentaires du bento, sur celui-là (R9 du 62).
   */
  | { kind: 'comments'; bentoId: string; commentId?: string }
  /**
   * Chantier 42 (§8.1) : un succès débloqué. Le tap ouvre son profil, la
   * feuille du succès ouverte.
   */
  | { kind: 'achievement'; key: string }
  /**
   * Chantier 44 (§6.9) : une série annoncée par le back-office. Le tap ouvre
   * sa boîte dans l'album.
   */
  | { kind: 'series'; seriesId: string }
  /**
   * Chantier 47 (x09) : un échange proposé, accepté, refusé ou expiré. Le tap
   * ouvre cet échange, comme la ligne de Notifs.
   */
  | { kind: 'trade'; tradeId: string }
  /** Chantier 59 (D12) : le rappel du soir de la série. Le tap ouvre l'onglet Quiz. */
  | { kind: 'streak' };

/** Ce que le composer suit lui-même (chantier 17) ; le reste, la racine l'ouvre (D15 du 40). */
export type ComposerPushTarget = Extract<PushTarget, { kind: 'item' | 'edition' | 'ready-bento' }>;
/** Ce que la racine ouvre : les sortes sociales du 40, le succès du 42, la série du 44, l'échange du 47, le rappel du 59. */
export type SocialPushTarget = Exclude<PushTarget, ComposerPushTarget>;

export function isSocialTarget(target: PushTarget): target is SocialPushTarget {
  return (
    target.kind === 'followers' ||
    target.kind === 'bento' ||
    target.kind === 'comments' ||
    target.kind === 'achievement' ||
    target.kind === 'series' ||
    target.kind === 'trade' ||
    target.kind === 'streak'
  );
}

/** La clé d'un succès, celle que le back-office tire d'un titre (`keySchema` de ses actions). */
const ACHIEVEMENT_KEY = /^[a-z][a-z0-9_]{2,39}$/;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Les quatre push d'un échange (§3.8 du 47) ; annulé par l'équipe, il n'en a pas (T10). */
const TRADE_TYPES: readonly unknown[] = ['trade_offer', 'trade_accepted', 'trade_refused', 'trade_expired'];
const MODERATION_STATUSES = ['validated', 'merged', 'rejected'] as const;
/** `editions.id` est un `smallint`. */
const SMALLINT_MAX = 32767;

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

/** Un entier positif, ou sa forme en chiffres : un service de push peut tout rendre en texte. */
function positiveInt(value: unknown): number | null {
  const n = typeof value === 'string' && /^\d{1,5}$/.test(value) ? Number(value) : value;
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= SMALLINT_MAX ? n : null;
}

export function pushTargetFromData(data: unknown): PushTarget | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const d = data as Record<string, unknown>;

  if (d.type === 'item_moderated') {
    const status = MODERATION_STATUSES.find((s) => s === d.status);
    if (!status || !isUuid(d.itemId)) return null;
    return {
      kind: 'item',
      status,
      itemId: d.itemId,
      keptItemId: isUuid(d.keptItemId) ? d.keptItemId : null,
      publishedBentoId: status !== 'rejected' && isUuid(d.publishedBentoId) ? d.publishedBentoId : null,
    };
  }

  if (d.type === 'edition_released') {
    const editionId = positiveInt(d.editionId);
    return editionId === null ? null : { kind: 'edition', editionId };
  }

  if (d.type === 'ready_bento') {
    return d.bento === 'draft' || isUuid(d.bento) ? { kind: 'ready-bento', bento: d.bento } : null;
  }

  // Chantier 40 (§7) : le back-office y met de quoi ouvrir la cible. Le pseudo
  // et le slug deviennent une adresse de l'app : ils passent les mêmes règles
  // qu'en base, sinon le tap ne mène nulle part.
  if (d.type === 'follow' || d.type === 'follow_request') {
    return isUuid(d.userId) ? { kind: 'followers', userId: d.userId } : null;
  }

  if (d.type === 'like' || d.type === 'followed_bento') {
    if (typeof d.pseudo !== 'string' || !PSEUDO_REGEX.test(d.pseudo)) return null;
    if (d.slug === undefined || d.slug === null) return { kind: 'bento', pseudo: d.pseudo, slug: null };
    return typeof d.slug === 'string' && SLUG_REGEX.test(d.slug)
      ? { kind: 'bento', pseudo: d.pseudo, slug: d.slug }
      : null;
  }

  if (d.type === 'comment') {
    if (!isUuid(d.bentoId)) return null;
    return isUuid(d.commentId)
      ? { kind: 'comments', bentoId: d.bentoId, commentId: d.commentId }
      : { kind: 'comments', bentoId: d.bentoId };
  }

  // Chantier 42 (§7.2) : `{type: 'achievement', key}`.
  if (d.type === 'achievement') {
    return typeof d.key === 'string' && ACHIEVEMENT_KEY.test(d.key) ? { kind: 'achievement', key: d.key } : null;
  }

  // Chantier 44 (§6.9) : `{type: 'collection_series', seriesId}`.
  if (d.type === 'collection_series') {
    return isUuid(d.seriesId) ? { kind: 'series', seriesId: d.seriesId } : null;
  }

  // Chantier 47 (§3.8) : `{type: 'trade_offer', tradeId}`.
  if (TRADE_TYPES.includes(d.type)) {
    return isUuid(d.tradeId) ? { kind: 'trade', tradeId: d.tradeId } : null;
  }

  // Chantier 59 (§4.3) : `{type: 'streak_reminder'}`.
  if (d.type === 'streak_reminder') return { kind: 'streak' };

  return null;
}

/** Où mène le tap d'une sorte sociale, tel que `router.push` l'attend. */
export type SocialPushRoute =
  | { pathname: '/follows/[userId]'; params: { userId: string; pseudo: string; tab: 'followers' } }
  | { pathname: '/comments/[bentoId]'; params: { bentoId: string; comment?: string } }
  /** Chantier 44 : la boîte d'une série. */
  | { pathname: '/album/[seriesId]'; params: { seriesId: string } }
  /** Chantier 47 : un échange. */
  | { pathname: '/trades/[tradeId]'; params: { tradeId: string } }
  | `/u/${string}`
  /** L'onglet Profil, où l'on va plutôt qu'on ne l'empile (`router.navigate`). */
  | typeof PROFILE_TAB
  /** Chantier 59 : l'onglet Quiz, de même. */
  | typeof QUIZ_TAB;

/** Son profil : l'onglet, le même que celui qu'on touche en bas de l'écran. */
export const PROFILE_TAB = '/(tabs)/profile';
export const QUIZ_TAB = '/(tabs)/quiz';

/**
 * La page qu'ouvre le tap d'une sorte sociale (D15), les mêmes que les lignes
 * de Notifs. Ses abonnés, seulement s'ils sont ceux du compte de ce
 * téléphone : un push resté d'un autre compte n'ouvre rien (D16). Le bento par
 * son slug, principal compris : la page d'un compte rend le bento que son
 * adresse nomme, la bande de ses bentos autour.
 */
export function socialPushRoute(
  target: SocialPushTarget,
  viewer: { id: string; pseudo: string | null } | null,
): SocialPushRoute | null {
  switch (target.kind) {
    case 'followers':
      if (!viewer?.pseudo || viewer.id !== target.userId) return null;
      return {
        pathname: '/follows/[userId]',
        params: { userId: target.userId, pseudo: viewer.pseudo, tab: 'followers' },
      };
    case 'bento':
      return bentoRoute(target.pseudo, target.slug, false);
    case 'comments':
      return {
        pathname: '/comments/[bentoId]',
        params: { bentoId: target.bentoId, ...(target.commentId ? { comment: target.commentId } : {}) },
      };
    // Chantier 42 : son profil, s'il en a un. La feuille s'ouvre d'elle-même,
    // cf. `usePushTarget.achievementSpotlight`.
    case 'achievement':
      return viewer?.pseudo ? PROFILE_TAB : null;
    // Chantier 44 : la boîte de la série annoncée, qu'on ait un profil ou non.
    case 'series':
      return { pathname: '/album/[seriesId]', params: { seriesId: target.seriesId } };
    // Chantier 47 : cet échange. Celui d'un autre compte ne s'y lit pas : la
    // base ne le rend qu'à ses deux participants.
    case 'trade':
      return { pathname: '/trades/[tradeId]', params: { tradeId: target.tradeId } };
    // Chantier 59 : sa boîte et le quiz du jour sont en tête de l'onglet.
    case 'streak':
      return QUIZ_TAB;
  }
}

/**
 * La page publique du bento qu'une validation vient de publier, ou `null` si
 * le téléphone ne connaît pas ce bento ou pas encore de pseudo. Chantier 18,
 * D4 : les données de la notification ne portent que l'identifiant, jamais
 * l'adresse (§6.5 du 17), et l'app la retrouve parmi ses propres bentos.
 */
export function publishedBentoPage(
  bentoId: string,
  where: {
    own: readonly { id: string; slug: string; isPrimary: boolean }[];
    pseudo: string | null | undefined;
  },
): `/u/${string}` | null {
  const bento = where.own.find((b) => b.id === bentoId);
  if (!bento || !where.pseudo) return null;
  return bentoRoute(where.pseudo, bento.slug, bento.isPrimary);
}

/** Une case d'un bento du compte, en base, où l'item est posé. */
export type ItemPlacement = { bentoId: string; categoryId: number; itemId: string };

/** Une case affichée par le composer, brouillon compris. */
export type ShownSlot = { caseKey: string; itemId: string };

export type ItemTargetPlan =
  /** L'item est dans le bento affiché : on reste, et on montre sa case. */
  | { where: 'shown'; caseKey: string; openSearch: boolean }
  /** L'item est dans un autre bento du compte : on bascule d'abord. */
  | { where: 'bento'; bentoId: string; categoryId: number; openSearch: boolean };

/**
 * Le bento et la case qu'ouvre la notification d'un item (D22).
 *
 * D'abord ce que le composer affiche : sans profil, on compose un brouillon
 * gardé sur le téléphone, qui n'existe pas en base avant la première
 * publication, et c'est le cas le plus courant chez qui propose un item.
 * Ensuite les bentos du compte en base : celui qu'on édite, puis le
 * principal, puis n'importe lequel.
 *
 * L'item conservé d'une fusion passe avant l'item proposé :
 * `admin_merge_items` a réécrit les cases vers lui. Un refus ouvre en plus la
 * recherche de la case, puisque le texte invite à choisir un autre item.
 *
 * Un refus que le brouillon a déjà retiré de sa case (D25) ne se retrouve
 * plus : `originCaseKey`, la case d'où venait la proposition, prend le relais.
 */
export function planItemTarget(
  target: Extract<PushTarget, { kind: 'item' }>,
  where: {
    shown: ShownSlot[];
    placements: ItemPlacement[];
    currentBentoId: string | null;
    primaryBentoId: string | null;
    /** La case d'origine de la proposition, dans le bento affiché, si on la connaît. */
    originCaseKey?: string | null;
  },
): ItemTargetPlan | null {
  const openSearch = target.status === 'rejected';
  const ids = target.keptItemId ? [target.keptItemId, target.itemId] : [target.itemId];

  for (const id of ids) {
    const slot = where.shown.find((s) => s.itemId === id);
    if (slot) return { where: 'shown', caseKey: slot.caseKey, openSearch };
  }

  for (const id of ids) {
    const found = where.placements.filter((p) => p.itemId === id);
    const pick =
      found.find((p) => p.bentoId === where.currentBentoId) ??
      found.find((p) => p.bentoId === where.primaryBentoId) ??
      found[0];
    if (pick) return { where: 'bento', bentoId: pick.bentoId, categoryId: pick.categoryId, openSearch };
  }

  if (openSearch && where.originCaseKey) {
    return { where: 'shown', caseKey: where.originCaseKey, openSearch };
  }
  return null;
}

// ─── Lot 4 : la section Notifications du profil ──────────────────────────

/**
 * Les réglages de cet appareil, tels que la base les garde (D8) : « Mes
 * items » et « Les éditions » depuis le 17, les quatre sortes sociales depuis
 * le 40 (D3), « Succès » depuis le 42 (D2), « Échanges » depuis le 47 (T9), le
 * rappel de la série depuis le 59 (D12), seul éteint tant qu'on ne l'a pas accepté.
 */
export type DeviceSettings = {
  transactional: boolean;
  editorial: boolean;
  social_followers: boolean;
  social_likes: boolean;
  social_comments: boolean;
  social_following: boolean;
  /** `null` : la base n'a pas encore la colonne (D12), la ligne ne se montre pas. */
  achievements: boolean | null;
  /** De même pour les échanges : `null`, la ligne ne se montre pas. */
  trades: boolean | null;
  /** De même pour le rappel de la série. */
  streak: boolean | null;
};

/**
 * Une ligne de la section, nommée comme son canal Android (§1.4 du 17, D6 du
 * 40) : chaque sorte se coupe aussi dans les réglages d'Android.
 */
export type NotificationLine =
  | 'items'
  | 'editions'
  | 'followers'
  | 'likes'
  | 'comments'
  | 'following'
  | 'achievements'
  | 'trades'
  | 'streak';

/** Dans l'ordre de la section : les deux du 17, les quatre du 40 (§5.4), celle du 42 (D2), celle du 47 (T9), celle du 59 (D12). */
export const NOTIFICATION_LINES: readonly NotificationLine[] = [
  'items',
  'editions',
  'followers',
  'likes',
  'comments',
  'following',
  'achievements',
  'trades',
  'streak',
];

/** La colonne de `push_tokens` que règle chaque ligne. */
export const LINE_SETTING: Record<NotificationLine, keyof DeviceSettings> = {
  items: 'transactional',
  editions: 'editorial',
  followers: 'social_followers',
  likes: 'social_likes',
  comments: 'social_comments',
  following: 'social_following',
  achievements: 'achievements',
  trades: 'trades',
  streak: 'streak',
};

/**
 * Le nom et l'aide de chaque ligne, sous son interrupteur et dans les
 * réglages d'Android, qui en font le nom et la description du canal.
 */
export const LINE_TEXT: Record<NotificationLine, { title: string; help: string }> = {
  items: { title: 'Mes items', help: 'Quand l’équipe valide ou refuse ce que tu proposes.' },
  // « 18 h » d'un bloc : au-delà de 200 % au SE, « h. » passait seul à la ligne.
  editions: { title: 'Les éditions', help: 'Quand une nouvelle édition sort, le lundi à 18 h.' },
  followers: { title: 'Abonnés', help: 'Quand quelqu’un te suit ou demande à te suivre.' },
  likes: { title: 'J’aime', help: 'Quand ton bento est aimé, au plus une fois par heure.' },
  comments: { title: 'Commentaires', help: 'Quand quelqu’un commente ton bento ou te répond.' },
  following: { title: 'Comptes suivis', help: 'Quand un compte que tu suis publie un bento.' },
  achievements: { title: 'Succès', help: 'Quand tu débloques un succès.' },
  trades: { title: 'Échanges', help: 'Quand on te propose un échange, ou qu’on répond au tien.' },
  streak: { title: 'Ma série', help: 'Le soir vers 19\u00a0h, si tu n’as pas encore joué.' },
};

/** Android laisse couper un canal depuis ses propres réglages (§1.4). */
export type ChannelBlocks = Record<NotificationLine, boolean>;

export const NO_CHANNEL_BLOCKS: ChannelBlocks = {
  items: false,
  editions: false,
  followers: false,
  likes: false,
  comments: false,
  following: false,
  achievements: false,
  trades: false,
  streak: false,
};

export type NotificationToggle = { on: boolean; blockedBySystem: boolean };

export type NotificationSection =
  /** Jamais demandée : « Activer les notifications ». */
  | { state: 'ask' }
  /** Refusée, le système ne demandera plus : « Ouvrir les réglages ». */
  | { state: 'blocked' }
  /** Accordée, mais l'appareil n'a pas pu s'enregistrer. */
  | { state: 'unavailable' }
  | ({
      state: 'ready';
      /**
       * Les lignes à montrer, dans l'ordre : « Succès » seulement si la base le
       * connaît (D12), « Échanges » seulement l'échange ouvert, « Ma série » la série
       * allumée, sinon on réglerait ce qu'on ne voit nulle part.
       */
      lines: readonly NotificationLine[];
    } & Record<NotificationLine, NotificationToggle>);

/**
 * Ce que montre la section (§5.4). Couper un type dans l'app ne retire pas
 * l'autorisation du système, et l'inverse non plus : l'écran dit lequel des
 * deux bloque, sinon on coupe sans comprendre pourquoi rien ne change.
 */
export function notificationSection(input: {
  permission: PushPermission;
  device: DeviceSettings | null;
  channels: ChannelBlocks;
  /** L'échange est ouvert sur ce téléphone (chantier 47, T4). */
  tradesOpen: boolean;
  /** La série est allumée (chantier 59). */
  streakOpen: boolean;
}): NotificationSection {
  if (!input.permission.granted) {
    return { state: input.permission.canAskAgain ? 'ask' : 'blocked' };
  }
  const { device, channels } = input;
  if (!device) return { state: 'unavailable' };
  const toggle = (line: NotificationLine): NotificationToggle => ({
    on: device[LINE_SETTING[line]] === true,
    blockedBySystem: channels[line],
  });
  return {
    state: 'ready',
    lines: NOTIFICATION_LINES.filter(
      (line) =>
        device[LINE_SETTING[line]] !== null &&
        (line !== 'trades' || input.tradesOpen) &&
        (line !== 'streak' || input.streakOpen),
    ),
    items: toggle('items'),
    editions: toggle('editions'),
    followers: toggle('followers'),
    likes: toggle('likes'),
    comments: toggle('comments'),
    following: toggle('following'),
    achievements: toggle('achievements'),
    trades: toggle('trades'),
    streak: toggle('streak'),
  };
}

// ─── Chantier 40 : la carte « Sois prévenu tout de suite » (D14) ─────────

export const PUSH_OFFER = {
  title: 'Sois prévenu tout de suite',
  message: 'Quand quelqu’un te suit, aime ou commente ton bento.',
  action: 'Activer',
  busy: 'Un instant…',
} as const;

/** Rangée d'une croix ou d'un refus, la carte revient 30 jours plus tard (D14). */
export const PUSH_OFFER_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

/** La date de la croix ou du refus, sur ce téléphone : l'autorisation est celle du téléphone. */
export const PUSH_OFFER_SNOOZE_KEY = 'bp_push_offer_dismissed';

/** La date rangée sous `PUSH_OFFER_SNOOZE_KEY`, ou `null` si elle ne se lit pas. */
export function parsePushOfferSnooze(raw: string | null): number | null {
  if (!raw) return null;
  const at = Number(raw);
  return Number.isFinite(at) && at > 0 ? at : null;
}

/**
 * Montrer la carte en tête de Notifs (D14) ? Pour un compte qui a un profil,
 * puisque rien ne peut arriver sans lui ; si le système peut encore demander,
 * sinon « Activer » n'ouvrirait rien ; et pas dans les 30 jours d'une croix ou
 * d'un refus. Une date à venir, l'horloge reculée, ne retient rien.
 */
export function shouldOfferPushCard(input: {
  permission: PushPermission;
  hasProfile: boolean;
  dismissedAt: number | null;
  now: number;
}): boolean {
  if (!input.hasProfile || !shouldOfferPushAsk(input.permission)) return false;
  if (input.dismissedAt === null) return true;
  const elapsed = input.now - input.dismissedAt;
  return !(elapsed >= 0 && elapsed < PUSH_OFFER_SNOOZE_MS);
}

// ─── Lot 4 : l'accord éditorial ──────────────────────────────────────────

/**
 * Proposer la phrase de l'accord éditorial (D20) ?
 *
 * Une seule fois par téléphone : après une réponse, oui comme non, seul
 * l'interrupteur du profil décide. Pas si « Les éditions » est déjà allumé.
 * Et pas si le système ne peut plus demander : le « Oui » n'ouvrirait rien.
 */
export function shouldOfferEditorialAsk(input: {
  permission: PushPermission;
  editorialOn: boolean;
  alreadyAnswered: boolean;
}): boolean {
  if (input.alreadyAnswered || input.editorialOn) return false;
  return input.permission.granted || input.permission.canAskAgain;
}

export const EDITORIAL_ASK_TITLE = 'On te prévient quand une édition sort\u00a0?';
// Insécables : « 18 h » et « ? » ne finissent jamais seuls sur leur ligne (chantier 32).
export const EDITORIAL_ASK_MESSAGE = 'Une notification par semaine, le lundi à 18\u00a0h.';
export const EDITORIAL_ASK_ACCEPT = 'Oui';
export const EDITORIAL_ASK_DECLINE = 'Non merci';
