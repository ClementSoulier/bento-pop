import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { publicBentoUrl } from '@/lib/bento-url';
import { clsx } from '@/lib/clsx';
import { createMobileClient } from '@/lib/supabase/mobile';
import { AccountCapsules } from './AccountCapsules';
import { AccountCollection } from './AccountCollection';
import { AccountCodes } from './AccountCodes';
import { AccountTrades } from './AccountTrades';
import { MemberCounted } from './MemberCounted';
import { loadAccount } from './load';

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

  const account = await loadAccount(mobile, id);
  if (!account) notFound();
  const { profile, email, kept, telemetry, webSeenAt, lastSeenAt, streaks, streak } = account;
  const { bentos, collection, capsules, codes, trades } = account;
  const name = profile ? `@${profile.pseudo}` : 'Compte sans profil';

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
          <Fact label="Inscrit le">{date(account.createdAt)}</Fact>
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
