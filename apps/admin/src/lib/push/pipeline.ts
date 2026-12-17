import type { PushSocialMessage } from '@bento-pop/supabase-mobile/types';
import { type AnnounceableEdition, announcementTtlSeconds, planAnnouncements } from './announce';
import {
  type ModerationStatus,
  type PushKind,
  type PushMessage,
  achievementText,
  buildAchievementMessage,
  buildMessage,
  buildSocialMessage,
  collectionSeriesText,
  editionReleasedText,
  itemModeratedText,
  socialData,
  socialText,
  streakReminderText,
} from './content';
import {
  type PushTokenRow,
  isCollectionAppVersion,
  isTradeSort,
  selectRecipients,
  staleCutoff,
} from './recipients';
import {
  type PushReceipt,
  type PushTicket,
  maybeSent,
  REQUEST_FAILED,
  type TicketToCheck,
  type TicketsReading,
  readReceipts,
  readTickets,
} from './tickets';

/**
 * Les parcours de l'envoi, sans réseau ni base : ceux-ci passent par
 * `PushStore` et `PushSender`, que `store.ts` et `sender.ts` branchent sur
 * Supabase et Expo, et que les tests simulent. Chantier 17, §6.1 ; les push
 * sociaux, chantier 40, §7 ; le rappel du soir, chantier 59, §4.3.
 */

/** Expo conseille de relire un accusé 15 minutes après l'envoi… */
export const RECEIPT_DELAY_MS = 15 * 60 * 1000;
/** … et l'efface à 24 heures. */
export const RECEIPT_LIFETIME_MS = 24 * 60 * 60 * 1000;

export type ItemForPush = {
  id: string;
  title: string;
  status: string;
  submittedBy: string | null;
  rejectedReason: string | null;
  /** Pour une fusion : l'item conservé, qui remplit désormais la case. */
  keptItemId: string | null;
  keptTitle: string | null;
};

/** Le bento que la validation dit avoir publié, relu avant de l'annoncer. */
export type BentoForPush = {
  id: string;
  userId: string;
  publishedAt: string | null;
};

/** Un succès débloqué, relu avant de l'annoncer. Chantier 42, §7.2. */
export type AchievementForPush = {
  unlockedAt: string;
  pushTitle: string;
  pushBody: string;
  /** L'interrupteur des succès, `app_config.achievements_enabled`. */
  enabled: boolean;
  /**
   * Chantier 44 (§6.9) : le succès a donné sa capsule au compte, et les
   * capsules sont ouvertes (la collection et son interrupteur).
   */
  capsule: boolean;
};

/** Une série à annoncer, relue avant l'envoi. Chantier 44, §6.9. */
export type SeriesForPush = {
  id: string;
  name: string;
  status: string;
  publishAt: string | null;
  inCapsules: boolean;
  announcedAt: string | null;
  /** L'interrupteur de la collection, `app_config.collection_enabled`. */
  collectionEnabled: boolean;
};

/** Ce qu'un ticket notifie : un item, une édition ou un geste social. */
type TicketSubject = { itemId?: string; editionId?: number; socialEventId?: string };

export type NewTicket = TicketSubject & {
  ticketId: string;
  tokenId: string;
  kind: PushKind;
};

