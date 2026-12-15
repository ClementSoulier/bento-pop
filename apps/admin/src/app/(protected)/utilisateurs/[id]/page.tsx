import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { publicBentoUrl } from '@/lib/bento-url';
import { clsx } from '@/lib/clsx';
import {
  CollectionNotMigrated,
  groupAlbum,
  loadAccountAlbum,
  loadGiftableSeries,
  type AlbumBox,
  type GiftableSeries,
} from '@/lib/collection';
import { latestWithDay, loadStreaks } from '@/lib/frequentation';
import { createMobileClient } from '@/lib/supabase/mobile';
import { latestVisit } from '@/lib/user-funnel';
import { AccountCapsules } from './AccountCapsules';
import { AccountCollection } from './AccountCollection';
import { type AccountCapsule, loadAccountCapsules } from '@/lib/capsules';
import { type AccountCode, CodesNotMigrated, loadAccountCodes } from '@/lib/codes';
import {
  type AccountTrades as AccountTradesData,
  TradesNotMigrated,
  loadAccountTrades,
} from '@/lib/trades';
import { AccountCodes } from './AccountCodes';
import { AccountTrades } from './AccountTrades';
import { MemberCounted } from './MemberCounted';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PARIS_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Europe/Paris',
});

const date = (iso: string | null | undefined) => (iso ? PARIS_DATE.format(new Date(iso)) : '—');

/**
 * La fiche d'un compte de l'app (D4 du chantier 43, §7.2) : son profil, ses
 * bentos, son album, ses capsules (44), ses codes (45) et ses échanges (47).
 * On y donne une vignette, on y retire un exemplaire, on y coupe l'échange.
 */
export default async function AccountPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Mobile · utilisateurs" title="Compte">
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          Le projet Supabase <strong>mobile</strong> n&apos;est pas configuré.
        </div>
      </PageShell>
    );
  }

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
  if (!profile && !auth) notFound();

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

  const name = profile ? `@${profile.pseudo}` : 'Compte sans profil';
  const bentos = (bentosRes.data ?? []).map((b) => ({
    ...b,
    slots: (b.bento_items as unknown as { count: number }[] | null)?.[0]?.count ?? 0,
  }));

  return (
    <PageShell
      crumbs={`Mobile · utilisateurs · ${profile?.kind === 'editorial' ? 'profil invité' : 'membre'}`}
      title={name}
      actions={
        <Link href="/utilisateurs" className="admin-btn admin-btn-sm">
          Retour aux utilisateurs
        </Link>
      }
    >
      <div className="flex flex-col gap-6">
        <section
          className={clsx(
            'admin-card grid gap-4 p-5 sm:grid-cols-2',
            streaks ? 'lg:grid-cols-5' : 'lg:grid-cols-4',
          )}
        >
          <Fact label="Nom">{profile?.display_name ?? '—'}</Fact>
          <Fact label="Compte">
            {profile?.kind === 'editorial' ? (
              <span className="admin-badge admin-badge-info">Invité</span>
            ) : kept ? (
              <span className="admin-badge admin-badge-info">Gardé</span>
            ) : (
              <span className="admin-badge admin-badge-muted">Sans adresse</span>
            )}
            {email ? (
              <span className="mt-1 block font-mono text-[11px] text-admin-muted">{email}</span>
            ) : null}
          </Fact>
          <Fact label="Inscrit le">{date(profile?.created_at ?? auth?.created_at)}</Fact>
          <Fact label="Dernière visite">
            {lastSeenAt ? date(lastSeenAt) : 'inconnue'}
            {telemetry?.platform ? (
              <span className="mt-1 block text-[11px] text-admin-muted">
                {telemetry.platform === 'ios' ? 'iOS' : 'Android'} · {telemetry.app_version ?? '?'}
              </span>
            ) : null}
            {webSeenAt ? (
              <span className="mt-1 block text-[11px] text-admin-muted">
                Dans un navigateur : {date(webSeenAt)}
              </span>
            ) : null}
          </Fact>
          {streaks ? (
            <Fact label="Jours d’affilée">
              {streak && !streak.counted ? (
                'non compté'
              ) : streak && streak.current_days > 0 ? (
                <>
                  <strong className="text-[18px] font-semibold leading-none">
                    {streak.current_days}
                  </strong>{' '}
                  {streak.current_days > 1 ? 'jours' : 'jour'}
                </>
              ) : (
                'aucun en cours'
              )}
              {streak && streak.best_days > 0 ? (
                <span className="mt-1 block text-[11px] text-admin-muted">
                  record : {streak.best_days} {streak.best_days > 1 ? 'jours' : 'jour'}
                </span>
              ) : null}
            </Fact>
          ) : null}
        </section>

        {streaks ? <MemberCounted userId={id} counted={streak?.counted ?? true} /> : null}

        <section className="admin-card overflow-hidden">
          <header className="border-b border-admin-border bg-admin-bg/60 px-4 py-3 text-[13px] font-semibold">
            Bentos
          </header>
          {bentos.length === 0 ? (
            <p className="px-4 py-5 text-[13px] text-admin-muted">Aucun bento.</p>
          ) : (
            <ul className="divide-y divide-admin-border">
              {bentos.map((b) => (
                <li
                  key={b.id}
                  className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-[13px]"
                >
                  {profile ? (
                    <Link
                      href={publicBentoUrl(profile.pseudo, b.slug, b.is_primary)}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold underline-offset-2 hover:underline"
                    >
                      {b.is_primary ? 'Bento principal' : (b.slug ?? 'Bento')}
                    </Link>
                  ) : (
                    <span className="font-semibold">{b.slug ?? 'Bento'}</span>
                  )}
                  <span className="text-admin-muted">{b.slots} / 6</span>
                  {b.published_at ? (
                    <span className="admin-badge admin-badge-success">publié</span>
                  ) : (
                    <span className="admin-badge admin-badge-muted">brouillon</span>
                  )}
                  {b.is_featured ? (
                    <span className="admin-badge admin-badge-live">coup de cœur</span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        {collection ? (
          <AccountCollection
            userId={id}
            kept={kept}
            editorial={profile?.kind === 'editorial'}
            boxes={collection.boxes}
            giftable={collection.giftable}
          />
        ) : (
          <p className="admin-card px-4 py-3 text-[13px] text-admin-muted">
            L’album arrive avec la migration de la collection.
          </p>
        )}

        {capsules ? (
          <AccountCapsules
            userId={id}
            kept={kept}
            editorial={profile?.kind === 'editorial'}
            capsules={capsules}
          />
        ) : null}

        {codes ? <AccountCodes codes={codes} /> : null}

        {trades ? (
          <AccountTrades userId={id} pseudo={profile?.pseudo ?? null} kept={kept} trades={trades} />
        ) : null}
      </div>
    </PageShell>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 text-[13px]">
      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-admin-muted">
        {label}
      </span>
      <span>{children}</span>
    </div>
  );
}
