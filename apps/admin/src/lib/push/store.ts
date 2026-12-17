import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@bento-pop/supabase-mobile/types';
import { EDITION_ANNOUNCE_WINDOW_MS } from './announce';
import type { PushKind } from './content';
import type { PushStore } from './pipeline';
import { type PushTokenRow, staleCutoff } from './recipients';

/**
 * `PushStore` sur le projet Supabase mobile, à la clé de service.
 *
 * Deux limites de la passerelle, tenues ici :
 *   - une lecture rend au plus 1 000 lignes : les listes se lisent par pages ;
 *   - les filtres d'une écriture voyagent dans l'adresse : les listes
 *     d'identifiants s'envoient par paquets de 100.
 */

type MobileClient = SupabaseClient<Database>;

const PAGE = 1000;
const BATCH = 100;
/** La passerelle ne connaît pas la fonction : sa migration n'est pas jouée. */
const FUNCTION_MISSING = 'PGRST202';
/** De quoi relire 3 000 accusés par battement, 864 000 par jour. */
const MAX_TICKETS_PER_TICK = 3 * PAGE;

/**
 * Les appareils, ligne entière plutôt que colonnes nommées. `trades`, le
 * réglage « Échanges » du chantier 47, n'existe pas tant que sa migration
 * n'est pas jouée : la nommer ferait échouer la lecture, donc **tous** les
 * push, alors que le back-office peut être redéployé avant elle. Absente,
 * elle vaut son défaut, allumée. Pareil pour `streak`, le rappel du soir du
 * chantier 59, éteint par défaut.
 */
const TOKEN_COLUMNS = '*';

function tokenRows(rows: PushTokenRow[] | null): PushTokenRow[] {
  return (rows ?? []).map((row) => ({ ...row, trades: row.trades ?? true, streak: row.streak ?? false }));
}

function fail(what: string, error: { message: string } | null): void {
  if (error) throw new Error(`${what} : ${error.message}`);
}

/**
 * Chantier 44 (§6.9) : la capsule que ce succès a donnée, capsules ouvertes.
 * Une erreur répond « non » : le push part avec le texte du back-office,
 * comme avant le 44. Une base sans sa migration (le back-office redéployé
 * avant elle) n'a ni la table ni l'interrupteur, et le push d'un succès,
 * en service depuis le 42, ne doit pas tomber pour autant.
 */
async function achievementCapsule(db: MobileClient, userId: string, key: string): Promise<boolean> {
  const [capsule, config] = await Promise.all([
    db
      .from('capsules')
      .select('id')
      .eq('user_id', userId)
      .eq('origin', 'achievement')
      .eq('achievement_key', key)
      .maybeSingle(),
    db
      .from('app_config')
      .select('collection_enabled, capsules_enabled')
      .eq('id', 1)
      .maybeSingle(),
  ]);
  if (capsule.error || config.error) return false;
  return (
    capsule.data !== null &&
    (config.data?.collection_enabled ?? false) &&
    (config.data?.capsules_enabled ?? false)
  );
}

function batches<T>(list: T[], size = BATCH): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