export type PushStore = {
  item(id: string): Promise<ItemForPush | null>;
  bento(id: string): Promise<BentoForPush | null>;
  /** Le succès que le compte a, avec ses textes ; `null` s'il ne l'a pas. */
  achievement(userId: string, key: string): Promise<AchievementForPush | null>;
  /** Les appareils du compte, non révoqués et vus depuis `seenSince`. */
  tokensOfUser(userId: string, seenSince: Date): Promise<PushTokenRow[]>;
  /** Les appareils qui ont accepté les éditions, mêmes filtres. */
  editorialTokens(seenSince: Date): Promise<PushTokenRow[]>;
  saveTickets(tickets: NewTicket[]): Promise<void>;
  revokeTokens(tokenIds: string[], at: Date): Promise<void>;
  /** Les éditions sorties dans la fenêtre et pas encore annoncées. */
  dueEditions(now: Date): Promise<AnnounceableEdition[]>;
  /** Pose `announced_at` si personne ne l'a fait : vrai si c'est nous. */
  claimEdition(id: number, at: Date): Promise<boolean>;
  releaseEdition(id: number): Promise<void>;
  /** Marque `expired` les tickets jamais relus d'avant `createdBefore`. */
  expireTickets(createdBefore: Date, at: Date): Promise<number>;
  ticketsToCheck(createdBefore: Date, createdAfter: Date): Promise<TicketToCheck[]>;
  saveReceipts(checked: { ticketId: string; status: string }[], at: Date): Promise<void>;
  noteSent(kind: PushKind, at: Date): Promise<void>;
  noteError(message: string, at: Date): Promise<void>;
  /**
   * Chantier 40 (D21) : la base relit les gestes, applique les règles, marque
   * ce qui part et le rend. `push_social_take`, au geste.
   */
  takeSocial(eventIds: string[]): Promise<PushSocialMessage[]>;
  /** `push_social_due`, au battement : j'aime groupés, gestes repris (D17). */
  dueSocial(): Promise<PushSocialMessage[]>;
  /** Les appareils de plusieurs comptes, mêmes filtres que `tokensOfUser`. */
  tokensOfUsers(userIds: string[], seenSince: Date): Promise<PushTokenRow[]>;
  /** Aucun appareil à prévenir : la ligne se range, sans envoi. */
  skipSocial(eventIds: string[], reason: 'no_device'): Promise<void>;
  /** Expo injoignable : les lignes attendent de nouveau, le battement les reprend. */
  releaseSocial(eventIds: string[]): Promise<void>;
  /** Chantier 44 : une série et l'interrupteur de la collection ; `null` si elle n'existe pas. */
  series(id: string): Promise<SeriesForPush | null>;
  /** Pose `announced_at` si personne ne l'a fait : vrai si c'est nous. */
  claimSeries(id: string, at: Date): Promise<boolean>;
  /** Efface `announced_at` : l'annonce n'est pas partie. */
  releaseSeries(id: string): Promise<void>;
  /** La dernière version de l'app vue pour chaque compte, `user_telemetry.app_version`. */
  appVersions(userIds: string[]): Promise<Map<string, string | null>>;
  /**
   * Chantier 59 : qui prévenir ce soir, et leur série. La base applique les
   * règles et le note : vide hors de 19 h à 21 h, et une fois par soir au plus.
   */
  takeStreakReminders(): Promise<StreakReminder[]>;
  /** Expo injoignable : ils se préviennent au battement suivant. */
  releaseStreakReminders(userIds: string[]): Promise<void>;
};

/** Celui qui n'a pas encore joué ce soir, et ses jours d'affilée jusqu'à hier. */
export type StreakReminder = { userId: string; streak: number };

export type PushSender = {
  /** Un ticket par message, dans l'ordre. Ne lève pas : un lot échoué rend des tickets `RequestFailed`. */
  send(messages: PushMessage[]): Promise<PushTicket[]>;
  receipts(ticketIds: string[]): Promise<Record<string, PushReceipt>>;
};

export type PushDeps = { store: PushStore; sender: PushSender; now: () => Date };

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function summarize(errors: string[]): string {
  const [first = 'Erreur inconnue', ...others] = errors;
  return others.length > 0 ? `${first} (et ${others.length} autre${others.length > 1 ? 's' : ''})` : first;
}

/**
 * Envoie, range les tickets acceptés, révoque, et tient le contrôle de santé.
 * Commun à toutes les notifications. `subject` dit ce que notifie chaque
 * message : le même pour tous, ou un par message, dans l'ordre.
 */
async function deliver(
  deps: PushDeps,
  now: Date,
  kind: PushKind,
  recipients: PushTokenRow[],
  messages: PushMessage[],
  subject: TicketSubject | TicketSubject[],
): Promise<TicketsReading> {
  let tickets: PushTicket[];
  try {
    tickets = await deps.sender.send(messages);
  } catch (error) {
    // `sender.ts` ne lève pas ; un autre `PushSender` pourrait.
    const failed: PushTicket = {
      status: 'error',
      message: errorMessage(error),
      details: { error: REQUEST_FAILED, maybeSent: maybeSent(error) },
    };
    tickets = messages.map(() => failed);
  }

  const reading = readTickets(
    recipients.map((r) => ({ tokenId: r.id })),
    tickets,
  );

  if (reading.accepted.length > 0) {
    // `readTickets` accepte les tickets « ok », dans l'ordre des messages :
    // on les relit par position pour retrouver le sujet de chacun.
    const subjectAt = (index: number): TicketSubject =>
      (Array.isArray(subject) ? subject[index] : subject) ?? {};
    const accepted = recipients.flatMap((recipient, index) => {
      const ticket = tickets[index];
      return ticket?.status === 'ok'
        ? [{ ticketId: ticket.id, tokenId: recipient.id, kind, ...subjectAt(index) }]
        : [];
    });
    await deps.store.saveTickets(accepted);
    await deps.store.noteSent(kind, now);
  }
  if (reading.revoke.length > 0) await deps.store.revokeTokens(reading.revoke, now);
  if (reading.errors.length > 0) await deps.store.noteError(summarize(reading.errors), now);
  return reading;
}

