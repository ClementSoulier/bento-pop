import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { CollectionNotMigrated, loadCollectionEnabled, plural } from '@/lib/collection';
import { createMobileClient } from '@/lib/supabase/mobile';
import {
  TRADES_PER_PAGE,
  TRADE_STATUSES,
  TRADE_STATUS_LABELS,
  TradesNotMigrated,
  loadTradeStats,
  loadTrades,
  loadTradesEnabled,
  parseTradeFilter,
  tradeFilterHref,
} from '@/lib/trades';
import { CollectionTabs } from '../CollectionTabs';
import { NotConfigured } from '../Notices';
import { TradesNotReady } from './NotReady';
import { TradesSwitch } from './TradesSwitch';
import { TradesTable } from './TradesTable';

export const dynamic = 'force-dynamic';

const n = (value: number) => value.toLocaleString('fr-FR');

/**
 * Les échanges de vignettes de l'app mobile, chantier 47 (§6 de
 * `docs/UX-47-ECHANGE.md`) : l'interrupteur, les chiffres, et le journal,
 * filtré par état et par pseudo.
 */
export default async function TradesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const filter = parseTradeFilter(await searchParams);
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Mobile · collection" title="Échanges">
        <CollectionTabs />
        <NotConfigured />
      </PageShell>
    );
  }

  let data;
  try {
    const [collectionOn, tradesOn, stats, trades] = await Promise.all([
      loadCollectionEnabled(mobile),
      loadTradesEnabled(mobile),
      loadTradeStats(mobile),
      loadTrades(mobile, filter),
    ]);
    data = { collectionOn, tradesOn, stats, trades };
  } catch (error) {
    if (!(error instanceof TradesNotMigrated) && !(error instanceof CollectionNotMigrated)) {
      throw error;
    }
    return (
      <PageShell crumbs="Mobile · collection" title="Échanges">
        <CollectionTabs />
        <TradesNotReady />
      </PageShell>
    );
  }

  const { collectionOn, tradesOn, stats, trades } = data;
  const crumbState = !tradesOn
    ? 'éteints'
    : collectionOn
      ? 'ouverts'
      : 'sans effet, collection éteinte';
  const filtered = filter.status !== null || filter.pseudo !== '';
  const pages = Math.max(1, Math.ceil(trades.total / TRADES_PER_PAGE));

  return (
    <PageShell crumbs={`Mobile · échanges ${crumbState}`} title="Échanges">
      <CollectionTabs />
      <div className="flex flex-col gap-6">
        <TradesSwitch enabled={tradesOn} collectionOn={collectionOn} />

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat
            label="Faits"
            value={stats.done}
            hint={`${n(stats.lastWeek)} ces 7 derniers jours`}
          />
          <Stat label="En attente" value={stats.open} hint="une réponse, ou deux minutes en vrai" />
          <Stat label="Annulés" value={stats.voided} hint="par l’équipe" />
          <Stat
            label="Comptes coupés"
            value={stats.suspended}
            hint="depuis la fiche d’un utilisateur"
          />
        </div>

        <section className="admin-card overflow-hidden">
          <header className="flex flex-wrap items-center gap-3 border-b border-admin-border bg-admin-bg/60 px-4 py-3">
            <h2 className="text-[13px] font-semibold">Le journal</h2>
            <span className="text-[12px] text-admin-muted">
              {plural(trades.total, 'échange', 'échanges')}
            </span>
            {/* Une adresse par filtre : elle se garde et se partage. */}
            <form
              action="/collection/echanges"
              className="ml-auto flex flex-wrap items-center gap-2"
              role="search"
            >
              <label className="sr-only" htmlFor="echanges-pseudo">
                Pseudo
              </label>
              <input
                id="echanges-pseudo"
                name="pseudo"
                className="admin-input w-[180px]"
                defaultValue={filter.pseudo}
                placeholder="Un pseudo"
                autoCapitalize="none"
                autoComplete="off"
              />
              <label className="sr-only" htmlFor="echanges-etat">
                État
              </label>
              <select
                id="echanges-etat"
                name="etat"
                className="admin-select w-auto"
                defaultValue={filter.status ?? ''}
              >
                <option value="">Tous les états</option>
                {TRADE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {TRADE_STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
              <button type="submit" className="admin-btn admin-btn-sm">
                Filtrer
              </button>
              {filtered ? (
                <Link
                  href="/collection/echanges"
                  className="admin-btn admin-btn-ghost admin-btn-sm"
                >
                  Tout voir
                </Link>
              ) : null}
            </form>
          </header>
          {trades.rows.length === 0 ? (
            <p className="px-4 py-6 text-[13px] text-admin-muted">
              {filtered
                ? 'Aucun échange ne correspond.'
                : filter.page > 1
                  ? 'Rien à cette page.'
                  : 'Aucun échange pour l’instant.'}
            </p>
          ) : (
            <TradesTable rows={trades.rows} />
          )}
          {pages > 1 ? (
            <nav
              aria-label="Pages du journal"
              className="flex items-center justify-between border-t border-admin-border px-4 py-3 text-[12px]"
            >
              {filter.page > 1 ? (
                <Link
                  className="underline"
                  href={tradeFilterHref({ ...filter, page: filter.page - 1 })}
                >
                  Plus récents
                </Link>
              ) : (
                <span />
              )}
              <span className="text-admin-muted">
                page {filter.page} sur {pages}
              </span>
              {filter.page < pages ? (
                <Link
                  className="underline"
                  href={tradeFilterHref({ ...filter, page: filter.page + 1 })}
                >
                  Plus anciens
                </Link>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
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
