import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import {
  CollectionNotMigrated,
  SERIES_KIND_LABELS,
  SOURCE_LABELS,
  loadCollectionEnabled,
  loadCollectionStats,
  loadSeriesList,
  plural,
  shareText,
} from '@/lib/collection';
import { requireAdmin } from '@/lib/auth';
import { createMobileClient } from '@/lib/supabase/mobile';
import type { VignetteCopySource } from '@bento-pop/supabase-mobile/types';
import { CollectionTabs } from '../CollectionTabs';
import { NotConfigured, NotMigrated } from '../Notices';
import { SeriesStatusBadge } from '../SeriesStatusBadge';

export const dynamic = 'force-dynamic';

const SOURCES: VignetteCopySource[] = ['gift', 'capsule', 'code', 'event', 'trade'];

/** D'où vient chaque provenance, et l'onglet qui la suit. */
const SOURCE_PAGES: Record<VignetteCopySource, { href: string; text: string }> = {
  gift: { href: '/utilisateurs', text: 'depuis la fiche d’un compte' },
  capsule: { href: '/collection/capsules', text: 'ouvertes dans l’app, voir Capsules' },
  code: { href: '/collection/codes', text: 'codes d’épisode et cartes, voir Codes' },
  event: { href: '/collection/evenements', text: 'au stand d’un salon, voir Événements' },
  trade: { href: '/collection/echanges', text: 'reçues d’un autre compte, voir Échanges' },
};

const n = (value: number) => value.toLocaleString('fr-FR');

/**
 * Le suivi de la collection (§7.1) : séries sorties, exemplaires distribués,
 * boîtes complètes, comptes qui collectionnent. Capsules, codes, salons et
 * échanges ont chacun leur onglet (chantiers 44 à 47).
 */
export default async function CollectionStatsPage() {
  await requireAdmin();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Mobile · collection" title="Suivi">
        <CollectionTabs />
        <NotConfigured />
      </PageShell>
    );
  }

  let data;
  try {
    const [stats, list, enabled] = await Promise.all([
      loadCollectionStats(mobile),
      loadSeriesList(mobile),
      loadCollectionEnabled(mobile),
    ]);
    data = { stats, list, enabled };
  } catch (error) {
    if (!(error instanceof CollectionNotMigrated)) throw error;
    return (
      <PageShell crumbs="Mobile · collection" title="Suivi">
        <CollectionTabs />
        <NotMigrated />
      </PageShell>
    );
  }
  const { stats, list, enabled } = data;
  const shown = list.rows.filter((r) => r.status !== 'draft');

  return (
    <PageShell crumbs={`Mobile · collection ${enabled ? 'allumée' : 'éteinte'}`} title="Suivi">
      <CollectionTabs />
      <div className="flex flex-col gap-6">
        {!enabled ? (
          <p className="admin-card px-4 py-3 text-[13px]">
            La collection est éteinte : l’app n’en montre rien, et les chiffres ci-dessous ne
            bougent qu’avec les dons de l’équipe.{' '}
            <Link href="/collection" className="font-semibold underline">
              L’interrupteur
            </Link>{' '}
            est en tête des séries.
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat
            label="Séries sorties"
            value={stats.released}
            hint={`${n(stats.drafts)} en brouillon`}
          />
          <Stat
            label="Exemplaires"
            value={stats.copies}
            hint={
              stats.revoked > 0
                ? `distribués, ${plural(stats.revoked, 'retiré', 'retirés')} en plus`
                : 'distribués'
            }
          />
          <Stat
            label="Boîtes complètes"
            value={stats.completeBoxes}
            hint="tous comptes confondus"
          />
          <Stat
            label="Collectionneurs"
            value={stats.collectors}
            hint={`comptes qui ont au moins une vignette, sur ${plural(stats.keptMembers, 'gardé', 'gardés')}`}
          />
        </div>

        <section className="admin-card overflow-hidden">
          <header className="border-b border-admin-border bg-admin-bg/60 px-4 py-3 text-[13px] font-semibold">
            D’où viennent les exemplaires
          </header>
          <table className="w-full border-collapse text-[12px]">
            <tbody className="divide-y divide-admin-border">
              {SOURCES.map((source) => (
                <tr key={source}>
                  <td className="px-4 py-2.5">{SOURCE_LABELS[source]}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {n(stats.bySource[source])}
                  </td>
                  <td className="px-4 py-2.5 text-[11px] text-admin-muted">
                    <Link href={SOURCE_PAGES[source].href} className="underline">
                      {SOURCE_PAGES[source].text}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="admin-card overflow-hidden">
          <header className="border-b border-admin-border bg-admin-bg/60 px-4 py-3 text-[13px] font-semibold">
            Par série
          </header>
          {shown.length === 0 ? (
            <p className="px-4 py-6 text-[13px] text-admin-muted">
              Aucune série sortie pour l’instant.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-admin-border text-left font-mono text-[9px] uppercase tracking-[0.15em] text-admin-muted">
                    <th className="px-4 py-2 font-medium">Série</th>
                    <th className="px-2 py-2 font-medium">Type</th>
                    <th className="px-2 py-2 font-medium">Statut</th>
                    <th className="px-2 py-2 text-right font-medium">Exemplaires</th>
                    <th className="px-4 py-2 text-right font-medium">Complétée par</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-admin-border">
                  {shown.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/collection/series/${row.id}`}
                          className="text-[13px] font-semibold hover:underline"
                        >
                          {row.name}
                        </Link>
                      </td>
                      <td className="px-2 py-2.5 text-admin-ink-2">
                        {SERIES_KIND_LABELS[row.kind]}
                      </td>
                      <td className="px-2 py-2.5">
                        <SeriesStatusBadge series={row} />
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{n(row.copies)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {shareText(row.completedBy, list.keptMembers)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="admin-card flex flex-col gap-1 p-4">
      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-admin-muted">
        {label}
      </span>
      <span className="font-display text-[36px] leading-none">{n(value)}</span>
      <span className="text-[11px] text-admin-muted">{hint}</span>
    </div>
  );
}