// ─── Un item proposé vient d'être modéré ────────────────────────────────

export type ItemOutcome =
  | { state: 'skipped'; reason: 'unknown-item' | 'superseded' | 'no-author' | 'no-recipient' }
  | { state: 'sent'; recipients: number; accepted: number; revoked: number; errors: string[] };

export async function notifyItemModerated(
  event: {
    itemId: string;
    status: ModerationStatus;
    /** Le bento que la base vient de publier à cette validation. Chantier 18. */
    publishedBentoId?: string | null;
  },
  deps: PushDeps,
): Promise<ItemOutcome> {
  const now = deps.now();
  const item = await deps.store.item(event.itemId);
  if (!item) return { state: 'skipped', reason: 'unknown-item' };

  // Validé puis refusé dans la foulée : seul l'état présent parle, et
  // l'événement du refus enverra la bonne notification (§6.5).
  if (item.status !== event.status) return { state: 'skipped', reason: 'superseded' };
  if (!item.submittedBy) return { state: 'skipped', reason: 'no-author' };

  const tokens = await deps.store.tokensOfUser(item.submittedBy, staleCutoff(now));
  const recipients = selectRecipients(
    { kind: 'item_moderated', authorId: item.submittedBy },
    tokens,
    now,
  );
  if (recipients.length === 0) return { state: 'skipped', reason: 'no-recipient' };

  // L'événement dit quel bento la validation a publié (chantier 18, D4) ;
  // on le relit avant de l'annoncer : il doit être à l'auteur, et en ligne.
  let publishedBentoId: string | null = null;
  if (event.publishedBentoId && event.status !== 'rejected') {
    const bento = await deps.store.bento(event.publishedBentoId);
    if (bento && bento.userId === item.submittedBy && bento.publishedAt !== null) {
      publishedBentoId = bento.id;
    }
  }

  const text = itemModeratedText({
    status: event.status,
    title: item.title,
    keptTitle: item.keptTitle,
    reason: item.rejectedReason,
    published: publishedBentoId !== null,
  });
  const data = {
    status: event.status,
    itemId: item.id,
    ...(item.keptItemId ? { keptItemId: item.keptItemId } : {}),
    ...(publishedBentoId ? { publishedBentoId } : {}),
  };
  const messages = recipients.map((r) => buildMessage(r.token, 'item_moderated', text, data));

  const reading = await deliver(deps, now, 'item_moderated', recipients, messages, {
    itemId: item.id,
  });
  return {
    state: 'sent',
    recipients: recipients.length,
    accepted: reading.accepted.length,
    revoked: reading.revoke.length,
    errors: reading.errors,
  };
}

// ─── Un succès vient d'être débloqué, chantier 42 ───────────────────────

/** Comme la base : un déblocage daté de plus de deux jours ne sonne jamais (§6.5). */
export const ACHIEVEMENT_PUSH_MAX_AGE_MS = 2 * 24 * 60 * 60 * 1000;

export type AchievementOutcome =
  | { state: 'skipped'; reason: 'not-held' | 'switched-off' | 'stale' | 'no-recipient' }
  | { state: 'sent'; recipients: number; accepted: number; revoked: number; errors: string[] };

/**
 * Le déclencheur `account_achievements_push` vient de poster un déblocage.
 * On relit : le succès toujours à lui, l'interrupteur allumé, un déblocage
 * récent ; puis ses appareils où « Succès » est allumé (D2).
 */
