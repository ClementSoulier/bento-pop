import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import {
  CAPSULE_ODDS,
  CAPSULE_ORIGINS,
  CAPSULE_RARITIES,
  capsuleShares,
} from '@bento-pop/supabase-mobile/bento';
import {
  CAPSULE_ORIGIN_LABELS,
  capsulePool,
  decimal,
  loadCapsuleActivity,
  loadCapsulesEnabled,
  loadPoolSeries,
  percent,
  poolAlerts,
  poolExclusion,
  thousandCapsules,
} from '@/lib/capsules';
import { CollectionNotMigrated, RARITY_LABELS, loadCollectionEnabled } from '@/lib/collection';
import { requireAdmin } from '@/lib/auth';
import { createMobileClient } from '@/lib/supabase/mobile';
import { CollectionTabs } from '../CollectionTabs';
import { NotConfigured } from '../Notices';
import { SeriesStatusBadge } from '../SeriesStatusBadge';
import { CapsulesSwitch } from './CapsulesSwitch';

export const dynamic = 'force-dynamic';

const n = (value: number) => value.toLocaleString('fr-FR');

const WEEK_OF = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  timeZone: 'Europe/Paris',
});

/**
 * Les capsules de l'app mobile, chantier 44 (§7.1 de
 * `docs/UX-44-CAPSULES.md`) : l'interrupteur, les chances du code, les séries
 * en jeu et leurs alertes, ce que donneraient 1 000 capsules, et ce qui s'est
 * donné et ouvert ces deux semaines.
 */