export function createSupabasePushStore(db: MobileClient): PushStore {
  return {
    async item(id) {
      const { data, error } = await db
        .from('items')
        .select('id, title, status, submitted_by, rejected_reason, merged_into_id')
        .eq('id', id)
        .maybeSingle();
      fail('lecture de l’item', error);
      if (!data) return null;

      let keptTitle: string | null = null;
      if (data.merged_into_id) {
        const kept = await db.from('items').select('title').eq('id', data.merged_into_id).maybeSingle();
        fail('lecture de l’item conservé', kept.error);
        keptTitle = kept.data?.title ?? null;
      }
      return {
        id: data.id,
        title: data.title,
        status: data.status,
        submittedBy: data.submitted_by,
        rejectedReason: data.rejected_reason,
        keptItemId: data.merged_into_id,
        keptTitle,
      };
    },

    async bento(id) {
      const { data, error } = await db
        .from('bentos')
        .select('id, user_id, published_at')
        .eq('id', id)
        .maybeSingle();
      fail('lecture du bento publié', error);
      return data ? { id: data.id, userId: data.user_id, publishedAt: data.published_at } : null;
    },

    async achievement(userId, key) {
      const [held, row, config, capsule] = await Promise.all([
        db
          .from('account_achievements')
          .select('unlocked_at')
          .eq('user_id', userId)
          .eq('key', key)
          .maybeSingle(),
        db.from('achievements').select('push_title, push_body').eq('key', key).maybeSingle(),
        db.from('app_config').select('achievements_enabled').eq('id', 1).maybeSingle(),
        achievementCapsule(db, userId, key),
      ]);
      fail('lecture du succès débloqué', held.error ?? row.error ?? config.error);
      if (!held.data || !row.data) return null;
      return {
        unlockedAt: held.data.unlocked_at,
        pushTitle: row.data.push_title,
        pushBody: row.data.push_body,
        enabled: config.data?.achievements_enabled ?? false,
        capsule,
      };
    },

    async tokensOfUser(userId, seenSince) {
      const { data, error } = await db
        .from('push_tokens')
        .select(TOKEN_COLUMNS)
        .eq('user_id', userId)
        .is('revoked_at', null)
        .gte('last_seen_at', seenSince.toISOString())
        .order('created_at');
      fail('lecture des appareils de l’auteur', error);
      return tokenRows(data);
    },

    async editorialTokens(seenSince) {
      const rows: PushTokenRow[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await db
          .from('push_tokens')
          .select(TOKEN_COLUMNS)
          .eq('editorial', true)
          .is('revoked_at', null)
          .gte('last_seen_at', seenSince.toISOString())
          .order('id')
          .range(from, from + PAGE - 1);
        fail('lecture des appareils abonnés aux éditions', error);
        rows.push(...tokenRows(data));
        if (!data || data.length < PAGE) return rows;
      }
    },

    async saveTickets(tickets) {
      for (const part of batches(tickets, PAGE)) {
        const { error } = await db.from('push_tickets').insert(
          part.map((t) => ({
            ticket_id: t.ticketId,
            token_id: t.tokenId,
            kind: t.kind,
            item_id: t.itemId ?? null,
            edition_id: t.editionId ?? null,
            social_event_id: t.socialEventId ?? null,
          })),
        );
        fail('rangement des tickets', error);
      }
    },

    async revokeTokens(tokenIds, at) {
      for (const part of batches([...new Set(tokenIds)])) {
        const { error } = await db
          .from('push_tokens')
          .update({ revoked_at: at.toISOString() })
          .in('id', part)
          .is('revoked_at', null);
        fail('révocation des appareils', error);
      }
    },

    async dueEditions(now) {
      const { data, error } = await db
        .from('editions')
        .select('id, slug, title, released_at, announced_at')
        .is('announced_at', null)
        .lte('released_at', now.toISOString())
        .gt('released_at', new Date(now.getTime() - EDITION_ANNOUNCE_WINDOW_MS).toISOString());
      fail('lecture des éditions à annoncer', error);
      const editions = data ?? [];
      if (editions.length === 0) return [];

      // Leurs cases, pour ne pas annoncer une boîte vide (`isAnnounceable`).
      // Peu d'éditions tombent dans la fenêtre de 24 heures : une lecture.
      const cases = await db
        .from('bento_categories')
        .select('edition_id')
        .in('edition_id', editions.map((e) => e.id));
      fail('lecture des cases des éditions à annoncer', cases.error);
      const parEdition = new Map<number, number>();
      for (const row of cases.data ?? []) {
        const id = row.edition_id as number | null;
        if (id !== null) parEdition.set(id, (parEdition.get(id) ?? 0) + 1);
      }
      return editions.map((e) => ({ ...e, cases: parEdition.get(e.id) ?? 0 }));
    },

    async series(id) {
      const [series, config] = await Promise.all([
        db
          .from('vignette_series')
          .select('id, name, status, publish_at, in_capsules, announced_at')
          .eq('id', id)
          .maybeSingle(),
        db.from('app_config').select('collection_enabled').eq('id', 1).maybeSingle(),
      ]);
      fail('lecture de la série à annoncer', series.error);
      fail('lecture de l’interrupteur de la collection', config.error);
      if (!series.data) return null;
      return {
        id: series.data.id,
        name: series.data.name,
        status: series.data.status,
        publishAt: series.data.publish_at,
        inCapsules: series.data.in_capsules,
        announcedAt: series.data.announced_at,
        collectionEnabled: config.data?.collection_enabled ?? false,
      };
    },

    async claimSeries(id, at) {
      // Comme une édition : une seule écriture conditionnelle, un seul gagnant.
      const { data, error } = await db
        .from('vignette_series')
        .update({ announced_at: at.toISOString() })
        .eq('id', id)
        .is('announced_at', null)
        .select('id');
      fail('réservation de la série', error);
      return (data ?? []).length === 1;
    },

    async releaseSeries(id) {
      const { error } = await db.from('vignette_series').update({ announced_at: null }).eq('id', id);
      fail('libération de la série', error);
    },

    async appVersions(userIds) {
      const versions = new Map<string, string | null>();
      for (const part of batches([...new Set(userIds)])) {
        const { data, error } = await db
          .from('user_telemetry')
          .select('user_id, app_version')
          .in('user_id', part);
        fail('lecture des versions de l’app', error);
        for (const row of data ?? []) versions.set(row.user_id, row.app_version);
      }
      return versions;
    },

    async claimEdition(id, at) {
      // Une seule écriture conditionnelle : si deux battements se croisent,
      // un seul trouve `announced_at` vide. N'appelle pas la landing :
      // son déclencheur ignore ce qui ne touche ni titre, ni adresse, ni sortie.
      const { data, error } = await db
        .from('editions')
        .update({ announced_at: at.toISOString() })
        .eq('id', id)
        .is('announced_at', null)
        .select('id');
      fail('réservation de l’édition', error);
      return (data ?? []).length === 1;
    },

    async releaseEdition(id) {
      const { error } = await db.from('editions').update({ announced_at: null }).eq('id', id);
      fail('libération de l’édition', error);
    },

    async expireTickets(createdBefore, at) {
      const { error, count } = await db
        .from('push_tickets')
        .update({ checked_at: at.toISOString(), receipt_status: 'expired' }, { count: 'exact' })
        .is('checked_at', null)
        .lt('created_at', createdBefore.toISOString());
      fail('expiration des tickets', error);
      return count ?? 0;
    },

    async ticketsToCheck(createdBefore, createdAfter) {
      const rows: { ticketId: string; tokenId: string }[] = [];
      for (let from = 0; from < MAX_TICKETS_PER_TICK; from += PAGE) {
        const { data, error } = await db
          .from('push_tickets')
          .select('ticket_id, token_id')
          .is('checked_at', null)
          .lte('created_at', createdBefore.toISOString())
          .gt('created_at', createdAfter.toISOString())
          .order('created_at')
          .range(from, from + PAGE - 1);
        fail('lecture des tickets à relire', error);
        rows.push(...(data ?? []).map((t) => ({ ticketId: t.ticket_id, tokenId: t.token_id })));
        if (!data || data.length < PAGE) break;
      }
      return rows;
    },

    async saveReceipts(checked, at) {
      const byStatus = new Map<string, string[]>();
      for (const c of checked) byStatus.set(c.status, [...(byStatus.get(c.status) ?? []), c.ticketId]);
      for (const [status, ids] of byStatus) {
        for (const part of batches(ids)) {
          const { error } = await db
            .from('push_tickets')
            .update({ checked_at: at.toISOString(), receipt_status: status })
            .in('ticket_id', part);
          fail('rangement des accusés', error);
        }
      }
    },

    async noteSent(kind: PushKind, at) {
      const { error } = await db
        .from('push_health')
        .update({ last_sent_at: at.toISOString(), last_sent_kind: kind })
        .eq('id', true);
      fail('contrôle de santé, envoi', error);
    },

    async noteError(message, at) {
      const { error } = await db
        .from('push_health')
        .update({ last_error_at: at.toISOString(), last_error: message.slice(0, 500) })
        .eq('id', true);
      fail('contrôle de santé, erreur', error);
    },

    // ── Chantier 40 ─────────────────────────────────────────────────────

    async takeSocial(eventIds) {
      if (eventIds.length === 0) return [];
      const { data, error } = await db.rpc('push_social_take', { p_ids: eventIds });
      fail('prise des gestes sociaux', error);
      return data ?? [];
    },

    async dueSocial() {
      const { data, error } = await db.rpc('push_social_due', {});
      fail('gestes sociaux du battement', error);
      return data ?? [];
    },

    async tokensOfUsers(userIds, seenSince) {
      const rows: PushTokenRow[] = [];
      for (const part of batches([...new Set(userIds)])) {
        for (let from = 0; ; from += PAGE) {
          const { data, error } = await db
            .from('push_tokens')
            .select(TOKEN_COLUMNS)
            .in('user_id', part)
            .is('revoked_at', null)
            .gte('last_seen_at', seenSince.toISOString())
            .order('id')
            .range(from, from + PAGE - 1);
          fail('lecture des appareils des destinataires', error);
          rows.push(...tokenRows(data));
          if (!data || data.length < PAGE) break;
        }
      }
      return rows;
    },

    async skipSocial(eventIds, reason) {
      for (const part of batches([...new Set(eventIds)])) {
        const { error } = await db
          .from('push_social_events')
          .update({ skipped: reason, sent_at: null })
          .in('id', part);
        fail('gestes sociaux sans appareil', error);
      }
    },

    async releaseSocial(eventIds) {
      for (const part of batches([...new Set(eventIds)])) {
        const { error } = await db
          .from('push_social_events')
          .update({ sent_at: null })
          .in('id', part)
          .is('skipped', null);
        fail('gestes sociaux rendus', error);
      }
    },

    // ── Chantier 59 ─────────────────────────────────────────────────────

    async takeStreakReminders() {
      const { data, error } = await db.rpc('streak_reminders_take', {});
      // Le back-office peut être redéployé avant la migration : pas encore de rappel.
      if (error?.code === FUNCTION_MISSING) return [];
      fail('rappels du soir à envoyer', error);
      return (data ?? []).map((r) => ({ userId: r.user_id, streak: r.streak }));
    },

    async releaseStreakReminders(userIds) {
      for (const part of batches([...new Set(userIds)], PAGE)) {
        const { error } = await db.rpc('streak_reminders_release', { p_users: part });
        fail('rappels du soir rendus', error);
      }
    },
  };
}