export async function notifyAchievement(
  event: { userId: string; key: string },
  deps: PushDeps,
): Promise<AchievementOutcome> {
  const now = deps.now();
  const found = await deps.store.achievement(event.userId, event.key);
  if (!found) return { state: 'skipped', reason: 'not-held' };
  if (!found.enabled) return { state: 'skipped', reason: 'switched-off' };
  const unlocked = Date.parse(found.unlockedAt);
  if (Number.isNaN(unlocked) || now.getTime() - unlocked > ACHIEVEMENT_PUSH_MAX_AGE_MS) {
    return { state: 'skipped', reason: 'stale' };
  }

  const tokens = await deps.store.tokensOfUser(event.userId, staleCutoff(now));
  const recipients = selectRecipients({ kind: 'achievement', userId: event.userId }, tokens, now);
  if (recipients.length === 0) return { state: 'skipped', reason: 'no-recipient' };

  // Chantier 44 (D14) : « Une capsule t’attend » seulement pour une app qui
  // montre la collection, d'après la dernière version vue du compte.
  const capsule =
    found.capsule &&
    isCollectionAppVersion((await deps.store.appVersions([event.userId])).get(event.userId));
  const text = achievementText(found, { capsule });
  const messages = recipients.map((r) => buildAchievementMessage(r.token, text, event.key));
  const reading = await deliver(deps, now, 'achievement', recipients, messages, {});
  return {
    state: 'sent',
    recipients: recipients.length,
    accepted: reading.accepted.length,
    revoked: reading.revoke.length,
    errors: reading.errors,
  };
}

// ─── L'annonce d'une série, chantier 44 ─────────────────────────────────

/** Comme celle d'une édition : un téléphone éteint deux jours ne la reçoit pas en retard. */
export const SERIES_ANNOUNCE_TTL_S = 24 * 60 * 60;

export type SeriesAnnounceRefusal =
  | 'unknown-series'
  | 'collection-off'
  | 'not-released'
  | 'already-announced'
  | 'no-recipient';

export type SeriesAnnounceOutcome =
  | { state: 'refused'; reason: SeriesAnnounceRefusal }
  /** Expo injoignable : rien n'est parti, la série peut s'annoncer de nouveau. */
  | { state: 'unreachable' }
  | {
      state: 'sent';
      name: string;
      recipients: number;
      accepted: number;
      revoked: number;
      errors: string[];
    };

/** Sortie : publiée, ou programmée et l'heure passée, comme `capsule_pool()`. */
function isSeriesOut(series: SeriesForPush, now: Date): boolean {
  if (series.status === 'published') return true;
  return (
    series.status === 'scheduled' &&
    series.publishAt !== null &&
    Date.parse(series.publishAt) <= now.getTime()
  );
}

/** Les appareils qu'une annonce toucherait maintenant (§6.9). */
export async function seriesAudience(deps: PushDeps, now: Date): Promise<PushTokenRow[]> {
  const tokens = await deps.store.editorialTokens(staleCutoff(now));
  const appVersions = await deps.store.appVersions([...new Set(tokens.map((t) => t.user_id))]);
  return selectRecipients({ kind: 'collection_series', appVersions }, tokens, now);
}

/**
 * Annonce une série sortie, une seule fois, depuis le back-office (§6.9,
 * D14) : aux appareils qui acceptent les nouveautés, d'une app qui montre la
 * collection. La collection doit être allumée. Réservée avant l'envoi, rendue
 * si personne n'est à prévenir ou si Expo est injoignable.
 */
export async function announceSeries(seriesId: string, deps: PushDeps): Promise<SeriesAnnounceOutcome> {
  const now = deps.now();
  const series = await deps.store.series(seriesId);
  if (!series) return { state: 'refused', reason: 'unknown-series' };
  if (!series.collectionEnabled) return { state: 'refused', reason: 'collection-off' };
  if (!isSeriesOut(series, now)) return { state: 'refused', reason: 'not-released' };
  if (series.announcedAt !== null) return { state: 'refused', reason: 'already-announced' };
  if (!(await deps.store.claimSeries(series.id, now))) {
    return { state: 'refused', reason: 'already-announced' };
  }

  let recipients: PushTokenRow[];
  try {
    recipients = await seriesAudience(deps, now);
  } catch (error) {
    await deps.store.releaseSeries(series.id).catch(() => undefined);
    throw error;
  }
  if (recipients.length === 0) {
    await deps.store.releaseSeries(series.id);
    return { state: 'refused', reason: 'no-recipient' };
  }

  const text = collectionSeriesText(series.name, series.inCapsules);
  const messages = recipients.map((r) =>
    buildMessage(r.token, 'collection_series', text, { seriesId: series.id }, SERIES_ANNOUNCE_TTL_S),
  );
  const reading = await deliver(deps, now, 'collection_series', recipients, messages, {});
  if (reading.unreachable) {
    await deps.store.releaseSeries(series.id);
    return { state: 'unreachable' };
  }
  return {
    state: 'sent',
    name: series.name,
    recipients: recipients.length,
    accepted: reading.accepted.length,
    revoked: reading.revoke.length,
    errors: reading.errors,
  };
}

