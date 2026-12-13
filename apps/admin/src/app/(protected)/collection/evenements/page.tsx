import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { CollectionNotMigrated, plural } from '@/lib/collection';
import {
  FairsNotMigrated,
  STAND_STATE_BADGES,
  STAND_STATE_LABELS,
  dayLabel,
  fairDatesLabel,
  fairPhase,
  loadFairs,
  type Fair,
} from '@/lib/fairs';
import { createMobileClient } from '@/lib/supabase/mobile';
import { CollectionTabs } from '../CollectionTabs';
import { NotConfigured } from '../Notices';
import { FairsNotReady } from './NotReady';

export const dynamic = 'force-dynamic';

const n = (value: number) => value.toLocaleString('fr-FR');

const PHASES = {
  before: { label: 'à venir', badge: 'admin-badge admin-badge-info' },
  during: { label: 'en cours', badge: 'admin-badge admin-badge-success' },
  after: { label: 'terminé', badge: 'admin-badge admin-badge-muted' },
} as const;

/**
 * Les salons de la collection, chantier 46 (§6) : une ligne par série
 * d'événement, ses jours, son écran, et ce qui est parti.
 */
export default async function FairsPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Mobile · collection" title="Événements">
        <CollectionTabs />
        <NotConfigured />
      </PageShell>
    );
  }

  const now = new Date();
  let fairs: Fair[];
  try {
    fairs = await loadFairs(mobile, now);
  } catch (error) {
    if (!(error instanceof FairsNotMigrated) && !(error instanceof CollectionNotMigrated)) {
      throw error;
    }
    return (
      <PageShell crumbs="Mobile · collection" title="Événements">
        <CollectionTabs />
        <FairsNotReady />
      </PageShell>
    );
  }

  return (
    <PageShell
      crumbs={`Mobile · collection · ${plural(fairs.length, 'série d’événement', 'séries d’événement')}`}
      title="Événements"
      actions={
        <Link
          href="/collection/series/nouvelle"
          className="admin-btn admin-btn-primary admin-btn-sm"
        >
          Nouvelle série
        </Link>
      }
    >
      <CollectionTabs />
      {fairs.length === 0 ? (
        <div className="admin-card flex flex-col gap-2 p-6 text-[14px]">
          <p>Aucune série d’événement pour le moment.</p>
          <p className="text-admin-muted">
            Pour un salon : crée une série de type « Événement », ajoute une légendaire par jour,
            puis reviens ici remplir sa fiche, ses stocks et ouvrir l’écran du stand.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {fairs.map((fair) => (
            <FairCard key={fair.seriesId} fair={fair} now={now} />
          ))}
        </ul>
      )}
    </PageShell>
  );
}

function FairCard({ fair, now }: { fair: Fair; now: Date }) {
  const { sheet } = fair;
  const phase = sheet ? PHASES[fairPhase(sheet, now)] : null;
  return (
    <li className="admin-card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 px-5 py-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[14px] font-semibold">
            {sheet?.name ?? fair.seriesName}
            {phase ? <span className={phase.badge}>{phase.label}</span> : null}
            {sheet ? (
              <span className={STAND_STATE_BADGES[sheet.standState]}>
                écran {STAND_STATE_LABELS[sheet.standState]}
              </span>
            ) : (
              <span className="admin-badge admin-badge-warn">fiche à remplir</span>
            )}
            {fair.released ? null : (
              <span className="admin-badge admin-badge-muted">
                série : {fair.statusLabel.toLowerCase()}
              </span>
            )}
          </div>
          <p className="mt-1 text-[12px] text-admin-muted">
            {sheet
              ? `${fairDatesLabel(sheet.startsOn, sheet.endsOn)} · ${[sheet.place, sheet.stand].filter(Boolean).join(' · ')}`
              : `${plural(fair.legendaries.length, 'légendaire', 'légendaires')} dans la série`}
          </p>
        </div>
        <Link
          href={`/collection/evenements/${fair.seriesId}`}
          className={sheet ? 'admin-btn admin-btn-sm' : 'admin-btn admin-btn-primary admin-btn-sm'}
        >
          {sheet ? 'Ouvrir' : 'Remplir la fiche'}
        </Link>
      </div>
      {sheet && fair.legendaries.length > 0 ? (
        <ul className="grid gap-x-6 gap-y-2 border-t border-admin-border px-5 py-3 text-[13px] sm:grid-cols-2">
          {fair.legendaries.map((l) => (
            <li key={l.id} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate">
                {l.day ? <span className="text-admin-muted">{dayLabel(l.day)} · </span> : null}
                {l.name}
              </span>
              <span className="shrink-0 tabular-nums">
                {l.day ? (
                  `${n(l.qrGiven + l.cardsUsed)} / ${n(l.total)}`
                ) : (
                  <span className="text-bento-red">sans jour</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