/** Noté par la route du battement avant de répondre, hors de `PushStore`. */
export async function noteTick(db: MobileClient, at: Date): Promise<void> {
  const { error } = await db
    .from('push_health')
    .update({ last_tick_at: at.toISOString() })
    .eq('id', true);
  fail('contrôle de santé, battement', error);
}

export type PushHealthView = {
  lastTickAt: string | null;
  lastSentAt: string | null;
  lastSentKind: PushKind | null;
  lastErrorAt: string | null;
  lastError: string | null;
  /** Appareils non révoqués, vus depuis moins de 60 jours. */
  activeDevices: number;
  /** Parmi eux, ceux qui ont accepté les éditions. */
  editorialDevices: number;
  /** Appareils révoqués sur `DeviceNotRegistered`. */
  revokedDevices: number;
};

/** Ce que lit la carte du tableau de bord (D19). */
export async function readPushHealth(db: MobileClient, now: Date): Promise<PushHealthView> {
  const since = staleCutoff(now).toISOString();
  const [health, active, editorial, revoked] = await Promise.all([
    db.from('push_health').select('*').eq('id', true).maybeSingle(),
    db
      .from('push_tokens')
      .select('id', { count: 'exact', head: true })
      .is('revoked_at', null)
      .gte('last_seen_at', since),
    db
      .from('push_tokens')
      .select('id', { count: 'exact', head: true })
      .is('revoked_at', null)
      .gte('last_seen_at', since)
      .eq('editorial', true),
    db.from('push_tokens').select('id', { count: 'exact', head: true }).not('revoked_at', 'is', null),
  ]);
  fail('lecture du contrôle de santé', health.error ?? active.error ?? editorial.error ?? revoked.error);

  return {
    lastTickAt: health.data?.last_tick_at ?? null,
    lastSentAt: health.data?.last_sent_at ?? null,
    lastSentKind: health.data?.last_sent_kind ?? null,
    lastErrorAt: health.data?.last_error_at ?? null,
    lastError: health.data?.last_error ?? null,
    activeDevices: active.count ?? 0,
    editorialDevices: editorial.count ?? 0,
    revokedDevices: revoked.count ?? 0,
  };
}