// ─── Les push sociaux, chantier 40 ──────────────────────────────────────

export type SocialOutcome = {
  /** Les push que la base a rendus. */
  pushes: number;
  /** Parmi eux, ceux dont le destinataire n'a aucun appareil à prévenir. */
  noDevice: number;
  /** Les messages envoyés, un par appareil. */
  devices: number;
  accepted: number;
  revoked: number;
  /** Vrai quand Expo était injoignable : les gestes attendent le battement. */
  released: boolean;
  errors: string[];
};

/** Les versions d'app des comptes qui échangent ; en échec, les gestes attendent le battement. */
async function appVersionsOf(deps: PushDeps, userIds: string[], pushes: PushSocialMessage[]) {
  try {
    return await deps.store.appVersions([...new Set(userIds)]);
  } catch (error) {
    await deps.store.releaseSocial(pushes.flatMap((p) => p.event_ids)).catch(() => undefined);
    throw error;
  }
}

/**
 * Envoie ce que la base a décidé : les appareils du destinataire où la sorte
 * est allumée (§5.3, D26), le texte du §5.1, un ticket relié à son geste.
 */
async function deliverSocial(deps: PushDeps, now: Date, pushes: PushSocialMessage[]): Promise<SocialOutcome> {
  const outcome: SocialOutcome = {
    pushes: pushes.length,
    noDevice: 0,
    devices: 0,
    accepted: 0,
    revoked: 0,
    released: false,
    errors: [],
  };
  if (pushes.length === 0) return outcome;

  const users = [...new Set(pushes.map((p) => p.recipient_id))];
  let tokens: PushTokenRow[];
  try {
    tokens = await deps.store.tokensOfUsers(users, staleCutoff(now));
  } catch (error) {
    // Pris mais pas envoyés : rendus, le battement les reprend (D17).
    await deps.store.releaseSocial(pushes.flatMap((p) => p.event_ids)).catch(() => undefined);
    throw error;
  }

  // Chantier 47 (T9) : un échange ne s'annonce qu'à une app qui l'ouvre.
  const traders = pushes.filter((p) => isTradeSort(p.kind)).map((p) => p.recipient_id);
  const versions = traders.length > 0 ? await appVersionsOf(deps, traders, pushes) : null;

  const sent: { token: PushTokenRow; push: PushSocialMessage }[] = [];
  const withoutDevice: string[] = [];
  for (const push of pushes) {
    const opens = !isTradeSort(push.kind) || isCollectionAppVersion(versions?.get(push.recipient_id));
    const recipients = opens
      ? selectRecipients({ kind: 'social', sort: push.kind, recipientId: push.recipient_id }, tokens, now)
      : [];
    if (recipients.length === 0) {
      outcome.noDevice += 1;
      withoutDevice.push(...push.event_ids);
      continue;
    }
    for (const token of recipients) sent.push({ token, push });
  }
  if (withoutDevice.length > 0) await deps.store.skipSocial(withoutDevice, 'no_device');
  if (sent.length === 0) return outcome;

  const messages = sent.map(({ token, push }) =>
    buildSocialMessage(token.token, push.kind, socialText(push), socialData(push)),
  );
  const reading = await deliver(
    deps,
    now,
    'social',
    sent.map((s) => s.token),
    messages,
    sent.map(({ push }) => (push.event_ids[0] ? { socialEventId: push.event_ids[0] } : {})),
  );

  if (reading.unreachable) {
    // Rien n'est parti : les gestes attendent de nouveau, et le battement
    // les reprend dans leurs 24 heures (D17).
    await deps.store.releaseSocial([...new Set(sent.flatMap((s) => s.push.event_ids))]);
    outcome.released = true;
  }
  outcome.devices = sent.length;
  outcome.accepted = reading.accepted.length;
  outcome.revoked = reading.revoke.length;
  outcome.errors = reading.errors;
  return outcome;
}