export default async function CapsulesPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Mobile · collection" title="Capsules">
        <CollectionTabs />
        <NotConfigured />
      </PageShell>
    );
  }

  const now = new Date();
  let data;
  try {
    const [collectionOn, capsulesOn, series, activity] = await Promise.all([
      loadCollectionEnabled(mobile),
      loadCapsulesEnabled(mobile),
      loadPoolSeries(mobile),
      loadCapsuleActivity(mobile, now),
    ]);
    data = { collectionOn, capsulesOn, series, activity };
  } catch (error) {
    if (!(error instanceof CollectionNotMigrated)) throw error;
    return (
      <PageShell crumbs="Mobile · collection" title="Capsules">
        <CollectionTabs />
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          La base de l’app ne connaît pas encore les capsules : la migration{' '}
          <code className="font-mono">20261209200000_capsules.sql</code> n’est pas jouée. Le reste
          du back-office n’en dépend pas.
        </div>
      </PageShell>
    );
  }

  const { collectionOn, capsulesOn, series, activity } = data;
  const pool = capsulePool(series, now);
  const alerts = poolAlerts(pool.counts);
  const thousand = thousandCapsules(pool);
  const shares = capsuleShares(pool.counts);
  const permanent = series.filter((s) => s.kind === 'permanent');
  const open = collectionOn && capsulesOn;

  return (
    <PageShell
      crumbs={`Mobile · capsules ${open ? 'ouvertes' : 'fermées'} · ${pool.vignettes.length} vignette${pool.vignettes.length > 1 ? 's' : ''} en jeu`}
      title="Capsules"
    >
      <CollectionTabs />
      <div className="flex flex-col gap-6">
        <CapsulesSwitch enabled={capsulesOn} collectionOn={collectionOn} />

        {alerts.length > 0 ? (
          <div
            role="alert"
            className="admin-card border-bento-orange bg-admin-yellow-soft px-4 py-3 text-[13px]"
          >
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {alerts.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <section className="admin-card overflow-hidden">
          <header className="border-b border-admin-border bg-admin-bg/60 px-4 py-3 text-[13px] font-semibold">
            Les chances
          </header>
          <p className="border-b border-admin-border px-4 py-2.5 text-[12px] text-admin-muted">
            Fixées dans le code, les mêmes que celles que l’app affiche : elles ne se règlent pas.
            La rareté se tire d’abord, puis une vignette de cette rareté, chacune avec la même
            chance. Une rareté sans vignette en jeu donne sa part à celle du dessous, sinon à celle
            du dessus. La capsule d’une édition donne la vignette de son édition, sans hasard.
          </p>
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-admin-border text-left font-mono text-[9px] uppercase tracking-[0.15em] text-admin-muted">
                <th className="px-4 py-2 font-medium">Rareté</th>
                <th className="px-2 py-2 text-right font-medium">Chance</th>
                <th className="px-2 py-2 text-right font-medium">Vignettes en jeu</th>
                <th className="px-2 py-2 text-right font-medium">Après report</th>
                <th className="px-4 py-2 text-right font-medium">Sur 1 000 capsules</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-admin-border">
              {CAPSULE_RARITIES.map((rarity) => (
                <tr key={rarity}>
                  <td className="px-4 py-2.5 font-semibold">{RARITY_LABELS[rarity]}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {percent(CAPSULE_ODDS[rarity])}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{n(pool.counts[rarity])}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{percent(shares[rarity])}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {n(thousand.byRarity[rarity])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="admin-card overflow-hidden">
          <header className="border-b border-admin-border bg-admin-bg/60 px-4 py-3 text-[13px] font-semibold">
            Les séries permanentes
          </header>
          <p className="border-b border-admin-border px-4 py-2.5 text-[12px] text-admin-muted">
            Une série permanente cochée « Dans les capsules », sur sa fiche, entre dans le tirage
            dès qu’elle sort. Les séries d’édition, d’épisode et d’événement se gagnent autrement.
          </p>
          {permanent.length === 0 ? (
            <p className="px-4 py-6 text-[13px] text-admin-muted">
              Aucune série permanente pour l’instant.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-admin-border text-left font-mono text-[9px] uppercase tracking-[0.15em] text-admin-muted">
                    <th className="px-4 py-2 font-medium">Série</th>
                    <th className="px-2 py-2 font-medium">Statut</th>
                    <th className="px-2 py-2 font-medium">Dans les capsules</th>
                    {CAPSULE_RARITIES.map((r) => (
                      <th key={r} className="px-2 py-2 text-right font-medium">
                        {RARITY_LABELS[r]}
                      </th>
                    ))}
                    <th className="px-4 py-2 font-medium">Tirage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-admin-border">
                  {permanent.map((s) => {
                    const why = poolExclusion(s, now);
                    return (
                      <tr key={s.id}>
                        <td className="px-4 py-2.5">
                          <Link
                            href={`/collection/series/${s.id}`}
                            className="text-[13px] font-semibold hover:underline"
                          >
                            {s.name}
                          </Link>
                        </td>
                        <td className="px-2 py-2.5">
                          <SeriesStatusBadge series={s} />
                        </td>
                        <td className="px-2 py-2.5">{s.inCapsules ? 'oui' : 'non'}</td>
                        {CAPSULE_RARITIES.map((r) => (
                          <td key={r} className="px-2 py-2.5 text-right tabular-nums">
                            {n(s.vignettes.filter((v) => v.rarity === r).length)}
                          </td>
                        ))}
                        <td className="px-4 py-2.5">
                          {why === null ? (
                            <span className="admin-badge admin-badge-success">en jeu</span>
                          ) : (
                            <span className="text-admin-muted">{why}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-card overflow-hidden">
          <header className="border-b border-admin-border bg-admin-bg/60 px-4 py-3 text-[13px] font-semibold">
            Sur 1 000 capsules, vignette par vignette
          </header>
          <p className="border-b border-admin-border px-4 py-2.5 text-[12px] text-admin-muted">
            Ce qui sortirait en moyenne de 1 000 capsules de la semaine, d’un succès ou offertes,
            calculé exactement d’après la règle du tirage, la même que la base : pas une simulation.
          </p>
          {thousand.rows.length === 0 ? (
            <p className="px-4 py-6 text-[13px] text-admin-muted">Aucune vignette en jeu.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-admin-border text-left font-mono text-[9px] uppercase tracking-[0.15em] text-admin-muted">
                    <th className="px-4 py-2 font-medium">Vignette</th>
                    <th className="px-2 py-2 font-medium">Série</th>
                    <th className="px-2 py-2 font-medium">Rareté</th>
                    <th className="px-2 py-2 text-right font-medium">Chance</th>
                    <th className="px-4 py-2 text-right font-medium">Sur 1 000</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-admin-border">
                  {thousand.rows.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-2">
                        {row.number}. {row.name}
                      </td>
                      <td className="px-2 py-2 text-admin-ink-2">{row.seriesName}</td>
                      <td className="px-2 py-2">{RARITY_LABELS[row.rarity]}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{percent(row.chance)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{decimal(row.outOf)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-card overflow-hidden">
          <header className="border-b border-admin-border bg-admin-bg/60 px-4 py-3 text-[13px] font-semibold">
            Données et ouvertes
          </header>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-admin-border text-left font-mono text-[9px] uppercase tracking-[0.15em] text-admin-muted">
                  <th className="px-4 py-2 font-medium">Provenance</th>
                  <th className="px-2 py-2 text-right font-medium" colSpan={2}>
                    Semaine du {WEEK_OF.format(new Date(activity.thisWeek))}
                  </th>
                  <th className="px-2 py-2 text-right font-medium" colSpan={2}>
                    Semaine du {WEEK_OF.format(new Date(activity.lastWeek))}
                  </th>
                  <th className="px-4 py-2 text-right font-medium">En attente</th>
                </tr>
                <tr className="border-b border-admin-border text-left font-mono text-[9px] uppercase tracking-[0.15em] text-admin-muted">
                  <th className="px-4 py-1 font-medium" />
                  <th className="px-2 py-1 text-right font-medium">données</th>
                  <th className="px-2 py-1 text-right font-medium">ouvertes</th>
                  <th className="px-2 py-1 text-right font-medium">données</th>
                  <th className="px-2 py-1 text-right font-medium">ouvertes</th>
                  <th className="px-4 py-1 text-right font-medium">aujourd’hui</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-admin-border">
                {CAPSULE_ORIGINS.map((origin) => {
                  const row = activity.byOrigin[origin];
                  return (
                    <tr key={origin}>
                      <td className="px-4 py-2.5">{CAPSULE_ORIGIN_LABELS[origin]}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">
                        {n(row.thisWeek.given)}
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums">
                        {n(row.thisWeek.opened)}
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums">
                        {n(row.lastWeek.given)}
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums">
                        {n(row.lastWeek.opened)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{n(row.waiting)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="border-t border-admin-border px-4 py-2.5 text-[12px] text-admin-muted">
            Les semaines vont du lundi 0 h au dimanche 24 h, heure de Paris. Une capsule ne se perd
            pas : celles en attente le restent jusqu’à leur ouverture, même capsules fermées.
          </p>
        </section>
      </div>
    </PageShell>
  );
}
