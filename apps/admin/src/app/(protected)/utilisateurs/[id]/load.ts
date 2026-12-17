import 'server-only';
import {
  CollectionNotMigrated,
  groupAlbum,
  loadAccountAlbum,
  loadGiftableSeries,
  type AlbumBox,
  type GiftableSeries,
} from '@/lib/collection';
import { type AccountCapsule, loadAccountCapsules } from '@/lib/capsules';
import type { MobileClient } from '@/lib/catalogue-types';
import { type AccountCode, CodesNotMigrated, loadAccountCodes } from '@/lib/codes';
import { latestWithDay, loadStreaks } from '@/lib/frequentation';
import {
  type AccountTrades as AccountTradesData,
  TradesNotMigrated,
  loadAccountTrades,
} from '@/lib/trades';
import { latestVisit } from '@/lib/user-funnel';

/** Un compte de l'app et tout ce qu'il a, pour l'écran et pour les outils de Claude. */
export async function loadAccount(mobile: MobileClient, id: string) {
  const [profileRes, authRes, telemetryRes, webRes, bentosRes] = await Promise.all([
    mobile
      .from('users')
      .select('id, pseudo, display_name, kind, created_at')
      .eq('id', id)
      .maybeSingle(),
    mobile.auth.admin.getUserById(id),
    mobile
      .from('user_telemetry')
      .select('last_seen_at, platform, app_version')
      .eq('user_id', id)
      .maybeSingle(),
    // Chantier 51 : lue à part, sa colonne peut manquer avant la migration.
    mobile.from('user_telemetry').select('web_seen_at').eq('user_id', id).maybeSingle(),
    mobile
      .from('bentos')
      .select('id, slug, is_primary, published_at, is_featured, bento_items(count)')
      .eq('user_id', id)
      .order('is_primary', { ascending: false })
      .order('created_at', { ascending: true }),
  ]);
  if (profileRes.error) throw new Error(`Lecture du profil : ${profileRes.error.message}`);
  if (bentosRes.error) throw new Error(`Lecture des bentos : ${bentosRes.error.message}`);
  const profile = profileRes.data;
  const auth = authRes.data?.user ?? null;
  if (!profile && !auth) return null;

  const email = auth && !auth.is_anonymous && auth.email ? auth.email : null;
  const kept = profile?.kind === 'member' && !!email;
  const telemetry = telemetryRes.error ? null : telemetryRes.data;
  const webSeenAt = webRes.error ? null : (webRes.data?.web_seen_at ?? null);
  // Chantier 56 : ses jours d'affilée. Rien pour un profil invité, ni avant la
  // migration. Un membre de l'heure, pas encore relevé, n'a pas de ligne.
  const streaks = profile?.kind === 'member' ? await loadStreaks(mobile, [id]) : null;
  const streak = streaks?.get(id) ?? null;
  const lastSeenAt = latestWithDay(
    latestVisit(telemetry?.last_seen_at, webSeenAt),
    streak?.last_day ?? null,
  );

  let collection: { boxes: AlbumBox[]; giftable: GiftableSeries[] } | null = null;
  try {
    const [album, giftable] = await Promise.all([
      loadAccountAlbum(mobile, id),
      loadGiftableSeries(mobile),
    ]);
    collection = { boxes: groupAlbum(album), giftable };
  } catch (error) {
    if (!(error instanceof CollectionNotMigrated)) throw error;
  }

  // Chantier 44 (§7.4) : ses capsules, tant que la base les connaît.
  let capsules: AccountCapsule[] | null = null;
  if (collection) {
    try {
      capsules = await loadAccountCapsules(mobile, id);
    } catch (error) {
      if (!(error instanceof CollectionNotMigrated)) throw error;
    }
  }

  // Chantier 45 (§7.4) : ses codes, tant que la base les connaît.
  let codes: AccountCode[] | null = null;
  if (collection) {
    try {
      codes = await loadAccountCodes(mobile, id);
    } catch (error) {
      if (!(error instanceof CodesNotMigrated) && !(error instanceof CollectionNotMigrated)) {
        throw error;
      }
    }
  }

  // Chantier 47 (§6) : ses échanges, et sa suspension.
  let trades: AccountTradesData | null = null;
  if (collection) {
    try {
      trades = await loadAccountTrades(mobile, id);
    } catch (error) {
      if (!(error instanceof TradesNotMigrated) && !(error instanceof CollectionNotMigrated)) {
        throw error;
      }
    }
  }

  const bentos = (bentosRes.data ?? []).map((b) => ({
    ...b,
    slots: (b.bento_items as unknown as { count: number }[] | null)?.[0]?.count ?? 0,
  }));

  return {
    profile,
    createdAt: profile?.created_at ?? auth?.created_at ?? null,
    hasAuth: auth !== null,
    email,
    kept,
    telemetry,
    webSeenAt,
    lastSeenAt,
    streaks,
    streak,
    bentos,
    collection,
    capsules,
    codes,
    trades,
  };
}