/**
 * Un geste vient d'avoir lieu : le déclencheur a posté les lignes du journal
 * qu'il a écrites (D23). La base décide de ce qui part tout de suite.
 */
export async function notifySocial(event: { ids: string[] }, deps: PushDeps): Promise<SocialOutcome> {
  const now = deps.now();
  const pushes = await deps.store.takeSocial(event.ids);
  return deliverSocial(deps, now, pushes);
}

/** Au battement : les j'aime de l'heure, groupés, et les gestes ratés (D2, D17). */
export async function sendDueSocial(deps: PushDeps, now: Date): Promise<SocialOutcome> {
  const pushes = await deps.store.dueSocial();
  return deliverSocial(deps, now, pushes);
}

// ─── Le rappel du soir de la série de jours, chantier 59 ─────────────────

/** Le message ne vaut que pour ce soir : parti avant 21 h, il meurt avant minuit. */
export const STREAK_REMINDER_TTL_S = 3 * 60 * 60;

export type StreakReminderOutcome = {
  /** Ceux que la base a rendus. */
  people: number;
  /** Les messages envoyés, un par appareil. */
  devices: number;
  accepted: number;
  revoked: number;
  /** Vrai quand des rappels n'ont pas pu partir : le battement suivant réessaie. */
  released: boolean;
  errors: string[];
};

/**
 * Au battement, entre 19 h et 21 h : un seul message à qui l'a accepté et n'a
 * pas encore joué. La base choisit et le note ; sans appareil à prévenir, on
 * ne rend rien, le soir est passé pour ce compte. On ne réessaie que pour ceux
 * à qui rien n'est parti, c'est sûr : mieux vaut un rappel perdu que deux.
 */
export async function sendStreakReminders(
  deps: PushDeps,
  now: Date,
): Promise<StreakReminderOutcome> {
  const outcome: StreakReminderOutcome = {
    people: 0,
    devices: 0,
    accepted: 0,
    revoked: 0,
    released: false,
    errors: [],
  };
  const reminders = await deps.store.takeStreakReminders();
  outcome.people = reminders.length;
  if (reminders.length === 0) return outcome;

  const users = reminders.map((r) => r.userId);
  let tokens: PushTokenRow[];
  try {
    tokens = await deps.store.tokensOfUsers(users, staleCutoff(now));
  } catch (error) {
    await deps.store.releaseStreakReminders(users).catch(() => undefined);
    throw error;
  }

  const sent = reminders.flatMap(({ userId, streak }) =>
    selectRecipients({ kind: 'streak_reminder', userId }, tokens, now).map((token) => ({
      token,
      userId,
      streak,
    })),
  );
  if (sent.length === 0) return outcome;

  const messages = sent.map(({ token, streak }) =>
    buildMessage(
      token.token,
      'streak_reminder',
      streakReminderText(streak),
      {},
      STREAK_REMINDER_TTL_S,
    ),
  );
  const reading = await deliver(
    deps,
    now,
    'streak_reminder',
    sent.map((s) => s.token),
    messages,
    {},
  );

  const notSent = new Set(reading.notSent);
  const reached = new Set(sent.filter((s) => !notSent.has(s.token.id)).map((s) => s.userId));
  const waiting = [...new Set(sent.map((s) => s.userId))].filter((id) => !reached.has(id));
  if (waiting.length > 0) {
    await deps.store.releaseStreakReminders(waiting);
    outcome.released = true;
  }
  outcome.devices = sent.length;
  outcome.accepted = reading.accepted.length;
  outcome.revoked = reading.revoke.length;
  outcome.errors = reading.errors;
  return outcome;
}

// ─── Le battement : annoncer, puis relire ───────────────────────────────

export type AnnounceOutcome = {
  /** L'édition annoncée, et à combien d'appareils. */
  edition: { id: number; recipients: number; accepted: number } | null;
  /** Les éditions dues en même temps, marquées sans envoi. */
  skipped: number[];
  /** Vrai quand Expo était injoignable : l'édition attend le battement suivant. */
  released: boolean;
};

export async function announceEdition(deps: PushDeps, now: Date): Promise<AnnounceOutcome> {
  const outcome: AnnounceOutcome = { edition: null, skipped: [], released: false };
  const plan = planAnnouncements(await deps.store.dueEditions(now), now);

  for (const edition of plan.skip) {
    if (await deps.store.claimEdition(edition.id, now)) outcome.skipped.push(edition.id);
  }

  const edition = plan.announce;
  if (!edition || edition.released_at === null) return outcome;

  // Réservée avant l'envoi : deux battements ne l'annoncent pas deux fois.
  if (!(await deps.store.claimEdition(edition.id, now))) return outcome;

  const tokens = await deps.store.editorialTokens(staleCutoff(now));
  const recipients = selectRecipients({ kind: 'edition_released' }, tokens, now);
  if (recipients.length === 0) {
    outcome.edition = { id: edition.id, recipients: 0, accepted: 0 };
    return outcome;
  }

  const text = editionReleasedText(edition.title);
  const ttl = announcementTtlSeconds(edition.released_at, now);
  const messages = recipients.map((r) =>
    buildMessage(r.token, 'edition_released', text, { editionId: edition.id, slug: edition.slug }, ttl),
  );

  const reading = await deliver(deps, now, 'edition_released', recipients, messages, {
    editionId: edition.id,
  });

  if (reading.unreachable) {
    // Rien n'est parti : rendue, le battement suivant réessaie, dans la fenêtre.
    await deps.store.releaseEdition(edition.id);
    outcome.released = true;
  }
  outcome.edition = { id: edition.id, recipients: recipients.length, accepted: reading.accepted.length };
  return outcome;
}

export type ReceiptsOutcome = { checked: number; revoked: number; expired: number; failed: boolean };

export async function checkReceipts(deps: PushDeps, now: Date): Promise<ReceiptsOutcome> {
  const lifetimeStart = new Date(now.getTime() - RECEIPT_LIFETIME_MS);
  const expired = await deps.store.expireTickets(lifetimeStart, now);

  const tickets = await deps.store.ticketsToCheck(
    new Date(now.getTime() - RECEIPT_DELAY_MS),
    lifetimeStart,
  );
  if (tickets.length === 0) return { checked: 0, revoked: 0, expired, failed: false };

  let receipts: Record<string, PushReceipt>;
  try {
    receipts = await deps.sender.receipts(tickets.map((t) => t.ticketId));
  } catch (error) {
    // Les tickets restent à relire : le battement suivant réessaie.
    await deps.store.noteError(`${REQUEST_FAILED} : ${errorMessage(error)}`.slice(0, 500), now);
    return { checked: 0, revoked: 0, expired, failed: true };
  }

  const reading = readReceipts(tickets, receipts);
  if (reading.checked.length > 0) await deps.store.saveReceipts(reading.checked, now);
  if (reading.revoke.length > 0) await deps.store.revokeTokens(reading.revoke, now);
  if (reading.errors.length > 0) await deps.store.noteError(summarize(reading.errors), now);
  return { checked: reading.checked.length, revoked: reading.revoke.length, expired, failed: false };
}

export type TickOutcome = {
  announce: AnnounceOutcome | { error: string };
  social: SocialOutcome | { error: string };
  streak: StreakReminderOutcome | { error: string };
  receipts: ReceiptsOutcome | { error: string };
};

/**
 * Ce que fait chaque battement, après que la route l'a noté : l'annonce des
 * éditions, les push sociaux qui attendent (chantier 40), les rappels du soir
 * (chantier 59), puis la relecture des accusés. Une panne de l'un n'empêche pas les autres.
 */
export async function runTick(deps: PushDeps): Promise<TickOutcome> {
  const now = deps.now();

  const guard = async <T>(work: () => Promise<T>): Promise<T | { error: string }> => {
    try {
      return await work();
    } catch (error) {
      const message = `TickFailed : ${errorMessage(error)}`.slice(0, 500);
      await deps.store.noteError(message, now).catch(() => undefined);
      return { error: message };
    }
  };

  return {
    announce: await guard(() => announceEdition(deps, now)),
    social: await guard(() => sendDueSocial(deps, now)),
    streak: await guard(() => sendStreakReminders(deps, now)),
    receipts: await guard(() => checkReceipts(deps, now)),
  };
}
